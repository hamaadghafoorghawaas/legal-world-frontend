import { useEffect, useState } from 'react'
import { Bell, Loader2, Mail, Send } from 'lucide-react'
import ContentCard from './ContentCard'
import { fetchNotificationPreferences, sendTestReminder, updateNotificationPreferences } from '../services/notificationService'

const channels = [
  ['task_reminders_in_app', 'In-app notification', 'Shown in the bell at the reminder time, with a link to the task.', Bell],
  ['task_reminders_email', 'Email', 'Sent to your account email address at the reminder time.', Mail],
]

const describeResult = (value) => (value === 'sent' ? 'Sent' : value === 'off' ? 'Turned off' : value)

function NotificationSettings() {
  const [preferences, setPreferences] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState('')
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)

  useEffect(() => {
    let active = true
    fetchNotificationPreferences()
      .then((data) => { if (active) setPreferences(data) })
      .catch((requestError) => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  const toggle = async (field) => {
    const next = !preferences[field]
    setSaving(field)
    setError('')
    setPreferences((current) => ({ ...current, [field]: next }))
    try {
      setPreferences(await updateNotificationPreferences({ [field]: next }))
    } catch (requestError) {
      setPreferences((current) => ({ ...current, [field]: !next }))
      setError(requestError.message)
    } finally {
      setSaving('')
    }
  }

  const runTest = async () => {
    setTesting(true)
    setError('')
    setTestResult(null)
    try {
      setTestResult(await sendTestReminder())
      window.dispatchEvent(new Event('notifications:refresh'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setTesting(false)
    }
  }

  return (
    <ContentCard
      title="Task reminders"
      description="Choose where reminders from Tasks & Reminders reach you. They arrive at each task's reminder time."
      action={<button className="secondary-button" disabled={!preferences || testing} onClick={runTest} type="button">{testing ? <Loader2 size={16} /> : <Send size={16} />}Send test reminder</button>}
    >
      {!preferences && !error && <p className="notification-settings-note">Loading your reminder settings…</p>}
      {preferences && (
        <div className="notification-settings-list">
          {channels.map(([field, label, detail, Icon]) => (
            <label className="notification-settings-row" key={field}>
              <span className="notification-settings-icon"><Icon size={18} /></span>
              <span><strong>{label}</strong><small>{detail}</small></span>
              <input checked={Boolean(preferences[field])} disabled={saving === field} onChange={() => toggle(field)} type="checkbox" />
            </label>
          ))}
        </div>
      )}
      {preferences && !preferences.task_reminders_in_app && !preferences.task_reminders_email && (
        <p className="notification-settings-note is-warning" role="status">Both channels are off, so you will not receive task reminders.</p>
      )}
      {testResult && (
        <p className="notification-settings-note" role="status">
          Test reminder: in-app {describeResult(testResult.in_app)} · email {describeResult(testResult.email)}
        </p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </ContentCard>
  )
}

export default NotificationSettings
