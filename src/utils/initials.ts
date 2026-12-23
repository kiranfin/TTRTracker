// Initials from names, without React. Avatar and the home screen widgets use the same.

/** "Max Mustermann" becomes "MM", a single word "MU". */
export function getInitials(name?: string | null) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// Zahl der Mannschaft am Ende: "II", "III", "2"
const TEAM_NUMBER = /\s+(?:[IVX]{1,4}|\d{1,2})$/;
// Vereinsformen vorn: "TTV", "SV", "TSV", "VfL", "SpVgg"
const CLUB_FORM = /^(?:[A-ZÄÖÜ]{2,5}|VfL|VfB|VfR|TuS|TuRa|SpVgg|Spvgg)$/;

/** Name of the team without the numbering at the end: "TTV Pleidelsheim II" becomes "TTV Pleidelsheim". */
function stripTeamNumber(name: string) {
  return name.trim().replace(TEAM_NUMBER, '');
}

/** Initials of a team from club and place: "TTV Pleidelsheim II" becomes "TP", "SV Musterstadt" becomes "SM". */
export function getTeamInitials(name?: string | null) {
  return getInitials(stripTeamNumber(String(name ?? '')));
}

/**
 * Short name without the club form in front: "TTV Pleidelsheim II" becomes "Pleidelsheim II". A single word
 * stays.
 */
export function getTeamShortName(name?: string | null) {
  const full = String(name ?? '').trim();
  const words = full.split(/\s+/).filter(Boolean);

  return words.length > 1 && CLUB_FORM.test(words[0]) ? words.slice(1).join(' ') : full;
}
