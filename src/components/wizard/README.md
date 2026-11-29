# Full-page wizard

`WizardPage` composes the existing nonmodal `Wizard`, `Wizard.Progress`,
`Wizard.Step`, content and footer primitives. It is not a dialog: it does not trap
focus or treat Escape as cancellation. Place it in the application's page region.
Use Tab/Shift+Tab and Enter/Space on the labelled navigation controls. Progress is
informational, not clickable, so it cannot bypass validation.

```tsx
import { WizardPage } from '@playalink/untitled-ds'

function CreateProject() {
  const [step, setStep] = useState(0)
  // Own values ABOVE the steps: inactive step children UNMOUNT.
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  return <WizardPage
    title="Create project"
    step={step}
    onStepChange={(next) => { setError(undefined); setStep(next) }}
    onNext={() => {
      if (!name.trim()) { setError('Enter a project name.'); return }
      setError(undefined)
      setStep(step + 1)
    }}
    onCancel={confirmDiscardAndNavigate} // app owns unsaved-change decisions
    onComplete={async () => {
      setPending(true)
      setError(undefined)
      try { await saveProject({ name }); navigateToProject() }
      catch { setError('Could not save. Try again; your answers are retained.') }
      finally { setPending(false) }
    }}
    isPending={pending}
    error={error}
    completeLabel="Create project"
    steps={[
      { id: 'details', title: 'Details', contentWidth: 'narrow', content:
        <label>Project name<input value={name} onChange={e => setName(e.target.value)} /></label> },
      { id: 'review', title: 'Review', contentWidth: 'wide', content: <p>{name}</p> },
    ]}
  />
}
```

Imports for React hooks and application functions are omitted. See the interactive
Storybook example for a complete state-preservation and validation demo, including
a wide selectable table. Data loading, empty states, field-level validation and
request idempotency belong to the application. Use `error` for a focusable summary;
link summary messages to invalid fields when useful. The shell focuses a step's
heading on step change (not initial mount) and a newly presented error summary.

`step` and `onStepChange` are controlled, zero-based navigation. Without `onNext`,
Next requests the next index through the existing Wizard controller. Providing
`onNext` replaces that action entirely: validate, then change `step` yourself.
`onComplete` never changes or resets the current step. Catch rejected requests and
supply `error`; the shell does not interpret promises or own request state.

Back is omitted on the first step; Cancel remains the explicit exit. The forward
action stays right-aligned on larger screens, including when Back is absent.

Set `isPending` synchronously before starting an async request. It disables Back,
Next/final action, Cancel, and the content fieldset to prevent duplicate actions or
mid-request edits; there is no focus trap. `isNextDisabled` gates forward actions
without disabling recovery through Back/Cancel. Clear pending on failure to retry
on the same step. Cancel is always an explicit application callback, never a router
or an automatic data reset. Use stable, unique step IDs and a nonempty step list;
the application must keep the controlled index within that list.

Content defaults to `narrow` (40rem); `wide` uses the full 80rem page container.
Tables should provide their own horizontal overflow within that container. The
footer is in normal flow, so long content is not covered by fixed controls. The
header/footer stack on small screens and the progress region scrolls independently.
Existing `Wizard` and `WizardModal` APIs remain available unchanged.
