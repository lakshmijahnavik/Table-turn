const { groupIntoSlots } = require('../../src/services/prepSummary');
const { toDate } = require('../../src/utils/slots');

const day = '2026-12-20';
const visit = (time, partySize, items) => ({
  name: 'Guest', where: 'Table T1', partySize, time: toDate(day, time),
  order: items ? { _id: time, status: 'placed', items } : null,
});
const names = new Map([['b', 'Biryani']]);

describe('kitchen prep summary', () => {
  test('groups guests and dishes into 90-minute slots', () => {
    const visits = [
      visit('12:30', 4, [{ menuItem: 'b', quantity: 3 }]),
      visit('13:59', 2, [{ menuItem: 'b', quantity: 2 }]),
      visit('14:00', 6, null),
    ];
    const slots = groupIntoSlots(visits, names, toDate(day, '00:00'));
    expect(slots).toHaveLength(2);
    expect(slots[0]).toMatchObject({ label: '12:30 PM to 2:00 PM', guests: 6, groups: 2 });
    expect(slots[0].dishes).toEqual([{ name: 'Biryani', quantity: 5 }]);
    expect(slots[1]).toMatchObject({ label: '2:00 PM to 3:30 PM', guests: 6, dishes: [] });
  });
});
