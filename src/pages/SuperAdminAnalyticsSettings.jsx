import { useState } from 'react'
import { BarChart3, CheckCircle2, KeyRound, Save, SearchCheck, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { getAnalyticsSettings, saveAnalyticsSettings, trackEvent } from '../utils/analytics'

function SuperAdminAnalyticsSettings() {
  const [settings, setSettings] = useState(() => getAnalyticsSettings())
  const [toast, setToast] = useState('')

  function updateField(field, value) {
    setSettings((current) => ({ ...current, [field]: value }))
  }

  function saveSettings(event) {
    event.preventDefault()
    saveAnalyticsSettings(settings)
    trackEvent('analytics_settings_saved', {
      has_ga4: Boolean(settings.ga4MeasurementId),
      has_search_console: Boolean(settings.googleSearchConsoleId),
      has_clarity: Boolean(settings.clarityProjectId),
    })
    setToast('Analytics settings saved.')
    window.setTimeout(() => setToast(''), 2200)
  }

  return (
    <section className="super-admin-page super-admin-analytics-settings-page" aria-label="Analytics Settings">
      <PageHeader
        backLabel="Back to System Settings"
        backTo="/super-admin/system-settings"
        eyebrow="Analytics & Tracking"
        title="Analytics Settings"
        description="Manage Google Analytics 4, Google Search Console verification, Microsoft Clarity, and future conversion tracking IDs."
        action={<button className="primary-button" form="analytics-settings-form" type="submit"><Save size={17} />Save Settings</button>}
      />

      <section className="cases-stat-grid" aria-label="Analytics setup status">
        {[
          ['GA4 Tracking', settings.ga4MeasurementId ? 'Active' : 'Not Set', 'Route page views and events', BarChart3, 'purple'],
          ['Search Console', settings.googleSearchConsoleId ? 'Ready' : 'Not Set', 'Google site verification', SearchCheck, 'teal'],
          ['Microsoft Clarity', settings.clarityProjectId ? 'Active' : 'Not Set', 'Session insights and heatmaps', ShieldCheck, 'blue'],
        ].map(([label, value, detail, Icon, tone]) => (
          <article className={`cases-stat cases-stat-${tone}`} key={label}>
            <div className="cases-stat-icon"><Icon size={25} /></div>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </section>

      <ContentCard title="Tracking IDs" description="Add or update tracking IDs. Blank fields keep that integration disabled.">
        <form className="analytics-settings-form" id="analytics-settings-form" onSubmit={saveSettings}>
          <label>
            <span><BarChart3 size={16} />GA4 Measurement ID</span>
            <input
              placeholder="G-XXXXXXXXXX"
              value={settings.ga4MeasurementId}
              onChange={(event) => updateField('ga4MeasurementId', event.target.value)}
            />
          </label>
          <label>
            <span><SearchCheck size={16} />Google Search Console Verification ID</span>
            <input
              placeholder="google-site-verification content value"
              value={settings.googleSearchConsoleId}
              onChange={(event) => updateField('googleSearchConsoleId', event.target.value)}
            />
          </label>
          <label>
            <span><ShieldCheck size={16} />Microsoft Clarity Project ID</span>
            <input
              placeholder="Clarity project ID"
              value={settings.clarityProjectId}
              onChange={(event) => updateField('clarityProjectId', event.target.value)}
            />
          </label>
          <label className="analytics-settings-check">
            <input
              type="checkbox"
              checked={settings.conversionsEnabled}
              onChange={(event) => updateField('conversionsEnabled', event.target.checked)}
            />
            <span><KeyRound size={16} />Enable future conversion tracking support</span>
          </label>
          <div className="analytics-settings-actions">
            <Link className="secondary-button" to="/super-admin/system-settings">Cancel</Link>
            <button className="primary-button" type="submit"><Save size={17} />Save Settings</button>
          </div>
        </form>
      </ContentCard>

      <ContentCard title="Tracked Website Events" description="Frontend events prepared for reporting and future conversion goals.">
        <div className="analytics-event-grid">
          {[
            'All route page views',
            'Sign In button clicks',
            'Sign Up button clicks',
            'Contact Sales submissions',
            'Pricing plan selections',
            'Watch Guide video clicks',
            'Future conversion events',
          ].map((eventName) => (
            <div key={eventName}><CheckCircle2 size={17} /><span>{eventName}</span></div>
          ))}
        </div>
      </ContentCard>

      {toast && <div className="action-toast" role="status">{toast}</div>}
    </section>
  )
}

export default SuperAdminAnalyticsSettings
