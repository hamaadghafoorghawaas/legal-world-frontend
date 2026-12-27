import { formatDate } from '../utils/datePreferences'

/** A date field. When it is not being edited it shows the date in the user's own format, e.g. "17 Dec 2026". */
function DateInput({ value, ...props }) {
  return <span className="lw-date" data-text={value ? formatDate(value) : undefined}><input {...props} type="date" value={value} /></span>
}

export default DateInput
