import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { compressImage } from './image'

// jsdom has no image decoding or canvas drawing, so stand in for both and check our maths.
let canvas
beforeEach(() => {
  canvas = { width: 0, height: 0, getContext: () => ({ drawImage: vi.fn() }), toBlob: vi.fn((cb, type) => cb(new Blob(['x'], { type }))) }
  vi.spyOn(document, 'createElement').mockImplementation((tag) => (tag === 'canvas' ? canvas : document.createElementNS('http://www.w3.org/1999/xhtml', tag)))
})
afterEach(() => vi.restoreAllMocks())

const bitmap = (width, height) => {
  globalThis.createImageBitmap = vi.fn().mockResolvedValue({ width, height, close: vi.fn() })
}

describe('compressImage', () => {
  test('a large landscape phone photo is scaled so its longest side is 1600px', async () => {
    bitmap(4000, 3000)
    const blob = await compressImage(new File(['x'], 'a.jpg'))
    expect([canvas.width, canvas.height]).toEqual([1600, 1200])
    expect(blob.type).toBe('image/webp')
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.8)
  })

  test('portrait photos scale by height', async () => {
    bitmap(3000, 4000)
    await compressImage(new File(['x'], 'a.jpg'))
    expect([canvas.width, canvas.height]).toEqual([1200, 1600])
  })

  test('small photos are never enlarged', async () => {
    bitmap(800, 600)
    await compressImage(new File(['x'], 'a.jpg'))
    expect([canvas.width, canvas.height]).toEqual([800, 600])
  })

  test('fails clearly if the browser cannot encode the photo', async () => {
    bitmap(800, 600)
    canvas.toBlob = (cb) => cb(null)
    await expect(compressImage(new File(['x'], 'a.jpg'))).rejects.toThrow('could not be processed')
  })
})
