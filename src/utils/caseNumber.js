/**
 * The court case number to show for a case, or "Not assigned".
 *
 * Only the number entered by the lawyer (case_number) is shown. The API's
 * case_no falls back to an internal id ("CASE-12") and must not be displayed
 * as if it were a court number.
 */
export const NOT_ASSIGNED_CASE_NUMBER = 'Not assigned'

export function displayCaseNumber(caseItem, fallback = NOT_ASSIGNED_CASE_NUMBER) {
  const value = String(caseItem?.case_number || '').trim()
  return value || fallback
}
