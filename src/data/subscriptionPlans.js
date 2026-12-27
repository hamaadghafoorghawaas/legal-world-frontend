export function asPlanList(payload) {
  const plans = Array.isArray(payload) ? payload : payload?.results || payload?.data || []
  return plans.map((plan) => ({
    id: plan.id,
    planKey: plan.plan_key,
    name: plan.plan || plan.name || plan.plan_key,
    audience: plan.audience || (String(plan.plan_key).startsWith('law_firm') ? 'Law Firm' : 'Individual Lawyer'),
    color: plan.tone || plan.color || 'blue',
    monthly: plan.monthly || formatPkr(plan.monthly_price_pkr),
    yearly: plan.yearly || formatPkr(plan.yearly_price_pkr),
    monthlyPrice: Number(plan.monthly_price_pkr ?? plan.monthly_value ?? plan.monthlyValue ?? 0),
    yearlyPrice: Number(plan.yearly_price_pkr ?? 0),
    route: plan.route || (String(plan.plan_key).startsWith('law_firm') ? '/signup/law-firm' : '/signup/individual'),
    button: plan.button || 'Select plan',
    features: Array.isArray(plan.features) ? plan.features : [],
    popular: Boolean(plan.popular),
    enterprise: plan.plan_key === 'enterprise',
  }))
}

export function formatPkr(value) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? `PKR ${amount.toLocaleString()}` : 'Custom Pricing'
}

export function formatMinorPkr(value) {
  const amount = Number(value) / 100
  return Number.isFinite(amount) ? `PKR ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : ''
}

export function isPlanForWorkspace(planKey, currentPlanKey) {
  if (!planKey || !currentPlanKey) return true

  // Plan keys are admin-managed and older records are not consistently cased
  // (for example `Individual_lawyer_basic`). Compare normalized keys so all
  // plans for the current workspace audience remain visible.
  const normalizedPlanKey = String(planKey).trim().toLowerCase()
  const normalizedCurrentPlanKey = String(currentPlanKey).trim().toLowerCase()

  if (normalizedCurrentPlanKey.startsWith('individual_')) {
    return normalizedPlanKey.startsWith('individual_')
  }
  if (normalizedCurrentPlanKey.startsWith('law_firm_')) {
    return normalizedPlanKey.startsWith('law_firm_')
  }
  return normalizedPlanKey === normalizedCurrentPlanKey
}
