import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Icon, createIcon, iconNames } from '../Icon'

afterEach(cleanup)

describe('theme icons', () => {
  it('exports sun alongside moon in the shared registry', () => {
    expect(iconNames).toContain('sun')
    expect(iconNames).toContain('moon')
  })

  it.each(['sun', 'moon'] as const)(
    'renders the %s as an outline icon',
    (name) => {
      const { container } = render(<Icon name={name} size="md" />)
      const icon = container.querySelector('svg')
      expect(icon?.getAttribute('data-icon')).toBe(name)
      expect(icon?.getAttribute('data-prefix')).toBe('far')
      expect(icon?.getAttribute('aria-hidden')).toBe('true')
      expect(icon?.classList.contains('size-4')).toBe(true)
    },
  )

  it('supports the sun in select and button icon slots', () => {
    const Sun = createIcon('sun')
    const { container } = render(<Sun className="text-tertiary" />)
    const icon = container.querySelector('svg')
    expect(icon?.getAttribute('data-icon')).toBe('sun')
    expect(icon?.classList.contains('text-tertiary')).toBe(true)
  })
})
