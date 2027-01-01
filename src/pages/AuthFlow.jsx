import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleDot,
  Eye,
  EyeOff,
  Lock,
  Mail,
  UserRound,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import { baseUrl } from '../@utils/constants'
import { ACCOUNT_TYPES, saveSubscriptionPayload, setCurrentWorkspace } from '../data/workspaceAccess'
import { isSitePath } from '../routes/siteAddress'
import { trackEvent } from '../utils/analytics'
import { clearFieldProblem, isEmail, isPhone, showFieldProblem } from '../utils/formChecks'
import { requestErrorMessage } from '../utils/requestError'

const authSeoBaseUrl = 'https://legalworld.ai'
const authSeoLogoUrl = `${authSeoBaseUrl}/legal-world-logo.jpg`
const PENDING_OTP_KEY = 'legal-world-pending-otp'

function upsertAuthMeta(attribute, key, content) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }

  element.setAttribute('content', content)
}

function upsertAuthCanonical(href) {
  if (typeof document === 'undefined') return

  let element = document.head.querySelector('link[rel="canonical"]')

  if (!element) {
    element = document.createElement('link')
    element.setAttribute('rel', 'canonical')
    document.head.appendChild(element)
  }

  element.setAttribute('href', href)
}

function updateAuthSeo({ title, description, path, noIndex = true }) {
  if (typeof document === 'undefined') return

  const canonicalUrl = `${authSeoBaseUrl}${path}`

  document.title = title
  upsertAuthMeta('name', 'description', description)
  upsertAuthMeta('name', 'robots', noIndex ? 'noindex, follow' : 'index, follow')
  upsertAuthMeta('property', 'og:site_name', 'Legal World')
  upsertAuthMeta('property', 'og:type', 'website')
  upsertAuthMeta('property', 'og:title', title)
  upsertAuthMeta('property', 'og:description', description)
  upsertAuthMeta('property', 'og:url', canonicalUrl)
  upsertAuthMeta('property', 'og:image', authSeoLogoUrl)
  upsertAuthMeta('name', 'twitter:card', 'summary_large_image')
  upsertAuthMeta('name', 'twitter:title', title)
  upsertAuthMeta('name', 'twitter:description', description)
  upsertAuthMeta('name', 'twitter:image', authSeoLogoUrl)
  upsertAuthCanonical(canonicalUrl)
}

function getErrorMessage(data, fallback) {
  if (!data || typeof data !== 'object') return fallback
  if (data.detail || data.message || data.error) return data.detail || data.message || data.error

  const firstError = Object.values(data).flat?.()[0]
  return typeof firstError === 'string' ? firstError : fallback
}

function maskEmail(email = '') {
  const [name, domain] = email.split('@')
  if (!name || !domain) return ''
  return `${name[0]}***@${domain}`
}

function normalizeEmail(value = '') {
  return String(value).trim().toLowerCase()
}

// Empty fields are caught by the browser; these catch what it lets through.
function findSignupProblem(formData, isFirm) {
  const value = (name) => String(formData.get(name) || '').trim()
  if (isFirm && !value('law_firm_name')) return ['law_firm_name', 'Please enter your firm name.']
  if (!value('full_name')) return ['full_name', 'Please enter your full name.']
  if (!isEmail(value('email'))) return ['email', 'Please enter a full email address, such as name@firm.pk.']
  if (!isFirm && !isPhone(value('phone'))) return ['phone', 'Please enter a valid phone number, such as +92 300 1234567.']
  if (String(formData.get('password') || '').length < 8) return ['password', 'Your password needs at least 8 characters.']
  return null
}

function getWorkspaceKeyFromAuth(data, fallback) {
  const accountType = data?.workspace?.account_type || data?.account_type || data?.subscription?.plan_type
  if (accountType) return accountType
  return fallback
}

