const { toDate, slotOf, slotsForDay, blocksFor } = require('../../src/utils/slots');

const place = (open, close, minutes = 60) => ({ openingHours: { open, close }, avgDiningMinutes: minutes });

describe('time slots', () => {
  test('times are read in Indian time, whatever the server timezone', () => {
    expect(toDate('2026-12-20', '19:30').toISOString()).toBe('2026-12-20T14:00:00.000Z');
  });

  test('the last meal finishes by closing time', () => {
    const slots = slotsForDay(place('11:00', '14:00'), '2026-12-20');
    expect(slots.map((s) => s.time)).toEqual(['11:00', '11:30', '12:00', '12:30', '13:00']);
  });

  test('works for a restaurant that closes after midnight', () => {
    const slots = slotsForDay(place('18:00', '01:00'), '2026-12-20');
    expect(slots[0].time).toBe('18:00');
    expect(slots.at(-1).time).toBe('00:00');
  });

  test('a 40 minute booking holds three 15-minute blocks', () => {
    expect(blocksFor(toDate('2026-12-20', '19:00'), toDate('2026-12-20', '19:40'))).toHaveLength(3);
  });

  test('back-to-back bookings share no blocks', () => {
    const first = blocksFor(toDate('2026-12-20', '19:00'), toDate('2026-12-20', '20:00'));
    const second = blocksFor(toDate('2026-12-20', '20:00'), toDate('2026-12-20', '21:00'));
    expect(first.filter((b) => second.includes(b))).toEqual([]);
  });

  test('lunch ends at 4 PM', () => {
    expect(slotOf(toDate('2026-12-20', '15:59'))).toBe('lunch');
    expect(slotOf(toDate('2026-12-20', '16:00'))).toBe('dinner');
  });
});
