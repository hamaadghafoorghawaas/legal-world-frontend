import { Plus, X } from 'lucide-react'
import { useState } from 'react'

const matterTypes = ['Civil', 'Criminal', 'Family', 'Property', 'Corporate', 'Tax', 'Service', 'Other']

function ConflictPartyFields({ form, setForm, opposingDraft, setOpposingDraft, cnicErrors = {} }) {
  const [relatedDraft, setRelatedDraft] = useState('')
  const [relatedSide, setRelatedSide] = useState('client')
  const setValue = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const addOpposingParty = () => {
    const name = opposingDraft.trim()
    if (!name) return
    setForm((current) => current.opposingParties.some((party) => party.toLocaleLowerCase() === name.toLocaleLowerCase())
      ? current
      : { ...current, opposingParties: [...current.opposingParties, name] })
    setOpposingDraft('')
  }

  const removeOpposingParty = (name) => setForm((current) => ({
    ...current,
    opposingParties: current.opposingParties.filter((party) => party !== name),
  }))

  const addRelatedParty = () => {
    const name = relatedDraft.trim()
    if (!name) return
    setForm((current) => current.relatedParties.some((party) => party.name.toLocaleLowerCase() === name.toLocaleLowerCase())
      ? current
      : { ...current, relatedParties: [...current.relatedParties, { name, side: relatedSide }] })
    setRelatedDraft('')
  }

  const removeRelatedParty = (index) => setForm((current) => ({
    ...current,
    relatedParties: current.relatedParties.filter((_, partyIndex) => partyIndex !== index),
  }))

  return <>
    <div className="conflict-form-grid">
      <label><span>Prospective client <b>*</b></span><input aria-label="Prospective client" onChange={(event) => setForm((current) => ({ ...current, clientId: '', clientName: event.target.value }))} placeholder="Enter prospective client name" value={form.clientName} /></label>
      <label className="conflict-party-field"><span>Opposing parties <small>(if known)</small></span>
        <div className="conflict-party-entry-row">
          <input
            aria-label="Add opposing party"
            onChange={(event) => setOpposingDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                addOpposingParty()
              }
            }}
            placeholder={form.opposingParties.length ? 'Add another name' : 'Type an opposing party name'}
            value={opposingDraft}
          />
          <button className="secondary-button conflict-party-add" onClick={addOpposingParty} type="button"><Plus size={16} />Add</button>
        </div>
        {form.opposingParties.length > 0 && <div className="conflict-chip-list">
          {form.opposingParties.map((party) => <span className="conflict-chip" key={party}>{party}<button aria-label={`Remove ${party}`} onClick={() => removeOpposingParty(party)} type="button"><X size={15} /></button></span>)}
        </div>}
      </label>
    </div>

    <div className="conflict-section-heading"><div><h3>Related parties</h3><p>Add a party and identify which side they are connected to.</p></div></div>
    <div className="conflict-party-field conflict-related-field">
      <div className="conflict-party-entry-row conflict-related-entry-row">
        <input
          aria-label="Related party name"
          onChange={(event) => setRelatedDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              addRelatedParty()
            }
          }}
          placeholder="Person, company or department"
          value={relatedDraft}
        />
        <select aria-label="Related party side" onChange={(event) => setRelatedSide(event.target.value)} value={relatedSide}><option value="client">Client side</option><option value="opposing">Opposing side</option></select>
        <button className="secondary-button conflict-party-add" onClick={addRelatedParty} type="button"><Plus size={16} />Add</button>
      </div>
      {form.relatedParties.length > 0 && <div className="conflict-chip-list">
        {form.relatedParties.map((party, index) => <span className="conflict-chip" key={`${party.name}-${party.side}`}>{party.name}<small>{party.side === 'opposing' ? 'Opposing side' : 'Client side'}</small><button aria-label={`Remove ${party.name}`} onClick={() => removeRelatedParty(index)} type="button"><X size={15} /></button></span>)}
      </div>}
    </div>

    <div className="conflict-section-heading"><div><h3>Matter and identifiers</h3><p>Identifiers give more reliable results than names.</p></div></div>
    <div className="conflict-details-grid conflict-identifiers-grid">
      <label><span>Matter type <small>(optional)</small></span><select onChange={(event) => setValue('matterType', event.target.value)} value={form.matterType}><option value="">Select type</option>{matterTypes.map((matter) => <option key={matter}>{matter}</option>)}</select></label>
      <span aria-hidden="true" className="conflict-grid-spacer" />
      <label><span>Prospective client CNIC</span><input aria-describedby={cnicErrors.client ? 'client-cnic-error' : undefined} aria-invalid={Boolean(cnicErrors.client)} inputMode="numeric" onChange={(event) => setValue('clientCnic', event.target.value)} placeholder="35202-1234567-1" value={form.clientCnic} />{cnicErrors.client && <small className="conflict-field-error" id="client-cnic-error" role="alert">{cnicErrors.client}</small>}</label>
      <label><span>Opposing party CNIC</span><input aria-describedby={cnicErrors.opposing ? 'opposing-cnic-error' : undefined} aria-invalid={Boolean(cnicErrors.opposing)} inputMode="numeric" onChange={(event) => setValue('opposingCnic', event.target.value)} placeholder="37405-1234567-3" value={form.opposingCnic} />{cnicErrors.opposing && <small className="conflict-field-error" id="opposing-cnic-error" role="alert">{cnicErrors.opposing}</small>}</label>
      <label><span>Identifier type</span><select onChange={(event) => setValue('identifierType', event.target.value)} value={form.identifierType}><option value="NTN">NTN</option><option value="STRN">STRN</option><option value="SECP">SECP registration</option></select></label>
      <label><span>Company identifier</span><input onChange={(event) => setValue('identifierValue', event.target.value)} placeholder="Enter identifier value" value={form.identifierValue} /></label>
    </div>
  </>
}

export default ConflictPartyFields
