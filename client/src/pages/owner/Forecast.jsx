import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { card, input } from '../../components/ui';
import { dayString } from '../../utils';

const show = (value) => (value === null ? '-' : value);

function Accuracy() {
  const { data, error } = useQuery({
    queryKey: ['accuracy'],
    queryFn: () => api.get('/prep/accuracy').then((res) => res.data),
    retry: false,
  });
  if (error) return <p className="mt-6 text-sm text-red-700">{errorMessage(error)}</p>;
  if (!data) return null;

  return (
    <section className={`${card} mt-6 p-4`} data-testid="accuracy">
      <h2 className="font-semibold">How accurate is this?</h2>
      <p className="mt-1 text-sm text-stone-600">
        We replayed the last 30 days, forecasting each day using only the days before it, and compared
        the forecast of <em>total portions sold</em> with what really sold. MAPE is the average
        percentage error, so lower is better.
      </p>
      <table className="mt-3 w-full text-right text-sm tabular-nums">
        <thead className="text-stone-600">
          <tr>
            <th className="text-left font-medium">Meal</th>
            <th className="font-medium">This forecast</th>
            <th className="font-medium">Guess "same as last week"</th>
            <th className="font-medium">Days tested</th>
          </tr>
        </thead>
        <tbody>
          {['lunch', 'dinner'].map((slot) => (
            <tr key={slot} data-slot={slot} className="border-t border-stone-100">
              <td className="py-1.5 text-left capitalize">{slot}</td>
              <td>{data[slot].mape === null ? 'Not enough data' : `${data[slot].mape}%`}</td>
              <td>{data[slot].naiveMape === null ? '-' : `${data[slot].naiveMape}%`}</td>
              <td>{data[slot].days}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-stone-500">
        These scores are for the meal as a whole. A single dish sells far fewer portions, so its forecast is less reliable.
      </p>
    </section>
  );
}

export default function Forecast() {
  const [date, setDate] = useState(dayString(1));
  const [slot, setSlot] = useState('lunch');

  const { data, isPending, error } = useQuery({
    queryKey: ['forecast', date, slot],
    queryFn: () => api.get('/prep/forecast', { params: { date, slot } }).then((res) => res.data),
    placeholderData: keepPreviousData,
    retry: false,
  });

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Demand forecast</h1>
      <div className="mt-5 grid max-w-md grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Day
          <input className={`${input} mt-1`} type="date" value={date} min={dayString()} max={dayString(7)} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        <label className="text-sm font-medium">
          Meal
          <select className={`${input} mt-1`} value={slot} onChange={(e) => setSlot(e.target.value)}>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
          </select>
        </label>
      </div>

      {isPending && <p className="mt-6 text-stone-500">Calculating...</p>}
      {error && <p className="mt-6 text-red-700">{errorMessage(error)}</p>}
      {data && !error && (
        <>
          <div className={`${card} mt-5 overflow-x-auto`}>
            <table className="w-full min-w-[36rem] text-right text-sm tabular-nums">
              <thead className="bg-stone-100 text-stone-600">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Dish</th>
                  <th className="px-3 py-2 font-medium">Same weekday</th>
                  <th className="px-3 py-2 font-medium">Trend</th>
                  <th className="px-3 py-2 font-medium">Forecast</th>
                  <th className="px-3 py-2 font-medium">Pre-ordered</th>
                  <th className="px-3 py-2 font-medium">Suggested prep</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.menuItem} data-name={item.name} className="border-t border-stone-100">
                    <td className="px-3 py-2 text-left">{item.name}</td>
                    <td className="px-3 py-2">{show(item.weekdayAverage)}</td>
                    <td className="px-3 py-2">{item.trend > 0 ? `+${item.trend}` : item.trend}</td>
                    <td className="px-3 py-2">{show(item.forecast)}</td>
                    <td className="px-3 py-2">{item.preordered}</td>
                    <td className="px-3 py-2 font-semibold">{item.suggested}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-stone-600">
            Forecast = same-weekday average + trend. The trend is 30% of the difference between the last 7 days and
            the last 28 days, so it is positive when this dish has been selling more than usual. Suggested prep adds a 10% buffer and is
            never below what is already pre-ordered. Use it to reduce waste, alongside what you know about the day
            (a festival, rain, a big party).
          </p>
        </>
      )}
      <Accuracy />
    </div>
  );
}
