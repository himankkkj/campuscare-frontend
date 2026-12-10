import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { PhotoTray } from './PhotoTray'

const file = new File(['x'.repeat(2048)], 'tap.jpg', { type: 'image/jpeg' })

function drop(target, files) {
  const event = createEvent.drop(target)
  Object.defineProperty(event, 'dataTransfer', { value: { files } })
  fireEvent(target, event)
}

describe('PhotoTray', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  test('browsing picks a photo', async () => {
    const onPick = vi.fn()
    render(<PhotoTray photo={null} onPick={onPick} onRetry={vi.fn()} onRemove={vi.fn()} />)
    await userEvent.upload(screen.getByLabelText('Photo'), file)
    expect(onPick).toHaveBeenCalledWith(file)
  })

  test('dragging over shows "Let go", and dropping picks the photo', () => {
    const onPick = vi.fn()
    render(<PhotoTray photo={null} onPick={onPick} onRetry={vi.fn()} onRemove={vi.fn()} />)
    const zone = screen.getByText(/Drop a photo here/).closest('label')
    fireEvent.dragEnter(zone)
    expect(screen.getByText('Let go to add it')).toBeInTheDocument()
    drop(zone, [file])
    expect(onPick).toHaveBeenCalledWith(file)
    expect(screen.queryByText('Let go to add it')).not.toBeInTheDocument()
  })

  test.each([
    ['compressing', 'Shrinking photo…'],
    ['uploading', 'Uploading…'],
    ['done', 'Uploaded'],
    ['error', 'Upload failed. Check your connection.'],
  ])('shows the real stage: %s', (status, text) => {
    render(<PhotoTray photo={{ file, status }} onPick={vi.fn()} onRetry={vi.fn()} onRemove={vi.fn()} />)
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByText(/Drop a photo here/)).not.toBeInTheDocument() // one photo at a time
  })

  test('Retry appears only after a failure; Remove is always there', async () => {
    const onRetry = vi.fn()
    const onRemove = vi.fn()
    const { rerender } = render(<PhotoTray photo={{ file, status: 'uploading' }} onPick={vi.fn()} onRetry={onRetry} onRemove={onRemove} />)
    expect(screen.queryByRole('button', { name: 'Retry uploading tap.jpg' })).not.toBeInTheDocument()
    rerender(<PhotoTray photo={{ file, status: 'error' }} onPick={vi.fn()} onRetry={onRetry} onRemove={onRemove} />)
    await userEvent.click(screen.getByRole('button', { name: 'Retry uploading tap.jpg' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove tap.jpg' }))
    expect(onRetry).toHaveBeenCalled()
    expect(onRemove).toHaveBeenCalled()
  })
})
