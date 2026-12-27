import { Link } from 'react-router-dom'

/** Renewal terms shown under every price list, with the legal pages. */
function PricingTerms() {
  return (
    <p className="pricing-terms">
      Prices are in Pakistani rupees. Paid plans renew manually; Legal World never charges a renewal automatically.
      You can mark a plan to end in Settings &gt; Plan &amp; usage; access continues until the end of the period already paid.
      See the <Link to="/website/terms-of-services">Terms of Service</Link> and <Link to="/website/refund-policy">Refund Policy</Link>.
    </p>
  )
}

export default PricingTerms
