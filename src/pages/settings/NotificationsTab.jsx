import { useState } from 'react'
import Sym from '../../components/Sym'
import { sendTestReminder } from '../../services/notificationService'
import { showErrorToast, showSuccessToast } from '../../utils/appToast'
import { Section } from './SettingsParts'

const CHANNELS = [['task_reminders_email', 'Email'], ['task_reminders_in_app', 'In-app']]

function NotificationsTab({ form, user }) {
  const [busy, setBusy] = useState(false)
  const { values, saved, changed } = form
  const isOff = CHANNELS.every(([name]) => !values[name])
  const test = async () => {
    setBusy(true)
    try {
      const result = await sendTestReminder()
      window.dispatchEvent(new Event('notifications:refresh'))
      const sent = [result.email === 'sent' && 'by email', result.in_app === 'sent' && 'in-app'].filter(Boolean)
      const problem = [result.email, result.in_app].find((value) => value && !['sent', 'off'].includes(value))
      if (sent.length) showSuccessToast(`Test reminder sent ${sent.join(' and ')}.${result.email === 'sent' ? ' Check your inbox in a minute.' : ''}`)
      if (problem) showErrorToast(problem)
      else if (!sent.length) showErrorToast('Both channels are off, so nothing was sent.')
    } catch (error) { showErrorToast(error.message) } finally { setBusy(false) }
  }
  return (
    <>
      <Section detail="Choose where reminders reach you. They come at each task’s reminder time." title="Task reminders">
        <div className="st-channels" role="group" aria-label="Task reminders">
          <span>Reminder</span>{CHANNELS.map(([name, label]) => <span key={name}>{label}</span>)}
          <div><b>Task and hearing work due</b><small>Reminders you set in Tasks &amp; Reminders</small></div>
          {CHANNELS.map(([name, label]) => <label className="cl-check" key={name}><input aria-label={`Task reminders by ${label.toLowerCase()}`} checked={values[name]} name={name} onChange={(event) => form.set({ [name]: event.target.checked })} type="checkbox" /></label>)}
        </div>
        {isOff && <p className="bf-warning" role="status"><Sym name="warning" size={20} />Both are off, so you will not get any task reminders.</p>}
      </Section>
      <Section detail="See that reminders arrive before you rely on them." title="Check your setup">
        <div className="st-test"><Sym name="notifications" /><p>{changed.length ? 'Save your changes first, then send a test.' : saved.task_reminders_email ? `Emails go to ${user.email}. In-app reminders show under the bell.` : 'In-app reminders show under the bell at the top.'}</p>
          <button className="lw-btn is-outline" disabled={busy || changed.length > 0} onClick={test} type="button"><Sym name="send" size={20} />{busy ? 'Sending…' : 'Send test reminder'}</button></div>
      </Section>
    </>
  )
}

export default NotificationsTab