function persistAuthData(data, fallbackWorkspace = ACCOUNT_TYPES.individualBasic) {
  const accessToken = data.access_token || data.access || data.token
  const refreshToken = data.refresh_token || data.refresh

  if (!accessToken) {
    throw new Error('Authentication succeeded, but no access token was returned.')
  }

  window.localStorage.setItem('access_token', accessToken)
  window.localStorage.setItem('token', accessToken)
  if (refreshToken) window.localStorage.setItem('refresh_token', refreshToken)
  window.localStorage.removeItem(PENDING_OTP_KEY)
  window.localStorage.setItem('user_data', JSON.stringify(data))
  const isPaymentCompleted = data.is_payment_completed ?? data.payment_made ?? data.payment?.made ?? data.subscription?.is_payment_completed ?? data.subscription?.payment_made
  const paymentValue = isPaymentCompleted === true || isPaymentCompleted === 'true' ? 'true' : 'false'
  window.localStorage.setItem('is_payment_completed', paymentValue)
  window.localStorage.setItem('payment_made', paymentValue)

  if (data.subscription) {
    saveSubscriptionPayload({
      ...data.subscription,
      account_type: data.workspace?.account_type || data.account_type || data.subscription.account_type,
      plan_type: data.subscription.plan_type || data.workspace?.account_type || data.account_type,
      workspace_type: data.workspace?.workspace_type || data.workspace_type,
      workspace_id: data.workspace?.workspace_id || data.workspace_id || data.subscription.workspace_id,
    })
  } else {
    setCurrentWorkspace(data.workspace?.account_type || data.account_type || data.user?.workspace?.account_type || fallbackWorkspace, undefined, data.workspace?.workspace_type || data.workspace_type || data.user?.workspace?.workspace_type)
  }
}

function persistPendingOtp(data, target, workspaceKey) {
  window.localStorage.removeItem('access_token')
  window.localStorage.removeItem('token')
  window.localStorage.removeItem('refresh_token')
  window.localStorage.removeItem('is_payment_completed')
  window.localStorage.removeItem('payment_made')
  window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify({
    verification_token: data.verification_token,
    mfa_token: data.mfa_token,
    masked_destination: data.masked_destination,
    expires_in: data.expires_in,
    flow: data.flow,
    otp: data.otp,
    user: data.user,
    workspace: data.workspace,
    account_type: data.account_type,
    workspaceKey,
    target,
    createdAt: new Date().toISOString(),
  }))
  window.localStorage.setItem('user_data', JSON.stringify(data))
  setCurrentWorkspace(workspaceKey, undefined, data.workspace?.workspace_type || data.workspace_type)
}

function sanitizeNextPath(path) {
  // Only allow same-site relative paths, never a protocol-relative ("//host/...")
  // or absolute URL, since this value can come from an attacker-controlled
  // ?next= query param and is used for a hard navigation.
  if (typeof path !== 'string' || !path.startsWith('/')) return ''
  try {
    const url = new URL(path, window.location.origin)
    if (url.origin !== window.location.origin) return ''
    // A session can end while a public page (home, sign-in, blog) is open.
    // Signing in should then open the dashboard, not go back to that page.
    return isSitePath(url.pathname.replace(/\/+$/, '').toLowerCase() || '/') ? '' : path
  } catch {
    return ''
  }
}

function setWorkspaceAndEnter(workspaceKey, target = '/dashboard', shouldWriteWorkspace = true, authData = null) {
  if (authData) {
    persistAuthData(authData, workspaceKey)
  } else if (shouldWriteWorkspace) {
    setCurrentWorkspace(workspaceKey)
  }

  window.localStorage.setItem('legal-world-auth-session', JSON.stringify({
    workspaceKey,
    loginAt: new Date().toISOString(),
    authMode: target.includes('super-admin') ? 'super-admin' : 'workspace',
  }))
  window.location.assign(target)
}

function setPendingOtpAndEnter(workspaceKey, target, authData) {
  persistPendingOtp(authData, target, workspaceKey)
  window.localStorage.setItem('legal-world-auth-session', JSON.stringify({
    workspaceKey,
    loginAt: new Date().toISOString(),
    authMode: 'otp-pending',
  }))
  window.location.assign(target)
}

