import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Wizard, WizardModal, WizardPage } from '../index'

afterEach(cleanup)

const steps = [
  { id: 'details', title: 'Details', content: <label>Name<input /></label> },
  { id: 'review', title: 'Review', content: <p>Ready to save</p>, contentWidth: 'wide' as const },
]

test.each([false, true])('first step omits Back, including while pending (%s)', (isPending) => {
  render(<WizardPage title="New project" steps={steps} step={0} onStepChange={() => {}} onCancel={() => {}} onComplete={() => {}} isPending={isPending} />)
  expect(screen.queryByRole('button', { name: 'Back', hidden: true })).toBeNull()
  const next = screen.getByRole('button', { name: isPending ? 'Please wait…' : 'Next' })
  expect(next.classList.contains('sm:ml-auto')).toBe(true)
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
})

test('single-step wizard omits Back and keeps completion available', () => {
  const complete = vi.fn()
  render(<WizardPage title="New project" steps={[steps[0]]} step={0} onStepChange={() => {}} onCancel={() => {}} onComplete={complete} />)
  expect(screen.queryByRole('button', { name: 'Back', hidden: true })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Complete' }))
  expect(complete).toHaveBeenCalledOnce()
})

test('controlled navigation announces progress and focuses the new heading', () => {
  function Example() {
    const [step, setStep] = useState(0)
    return <WizardPage title="New project" steps={steps} step={step} onStepChange={setStep} onCancel={() => {}} onComplete={() => {}} />
  }
  render(<Example />)
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByRole('heading', { name: 'Review' })).toBe(document.activeElement)
  expect(screen.getByText('Step 2 of 2: Review')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Complete' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByRole('textbox')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Back', hidden: true })).toBeNull()
})

test('validation handoff retains app-owned values while steps unmount', () => {
  function Example() {
    const [step, setStep] = useState(0)
    const [name, setName] = useState('')
    const [error, setError] = useState<string>()
    return <WizardPage title="New project" step={step} onStepChange={setStep} onCancel={() => {}} onComplete={() => {}}
      error={error} onNext={() => { if (!name) setError('Enter a name'); else { setError(undefined); setStep(1) } }}
      steps={[{ id: 'details', title: 'Details', content: <label>Name<input value={name} onChange={e => setName(e.target.value)} /></label> }, steps[1]]} />
  }
  render(<Example />)
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByRole('alert')).toBe(document.activeElement)
  expect(screen.getByText('Step 1 of 2: Details')).toBeTruthy()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'My project' } })
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.queryByRole('textbox')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('My project')
})

test('pending announces work, blocks duplicate actions and permits recovery on the same step', () => {
  const complete = vi.fn()
  const cancel = vi.fn()
  const navigate = vi.fn()
  const props = { title: 'New project', step: 1, steps, onStepChange: navigate, onCancel: cancel, onComplete: complete }
  const { rerender } = render(<WizardPage {...props} isPending />)
  expect(screen.getByRole('status', { name: 'Pending' }).textContent).toBe('Please wait…')
  for (const name of ['Cancel', 'Back', 'Please wait…']) fireEvent.click(screen.getByRole('button', { name }))
  expect(complete).not.toHaveBeenCalled()
  expect(cancel).not.toHaveBeenCalled()
  expect(navigate).not.toHaveBeenCalled()
  rerender(<WizardPage {...props} error="Save failed. Retry." />)
  expect(screen.getByRole('heading', { name: 'Review' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Complete' }))
  expect(complete).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(navigate).toHaveBeenCalledWith(0)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(cancel).toHaveBeenCalledOnce()
})

test('keyboard activation requests navigation without bypassing application control', () => {
  const navigate = vi.fn()
  render(<WizardPage title="New project" step={0} steps={steps} onStepChange={navigate} onCancel={() => {}} onComplete={() => {}} />)
  const next = screen.getByRole('button', { name: 'Next' })
  next.focus()
  fireEvent.keyDown(next, { key: 'Enter', code: 'Enter', charCode: 13 })
  fireEvent.keyUp(next, { key: 'Enter', code: 'Enter', charCode: 13 })
  expect(navigate).toHaveBeenCalledWith(1)
  expect(screen.getByRole('textbox')).toBeTruthy() // owner has not accepted request
  expect(screen.getByRole('listitem', { name: 'Step 1: Details' }).getAttribute('aria-current')).toBe('step')
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.keyDown(next, { key: 'Escape' })
  expect(screen.getByRole('textbox')).toBeTruthy()
})

test('forward gating does not disable Back or application-owned cancellation', () => {
  const navigate = vi.fn()
  const cancel = vi.fn()
  const complete = vi.fn()
  render(<WizardPage title="New project" step={1} steps={steps} onStepChange={navigate} onCancel={cancel} onComplete={complete} isNextDisabled />)
  fireEvent.click(screen.getByRole('button', { name: 'Complete' }))
  expect(complete).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(navigate).toHaveBeenCalledWith(0)
  expect(cancel).toHaveBeenCalledOnce()
})


test('existing nonmodal and modal wizard consumers still navigate with their original APIs', () => {
  const { unmount } = render(<Wizard>
    <Wizard.Step id="first" title="First" index={0}>Original first</Wizard.Step>
    <Wizard.Step id="second" title="Second" index={1}>Original second</Wizard.Step>
    <Wizard.NextButton /><Wizard.BackButton />
  </Wizard>)
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByText('Original second')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByText('Original first')).toBeTruthy()
  unmount()
  render(<WizardModal isOpen title="Original modal" onClose={() => {}}>
    <WizardModal.Step id="first" title="First" index={0}>Modal first</WizardModal.Step>
    <WizardModal.Step id="second" title="Second" index={1}>Modal second</WizardModal.Step>
    <WizardModal.NextButton /><WizardModal.BackButton />
  </WizardModal>)
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByText('Modal second')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByText('Modal first')).toBeTruthy()
})
