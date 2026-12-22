// The wait-time formula. No database code here: numbers in, numbers out,
// which makes it easy to test and to explain.
//
// The idea: act out the queue in our head.
//   1. For every table, write down when it is busy (in minutes from now).
//   2. Take the waiting groups in the order they joined.
//   3. Give each group the fitting table that can take them soonest,
//      and mark that table busy for one more meal.
//   4. A group's estimated wait is the minute at which they got their table.

const MIN_REMAINING = 5; // a group that has overstayed is assumed to need 5 more minutes

// How many more minutes a seated group will probably stay.
function remainingMinutes(avgDiningMinutes, minutesSeated) {
  return Math.max(MIN_REMAINING, avgDiningMinutes - minutesSeated);
}

// The first minute at which this table is free for `duration` minutes in a row.
// `busy` is a list of { from, to } in minutes from now.
function earliestStart(busy, duration) {
  let t = 0;
  const inOrder = [...busy].sort((a, b) => a.from - b.from);
  for (const period of inOrder) {
    if (t + duration <= period.from) break; // the meal fits in the gap before this
    if (t < period.to) t = period.to; // otherwise wait until this period is over
  }
  return t;
}

// tables: [{ capacity, busy: [{ from, to }] }]
// groups: [{ partySize }] in queue order
// Returns one number per group: minutes to wait, or null if no table is big enough.
function estimateWaits(tables, groups, avgDiningMinutes) {
  // Work on a copy, so we do not change the caller's data.
  const plan = tables.map((t) => ({ capacity: t.capacity, busy: [...t.busy] }));

  return groups.map((group) => {
    let best = null;
    for (const table of plan) {
      if (table.capacity < group.partySize) continue;
      const start = earliestStart(table.busy, avgDiningMinutes);
      const sooner = !best || start < best.start;
      const sameTimeButSmaller = best && start === best.start && table.capacity < best.table.capacity;
      if (sooner || sameTimeButSmaller) best = { table, start };
    }
    if (!best) return null;

    best.table.busy.push({ from: best.start, to: best.start + avgDiningMinutes });
    return Math.ceil(best.start);
  });
}

module.exports = { remainingMinutes, earliestStart, estimateWaits };
