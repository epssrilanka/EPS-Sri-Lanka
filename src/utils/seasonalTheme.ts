export type SeasonalThemePhase = 'christmas' | 'new_year' | 'normal';

export interface SeasonalScheduleState {
  colomboDateStr: string;
  heroLoginSeason: SeasonalThemePhase;
  packagesSeason: SeasonalThemePhase;
}

/**
 * Computes Sri Lanka (Asia/Colombo) YYYY-MM-DD date string safely.
 */
export function getColomboDateString(now: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {}
  return now.toISOString().slice(0, 10);
}

/**
 * Seasonal Auto-Schedule (Asia/Colombo):
 * 1) Through 2026-12-31: Christmas theme across Home, Login, and Packages (Santa & Discounts).
 * 2) 2027-01-01 to 2027-01-05: New Year 2027 greetings & festive theme on Home & Login pages.
 * 3) 2027-01-01 to 2027-01-10: New Year 2027 Special Discount showcase on Packages.
 * 4) From 2027-01-06 (Home/Login) and 2027-01-11 (Packages): Normal appearance automatically restored.
 */
export function getSeasonalSchedule(now: Date = new Date()): SeasonalScheduleState {
  const colomboDateStr = getColomboDateString(now);

  let heroLoginSeason: SeasonalThemePhase = 'normal';
  let packagesSeason: SeasonalThemePhase = 'normal';

  if (colomboDateStr <= '2026-12-31') {
    heroLoginSeason = 'christmas';
    packagesSeason = 'christmas';
  } else {
    if (colomboDateStr >= '2027-01-01' && colomboDateStr <= '2027-01-05') {
      heroLoginSeason = 'new_year';
    }
    if (colomboDateStr >= '2027-01-01' && colomboDateStr <= '2027-01-10') {
      packagesSeason = 'new_year';
    }
  }

  return {
    colomboDateStr,
    heroLoginSeason,
    packagesSeason,
  };
}
