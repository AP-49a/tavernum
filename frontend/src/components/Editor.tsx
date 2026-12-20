import { useId, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Feedback } from './ui'

export type FormValues = Record<string, string>
export type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'date' | 'time' | 'month' | 'number' | 'textarea'
  optional?: boolean
  options?: { value: string; label: string }[]
}

function schemaFor(fields: Field[], validate?: (values: FormValues) => string | undefined) {
  return z.record(z.string(), z.string()).superRefine((values, context) => {
    for (const field of fields) {
      const value = values[field.name]?.trim()
      if (!value && !field.optional)
        context.addIssue({
          code: 'custom',
          path: [field.name],
          message: 'Enter or select ' + field.label.toLowerCase() + '.',
        })
      else if (value && field.type === 'email' && !z.email().safeParse(value).success)
        context.addIssue({ code: 'custom', path: [field.name], message: 'Enter a valid email address.' })
      else if (value && field.options && !field.options.some((option) => option.value === value))
        context.addIssue({ code: 'custom', path: [field.name], message: 'Select a listed option.' })
    }
    const message = validate?.(values)
    if (message) context.addIssue({ code: 'custom', path: ['form'], message })
  })
}

export function Editor({
  fields,
  initial,
  submit,
  action = 'Save changes',
  pending = false,
  error,
  validate,
  secondaryActions,
}: {
  fields: Field[]
  initial?: FormValues
  submit: (values: FormValues) => void
  action?: string
  pending?: boolean
  error?: string
  validate?: (values: FormValues) => string | undefined
  secondaryActions?: ReactNode
}) {
  const formId = useId()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schemaFor(fields, validate)),
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, initial?.[field.name] ?? ''])),
  })
  return (
    <form
      className="app-editor"
      onSubmit={handleSubmit((values) =>
        submit(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]))),
      )}
      noValidate
    >
      {fields.map((field) => {
        const issue = errors[field.name]
        const id = formId + '-' + field.name
        const attributes = {
          id,
          'aria-invalid': Boolean(issue),
          'aria-describedby': issue ? id + '-error' : undefined,
          ...register(field.name),
        }
        return (
          <div className="app-field" key={field.name}>
            <label htmlFor={attributes.id}>
              {field.label}
              {field.optional && <small>Optional</small>}
            </label>
            {field.options ? (
              <select {...attributes}>
                <option value="">Select an option</option>
                {field.options.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' ? (
              <textarea {...attributes} rows={3} maxLength={600} />
            ) : (
              <input
                {...attributes}
                className={field.name === 'code' ? 'identifier' : undefined}
                type={field.type ?? 'text'}
                maxLength={180}
              />
            )}
            {issue && (
              <small className="app-field-error" id={attributes.id + '-error'}>
                {issue.message}
              </small>
            )}
          </div>
        )
      })}
      {errors.form?.message && <Feedback error>{errors.form.message}</Feedback>}
      {error && <Feedback error>{error}</Feedback>}
      <div className="app-form-actions">
        {secondaryActions}
        <button type="submit" className="app-button" disabled={pending}>
          {pending ? 'Saving…' : action}
        </button>
      </div>
    </form>
  )
}
