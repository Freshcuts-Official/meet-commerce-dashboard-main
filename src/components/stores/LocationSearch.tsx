import { useEffect, useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useDebounce } from "@/hooks/useDebounce"
import { olaPlacesService, type PlaceSuggestion } from "@/services/olaPlacesService"

interface LocationSearchProps {
  near?: { lat: number; lng: number } | null
  onPick: (place: PlaceSuggestion) => void
}

/** Address box with suggestions as you type. */
export function LocationSearch({ near, onPick }: LocationSearchProps) {
  const listId = useId()
  const [text, setText] = useState("")
  const [picked, setPicked] = useState("")
  const [places, setPlaces] = useState<PlaceSuggestion[] | null>([])
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const query = useDebounce(text.trim(), 300)

  useEffect(() => {
    if (query.length < 3 || query === picked) {
      setPlaces([])
      return
    }
    let current = true
    setSearching(true)
    olaPlacesService.search(query, near).then((found) => {
      if (!current) return
      setPlaces(found)
      setActive(-1)
      setSearching(false)
    })
    return () => {
      current = false
      setSearching(false)
    }
    // `near` only ranks results; moving the pin must not search again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, picked])

  const pick = (place: PlaceSuggestion) => {
    setText(place.title)
    setPicked(place.title)
    setOpen(false)
    onPick(place)
  }

  const show = open && query.length >= 3 && query === text.trim() && query !== picked && !searching

  return (
    <div className="relative">
      <Input
        role="combobox"
        aria-label="Search address"
        aria-expanded={show && !!places?.length}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Search an address or area"
        className="h-11"
        value={text}
        onChange={(e) => { setText(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Never submits the form from the search box.
            e.preventDefault()
            const place = places?.[Math.max(active, 0)]
            if (show && place) pick(place)
          } else if (e.key === "Escape" && show) {
            e.stopPropagation()
            setOpen(false)
          } else if (show && places?.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault()
            setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + places.length) % places.length)
          }
        }}
      />
      {searching && <Loader2 aria-hidden className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-muted-foreground" />}
      {show && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-popover shadow-lg">
          {places?.length ? (
            <ul id={listId} role="listbox">
              {places.map((place, index) => (
                <li
                  key={place.id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  onMouseDown={(e) => { e.preventDefault(); pick(place) }}
                  className={`cursor-pointer px-4 py-2.5 hover:bg-accent ${index === active ? "bg-accent" : ""}`}
                >
                  <p className="text-sm font-bold">{place.title}</p>
                  <p className="text-sm text-muted-foreground">{place.subtitle}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              {places ? "Nothing found. Try the area or a landmark." : "Address search is not available right now."}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
