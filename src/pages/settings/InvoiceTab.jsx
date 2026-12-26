import Sym from '../../components/Sym'
import { pakistanToday } from '../../utils/pakistanTime'
import { addDays } from '../billing/billingData'
import { Field, InvoicePaper, Switch } from '../billing/BillingParts'
import { newAccount } from './settingsData'
import { PictureField, Section, TextField } from './SettingsParts'
import usePicture from './usePicture'

const IMAGES = ['image/png', 'image/jpeg']
const BANK = [['bank_name', 'Bank'], ['account_number', 'Account number'], ['account_holder_name', 'Account title'], ['iban_number', 'IBAN']]

function BankAccounts({ form }) {
  const accounts = form.values.bank_accounts
  const change = (next) => form.set({ bank_accounts: next })
  return (
    <>
      {accounts.map((account, index) => (
        <fieldset className="st-bank" key={account.id || account.key || index}>
          {accounts.length > 1 && <legend><b>{index ? `Account ${index + 1}` : 'Main account'}</b>
            {index > 0 && <button className="lw-link" onClick={() => change([account, ...accounts.filter((item) => item !== account)])} type="button">Make main</button>}
            <button aria-label={`Remove account ${index + 1}`} className="lw-icon-btn" onClick={() => change(accounts.filter((item) => item !== account))} type="button"><Sym name="delete" size={20} /></button></legend>}
          <div className="cs-fields">{BANK.map(([name, label]) => {
            const error = form.errors[`${name}-${index}`]
            const isChanged = String(account[name]) !== String(form.saved.bank_accounts.find((item) => item.id === account.id)?.[name] ?? '')
            return <Field className={`${isChanged ? 'is-changed' : ''} ${name === 'iban_number' || name === 'account_holder_name' ? 'is-wide' : ''}`} error={error} hint={name === 'iban_number' ? 'PK followed by 22 letters and digits' : ''} key={name} label={label}><input aria-invalid={Boolean(error)} maxLength={name.endsWith('number') ? 100 : 150} name={`${name}-${index}`} onChange={(event) => change(accounts.map((item) => (item === account ? { ...account, [name]: event.target.value } : item)))} value={account[name]} /></Field>
          })}</div>
        </fieldset>
      ))}
      <button className="lw-btn is-tonal" onClick={() => change([...accounts, { ...newAccount(), key: Date.now() }])} type="button"><Sym name="add" size={20} />Add account</button>
    </>
  )
}

function InvoiceTab({ form, isFirm }) {
  const { values } = form
  const word = isFirm ? 'Firm' : 'Practice'
  const logo = usePicture(values.chamber_logo, true)
  const today = pakistanToday()
  const tax = Math.min(100, Math.max(0, Number(values.default_tax) || 0))
  const items = [['Drafting and filing of recovery suit', 1, 120000], ['Court appearances, Banking Court', 3, 25000]].map(([description, quantity, rate]) => ({ description, quantity, rate, amount: quantity * rate }))
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0)
  const paper = {
    number: `LW-${today.slice(0, 4)}-001`, status: 'Draft', client: 'Sample client', matter: 'Sample case', date: today, due: addDays(today, Number(values.payment_due_days) || 7), currency: values.currency,
    items, subtotal, discount: 0, taxRate: tax, tax: (subtotal * tax) / 100, total: subtotal * (1 + tax / 100), paid: 0, bank: values.bank_accounts[0], instructions: values.payment_note,
  }
  const suggested = `Please pay within ${Number(values.payment_due_days) || 7} days using the bank details above and quote the invoice number as the payment reference. Thank you for your trust.`
  return (
    <div className="st-invoice">
      <div>
        <Section detail="Appear on every invoice PDF." title="Logo and signature">
          <PictureField detail="PNG or JPG, up to 2 MB" form={form} isPrivate name="chamber_logo" title={`${word} logo`} types={IMAGES} />
          <PictureField detail="A PNG with a clear background works best" form={form} isPrivate name="e_signature" title="Signature" types={IMAGES} />
          <Switch checked={values.auto_apply_signature} detail={values.e_signature ? 'Signs each invoice PDF for you.' : 'Upload a signature first.'} disabled={!values.e_signature && !values.auto_apply_signature} onChange={(checked) => form.set({ auto_apply_signature: checked })} title="Add my signature to invoices" />
        </Section>
        <Section detail="Printed in the invoice header." title={`${word} details`}>
          <TextField form={form} label={`${word} name`} maxLength={150} name="chamber_name" />
          <TextField form={form} label="Address" name="chamber_address" />
          <TextField form={form} hint="e.g. 042-35760000" inputMode="tel" label="Phone" name="chamber_phone" />
          <TextField form={form} label="Billing email" name="chamber_email" type="email" />
        </Section>
        <Section detail="Set by Legal World." title="Numbering">
          <p>Invoices are numbered for you: <b>LW-{today.slice(0, 4)}-001</b>, then 002 and so on. The count starts again each January.</p>
        </Section>
        <Section detail="Shown under Payment instructions. The main account is chosen on new invoices." title="Bank details"><BankAccounts form={form} /></Section>
        <Section detail="Filled in on each new invoice." title="Terms and thank-you note">
          <Field className={form.changed.includes('payment_note') ? 'is-changed' : ''} label="Payment note"><textarea name="payment_note" onChange={(event) => form.set({ payment_note: event.target.value })} rows={4} value={values.payment_note} /></Field>
          {!values.payment_note.trim() && <button className="lw-btn is-tonal" onClick={() => form.set({ payment_note: suggested })} type="button">Use our suggested note</button>}
        </Section>
      </div>
      <aside><p><Sym name="visibility" size={18} />Live preview, with a sample client</p><InvoicePaper paper={paper} settings={{ ...values, chamber_name: values.chamber_name || `Your ${word.toLowerCase()} name`, chamber_logo: logo }} /></aside>
    </div>
  )
}

export default InvoiceTab
