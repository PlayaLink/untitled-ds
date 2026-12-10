import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Icon, createIcon } from '../../icon'
import { Select, type SelectOption } from '../select'

const SunIcon = createIcon('sun')
const themeOptions: SelectOption[] = [
  { id: 'light', label: 'Light mode', iconTrailing: SunIcon },
  { id: 'dark', label: 'Dark mode', iconTrailing: <Icon name="moon" /> },
]

beforeEach(() => {
  // React Aria uses CSS.escape to locate options; JSDOM omits this browser API.
  vi.stubGlobal('CSS', {
    ...globalThis.CSS,
    escape: (value: string) => String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&'),
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Select option icons', () => {
  it.each(['sm', 'md'] as const)(
    'places trailing icons after labels in the %s menu and selected value',
    async (size) => {
      const onSelectionChange = vi.fn()
      render(
        <Select
          label="Appearance"
          size={size}
          options={themeOptions}
          defaultSelectedKey="light"
          onSelectionChange={onSelectionChange}
        />,
      )
      const trigger = screen.getByRole('button', { name: /Appearance/ })
      const selectedLabel = screen.getByText('Light mode', {
        selector: 'span.truncate',
      })
      const selectedSun = trigger.querySelector('svg[data-icon="sun"]')
      expect(selectedSun).not.toBeNull()
      expect(selectedLabel.nextElementSibling).toBe(selectedSun)
      expect(selectedSun?.getAttribute('aria-hidden')).toBe('true')

      fireEvent.click(trigger)
      const light = await screen.findByRole('option', { name: 'Light mode' })
      const dark = screen.getByRole('option', { name: 'Dark mode' })
      expect(light.querySelector('span.truncate')?.nextElementSibling).toBe(
        light.querySelector('svg[data-icon="sun"]'),
      )
      expect(dark.querySelector('span.truncate')?.nextElementSibling).toBe(
        dark.querySelector('svg[data-icon="moon"]'),
      )
      expect(dark.querySelector('svg[data-icon="moon"]')).not.toBeNull()
      fireEvent.click(dark)
      expect(onSelectionChange).toHaveBeenCalledWith('dark')
      expect(
        screen.getByText('Dark mode', { selector: 'span.truncate' })
          .nextElementSibling,
      ).toBe(trigger.querySelector('svg[data-icon="moon"]'))
    },
  )

  it('preserves leading icons for existing callers', async () => {
    const options: SelectOption[] = [
      { id: 'light', label: 'Light mode', iconLeading: SunIcon },
    ]
    render(<Select label="Mode" options={options} defaultSelectedKey="light" />)
    const trigger = screen.getByRole('button', { name: /Mode/ })
    expect(
      screen.getByText('Light mode', { selector: 'span.truncate' })
        .previousElementSibling,
    ).toBe(trigger.querySelector('svg[data-icon="sun"]'))
    fireEvent.click(trigger)
    const option = await screen.findByRole('option', { name: 'Light mode' })
    expect(option.querySelector('span.truncate')?.previousElementSibling).toBe(
      option.querySelector('svg[data-icon="sun"]'),
    )
  })
})
