import type { ClubScheduleMatch } from '../types';

export function filterMatchesByDate(matches: ClubScheduleMatch[], dateStart?: string, dateEnd?: string) {
    const start = parseDateInput(dateStart);
    const end = parseDateInput(dateEnd);

    if (!start && !end) {
        return matches;
    }

    return matches.filter((match) => {
        const matchDate = parseMatchDate(match.date);

        if (!matchDate) {
            return false;
        }

        if (start && matchDate < start) {
            return false;
        }

        if (end && matchDate > end) {
            return false;
        }

        return true;
    });
}

export function getInitialSeason(value?: string) {
    const normalized = normalizeBackendSeason(value);

    if (normalized) {
        return normalized;
    }

    return getCurrentBackendSeason();
}

export function normalizeBackendSeason(value?: string) {
    const raw = String(value ?? '').trim();

    if (!raw) {
        return undefined;
    }

    const slashMatch = raw.match(/^(\d{2})\/(\d{2})$/);
    if (slashMatch) {
        return `${slashMatch[1]}--${slashMatch[2]}`;
    }

    const dashMatch = raw.match(/^(\d{2})--(\d{2})$/);
    if (dashMatch) {
        return `${dashMatch[1]}--${dashMatch[2]}`;
    }

    return raw;
}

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

export function isValidDateInput(value?: string) {
    const raw = String(value ?? '').trim();

    if (!raw) {
        return true;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        return false;
    }

    return Boolean(parseDateInput(raw));
}

export function parseDateInput(value?: string) {
    const raw = String(value ?? '').trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) {
        return undefined;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = startOfDay(new Date(year, month - 1, day));

    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
        return undefined;
    }

    return date;
}

export function formatDateInput(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function addMonths(date: Date, amount: number) {
    return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function buildCalendarMonthDays(monthDate: Date) {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const firstWeekdayMondayBased = (firstDay.getDay() + 6) % 7;
    const days: (Date | null)[] = [];

    for (let index = 0; index < firstWeekdayMondayBased; index += 1) {
        days.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
        days.push(new Date(year, month, day));
    }

    while (days.length % 7 !== 0) {
        days.push(null);
    }

    return days;
}

export function getDateKey(value?: string) {
    const date = parseMatchDate(value);

    if (!date) {
        return '9999-99-99';
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function compareDateKeys(left: string, right: string) {
    if (left === '9999-99-99' && right !== '9999-99-99') return 1;
    if (right === '9999-99-99' && left !== '9999-99-99') return -1;

    return left.localeCompare(right);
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
        return Number.MAX_SAFE_INTEGER;
    }

    return Number(match[1]) * 60 + Number(match[2]);
}
