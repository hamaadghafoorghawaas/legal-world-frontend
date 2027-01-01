import { useState } from 'react'
import Sym from '../../components/Sym'
import { DATE_FORMAT_OPTIONS, TIME_ZONE_OPTIONS, formatDateTime } from '../../utils/datePreferences'
import { THEMES, getTheme, setTheme } from '../../utils/theme'
import { CURRENCIES } from '../billing/billingData'
import { Choice, Section, SelectField, TextField } from './SettingsParts'

const EXAMPLE = '2026-12-09T12:35:00Z'
const THEME_ICONS = { light: 'light_mode', dark: 'dark_mode', system: 'contrast' }

function Appearance() {
  const [theme, choose] = useState(getTheme)
  return (
    <Section detail="Pick a theme. System follows your device. It changes right away, in this browser only." id="appearance" title="Appearance">
      <div aria-label="Theme" className="st-cards is-themes" role="radiogroup">
        {THEMES.map(([key, label]) => <label key={key}><span aria-hidden="true" className={`st-theme is-${key}`}><i /><i /><i /></span><span><input checked={theme === key} className="cl-hidden" name="theme" onChange={() => { choose(key); setTheme(key) }} type="radio" /><Sym name={THEME_ICONS[key]} size={20} /><b>{label}</b>{theme === key && <Sym name="check_circle" size={20} />}</span></label>)}
      </div>
    </Section>
  )
}

function PreferencesTab({ form }) {
  const { values } = form
  return (
    <>
      <Section detail="How dates and times are shown." title="Region and format">
        <div className="cs-fields">
          <SelectField form={form} label="Time zone" name="timezone" options={TIME_ZONE_OPTIONS.map(([key, label]) => [key, label])} />
          <SelectField form={form} label="Date format" name="date_format" options={DATE_FORMAT_OPTIONS.map((format) => [format, formatDateTime(EXAMPLE, '', { preferences: { ...values, date_format: format } }).split(',')[0]])} />
        </div>
        <p>Example: {formatDateTime(EXAMPLE, '', { preferences: values, withZone: true })}. Times use the 12-hour clock.</p>
      </Section>
      <Appearance />
      <Section detail="Defaults for new reminders." title="Reminders and notifications">
        <div className="cs-fields">
          <SelectField form={form} label="Notification channel" name="notification_channel" options={['Email and in-app', 'Email', 'In-app', 'None']} />
          <SelectField form={form} label="Default hearing reminder" name="hearing_reminder_days" options={['Same day', '1 day before', '3 days before', '7 days before']} />
        </div>
      </Section>
      <Section detail="Chosen for you on each new task. You can change it on the task." title="Tasks">
        {/* The account settings call the middle one "Normal". */}
        <Choice form={form} label="Default task priority" name="task_default_priority" options={['Low', ['Normal', 'Medium'], 'High']} />
      </Section>
      <Section detail="Filled in on every new invoice. You can change them on each one." title="Invoice defaults">
        <div className="cs-fields is-three">
          <SelectField form={form} label="Currency" name="currency" options={Object.entries(CURRENCIES).map(([key, name]) => [key, `${key} · ${name}`])} />
          <TextField form={form} inputMode="decimal" label="Tax (%)" name="default_tax" />
          <TextField form={form} inputMode="numeric" label="Payment due (days)" name="payment_due_days" />
        </div>
      </Section>
    </>
  )
}

export default PreferencesTab
