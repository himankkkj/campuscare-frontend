import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)
// Each test starts with no remembered pages. Imported here, not at the top, so it is the copy that
// sees the test file's mocked api (a top-level import would load the real one first).
afterEach(async () => (await import('@/lib/use-api')).clearApiCache())

// jsdom lacks these browser APIs; motion (Ollie's animations) needs them.
window.matchMedia ??= (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
})
window.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Finish animations instantly in tests (exits would otherwise never complete in jsdom).
import { MotionGlobalConfig } from 'motion/react'
MotionGlobalConfig.skipAnimations = true

// jsdom has no Web Animations API; Base UI dialogs ask for running animations when they close.
Element.prototype.getAnimations ??= () => []
