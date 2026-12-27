import { useState } from 'react'
import Sym from '../../components/Sym'
import { DATE_FORMAT_OPTIONS, TIME_ZONE_OPTIONS, formatDateTime } from '../../utils/datePreferences'
import { THEMES, getTheme, setTheme } from '../../utils/theme'
import { CURRENCIES } from '../billing/billingData'
import { Switch } from '../billing/BillingParts'
import { Choice, Section, SelectField, TextField } from './SettingsParts'

const EXAMPLE = '2026-12-09T12:35:00Z'
const THEME_ICONS = { light: 'light_mode', dark: 'dark_mode', system: 'contrast' }
const INDEXING = [['On upload', 'Index every new file automatically'], ['Manual', 'Index only when you choose'], ['Disabled', 'Never index documents']]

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
      <Section detail="Defaults for new work." title="Cases and tasks">
        <Choice form={form} label="Default task priority" name="task_default_priority" options={['Low', 'Normal', 'High', ...(form.values.task_default_priority === 'Urgent' ? ['Urgent'] : [])]} />
        <div className="cs-fields">
          <SelectField form={form} label="Default case status" name="case_default_status" options={['Draft', 'New', 'Open']} />
          <SelectField form={form} label="Default Lex AI mode" name="ai_default_mode" options={['Research and drafting', 'Research', 'Drafting', 'Disabled']} />
          <SelectField disabled form={form} hint="Only Pakistan is available" label="Default jurisdiction" name="default_jurisdiction" options={['Pakistan']} />
        </div>
      </Section>
      <Section detail="What Lex AI may read, and what is logged." title="Documents and Lex AI">
        <div className="cl-field"><span>Document indexing</span>
          <div aria-label="Document indexing" className="st-cards" role="radiogroup">
            {INDEXING.map(([key, text]) => <label key={key}><span><input checked={values.document_indexing === key} name="document_indexing" onChange={() => form.set({ document_indexing: key })} type="radio" /><b>{key}</b></span><small>{text}</small></label>)}
          </div>
        </div>
        <Switch checked={values.audit_sensitive_actions === 'Enabled'} detail="Keep a log when someone deletes, exports or shares case files." onChange={(checked) => form.set({ audit_sensitive_actions: checked ? 'Enabled' : 'Disabled' })} title="Audit sensitive actions" />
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
