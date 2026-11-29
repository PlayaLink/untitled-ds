import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import type { ColumnDef } from '@tanstack/react-table'
import { WizardPage } from './wizard-page'
import { Input } from '../input'
import { Checkbox } from '../checkbox'
import { DataTable } from '../data-table'

const meta: Meta<typeof WizardPage> = {
  title: 'Application/Wizard Page',
  component: WizardPage,
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof WizardPage>
const projects = Array.from({ length: 24 }, (_, i) => ({ id: String(i + 1), name: `Project ${i + 1}`, owner: 'Design team', description: 'A cross-functional project with a longer description to demonstrate wide content.' }))
type Project = typeof projects[number]

function Example({ initialStep = 0, pending = false, initialError, long = false }: { initialStep?: number; pending?: boolean; initialError?: string; long?: boolean }) {
  const [step, setStep] = useState(initialStep)
  // Values live above the steps: inactive step children unmount.
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState(initialError)
  const [isPending, setPending] = useState(pending)
  const [attempt, setAttempt] = useState(0)
  const columns: ColumnDef<Project>[] = [
    { id: 'select', header: 'Select', size: 80, cell: ({ row }) => <Checkbox aria-label={`Select ${row.original.name}`} isSelected={selected.includes(row.original.id)} onChange={checked => setSelected(prev => checked ? [...prev, row.original.id] : prev.filter(id => id !== row.original.id))} /> },
    { accessorKey: 'name', header: 'Project', size: 200 },
    { accessorKey: 'owner', header: 'Owner', size: 200 },
    { accessorKey: 'description', header: 'Description', size: 560 },
  ]
  return <WizardPage title="Create workspace" description="Choose details, select projects, and review before saving."
    step={step} onStepChange={next => { setError(undefined); setStep(next) }}
    onCancel={() => { if (window.confirm('Discard this unsaved workspace?')) { setStep(0); setName(''); setSelected([]); setError(undefined) } }}
    onNext={() => {
      if (step === 0 && !name.trim()) { setError('Enter a workspace name before continuing.'); return }
      if (step === 1 && !selected.length) { setError('Select at least one project.'); return }
      setError(undefined); setStep(step + 1)
    }}
    onComplete={() => {
      setPending(true); setError(undefined)
      window.setTimeout(() => {
        setPending(false); setAttempt(attempt + 1)
        setError(attempt === 0 ? 'Could not save. Your answers are retained. Try again, or go Back to edit.' : undefined)
        if (attempt > 0) window.alert('Workspace saved (demonstration only).')
      }, 1500)
    }}
    isPending={isPending} error={error} completeLabel="Create workspace"
    steps={[
      { id: 'details', title: 'Workspace details', description: 'A narrow form. Values are owned by the application.', content: <Input label="Workspace name" value={name} onChange={setName} isRequired isInvalid={!!error} hint="Required before continuing." /> },
      { id: 'projects', title: 'Select projects', contentWidth: 'wide', description: 'A wide table. Selection survives Back/Next because it is application-owned.', content: <div className="min-w-0 overflow-x-auto"><div className="min-w-[1040px]"><DataTable data={projects} columns={columns} getRowId={row => row.id} maxHeight={long ? undefined : 400} /></div></div> },
      { id: 'review', title: 'Review', content: <div className="space-y-4"><p>Workspace: {name || '(not entered)'}</p><p>Selected projects: {selected.length}</p><p>The first save simulates a recoverable failure. The second succeeds. No data is persisted by this example.</p>{long && Array.from({ length: 30 }, (_, i) => <p key={i}>Review section {i + 1}: Long content stays above the normal-flow navigation footer.</p>)}</div> },
    ]}
  />
}

export const NarrowForm: Story = { render: () => <Example /> }
export const WideSelectableTable: Story = { render: () => <Example initialStep={1} /> }
export const LongContent: Story = { render: () => <Example initialStep={2} long /> }
export const SmallViewport: Story = { parameters: { viewport: { defaultViewport: 'mobile1' } }, render: () => <Example initialStep={1} /> }
export const Pending: Story = { render: () => <Example initialStep={2} pending /> }
export const RecoverableError: Story = { render: () => <Example initialStep={2} initialError="Could not save. Go Back or retry without losing your answers." /> }
export const ValidationHandoff: Story = { render: () => <Example initialError="Enter a workspace name before continuing." /> }
