// Shrinks a phone photo before upload: longest side at most `max` px, re-encoded as WebP.
// Re-encoding through a canvas also drops EXIF data (GPS location, device), protecting privacy.
export async function compressImage(file, { max = 1600, quality = 0.8 } = {}) {
  const bitmap = await createImageBitmap(file) // applies the photo's rotation (EXIF orientation)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob) throw new Error('This photo could not be processed')
  return blob
}

export const MAX_PHOTO_INPUT = 15 * 1024 * 1024 // reject huge files before decoding them
