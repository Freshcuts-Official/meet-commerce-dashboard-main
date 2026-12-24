import { useRef, useState } from "react"
import { Loader2, ImagePlus, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { uploadMultipleImages } from "@/services/uploads.service"

interface ProductImageGalleryUploaderProps {
  images: string[]
  onChange: (images: string[]) => void
  maxImages?: number
}

/**
 * Multi-image gallery uploader for the product form. Every upload lands in
 * the backend's shared `<CLOUDINARY_FOLDER>/products` folder and comes back
 * already Cloudinary-optimized (f_auto/q_auto/dpr_auto — see
 * uploads.service.js#uploadImage). Removing an image here only edits the
 * local array; the actual Cloudinary asset is deleted server-side on Save,
 * once the product row's new `images[]` is confirmed persisted (see
 * products.service.js#_deleteOrphanedImages) — the same "delete only after
 * the swap lands" contract as the theme-tab icon uploader.
 */
export function ProductImageGalleryUploader({
  images,
  onChange,
  maxImages = 8,
}: ProductImageGalleryUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const remainingSlots = maxImages - images.length

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"))
    if (files.length === 0) return

    if (remainingSlots <= 0) {
      toast.error(`You can only add up to ${maxImages} images`)
      return
    }
    const accepted = files.slice(0, remainingSlots)
    if (accepted.length < files.length) {
      toast.warning(`Only ${remainingSlots} more image(s) can be added (max ${maxImages})`)
    }

    setIsUploading(true)
    setProgress(0)
    try {
      const uploaded = await uploadMultipleImages(accepted, setProgress)
      onChange([...images, ...uploaded.map((u) => u.url)])
      toast.success(`${uploaded.length} image${uploaded.length > 1 ? "s" : ""} uploaded`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to upload images")
    } finally {
      setIsUploading(false)
    }
  }

  const removeAt = (index: number) => {
    onChange(images.filter((_, i) => i !== index))
  }

  const setAsCover = (index: number) => {
    if (index === 0) return
    const next = [...images]
    const [picked] = next.splice(index, 1)
    next.unshift(picked)
    onChange(next)
  }

  const tile = "h-26 w-26 shrink-0 rounded-lg"

  return (
    <div className="space-y-1.5">
      <Label>Photos</Label>
      <div
        className="flex flex-wrap gap-3"
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setIsDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          if (!isUploading && e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files)
        }}
      >
        {images.map((url, index) => (
          <div key={url + index} className={cn(tile, "group relative overflow-hidden bg-secondary")}>
            <img src={url} alt={index === 0 ? "Main photo" : `Photo ${index + 1}`} className="h-full w-full object-cover" />
            {index === 0 && (
              <span className="absolute bottom-0 left-0 right-0 bg-white/90 py-0.5 text-center text-xs font-semibold">
                Main photo
              </span>
            )}
            <div className="absolute right-1 top-1 flex gap-1">
              {index !== 0 && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="h-7 w-7"
                  title="Make this the main photo"
                  aria-label={`Make photo ${index + 1} the main photo`}
                  onClick={() => setAsCover(index)}
                >
                  <Star className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                type="button"
                size="icon"
                variant="secondary"
                className="h-7 w-7"
                title="Remove photo"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => removeAt(index)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
        {remainingSlots > 0 && (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className={cn(
              tile,
              "flex flex-col items-center justify-center gap-1.5 border border-dashed text-sm font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isDragging ? "border-brand-raspberry" : "border-rose-400"
            )}
          >
            {isUploading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                {progress}%
              </>
            ) : (
              <>
                <ImagePlus className="h-5 w-5 text-muted-foreground" />
                Add photos
              </>
            )}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Add photos"
        onChange={(e) => {
          if (e.target.files?.length) void handleFiles(e.target.files)
          e.currentTarget.value = ""
        }}
      />
    </div>
  )
}
