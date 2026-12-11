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

  test('shrinks, then uploads into the user’s own folder as WebP, reporting each stage', async () => {
    const stages = []
    const path = await uploadIssuePhoto(new File(['big'], 'tap.jpg'), 'user-1', (s) => stages.push(s))
    expect(stages).toEqual(['compressing', 'uploading'])
    expect(path).toMatch(/^user-1\/[0-9a-f-]{36}\.webp$/)
    expect(supabase.storage.from).toHaveBeenCalledWith('issue-photos')
    expect(upload()).toHaveBeenCalledWith(path, expect.any(Blob), { contentType: 'image/webp' })
  })

  test('also uploads a small copy for the feed next to the full photo', async () => {
    const path = await uploadIssuePhoto(new File(['big'], 'tap.jpg'), 'user-1')
    expect(compressImage).toHaveBeenCalledWith(expect.any(File), { max: 640, quality: 0.7 })
    expect(upload()).toHaveBeenCalledWith(path.replace('.webp', '-thumb.webp'), expect.any(Blob), { contentType: 'image/webp' })
  })

  test('if the small copy fails the upload fails too (the feed would show a broken image)', async () => {
    upload().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: 'timeout' } })
    await expect(uploadIssuePhoto(new File(['x'], 'a.jpg'), 'user-1')).rejects.toThrow("The photo didn't upload")
  })

  test('every upload gets a unique file name', async () => {
    const a = await uploadIssuePhoto(new File(['x'], 'a.jpg'), 'user-1')
    const b = await uploadIssuePhoto(new File(['x'], 'a.jpg'), 'user-1')
    expect(a).not.toBe(b)
  })

  test('a storage error becomes a plain message', async () => {
    upload().mockResolvedValue({ error: { message: 'new row violates row-level security policy' } })
    await expect(uploadIssuePhoto(new File(['x'], 'a.jpg'), 'user-1')).rejects.toThrow("The photo didn't upload")
  })
})
