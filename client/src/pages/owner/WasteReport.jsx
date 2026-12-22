import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errorMessage } from '../../api/client';
import { card } from '../../components/ui';

const BLUE = '#257de0';
const ORANGE = '#f47230';
const GRID = '#e7e5e4';
const tick = { fontSize: 12, fill: '#57534e' };

const shortDate = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const number = (n) => Math.round(n).toLocaleString('en-IN');

function Stat({ label, value }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-sm text-stone-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold" data-stat={label}>{value}</p>
    </div>
  );
}

function Report({ data }) {
  const { totals, daily, dishes } = data;
  if (daily.length === 0) return <p className="mt-6 text-stone-600">Nothing has been logged in this period.</p>;
  const worst = dishes.filter((d) => d.wasted > 0).slice(0, 8);

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Portions prepared" value={number(totals.prepared)} />
        <Stat label="Portions sold" value={number(totals.sold)} />
        <Stat label="Waste rate" value={`${totals.wastePercent.toFixed(1)}%`} />
        <Stat label="Menu value of waste" value={`₹${number(totals.wastedValue)}`} />
      </div>

      <section className={`${card} mt-4 p-4`}>
        <h2 className="font-semibold">Prepared and sold per day</h2>
        <p className="text-sm text-stone-600">Portions. The gap between the lines is waste.</p>
        <div className="mt-3 h-64" data-chart="daily">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={daily} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={32} />
              <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip labelFormatter={shortDate} />
              <Legend wrapperStyle={{ fontSize: 12 }} formatter={(text) => <span style={{ color: '#44403c' }}>{text}</span>} />
              <Line name="Prepared" dataKey="prepared" stroke={ORANGE} strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line name="Sold" dataKey="sold" stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-orange-700">View as a table</summary>
          <div className="mt-2 max-h-64 overflow-auto">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="text-stone-600">
                <tr><th className="text-left font-medium">Day</th><th className="font-medium">Prepared</th><th className="font-medium">Sold</th><th className="font-medium">Wasted</th></tr>
              </thead>
              <tbody>
                {daily.map((d) => (
                  <tr key={d.date} className="border-t border-stone-100">
                    <td className="py-1 text-left">{shortDate(d.date)}</td><td>{d.prepared}</td><td>{d.sold}</td><td>{d.wasted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className={`${card} mt-4 p-4`}>
        <h2 className="font-semibold">Most wasted dishes</h2>
        <p className="text-sm text-stone-600">Portions prepared but not sold.</p>
        {worst.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">No waste was logged in this period.</p>
        ) : (
          <div className="mt-3" style={{ height: worst.length * 38 + 10 }} data-chart="dishes">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={worst} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={140} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval={0} />
                <Tooltip cursor={{ fill: '#f5f5f4' }} />
                <Bar name="Portions wasted" dataKey="wasted" fill={BLUE} barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  <LabelList dataKey="wasted" position="right" style={{ fontSize: 12, fill: '#44403c' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </>
  );
}

export default function WasteReport() {
  const [days, setDays] = useState(30);

  const { data, isPending, error } = useQuery({
    queryKey: ['waste', days],
    queryFn: () => api.get('/prep/waste', { params: { days } }).then((res) => res.data),
    placeholderData: keepPreviousData,
    retry: false,
  });

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Waste report</h1>
        <div className="flex gap-2" role="group" aria-label="Period">
          {[7, 30, 60].map((n) => (
            <button key={n} aria-pressed={n === days} onClick={() => setDays(n)}
              className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm ${n === days ? 'border-orange-700 bg-orange-700 text-white' : 'border-stone-300 bg-white hover:bg-stone-100'}`}>
              {n} days
            </button>
          ))}
        </div>
      </div>
      {isPending && <p className="mt-6 text-stone-500">Loading...</p>}
      {error && <p className="mt-6 text-red-700">{errorMessage(error)}</p>}
      {data && <Report data={data} />}
    </div>
  );
}
