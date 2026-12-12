import { beforeEach, describe, expect, test, vi } from 'vitest'
import { compressImage } from '@/lib/image'
import { supabase } from '@/lib/supabase'
import { uploadIssuePhoto } from './photo'

vi.mock('@/lib/image', () => ({ compressImage: vi.fn() }))
vi.mock('@/lib/supabase', () => {
  const upload = vi.fn()
  return { supabase: { storage: { from: vi.fn(() => ({ upload })) } } }
})

const upload = () => supabase.storage.from().upload

describe('uploadIssuePhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    compressImage.mockResolvedValue(new Blob(['small'], { type: 'image/webp' }))
    upload().mockResolvedValue({ error: null })
  })

  test('shrinks, then uploads to a random path as WebP, reporting each stage', async () => {
    const stages = []
    const path = await uploadIssuePhoto(new File(['big'], 'tap.jpg'), (s) => stages.push(s))
    expect(stages).toEqual(['compressing', 'uploading'])
    // Random folder, not the user id, so the public URL can't reveal who posted an anonymous issue.
    expect(path).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/)
    expect(supabase.storage.from).toHaveBeenCalledWith('issue-photos')
    expect(upload()).toHaveBeenCalledWith(path, expect.any(Blob), { contentType: 'image/webp' })
  })

  test('also uploads a small copy for the feed next to the full photo', async () => {
    const path = await uploadIssuePhoto(new File(['big'], 'tap.jpg'))
    expect(compressImage).toHaveBeenCalledWith(expect.any(File), { max: 640, quality: 0.7 })
    expect(upload()).toHaveBeenCalledWith(path.replace('.webp', '-thumb.webp'), expect.any(Blob), { contentType: 'image/webp' })
  })

  test('if the small copy fails the upload fails too (the feed would show a broken image)', async () => {
    upload().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: 'timeout' } })
    await expect(uploadIssuePhoto(new File(['x'], 'a.jpg'))).rejects.toThrow("The photo didn't upload")
  })

  test('every upload gets a unique path', async () => {
    const a = await uploadIssuePhoto(new File(['x'], 'a.jpg'))
    const b = await uploadIssuePhoto(new File(['x'], 'a.jpg'))
    expect(a).not.toBe(b)
  })

  test('a storage error becomes a plain message', async () => {
    upload().mockResolvedValue({ error: { message: 'new row violates row-level security policy' } })
    await expect(uploadIssuePhoto(new File(['x'], 'a.jpg'))).rejects.toThrow("The photo didn't upload")
  })
})
