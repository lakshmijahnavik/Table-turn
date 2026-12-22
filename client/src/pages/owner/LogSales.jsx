import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { button, card, input } from '../../components/ui';
import { dayString } from '../../utils';

function LogForm({ date, slot, rows }) {
  const queryClient = useQueryClient();
  // Text in the boxes, keyed by dish id: { "<id>": { prepared: "12", sold: "9" } }
  const [values, setValues] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.menuItem, { prepared: r.prepared ?? '', sold: r.sold ?? '' }]))
  );

  const save = useMutation({
    mutationFn: (filled) => api.put('/prep/logs', { date, slot, rows: filled }),
    onSuccess: () => {
      // The report and the forecast are built from these numbers, so refetch them.
      for (const key of ['waste', 'forecast', 'accuracy']) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  function set(id, field, text) {
    save.reset();
    setValues({ ...values, [id]: { ...values[id], [field]: text } });
  }

  const isFilled = (v) => v.prepared !== '' && v.sold !== '';
  const isHalf = (v) => (v.prepared === '') !== (v.sold === '');
  const tooMany = (v) => isFilled(v) && Number(v.sold) > Number(v.prepared);

  const filled = rows
    .filter((r) => isFilled(values[r.menuItem]))
    .map((r) => ({ menuItem: r.menuItem, prepared: Number(values[r.menuItem].prepared), sold: Number(values[r.menuItem].sold) }));
  const problem = rows.some((r) => tooMany(values[r.menuItem]))
    ? 'Sold cannot be more than prepared.'
    : rows.some((r) => isHalf(values[r.menuItem]))
      ? 'Fill in both numbers for a dish, or leave both empty.'
      : null;

  if (rows.length === 0) return <p className="mt-6 text-stone-600">Add dishes to your menu first.</p>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(filled); }}>
      <div className={`${card} mt-5 overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-stone-600">
            <tr>
              <th className="px-3 py-2 font-medium">Dish</th>
              <th className="w-24 px-2 py-2 font-medium">Prepared</th>
              <th className="w-24 px-2 py-2 font-medium">Sold</th>
              <th className="w-20 px-3 py-2 text-right font-medium">Wasted</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const v = values[r.menuItem];
              return (
                <tr key={r.menuItem} data-name={r.name} className="border-t border-stone-100">
                  <td className="px-3 py-1.5">{r.name}</td>
                  {['prepared', 'sold'].map((field) => (
                    <td key={field} className="px-2 py-1.5">
                      <input className={`${input} !px-2 !py-1`} type="number" min="0" max="10000" step="1"
                        aria-label={`${r.name} ${field}`} value={v[field]} onChange={(e) => set(r.menuItem, field, e.target.value)} />
                    </td>
                  ))}
                  <td className="px-3 py-1.5 text-right tabular-nums" data-testid="wasted">
                    {isFilled(v) && !tooMany(v) ? Number(v.prepared) - Number(v.sold) : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {problem && <p className="mt-3 text-sm text-amber-800">{problem}</p>}
      {save.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(save.error)}</p>}
      {save.isSuccess && <p role="status" className="mt-3 text-sm text-green-800">Saved.</p>}
      <button className={`${button} mt-4`} disabled={Boolean(problem) || filled.length === 0 || save.isPending}>
        {save.isPending ? 'Saving...' : 'Save log'}
      </button>
    </form>
  );
}

export default function LogSales() {
  const [date, setDate] = useState(dayString());
  const [slot, setSlot] = useState('lunch');

  const { data, isPending, error } = useQuery({
    queryKey: ['prep-logs', date, slot],
    queryFn: () => api.get('/prep/logs', { params: { date, slot } }).then((res) => res.data.rows),
    gcTime: 0, // always load fresh numbers into the form
    refetchOnWindowFocus: false, // do not overwrite what someone is typing
    retry: false,
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Log prepared and sold</h1>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Day
          <input className={`${input} mt-1`} type="date" value={date} max={dayString()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <label className="text-sm font-medium">
          Meal
          <select className={`${input} mt-1`} value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="lunch">Lunch (before 4 PM)</option>
            <option value="dinner">Dinner (4 PM onwards)</option>
          </select>
        </label>
      </div>
      {isPending && <p className="mt-6 text-stone-500">Loading...</p>}
      {error && <p className="mt-6 text-red-700">{errorMessage(error)}</p>}
      {/* The key gives us a fresh form whenever the day or meal changes. */}
      {data && <LogForm key={`${date}-${slot}`} date={date} slot={slot} rows={data} />}
    </div>
  );
}
