'use client'

/**
 * Button Utility component
 * @docs https://www.untitledui.com/components/button
 */

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, DetailedHTMLProps, FC, ReactNode } from 'react'
import { isValidElement } from 'react'
import type { Placement } from 'react-aria'
import type { ButtonProps as AriaButtonProps } from 'react-aria-components'
import { Button as AriaButton, Link as AriaLink } from 'react-aria-components'
import { Tooltip } from '@/components/tooltip'
import { cx, sortCx } from '@/utils/cx'
import { isReactComponent } from '@/utils/is-react-component'

// =============================================================================
// Styles
// =============================================================================

export const styles = sortCx({
  base: 'group relative inline-flex h-max cursor-pointer items-center justify-center rounded-md p-1.5 outline-none outline-focus-ring transition duration-100 ease-linear aria-expanded:outline-solid aria-expanded:outline-2 aria-expanded:outline-offset-2 data-[focus-visible]:outline-solid data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 disabled:cursor-not-allowed disabled:text-fg-disabled-subtle',
  colors: {
    secondary:
      'bg-primary text-fg-quaternary shadow-xs-skeumorphic ring-1 ring-border-primary ring-inset hover:bg-primary-hover hover:text-fg-quaternary-hover disabled:shadow-xs disabled:ring-border-disabled-subtle',
    tertiary: 'text-fg-quaternary hover:bg-primary-hover hover:text-fg-quaternary-hover',
  },
  sizes: {
    xs: '*:data-icon:size-4',
    sm: '*:data-icon:size-5',
  },
  icon: '*:data-icon:pointer-events-none *:data-icon:shrink-0 *:data-icon:text-current *:data-icon:transition-inherit-all',
})

export type ButtonUtilityColor = keyof typeof styles.colors
export type ButtonUtilitySize = keyof typeof styles.sizes

// =============================================================================
// Types
// =============================================================================

/**
 * Common props shared between button and anchor variants
 */
export interface CommonButtonUtilityProps {
  /** Disables the button and shows a disabled state */
  isDisabled?: boolean
  /** The size variant of the button */
  size?: ButtonUtilitySize
  /** The color variant of the button */
  color?: ButtonUtilityColor
  /** The icon to display in the button */
  icon?: FC<{ className?: string }> | ReactNode
  /** The tooltip to display when hovering over the button */
  tooltip?: string
  /** The placement of the tooltip */
  tooltipPlacement?: Placement
}

/**
 * Props for the button variant (non-link)
 */
export interface ButtonUtilityButtonProps
  extends CommonButtonUtilityProps,
    DetailedHTMLProps<Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'slot'>, HTMLButtonElement> {
  /** Slot name for react-aria component */
  slot?: AriaButtonProps['slot']
}

/**
 * Props for the link variant (anchor tag)
 */
interface ButtonUtilityLinkProps
  extends CommonButtonUtilityProps,
    DetailedHTMLProps<Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'color'>, HTMLAnchorElement> {}

/** Union type of button and link props */
export type ButtonUtilityProps = ButtonUtilityButtonProps | ButtonUtilityLinkProps

// =============================================================================
// Component
// =============================================================================

export const ButtonUtility = ({
  tooltip,
  className,
  isDisabled,
  icon: Icon,
  size = 'sm',
  color = 'secondary',
  tooltipPlacement = 'top',
  ...otherProps
}: ButtonUtilityProps) => {
  const href = 'href' in otherProps ? otherProps.href : undefined
  const Component = href ? AriaLink : AriaButton

  let props = {}

  if (href) {
    props = {
      ...otherProps,
      href: isDisabled ? undefined : href,
      // Since anchor elements do not support the `disabled` attribute and state,
      // we need to specify `data-rac` and `data-disabled` in order to be able
      // to use the `disabled:` selector in classes.
      ...(isDisabled ? { 'data-rac': true, 'data-disabled': true } : {}),
    }
  } else {
    props = {
      ...otherProps,
      type: otherProps.type || 'button',
      isDisabled,
    }
  }

  const content = (
    <Component
      aria-label={tooltip}
      {...props}
      className={cx(styles.base, styles.colors[color], styles.sizes[size], styles.icon, className)}
    >
      {isReactComponent(Icon) && <Icon data-icon />}
      {isValidElement(Icon) && Icon}
    </Component>
  )

  if (tooltip) {
    return (
      <Tooltip
        title={tooltip}
        placement={tooltipPlacement}
        isDisabled={isDisabled}
        offset={size === 'xs' ? 4 : 6}
        data-untitled-ds='ButtonUtility'>
        {content}
      </Tooltip>
    );
  }

  return content
}

ButtonUtility.displayName = 'ButtonUtility'