function setPendingPasswordResetOtp(email, data) {
  const trimmedEmail = normalizeEmail(email)
  const resetOtp = {
    ...data,
    verification_token: data.verification_token || data.reset_token || data.otp_token || data.token || trimmedEmail,
    masked_destination: data.masked_destination || maskEmail(trimmedEmail),
    email: trimmedEmail,
    flow: 'reset-password',
    target: '/login',
    createdAt: new Date().toISOString(),
  }

  window.localStorage.removeItem('access_token')
  window.localStorage.removeItem('token')
  window.localStorage.removeItem('refresh_token')
  window.localStorage.setItem(PENDING_OTP_KEY, JSON.stringify(resetOtp))
  window.localStorage.setItem('user_data', JSON.stringify(resetOtp))
  window.location.assign('/verify-otp?flow=reset-password&next=/login')
}

function BrandBlock() {
  return (
    <Link className="lwa-brand" to="/" aria-label="Go to Legal World homepage">
      <img src="/legal-world-logo.jpg" alt="Legal World" />
      <div>
        <strong>LEGAL WORLD</strong>
        <span>AI Powered Legal Operating System</span>
      </div>
    </Link>
  )
}

function PasswordInput({ autoComplete = 'current-password', name = 'password', placeholder = 'Enter your password', required = false }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="lwa-input">
      <Lock size={18} />
      <input autoComplete={autoComplete} name={name} required={required} type={visible ? 'text' : 'password'} placeholder={placeholder} />
      <button
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="lwa-password-toggle"
        onClick={() => setVisible(!visible)}
        type="button"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  )
}

function AccountTypeCards({ active }) {
  const cards = [
    ['individual', '/signup/individual', UserRound, 'Individual Lawyer', 'Solo practice'],
    ['lawFirm', '/signup/law-firm', Building2, 'Law Firm', 'Team workspace'],
  ]

  return (
    <nav className="lwa-types" aria-label="Account type">
      {cards.map(([id, path, Icon, name, detail]) => (
        <Link aria-current={active === id ? 'page' : undefined} key={id} to={path}>
          <Icon size={20} />
          {active === id ? <CircleDot className="lwa-type-radio" size={18} /> : <Circle className="lwa-type-radio" size={18} />}
          <strong>{name}</strong>
          <small>{detail}</small>
        </Link>
      ))}
    </nav>
  )
}

