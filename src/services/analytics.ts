import { RecommendationLogEntry } from './storage';

/**
 * ANALYTICS
 * ---------
 * Turns the list of Find Food searches (the "recommendation log") into the
 * numbers shown on the administrator dashboard. Nothing is invented: if nobody
 * has searched yet, the numbers are 0.
 */
export interface AnalyticsSummary {
  totalRequests: number;
  averageTopScore: number;       // average score of the best result, only searches with results
  acceptedPercent: number;       // meals chosen / searches
  budgetSafePercent: number;     // searches whose shown meals all stay within the budget
  dietCompatiblePercent: number; // searches whose best result suits the diet
  activity: { day: string; searches: number }[]; // searches per day, last 7 days
}

const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);

export function summarizeLog(log: RecommendationLogEntry[], mealsChosen: number): AnalyticsSummary {
  const withResults = log.filter((l) => l.resultCount > 0);

  // searches per day for the last 7 days (oldest first)
  const activity: AnalyticsSummary['activity'] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - i);
    const key = day.toDateString();
    activity.push({
      day: day.toLocaleDateString('en-US', { weekday: 'short' }),
      searches: log.filter((l) => new Date(l.date).toDateString() === key).length,
    });
  }

  return {
    totalRequests: log.length,
    averageTopScore: withResults.length ? Math.round(withResults.reduce((s, l) => s + l.topScore, 0) / withResults.length) : 0,
    acceptedPercent: Math.min(100, percent(mealsChosen, log.length)),
    budgetSafePercent: percent(withResults.filter((l) => l.withinBudget).length, withResults.length),
    dietCompatiblePercent: percent(withResults.filter((l) => l.dietCompatible).length, withResults.length),
    activity,
  };
}
