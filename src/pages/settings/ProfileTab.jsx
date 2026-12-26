import { useState } from 'react'
import { resolveFileUrl } from '../../@utils/constants'
import Sym from '../../components/Sym'
import { BAR_COUNCILS, EXPERTISE, PRACTISING_COURTS, PROVINCES } from '../../data/profileOptions'
import { fetchPendingEmailChange } from '../../services/emailChangeService'
import { formatCnicInput } from '../../utils/settingsValidation'
import { Field } from '../billing/BillingParts'
import { Chip } from '../case-management/CaseParts'
import { useLoad } from '../clients/clientData'
import ChangeEmail from './ChangeEmail'
import { PictureField, Section, SelectField, TagPicker, TextField } from './SettingsParts'

function ProfileTab({ form, user, isFirm, onEmailChanged }) {
  const [changing, setChanging] = useState(false)
  const pending = useLoad(fetchPendingEmailChange)
  const waiting = pending.data?.pending_email
  return (
    <>
      <Section detail={isFirm ? 'Shown in the app and to your team.' : 'Shown on your account and in the app.'} title="Photo and name">
        <PictureField detail="JPG, PNG or WebP, up to 2 MB. A square photo works best." form={form} name="photo" person={form.values.full_name || user.email} resolve={resolveFileUrl} title="Profile photo" types={['image/jpeg', 'image/png', 'image/webp']} />
        <div className="cs-fields">
          <TextField autoComplete="name" form={form} label="Full name" maxLength={150} name="full_name" required />
          <TextField form={form} hint="e.g. Advocate High Court, Senior Partner" label="Professional title" maxLength={150} name="designation" />
        </div>
      </Section>

      <Section detail="Your council, enrolment and the courts you appear in." title="Bar enrolment">
        <div className="cs-fields">
          <SelectField empty="Choose a Bar Council" form={form} label="Bar Council" name="bar_council" options={BAR_COUNCILS} />
          <TextField form={form} hint="e.g. LHC/12345" label="Enrolment number" maxLength={40} name="enrolment_number" />
          <TagPicker form={form} hint="Choose every court you appear in." label="Practising courts" name="practising_courts" options={PRACTISING_COURTS} search="Search courts" />
          <TagPicker custom form={form} hint="Choose from the list, or type your own and press Enter." label="Areas of expertise" name="areas_of_expertise" options={EXPERTISE} search="Search or type an area" />
        </div>
      </Section>

      <Section detail="How we reach you, and how you sign in." title="Contact and identity">
        <div className="st-email">
          <Field hint={user.is_verified ? 'Verified · used to sign in' : 'Not verified yet · used to sign in'} label="Email"><input readOnly type="email" value={user.email || ''} /></Field>
          <span><Chip icon={user.is_verified ? 'check_circle' : 'error'} tone={user.is_verified ? 'low' : 'medium'}>{user.is_verified ? 'Verified' : 'Not verified'}</Chip>
            <button className="lw-btn is-outline" onClick={() => setChanging(true)} type="button"><Sym name="mail" size={20} />{waiting ? 'Enter code' : 'Change email'}</button></span>
        </div>
        {waiting && <p className="bf-note" role="status"><Sym name="hourglass_top" size={18} />Waiting for the code sent to {waiting}. Your current email keeps working until then.</p>}
        <div className="cs-fields">
          <TextField form={form} format={formatCnicInput} hint="13 digits" inputMode="numeric" label="CNIC" name="cnic" placeholder="35202-1234567-1" />
          <TextField autoComplete="tel" form={form} hint="A Pakistani mobile number" inputMode="tel" label="Phone" name="phone" placeholder="0300-1234567" />
          <SelectField empty="Choose a province" form={form} label="Province" name="province" options={PROVINCES} />
          <TextField autoComplete="address-level2" form={form} label="City" maxLength={100} name="city" />
        </div>
      </Section>

      {changing && <ChangeEmail current={user.email} onChanged={onEmailChanged} onClose={() => { setChanging(false); pending.reload() }} pending={waiting} />}
    </>
  )
}

export default ProfileTab