function AuthFlow({ mode = '/login' }) {
  const isLogin = mode === '/login'
  const isAdmin = mode === '/super-admin/login'
  const isFirm = mode === '/signup/law-firm'
  const location = useLocation()
  const loginRedirectTarget = sanitizeNextPath(location.state?.from)
    || sanitizeNextPath(new URLSearchParams(location.search).get('next'))
    || '/dashboard'
  const [authNotice, setAuthNotice] = useState('')
  const [signInLoading, setSignInLoading] = useState(false)
  const [signupLoading, setSignupLoading] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const forgotButtonRef = useRef(null)

  const closeForgotPassword = () => {
    setShowForgotPassword(false)
    forgotButtonRef.current?.focus()
  }

  useEffect(() => {
    if (!showForgotPassword) return undefined
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      setShowForgotPassword(false)
      forgotButtonRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showForgotPassword])

  const showTemporaryNotice = (message) => {
    setAuthNotice(message)
    window.setTimeout(() => setAuthNotice(''), 2800)
  }

  useEffect(() => {
    if (isAdmin) {
      updateAuthSeo({
        title: 'Super Admin Login | Legal World',
        description: 'Secure Legal World super admin login for authorized platform administrators.',
        path: '/super-admin/login',
      })
      return
    }

    updateAuthSeo({
      title: isLogin ? 'Sign In | Legal World' : 'Create Your Account | Legal World',
      description: isLogin
        ? "Sign in to Legal World, Pakistan's AI powered legal operating system for lawyers and law firms."
        : 'Create your Legal World account, choose a lawyer or law firm plan, and start your secure AI legal workspace.',
      path: isLogin ? '/login' : mode,
    })
  }, [isAdmin, isLogin, mode])

  const submitSignup = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const problem = findSignupProblem(formData, isFirm)
    if (problem) {
      showFieldProblem(event.currentTarget, problem)
      return
    }
    trackEvent('sign_up_click', {
      account_type: isFirm ? 'law_firm' : 'individual',
      plan_name: isFirm ? 'Starter' : 'Basic',
      source: 'signup_form_submit',
    })

    // TEMPORARY: law firm self-signup is not open yet, so do not call the signup API for it.
    if (isFirm) {
      showTemporaryNotice('Law firm signup is temporarily unavailable right now. Please contact Legal World support.')
      return
    }

    setSignupLoading(true)
    setAuthNotice('')
    const password = String(formData.get('password') || '')
    // The backend fills in the plan's price and limits from account_type.
    const payload = {
      account_type: ACCOUNT_TYPES.individualBasic,
      billing_cycle: 'monthly',
      full_name: String(formData.get('full_name') || '').trim(),
      email: normalizeEmail(formData.get('email')),
      phone: String(formData.get('phone') || '').trim(),
      password,
      confirm_password: password,
    }

    try {
      const response = await fetch(`${baseUrl}/account/signup/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to create your account. Please check the form and try again.'))
      }

      const workspaceKey = getWorkspaceKeyFromAuth(data, ACCOUNT_TYPES.individualBasic)
      setPendingOtpAndEnter(workspaceKey, '/verify-otp?next=/dashboard&flow=signup', data)
    } catch (error) {
      showTemporaryNotice(requestErrorMessage(error, 'Unable to create your account. Please try again.'))
      setSignupLoading(false)
    }
  }
  const submitSignIn = async (event, { source, target = '/dashboard', workspace = 'individual' } = {}) => {
    event.preventDefault()
    setSignInLoading(true)
    setAuthNotice('')

    const formData = new FormData(event.currentTarget)
    const credentials = {
      email: normalizeEmail(formData.get('email')),
      password: String(formData.get('password') || ''),
    }
    const isSuperAdminLogin = workspace === 'superAdmin'

    try {
      const response = await fetch(`${baseUrl}${isSuperAdminLogin ? '/account/admin/signin/' : '/account/signin/'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to sign in. Please check your email and password.'))
      }

      trackEvent('sign_in_click', {
        source,
        account_type: workspace === 'lawFirm' ? 'law_firm' : workspace === 'superAdmin' ? 'super_admin' : 'individual',
      })
      if (isSuperAdminLogin) {
        setWorkspaceAndEnter(getWorkspaceKeyFromAuth(data, workspace), target, false, data)
      } else if (data.mfa_required) {
        setPendingOtpAndEnter(getWorkspaceKeyFromAuth(data, workspace), `/verify-otp?next=${encodeURIComponent(target)}&flow=mfa`, data)
      } else {
        setWorkspaceAndEnter(getWorkspaceKeyFromAuth(data, workspace), target, true, data)
      }
    } catch (error) {
      showTemporaryNotice(requestErrorMessage(error, 'Unable to sign in. Please try again.'))
      setSignInLoading(false)
    }
  }
  const submitPasswordReset = async () => {
    const normalizedResetEmail = normalizeEmail(resetEmail)

    if (!normalizedResetEmail) {
      showTemporaryNotice('Enter your email address to reset your password.')
      return
    }

    try {
      const response = await fetch(`${baseUrl}/account/password/reset/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedResetEmail }),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(getErrorMessage(data, 'Unable to prepare password reset. Please try again.'))
      }

      setShowForgotPassword(false)
      setPendingPasswordResetOtp(normalizedResetEmail, data)
    } catch (error) {
      showTemporaryNotice(requestErrorMessage(error, 'Unable to prepare password reset. Please try again.'))
    }
  }

  if (isAdmin) {
    return (
      <AuthShell label="Super Admin Login" overlay={authNotice && <div className="action-toast" role="status">{authNotice}</div>}>
        <div className="lwa-shell single">
          <article className="lwa-card">
            <header className="lwa-card-header">
              <BrandBlock />
              <Link to="/login">Sign In</Link>
            </header>
            <main className="lwa-form-zone">
              <h1>Super Admin Login</h1>
              <p>Access platform administration securely.</p>
              <form onSubmit={(event) => submitSignIn(event, { source: 'super_admin_login_submit', target: '/super-admin', workspace: 'superAdmin' })}>
                <label><span>Email Address</span><div className="lwa-input"><Mail size={18} /><input autoComplete="email" name="email" required type="email" placeholder="Enter your email address" /></div></label>
                <label><span>Password</span><PasswordInput required placeholder="Enter your password" /></label>
                <button className="lwa-primary" disabled={signInLoading} type="submit">{signInLoading ? 'Signing In...' : 'Sign In'}</button>
              </form>
            </main>
          </article>
        </div>
      </AuthShell>
    )
  }

  if (isLogin) {
    return (
      <AuthShell
        label="Sign In"
        overlay={
          <>
            {showForgotPassword && (
              <div className="action-modal-backdrop lwa-reset" role="presentation">
                <section className="action-modal" aria-label="Forgot password" aria-modal="true" role="dialog">
                  <button className="lwa-reset-back" onClick={closeForgotPassword} type="button"><ArrowLeft size={16} />Back to sign in</button>
                  <div className="action-modal-heading">
                    <div><strong>Reset your password</strong><p>Enter the email you sign in with. We will send you a 6-digit code.</p></div>
                  </div>
                  {authNotice && <div className="lwa-alert" role="alert"><CircleAlert size={18} /><strong>{authNotice}</strong></div>}
                  <label className="lwa-reset-label">
                    <span>Email</span>
                    <div className="lwa-input"><input autoFocus onChange={(event) => setResetEmail(event.target.value)} placeholder="name@firm.pk" type="email" value={resetEmail} /></div>
                  </label>
                  <div className="action-modal-actions">
                    <button className="primary-button" onClick={submitPasswordReset} type="button"><Mail size={16} />Send code</button>
                  </div>
                  <p className="lwa-switch">Remembered it? <button className="link-button" onClick={closeForgotPassword} type="button">Sign in</button></p>
                </section>
              </div>
            )}
          </>
        }
      >
        <div className="lwa-register-shell lwa-login-page">
          <header className="lwa-register-header">
            <BrandBlock />
          </header>

          <main className="lwa-register-card">
            <div className="lwa-register-title">
              <h1>Sign in</h1>
              <p>Welcome back. Pick up where you left off.</p>
            </div>

            {authNotice && <div className="lwa-alert" role="alert"><CircleAlert size={18} /><strong>{authNotice}</strong></div>}

            <button
              className="lwa-google"
              onClick={() => showTemporaryNotice('Google sign in is ready for backend OAuth connection.')}
              type="button"
            >
              <span>G</span>Continue with Google
            </button>
            <div className="lwa-divider"><span />or sign in with email<span /></div>

            <form className="lwa-register-form lwa-login-form" onSubmit={(event) => submitSignIn(event, { source: 'login_form_submit', target: loginRedirectTarget })}>
              <div className="lwa-two-col">
                <label><span>Email</span><div className="lwa-input"><input autoComplete="email" name="email" required type="email" placeholder="name@firm.pk" /></div></label>
                <label><span>Password</span><PasswordInput required placeholder="••••••••••" /></label>
              </div>

              <div className="lwa-row">
                <label className="lwa-check"><input defaultChecked type="checkbox" />Remember me</label>
                <button className="link-button" onClick={() => setShowForgotPassword(true)} ref={forgotButtonRef} type="button">Forgot password? <ChevronRight size={16} /></button>
              </div>

              <button className="lwa-primary" disabled={signInLoading} type="submit">
                {signInLoading ? 'Signing In...' : 'Sign in'}
              </button>
            </form>

            <p className="lwa-switch">New to Legal World? <Link to="/signup/individual">Create an account</Link></p>
          </main>

          <footer className="lwa-register-footer">
            &copy; 2026 Legal World. All Rights Reserved. · <Link to="/website/privacy-policy">Privacy Policy</Link> · <Link to="/website/terms-of-services">Terms of Services</Link>
          </footer>
        </div>
      </AuthShell>
    )
  }

  if (!isLogin) {
    return (
      <AuthShell label="Sign Up">
        <div className="lwa-register-shell lwa-login-page lwa-signup-page" key={mode}>
          <header className="lwa-register-header">
            <BrandBlock />
          </header>

          <main className="lwa-register-card">
            <div className="lwa-register-title">
              <h1>{isFirm ? 'Create your firm account' : 'Start your free trial'}</h1>
              <p>{isFirm ? 'Set up a workspace for your whole team.' : '7 days free. Cancel anytime.'}</p>
            </div>

            <AccountTypeCards active={isFirm ? 'lawFirm' : 'individual'} />

            <form className="lwa-register-form" onInput={clearFieldProblem} onSubmit={submitSignup}>
              {authNotice && <div className="lwa-alert" role="alert"><CircleAlert size={18} /><strong>{authNotice}</strong></div>}
              <div className="lwa-two-col">
                {isFirm ? (
                  <>
                    <label><span>Firm name</span><div className="lwa-input"><input autoComplete="organization" name="law_firm_name" required placeholder="e.g. Khan & Associates" /></div></label>
                    <label><span>Your name</span><div className="lwa-input"><input autoComplete="name" name="full_name" required placeholder="Your full name" /></div></label>
                    <label><span>Work email</span><div className="lwa-input"><input autoComplete="email" name="email" required type="email" placeholder="name@firm.pk" /></div></label>
                    <label>
                      <span>Team size</span>
                      <div className="lwa-input">
                        <select defaultValue="5" name="team_size">
                          <option value="5">Up to 5 lawyers</option>
                          <option value="20">Up to 20 lawyers</option>
                          <option value="more">More than 20 lawyers</option>
                        </select>
                      </div>
                    </label>
                  </>
                ) : (
                  <>
                    <label><span>Full name</span><div className="lwa-input"><input autoComplete="name" name="full_name" required placeholder="Your full name" /></div></label>
                    <label><span>Email</span><div className="lwa-input"><input autoComplete="email" name="email" required type="email" placeholder="name@email.com" /></div></label>
                    <label><span>Phone</span><div className="lwa-input"><input autoComplete="tel" name="phone" required placeholder="+92 3XX XXXXXXX" /></div></label>
                  </>
                )}
                <label><span>Password</span><PasswordInput autoComplete="new-password" required placeholder="At least 8 characters" /></label>
              </div>

              <label className="lwa-check"><input required type="checkbox" />I agree to the <Link to="/website/terms-of-services">Terms of Services</Link> and <Link to="/website/privacy-policy">Privacy Policy</Link></label>

              <button className="lwa-primary" disabled={signupLoading} type="submit">{signupLoading ? 'Creating Account...' : isFirm ? 'Create firm account' : 'Start 7-day free trial'}</button>
            </form>

            {isFirm && <p className="lwa-switch">Prefer a guided setup? <Link to="/website/contact">Book a Demo <ChevronRight size={14} /></Link></p>}
            <p className="lwa-switch">Already have an account? <Link to="/login">Sign In <ChevronRight size={14} /></Link></p>
          </main>

          <footer className="lwa-register-footer">
            &copy; 2026 Legal World. All Rights Reserved. · <Link to="/website/privacy-policy">Privacy Policy</Link> · <Link to="/website/terms-of-services">Terms of Services</Link>
          </footer>
        </div>
      </AuthShell>
    )
  }

  return null
}

export default AuthFlow
