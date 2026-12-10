import { expect, test } from 'vitest'
import { avatarColor, avatarFace } from './dither-avatar'

test('a name always draws the same mirrored face and colour; different names differ', () => {
  const face = avatarFace('01fe25bcs385')
  expect(avatarFace('01fe25bcs385')).toEqual(face)
  expect(avatarColor('01fe25bcs385')).toBe(avatarColor('01fe25bcs385'))
  for (const row of face) expect(row).toEqual([...row].reverse())
  expect(face.filter((row) => row[2] > 0).length).toBeGreaterThanOrEqual(2) // a spine
  const faces = new Set(['Asha', 'Rahul', 'Admin', '01fe25bcs001', '01fe25bcs002', '01fe25bcs003'].map((n) => JSON.stringify(avatarFace(n))))
  expect(faces.size).toBe(6)
})
