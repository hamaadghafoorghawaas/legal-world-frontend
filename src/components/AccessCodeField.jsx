import { useId } from 'react'

/**
 * The access code a lawyer sets on a shared link. Masked, labelled, with its
 * validation message inside the share dialog (not behind it).
 */
function AccessCodeField({ value, onChange, error }) {
  const id = useId()
  return (
    <label className="document-access-code-field" htmlFor={id}>
      <span>Access code <b aria-hidden="true">*</b></span>
      <input
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
        aria-invalid={Boolean(error)}
        autoComplete="new-password"
        className="document-access-code"
        id={id}
        maxLength="64"
        onChange={(event) => onChange(event.target.value)}
        placeholder="Enter an access code for client"
        required
        type="password"
        value={value}
      />
      <small className="document-access-code-hint" id={`${id}-hint`}>Give this code to the client separately. They need it to open the link.</small>
      {error && <small className="document-access-code-error" id={`${id}-error`} role="alert">{error}</small>}
    </label>
  )
}

export default AccessCodeField
