/** @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { Editor } from '../../src/components/Editor'

afterEach(cleanup)

it('renders a required-field error before submitting a validated value', async () => {
  const submit = vi.fn()
  const user = userEvent.setup()
  render(<Editor fields={[{ name: 'email', label: 'Work email', type: 'email' }]} submit={submit} />)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Enter or select work email.')).toBeVisible()
  expect(submit).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText('Work email'), 'person@example.test')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(submit).toHaveBeenCalledWith({ email: 'person@example.test' })
})
