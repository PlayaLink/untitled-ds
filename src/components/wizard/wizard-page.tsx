'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from '../button'
import { cx } from '@/utils/cx'
import { Wizard, useWizard, type WizardStep } from './wizard'

export interface WizardPageStep extends WizardStep {
  content: ReactNode
  contentWidth?: 'narrow' | 'wide'
}

export interface WizardPageProps {
  title: string
  description?: string
  steps: WizardPageStep[]
  /** Controlled zero-based index. Keep within the nonempty steps array. */
  step: number
  onStepChange: (step: number) => void
  /** Overrides default next navigation. The app validates and advances itself. */
  onNext?: () => void
  onComplete: () => void
  /** App owns discard confirmation and routing. */
  onCancel: () => void
  isPending?: boolean
  isNextDisabled?: boolean
  error?: ReactNode
  nextLabel?: string
  completeLabel?: string
  cancelLabel?: string
  backLabel?: string
  pendingLabel?: string
  progressLabel?: string
  className?: string
}

/** Full-page composition of Wizard. Inactive children unmount; own values above it. */
export function WizardPage(props: WizardPageProps) {
  return <Wizard step={props.step} onStepChange={props.onStepChange} className={cx('min-h-dvh min-w-0 bg-primary text-primary', props.className)}>
    <PageLayout {...props} />
  </Wizard>
}

function PageLayout({ title, description, steps, onNext, onComplete, onCancel,
  isPending = false, isNextDisabled = false, error, nextLabel = 'Next',
  completeLabel = 'Complete', cancelLabel = 'Cancel', backLabel = 'Back',
  pendingLabel = 'Please wait…', progressLabel = 'Wizard progress',
}: WizardPageProps) {
  const { currentStepIndex, isFirstStep, isLastStep, goNext, goBack } = useWizard()
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const errorSummary = useRef<HTMLDivElement>(null)
  const previousStep = useRef(currentStepIndex)
  useEffect(() => {
    if (previousStep.current !== currentStepIndex) heading.current?.focus()
    previousStep.current = currentStepIndex
  }, [currentStepIndex])
  useEffect(() => {
    if (error) errorSummary.current?.focus()
  }, [error])
  const active = steps[currentStepIndex]

  return <>
    <header className="border-b border-secondary px-4 py-5 sm:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-display-xs font-semibold">{title}</h1>
          {description && <p className="mt-1 text-md text-tertiary">{description}</p>}
        </div>
        <Button type="button" color="secondary" onPress={onCancel} isDisabled={isPending}>{cancelLabel}</Button>
      </div>
    </header>
    <nav aria-label={progressLabel} className="overflow-x-auto border-b border-secondary px-4 py-5 sm:px-8">
      <Wizard.Progress showNumbers showTitles className="mx-auto w-max min-w-full" />
    </nav>
    <Wizard.Content className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8">
      <section aria-labelledby={`${id}-step`} aria-busy={isPending} className={cx('mx-auto min-w-0', active?.contentWidth !== 'wide' && 'max-w-2xl')}>
        <p role="status" className="mb-2 text-sm text-tertiary">Step {currentStepIndex + 1} of {steps.length}: {active?.title}</p>
        <h2 id={`${id}-step`} ref={heading} tabIndex={-1} className="mb-2 text-xl font-semibold outline-none focus-visible:shadow-focus-ring">{active?.title}</h2>
        {active?.description && <p className="mb-6 text-md text-tertiary">{active.description}</p>}
        {error && <div id={`${id}-error`} role="alert" tabIndex={-1} ref={errorSummary} className="my-4 rounded-lg border border-error-subtle bg-error-primary p-4 text-error-primary">{error}</div>}
        <fieldset disabled={isPending} className="m-0 min-w-0 border-0 p-0" aria-label={active?.title}>
          {steps.map((item, index) => <Wizard.Step key={item.id} id={item.id} title={item.title} description={item.description} index={index}>{item.content}</Wizard.Step>)}
        </fieldset>
      </section>
    </Wizard.Content>
    {isPending && <p role="status" aria-label="Pending" className="px-4 text-center text-sm text-tertiary">{pendingLabel}</p>}
    <Wizard.Footer className="border-t border-secondary px-4 py-5 sm:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {!isFirstStep && <Button type="button" color="secondary" onPress={goBack} isDisabled={isPending}>{backLabel}</Button>}
        <Button type="button" className="sm:ml-auto" onPress={isLastStep ? onComplete : (onNext ?? goNext)} isDisabled={isPending || isNextDisabled} aria-describedby={error ? `${id}-error` : undefined}>
          {isPending ? pendingLabel : isLastStep ? completeLabel : nextLabel}
        </Button>
      </div>
    </Wizard.Footer>
  </>
}
