import { useEffect, useMemo, useRef, useState } from "react"
import Map, { Layer, Marker, NavigationControl, Source, type MapRef } from "react-map-gl/maplibre"
import { setWorkerUrl } from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { useOlaStyleInfo } from "@/hooks/useCoverageMap"

// Same fixed worker path as CoverageMapPage; see the note there.
setWorkerUrl("/maplibre-worker/maplibre-gl-worker.mjs")

const KM_PER_DEGREE = 111
const INDIA = { latitude: 22.6, longitude: 79.5, zoom: 3.6 }

function circle(lat: number, lng: number, km: number) {
  const lngScale = KM_PER_DEGREE * Math.max(Math.cos((lat * Math.PI) / 180), 0.01)
  const ring = Array.from({ length: 65 }, (_, i) => {
    const angle = (2 * Math.PI * i) / 64
    return [lng + (km / lngScale) * Math.sin(angle), lat + (km / KM_PER_DEGREE) * Math.cos(angle)]
  })
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } }
}

interface StoreMapProps {
  lat: number | null
  lng: number | null
  /** Draws the delivery circle and frames it. */
  radiusKm?: number | null
  /** Leave out for a picture that cannot be changed. */
  onMove?: (lat: number, lng: number) => void
}

/** The store's pin on an Ola map. Click or drag to move it. */
export function StoreMap({ lat, lng, radiusKm, onMove }: StoreMapProps) {
  const style = useOlaStyleInfo()
  const mapRef = useRef<MapRef>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const placed = lat !== null && lng !== null
  // Past this the circle covers the country and says nothing.
  const drawnKm = radiusKm && radiusKm <= 1500 ? radiusKm : null
  const area = useMemo(() => (placed && drawnKm ? circle(lat, lng, drawnKm) : null), [placed, lat, lng, drawnKm])

  // Keep the pin (and its circle) in view when either changes from outside.
  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map || lat === null || lng === null) return
    if (drawnKm) {
      const dLat = drawnKm / KM_PER_DEGREE
      const dLng = dLat / Math.max(Math.cos((lat * Math.PI) / 180), 0.01)
      map.fitBounds([[lng - dLng, lat - dLat], [lng + dLng, lat + dLat]], { padding: 24, duration: 300, maxZoom: 16 })
    } else {
      map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15), duration: 300 })
    }
  }, [ready, lat, lng, drawnKm])

  const styleUrl = style.data?.configured ? style.data.styleUrl : null
  const frame = "h-72 overflow-hidden rounded-xl border border-border sm:h-[340px]"

  if (style.isLoading) return <div className={`${frame} animate-pulse bg-secondary`} />
  if (!styleUrl || failed) {
    return (
      <div className={`${frame} grid place-items-center bg-secondary p-6 text-center text-sm text-muted-foreground`}>
        The map is not available right now.
      </div>
    )
  }
  return (
    <div className={frame}>
      <Map
        ref={mapRef}
        mapStyle={styleUrl}
        initialViewState={placed ? { latitude: lat, longitude: lng, zoom: 14 } : INDIA}
        onLoad={() => setReady(true)}
        // Before the first load an error means there is no map at all; later
        // ones are single tiles and must not take the map away.
        onError={() => { if (!ready) setFailed(true) }}
        onClick={onMove ? (e) => onMove(e.lngLat.lat, e.lngLat.lng) : undefined}
        cursor={onMove ? "pointer" : undefined}
        cooperativeGestures={!onMove}
      >
        <NavigationControl position="top-right" showCompass={false} />
        {area && (
          <Source id="store-area" type="geojson" data={area}>
            <Layer id="store-area-fill" type="fill" paint={{ "fill-color": "#14509E", "fill-opacity": 0.09 }} />
            <Layer id="store-area-line" type="line" paint={{ "line-color": "#14509E", "line-width": 1.5, "line-dasharray": [2, 2] }} />
          </Source>
        )}
        {placed && (
          <Marker latitude={lat} longitude={lng} anchor="bottom" draggable={!!onMove} onDragEnd={(e) => onMove?.(e.lngLat.lat, e.lngLat.lng)}>
            <svg width="34" height="44" viewBox="0 0 34 44" role="img" aria-label="Store location" className={onMove ? "cursor-grab" : undefined}>
              <path d="M17 43C8 30 2 24 2 16a15 15 0 1 1 30 0c0 8-6 14-15 27Z" fill="#15161B" stroke="#fff" strokeWidth="2" />
              <circle cx="17" cy="16" r="5" fill="#fff" />
            </svg>
          </Marker>
        )}
      </Map>
    </div>
  )
}
