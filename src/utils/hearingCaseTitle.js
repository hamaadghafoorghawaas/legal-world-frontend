/**
 * The case name to show for a hearing: the linked case's current name,
 * else the title saved on the hearing (hearings with no linked case).
 */
export function hearingCaseTitle(hearing) {
  return hearing?.case_detail?.name || hearing?.case_title || ''
}
