export const TASK_TYPES = [
  { value: 'general', label: 'General Task' },
  { value: 'hearing_prep', label: 'Hearing Preparation' },
  { value: 'filing_deadline', label: 'Filing Deadline' },
  { value: 'personal_reminder', label: 'Personal Reminder' },
]

export const TASK_TYPE_LABELS = Object.fromEntries(TASK_TYPES.map(({ value, label }) => [value, label]))
export const REPEAT_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]
