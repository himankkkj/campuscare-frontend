import { screen } from '@testing-library/react'

// Choose an option in a styled (coss / Base UI) Select: open it, then click the option by its text.
// The stand-in for user.selectOptions, which only works on the browser's native <select>.
export async function pick(user, trigger, option) {
  await user.click(trigger)
  await user.click(await screen.findByRole('option', { name: option }))
}
