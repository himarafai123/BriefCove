import { ChevronDown } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="field">
      {label}
      <input required maxLength={90} {...props} />
    </label>
  )
}
export function Note({
  label,
  name,
  initial,
  required = false,
}: {
  label: string
  name: string
  initial?: string
  required?: boolean
}) {
  return (
    <label className="field">
      {label}
      <textarea rows={3} name={name} maxLength={1500} defaultValue={initial} required={required} />
    </label>
  )
}
export function Select({
  label,
  name,
  initial,
  options,
  disabled = false,
  onChange,
}: {
  label: string
  name: string
  initial?: string
  options: readonly (string | { id: string; name: string })[]
  disabled?: boolean
  onChange?: (v: string) => void
}) {
  return (
    <label className="field">
      {label}
      <span className="select">
        <select
          aria-label={label}
          name={name}
          required
          disabled={disabled}
          defaultValue={initial}
          onChange={(e) => onChange?.(e.target.value)}
        >
          {options.map((opt) =>
            typeof opt === 'string' ? (
              <option key={opt}>{opt}</option>
            ) : (
              <option key={opt.id} value={opt.id}>
                {opt.name}
              </option>
            ),
          )}
        </select>
        <ChevronDown size={16} />
      </span>
      {disabled && <input type="hidden" name={name} value={initial} />}
    </label>
  )
}
export function MoneyField({
  name,
  label,
  amount,
  min = 0.01,
}: {
  name: string
  label: string
  amount?: number
  min?: number
}) {
  return (
    <Field
      label={label}
      name={name}
      type="number"
      min={min}
      max={20000000}
      step="0.01"
      defaultValue={amount === undefined ? '' : amount / 100}
    />
  )
}
export function Password({
  label = 'Password',
  name = 'password',
  current = false,
}: {
  label?: string
  name?: string
  current?: boolean
}) {
  return (
    <Field
      name={name}
      label={label}
      type="password"
      minLength={15}
      maxLength={128}
      autoComplete={current ? 'current-password' : 'new-password'}
      placeholder={current ? 'Enter your password' : 'At least 15 characters'}
    />
  )
}
