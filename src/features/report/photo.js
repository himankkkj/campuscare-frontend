import { compressImage } from '@/lib/image'
import { supabase } from '@/lib/supabase'

// Compresses the photo and uploads it to a random path; returns the storage path.
// Also uploads a small copy next to it (`<name>-thumb.webp`, 640 px, ~50 KB) that the feed shows,
// so scrolling on a slow network doesn't pull full-size photos. The API derives its URL from the path.
// The folder is random, NOT the user id, so the public photo URL can't reveal who posted an
// anonymous issue. onStage('compressing' | 'uploading') reports the real stage for the UI.
export async function uploadIssuePhoto(file, onStage = () => {}) {
  onStage('compressing')
  const blob = await compressImage(file)
  const thumb = await compressImage(file, { max: 640, quality: 0.7 })
  onStage('uploading')
  const path = `${crypto.randomUUID()}/${crypto.randomUUID()}.webp`
  const bucket = supabase.storage.from('issue-photos')
  const results = await Promise.all([
    bucket.upload(path, blob, { contentType: 'image/webp' }),
    bucket.upload(path.replace(/\.webp$/, '-thumb.webp'), thumb, { contentType: 'image/webp' }),
  ])
  if (results.some((r) => r.error)) throw new Error("The photo didn't upload. Check your connection, or post without it.")
  return path
}
