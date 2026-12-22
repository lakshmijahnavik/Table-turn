import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { buttonLight, card } from '../components/ui';
import { formatDateTime } from '../utils';

const statusLabels = {
  confirmed: 'Confirmed',
  seated: 'Seated',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No show',
};

function BookingList({ title, bookings, emptyText, onCancel, busy }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      {bookings.length === 0 && <p className="mt-2 text-sm text-stone-600">{emptyText}</p>}
      <ul className="mt-3 space-y-3">
        {bookings.map((b) => {
          const canChange = b.status === 'confirmed' && new Date(b.startTime) > new Date();
          return (
            <li key={b._id} data-id={b._id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
              <div className="text-sm">
                <p className="font-medium">{b.restaurant?.name ?? 'Restaurant removed'}</p>
                <p className="text-stone-600">
                  {formatDateTime(b.startTime)} · {b.partySize} {b.partySize === 1 ? 'guest' : 'guests'}
                  {b.table && ` · Table ${b.table.label}`}
                </p>
                <p className={`mt-1 ${b.status === 'cancelled' ? 'text-stone-500' : 'text-green-800'}`}>
                  {statusLabels[b.status]}
                </p>
              </div>
              {canChange && (
                <div className="flex flex-wrap gap-2">
                  <Link to={`/bookings/${b._id}/pre-order`} className={buttonLight}>Pre-order food</Link>
                  <Link to={`/bookings/${b._id}/reschedule`} className={buttonLight}>Reschedule</Link>
                  <button className={buttonLight} disabled={busy} onClick={() => onCancel(b)}>Cancel</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function MyBookings() {
  const queryClient = useQueryClient();

  const { data: bookings, isPending, error } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => api.get('/bookings/mine').then((res) => res.data.bookings),
  });

  const cancel = useMutation({
    mutationFn: (id) => api.patch(`/bookings/${id}/cancel`),
    // onSettled runs after success AND failure: either way, reload the truth.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
  });

  function handleCancel(booking) {
    if (window.confirm('Cancel this booking?')) cancel.mutate(booking._id);
  }

  if (isPending) return <p className="text-stone-500">Loading your bookings...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  const isUpcoming = (b) => ['confirmed', 'seated'].includes(b.status) && new Date(b.endTime) > new Date();
  const upcoming = bookings.filter(isUpcoming);
  const earlier = bookings.filter((b) => !isUpcoming(b)).reverse(); // newest first

  return (
    <div>
      <h1 className="text-2xl font-semibold">My bookings</h1>
      {cancel.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(cancel.error)}</p>}
      <BookingList title="Upcoming" bookings={upcoming} emptyText="You have no upcoming bookings." onCancel={handleCancel} busy={cancel.isPending} />
      <BookingList title="Past and cancelled" bookings={earlier} emptyText="Nothing here yet." onCancel={handleCancel} busy={cancel.isPending} />
    </div>
  );
}
