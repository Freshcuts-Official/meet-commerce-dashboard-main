import { useState } from "react"
import { ErrorText } from "@/components/products/product-form/fields"

const PROBLEMS: Record<number, string> = {
  1: "Allow location for this site in your browser, then try again.",
  2: "Your device could not find its location.",
  3: "That took too long. Try again.",
}

export function MyLocationButton({ onFound }: { onFound: (lat: number, lng: number) => void }) {
  const [locating, setLocating] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const locate = () => {
    setProblem(null)
    if (!("geolocation" in navigator) || !window.isSecureContext) {
      setProblem("This browser cannot share its location.")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        onFound(coords.latitude, coords.longitude)
      },
      ({ code }) => {
        setLocating(false)
        setProblem(PROBLEMS[code] ?? PROBLEMS[2])
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    )
  }

  return (
    <div>
      <button type="button" disabled={locating} onClick={locate} className="min-h-11 text-sm font-bold underline underline-offset-4">
        {locating ? "Finding you…" : "Use my location"}
      </button>
      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  )
}
