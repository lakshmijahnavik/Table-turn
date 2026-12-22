// The demand forecast. No database code here: numbers in, numbers out.
//
// To predict how many portions will sell on a target day, we combine two ideas:
//   1. Same-weekday average: the last 4 Fridays (if the target is a Friday),
//      with recent weeks counting more: weights 4, 3, 2, 1. This is the base.
//   2. Moving averages: compare the last 7 days with the last 28 days to see if the
//      restaurant is getting busier or quieter, and nudge the base by 30% of the gap.
// forecast = same-weekday average + 0.3 * (7-day average - 28-day average)
//
// Why not mix the 7-day average in directly? It contains Saturdays and Sundays,
// so it would drag a Tuesday forecast up and a Saturday forecast down.

const WEEK_WEIGHTS = [4, 3, 2, 1]; // 1 week ago, 2, 3, 4 weeks ago
const SHORT_DAYS = 7;
const LONG_DAYS = 28;
const TREND_SHARE = 0.3;
const SAFETY_BUFFER = 0.1; // suggest preparing 10% more than the forecast

// '2026-12-17' plus -7 -> '2026-12-10'
function addDays(day, n) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

// history: Map of 'YYYY-MM-DD' -> portions sold. A day that was not logged is simply absent.
function sameWeekdayAverage(history, target) {
  let total = 0;
  let weights = 0;
  WEEK_WEIGHTS.forEach((weight, i) => {
    const sold = history.get(addDays(target, -7 * (i + 1)));
    if (sold === undefined) return; // skip missing weeks; do not treat them as zero
    total += weight * sold;
    weights += weight;
  });
  return weights ? total / weights : null;
}

// Plain average of the `days` days ending on `lastDay`.
function movingAverage(history, lastDay, days) {
  const values = [];
  for (let i = 0; i < days; i++) {
    const sold = history.get(addDays(lastDay, -i));
    if (sold !== undefined) values.push(sold);
  }
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

// `knownUntil` is the last day whose sales we are allowed to look at.
// It must be before the target, otherwise we would be peeking at the answer.
function forecastFor(history, target, knownUntil = addDays(target, -1)) {
  const known = new Map([...history].filter(([day]) => day <= knownUntil && day < target));
  const weekday = sameWeekdayAverage(known, target);
  const recent = movingAverage(known, knownUntil, SHORT_DAYS);
  const usual = movingAverage(known, knownUntil, LONG_DAYS);
  const trend = recent !== null && usual !== null ? TREND_SHARE * (recent - usual) : 0;

  // With no same-weekday data at all, the recent average is the best we have.
  const base = weekday ?? recent;
  const value = base === null ? null : Math.max(0, base + trend);

  return { weekday, trend, forecast: value };
}

function suggestedPrep(forecast, preordered) {
  // The tiny subtraction stops floating point from turning 11.000000000000002 into 12.
  const fromForecast = forecast === null ? 0 : Math.ceil(forecast * (1 + SAFETY_BUFFER) - 1e-9);
  return Math.max(fromForecast, preordered); // never suggest less than what is already ordered
}

// MAPE = Mean Absolute Percentage Error: on average, how many percent off were we?
// pairs: [{ actual, predicted }]. Days with 0 actual sales are skipped (cannot divide by 0).
function mape(pairs) {
  const usable = pairs.filter((p) => p.actual > 0 && p.predicted !== null);
  if (usable.length === 0) return null;
  const sum = usable.reduce((s, p) => s + Math.abs(p.actual - p.predicted) / p.actual, 0);
  return (sum / usable.length) * 100;
}

// Walk forward through the last `testDays` days. For each day, forecast it using
// ONLY the days before it, then compare with what really sold.
// We also score a naive guess ("same as this day last week") as a baseline.
function backtest(history, lastDay, testDays = 30) {
  const model = [];
  const naive = [];
  for (let i = testDays - 1; i >= 0; i--) {
    const day = addDays(lastDay, -i);
    const actual = history.get(day);
    const lastWeek = history.get(addDays(day, -7));
    if (actual === undefined || lastWeek === undefined) continue; // score both on the same days
    model.push({ day, actual, predicted: forecastFor(history, day).forecast });
    naive.push({ day, actual, predicted: lastWeek });
  }
  return { days: model.length, mape: mape(model), naiveMape: mape(naive), points: model };
}

module.exports = { addDays, sameWeekdayAverage, movingAverage, forecastFor, suggestedPrep, mape, backtest };
