import { useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { buttonLight, card, input } from '../../components/ui';
import { dayString } from '../../utils';

const nextStep = {
  placed: { status: 'preparing', label: 'Start cooking' },
  preparing: { status: 'served', label: 'Mark served' },
};
const statusLabels = { placed: 'Not started', preparing: 'Cooking', served: 'Served' };

function Slot({ title, slot, run, busy }) {
  return (
    <section className={`${card} mt-4 p-4`} data-slot={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-sm text-stone-600">
          {slot.guests} {slot.guests === 1 ? 'guest' : 'guests'} · {slot.groups} {slot.groups === 1 ? 'group' : 'groups'} · {slot.tickets.length} pre-ordered
        </p>
      </div>

      {slot.dishes.length === 0 ? (
        <p className="mt-3 text-sm text-stone-600">No pre-orders yet.</p>
      ) : (
        <>
          <ul className="mt-3 flex flex-wrap gap-2">
            {slot.dishes.map((dish) => (
              <li key={dish.name} className="rounded-md bg-orange-50 px-2.5 py-1 text-sm text-orange-900">
                <strong>{dish.quantity}</strong> {dish.name}
              </li>
            ))}
          </ul>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-orange-700">Orders by group</summary>
            <ul className="mt-2 divide-y divide-stone-100">
              {slot.tickets.map((t) => (
                <li key={t.id} data-ticket={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <span className="font-medium">{t.name}</span> · {t.where} · {statusLabels[t.status]}
                    <span className="block text-stone-600">{t.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span>
                  </span>
                  {nextStep[t.status] && (
                    <button className={buttonLight} disabled={busy}
                      onClick={() => run(t.id, nextStep[t.status].status)}>
                      {nextStep[t.status].label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}

export default function Kitchen() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(dayString());

  const { data, isPending, error } = useQuery({
    queryKey: ['prep-summary', date],
    queryFn: () => api.get('/prep/summary', { params: { date } }).then((res) => res.data),
    refetchInterval: 10000,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const move = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/orders/${id}/status`, { status }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['prep-summary'] }),
  });
  const run = (id, status) => move.mutate({ id, status });

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">Kitchen prep summary</h1>
        <label className="text-sm font-medium">
          Day
          <input className={`${input} mt-1`} type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>

      {move.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(move.error)}</p>}
      {isPending && <p className="mt-6 text-stone-500">Loading...</p>}
      {error && <p className="mt-6 text-red-700">{errorMessage(error)}</p>}

      {data && (
        <>
          {data.waiting.groups > 0 && (
            <Slot title="Live queue, not seated yet" slot={data.waiting} run={run} busy={move.isPending} />
          )}
          {data.slots.length === 0 && (
            <p className="mt-6 text-stone-600">No bookings or seated groups on this day.</p>
          )}
          {data.slots.map((slot) => (
            <Slot key={slot.label} title={slot.label} slot={slot} run={run} busy={move.isPending} />
          ))}
        </>
      )}
    </div>
  );
}
