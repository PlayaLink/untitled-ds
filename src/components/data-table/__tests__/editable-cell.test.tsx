import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EditableCell } from '../editable-cell'
import { createColumn } from '../column-helpers'
import { DataTable } from '../data-table'

afterEach(cleanup)

function start() {
  fireEvent.click(screen.getByRole('button', { name: 'Edit quantity: 12' }))
  return screen.getByRole('textbox', { name: 'quantity' }) as HTMLInputElement
}

it('bounds both edit targets to their body cells without toggling row details', () => {
  const toggle = vi.fn()
  render(
    <DataTable
      data={[{ id: 'a' }]}
      getRowId={row => row.id}
      rowExpansion={{
        expandedRowId: null, onExpandedRowChange: toggle,
        getLabel: () => 'Details', renderDetails: () => null,
      }}
      columns={[
        createColumn<{ id: string }>({
          id: 'qty', header: 'Quantity',
          accessor: () => <EditableCell label="quantity" value="12" onSave={vi.fn()} />,
        }),
        createColumn<{ id: string }>({
          id: 'color', header: 'Color',
          accessor: () => <EditableCell label="color" value="a" onSave={vi.fn()}
            options={[{ id: 'a', label: 'Oak' }]} />,
        }),
      ]}
    />
  )
  const trigger = screen.getByRole('button', { name: 'Edit quantity: 12' })
  const select = screen.getByRole('combobox', { name: 'Edit color' })
  for (const control of [trigger, select]) {
    const cell = control.closest('[role="cell"]')!
    expect(cell.classList.contains('ds-body-cell')).toBe(true)
    expect(cell.classList.contains('relative')).toBe(true)
    expect(control.closest('[data-cell-editor]')?.classList.contains('[.ds-body-cell_&]:static')).toBe(true)
  }
  expect(trigger.classList.contains('[.ds-body-cell_&]:enabled:after:inset-0')).toBe(true)
  expect(select.classList.contains('inset-0')).toBe(true)
  fireEvent.click(select)
  start()
  expect(toggle).not.toHaveBeenCalled()
})

it('selects the value, survives rebuilt columns and cancels without saving', () => {
  const onSave = vi.fn()
  const table = () => (
    <DataTable
      data={[{ id: 'a' }]}
      getRowId={(row) => row.id}
      rowExpansion={{
        expandedRowId: null,
        onExpandedRowChange: vi.fn(),
        getLabel: () => 'Details',
        renderDetails: () => null,
      }}
      columns={[
        createColumn<{ id: string }>({
          id: 'qty',
          header: 'Quantity',
          accessor: () => <EditableCell label="quantity" value="12" onSave={onSave} />,
        }),
      ]}
    />
  )
  const { rerender } = render(table())
  const input = start()
  expect(document.activeElement).toBe(input)
  expect([input.selectionStart, input.selectionEnd]).toEqual([0, 2])
  fireEvent.change(input, { target: { value: '43' } })
  rerender(table())
  expect(screen.getByDisplayValue('43')).toBe(input)
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit quantity: 12' }))
  expect(onSave).not.toHaveBeenCalled()
})

it('validates before saving and commits on blur without stealing focus', () => {
  const onSave = vi.fn()
  render(
    <>
      <EditableCell
        label="quantity"
        value="12"
        onSave={onSave}
        validate={(value) => (!value ? 'Required' : undefined)}
      />
      <button>Next</button>
    </>,
  )
  const input = start()
  fireEvent.change(input, { target: { value: '' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByRole('alert').textContent).toBe('Required')
  expect(onSave).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: '2' } })
  const next = screen.getByText('Next')
  act(() => next.focus())
  expect(onSave).toHaveBeenCalledWith('2')
  expect(document.activeElement).toBe(next)
})

it('prevents duplicate saves and lets users retry a rejected edit', async () => {
  const onSave = vi.fn().mockRejectedValueOnce(new Error('Try again')).mockResolvedValue(undefined)
  render(<EditableCell label="quantity" value="12" onSave={onSave} />)
  const input = start()
  fireEvent.change(input, { target: { value: '24' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(screen.getByRole('status').textContent).toBe('Saving')
  fireEvent.keyDown(input, { key: 'Enter' })
  expect((await screen.findByRole('alert')).textContent).toBe('Try again')
  expect(onSave).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(input, { key: 'Enter' })
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button')))
  expect(onSave).toHaveBeenCalledTimes(2)
})

it('saves option ids rather than labels and preserves the original selection on failure', async () => {
  const onSave = vi.fn().mockRejectedValue(new Error('Not allowed'))
  render(
    <EditableCell
      label="color"
      value="a"
      options={[
        { id: 'a', label: 'Oak' },
        { id: 'b', label: 'Black' },
      ]}
      onSave={onSave}
    />,
  )
  const select = screen.getByRole('combobox', { name: 'Edit color' }) as HTMLSelectElement
  fireEvent.change(select, { target: { value: 'b' } })
  expect(onSave).toHaveBeenCalledWith('b')
  expect((await screen.findByRole('alert')).textContent).toBe('Not allowed')
  expect(select.value).toBe('a')
})
