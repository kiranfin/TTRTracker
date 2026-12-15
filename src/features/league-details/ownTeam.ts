import type { MeClub } from '@/src/storage/meClub';
import type { TableRow } from '@/src/types/tttracker';

export function normalizeTeamName(value?: string) {
    return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Own team: club number matches or the team name contains the stored club name.
export function isOwnTeam(row: TableRow, teamName: string, meClub: MeClub | null) {
    if (!meClub) return false;

    if (row.clubId && String(row.clubId) === meClub.clubNumber) return true;

    const clubName = normalizeTeamName(meClub.clubName ?? meClub.title);

    return clubName.length > 2 && normalizeTeamName(teamName).includes(clubName);
}

/**
 * The row of a known team (for example the one chosen in the widget): first via the team ID, then via the
 * name. If both are missing, the rule of the table page applies (club matches). -1 if no row fits.
 */
export function findOwnRowIndex(rows: TableRow[], team: { teamId?: string; teamName: string }, meClub: MeClub | null) {
    if (team.teamId) {
        const byId = rows.findIndex((row) => row.id === team.teamId);

        if (byId >= 0) return byId;
    }

    const wanted = normalizeTeamName(team.teamName);
    const byName = rows.findIndex((row) => normalizeTeamName(row.teamName) === wanted);

    if (byName >= 0) return byName;

    return rows.findIndex((row) => isOwnTeam(row, row.teamName, meClub));
}
