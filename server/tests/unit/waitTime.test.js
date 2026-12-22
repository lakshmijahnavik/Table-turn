const { remainingMinutes, earliestStart, estimateWaits } = require('../../src/services/waitTime');

const table = (capacity, busyFor = 0) => ({ capacity, busy: busyFor ? [{ from: 0, to: busyFor }] : [] });
const groups = (...sizes) => sizes.map((partySize) => ({ partySize }));

describe('wait-time formula', () => {
  test('matches the worked example in the README', () => {
    const tables = [table(2, 15), table(4, 40), table(4, 25)];
    expect(estimateWaits(tables, groups(2, 4, 2), 60)).toEqual([15, 25, 40]);
  });

  test('no wait while tables are free, then a full meal', () => {
    expect(estimateWaits([table(2), table(4)], groups(2, 2, 2), 60)).toEqual([0, 0, 60]);
  });

  test('a small group is not stuck behind a big group that needs a different table', () => {
    expect(estimateWaits([table(2), table(8, 30)], groups(8, 2), 60)).toEqual([30, 0]);
  });

  test('returns null when no table is big enough', () => {
    expect(estimateWaits([table(4)], groups(9), 60)).toEqual([null]);
  });

  test('does not modify the tables it is given', () => {
    const tables = [table(2)];
    estimateWaits(tables, groups(2, 2), 60);
    expect(tables[0].busy).toEqual([]);
  });

  test('a booking blocks the table if the meal would run into it', () => {
    expect(earliestStart([{ from: 30, to: 90 }], 60)).toBe(90);
    expect(earliestStart([{ from: 70, to: 130 }], 60)).toBe(0);
  });

  test('a group that has overstayed is given 5 more minutes', () => {
    expect(remainingMinutes(60, 95)).toBe(5);
    expect(remainingMinutes(60, 20)).toBe(40);
  });
});
