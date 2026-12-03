import type { MeClub } from '@/src/storage/meClub';
import type { TableRow } from '@/src/types/tttracker';

export function normalizeTeamName(value?: string) {
    return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Eigene Mannschaft: Vereinsnummer passt oder der Mannschaftsname enthält den gespeicherten Vereinsnamen.
export function isOwnTeam(row: TableRow, teamName: string, meClub: MeClub | null) {
    if (!meClub) return false;

    if (row.clubId && String(row.clubId) === meClub.clubNumber) return true;

    const clubName = normalizeTeamName(meClub.clubName ?? meClub.title);

    return clubName.length > 2 && normalizeTeamName(teamName).includes(clubName);
}

/**
 * Die Zeile einer bekannten Mannschaft (etwa die im Widget gewählte): zuerst über die Mannschafts-ID, dann über den
 * Namen. Fehlt beides, gilt die Regel der Tabellenseite (Verein stimmt). -1, wenn keine Zeile passt.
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
