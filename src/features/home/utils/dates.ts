export function getCurrentBackendSeason() {
  const now = new Date();
  const fullYear = now.getFullYear();
  const month = now.getMonth() + 1;
  const startYear = month >= 7 ? fullYear : fullYear - 1;
  const endYear = startYear + 1;

  return `${String(startYear).slice(-2)}--${String(endYear).slice(-2)}`;
}

export function getDefaultSeasonDateRange(season: string) {
  const match = season.match(/^(\d{2})--(\d{2})$/);

  if (!match) {
    return {
      dateStart: '',
      dateEnd: '',
    };
  }

  return {
    dateStart: `20${match[1]}-07-01`,
    dateEnd: `20${match[2]}-06-30`,
  };
}

export function parseMatchDate(value?: string) {
  const raw = String(value ?? '').trim();
  if (!raw) return undefined;

  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return startOfDay(
        new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])),
    );
  }

  const germanMatch = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if (germanMatch) {
    const year =
        germanMatch[3].length === 2 ? 2000 + Number(germanMatch[3]) : Number(germanMatch[3]);

    return startOfDay(new Date(year, Number(germanMatch[2]) - 1, Number(germanMatch[1])));
  }

  const fallback = new Date(raw);
  return Number.isNaN(fallback.getTime()) ? undefined : startOfDay(fallback);
}

export function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function getTimeValue(value?: string) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d{1,2}):(\d{2})/);

  if (!match) {
    return 0;
  }

  return Number(match[1]) * 60 + Number(match[2]);
}
