const f = require('../../src/services/forecast');

const history = new Map([
  ['2026-12-11', 20], ['2026-12-04', 16], ['2026-11-27', 18], ['2026-11-20', 10],
]);

describe('demand forecast', () => {
  test('weights recent weeks more heavily', () => {
    expect(f.sameWeekdayAverage(history, '2026-12-18')).toBeCloseTo(17.4);
  });

  test('a week with no log is skipped, not counted as zero', () => {
    expect(f.sameWeekdayAverage(new Map([['2026-12-11', 20]]), '2026-12-18')).toBe(20);
  });

  test('moving average uses only the requested number of days', () => {
    const h = new Map([['2026-12-10', 10], ['2026-12-09', 20], ['2026-12-01', 999]]);
    expect(f.movingAverage(h, '2026-12-10', 7)).toBe(15);
  });

  test('never looks at the target day itself (no data leakage)', () => {
    const peeking = new Map(history).set('2026-12-18', 9999);
    expect(f.forecastFor(peeking, '2026-12-18')).toEqual(f.forecastFor(history, '2026-12-18'));
  });

  test('returns null with no history', () => {
    expect(f.forecastFor(new Map(), '2026-12-18').forecast).toBeNull();
  });

  test('suggestion adds 10% and rounds up', () => {
    expect(f.suggestedPrep(18, 0)).toBe(20);
    expect(f.suggestedPrep(10, 0)).toBe(11);
  });

  test('suggestion is never below what is already pre-ordered', () => {
    expect(f.suggestedPrep(4, 9)).toBe(9);
  });

  test('MAPE, checked by hand, skipping days with zero sales', () => {
    const pairs = [{ actual: 100, predicted: 90 }, { actual: 50, predicted: 60 }, { actual: 0, predicted: 5 }];
    expect(f.mape(pairs)).toBeCloseTo(15);
  });

  test('backtest of perfectly repeating sales has zero error', () => {
    const flat = new Map();
    for (let i = 0; i < 70; i++) flat.set(f.addDays('2026-12-16', -i), 30);
    const result = f.backtest(flat, '2026-12-16', 30);
    expect(result.days).toBe(30);
    expect(result.mape).toBeCloseTo(0);
  });
});
