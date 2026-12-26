// Mirrors LegalWorld/account/profile_options.py: the API accepts only these values.
export const PROVINCES = [
  'Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Jammu and Kashmir',
]

export const BAR_COUNCILS = [
  'Pakistan Bar Council', 'Punjab Bar Council', 'Sindh Bar Council', 'Khyber Pakhtunkhwa Bar Council', 'Balochistan Bar Council',
  'Islamabad Bar Council', 'Gilgit-Baltistan Bar Council', 'Azad Jammu and Kashmir Bar Council',
]

export const PRACTISING_COURTS = [
  'Supreme Court of Pakistan', 'Federal Shariat Court', 'Lahore High Court', 'Sindh High Court', 'Peshawar High Court',
  'Balochistan High Court', 'Islamabad High Court', 'District & Sessions Court', 'Civil Court', 'Family Court', 'Banking Court',
  'Labour Court', 'Anti-Terrorism Court', 'Accountability Court', 'Special Court', 'Tribunal',
]

const PROVINCE_ALIASES = { ict: 'Islamabad Capital Territory', islamabad: 'Islamabad Capital Territory', kp: 'Khyber Pakhtunkhwa', kpk: 'Khyber Pakhtunkhwa', gb: 'Gilgit-Baltistan', ajk: 'Azad Jammu and Kashmir' }

/** Maps saved free text such as "ICT" or "punjab" to the list value; other text is returned unchanged. */
export function normalizeProvince(value) {
  const text = String(value || '').trim().replace(/\s+/g, ' ')
  const key = text.toLowerCase()
  return PROVINCES.find((name) => name.toLowerCase() === key) || PROVINCE_ALIASES[key] || text
}

// Suggestions only: lawyers can also type their own.
export const EXPERTISE = [
  'Administrative Law', 'Admiralty and Maritime Law', 'Alternative Dispute Resolution', 'Animal Law', 'Anti-Corruption and Accountability',
  'Antitrust and Competition Law', 'Aviation Law', 'Arbitration', 'Banking and Finance', 'Bankruptcy and Insolvency',
  'Business and Commercial Law', 'Civil Litigation', 'Civil Rights', 'Class Actions', 'Commercial Litigation',
  'Constitutional Law', 'Construction Law', 'Contracts', 'Consumer Protection', 'Corporate Governance', 'Corporate Law',
  'Criminal Defense', 'Criminal Law', 'Customs and Trade Law', 'Cybercrime', 'Data Protection and Privacy', 'Defamation',
  'Disability Law', 'Education Law', 'Employment and Labor Law', 'Elections and Political Law', 'Energy and Natural Resources',
  'Environmental Law', 'Entertainment and Media Law', 'Estate Planning', 'Family Law', 'Financial Regulation', 'Franchising',
  'Healthcare Law', 'Human Rights', 'Immigration and Nationality Law', 'Insurance Law', 'Intellectual Property',
  'International Commercial Law', 'International Humanitarian Law', 'International Trade', 'Islamic Banking and Finance', 'Islamic Law',
  'Judicial Review', 'Juvenile Justice', 'Landlord and Tenant Law', 'Legal Compliance', 'Mediation', 'Medical Negligence',
  'Mergers and Acquisitions', 'Military Law', 'Mining Law', 'Nonprofit and Charity Law', 'Patents', 'Personal Injury',
  'Property and Real Estate', 'Public International Law', 'Public Procurement', 'Refugee and Asylum Law', 'Securities and Capital Markets',
  'Sports Law', 'Succession and Inheritance', 'Tax Law', 'Technology Law', 'Telecommunications Law', 'Trademarks and Copyright',
  'Trusts and Waqf', 'White-Collar Crime', 'Workers’ Compensation',
]
