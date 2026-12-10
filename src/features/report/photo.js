import { compressImage } from '@/lib/image'
import { supabase } from '@/lib/supabase'

// Compresses the photo and uploads it into the reporter's own folder; returns the storage path.
export async function uploadIssuePhoto(file, userId) {
  const blob = await compressImage(file)
  const path = `${userId}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from('issue-photos').upload(path, blob, { contentType: 'image/webp' })
  if (error) throw new Error("The photo didn't upload. Check your connection, or post without it.")
  return path
}
