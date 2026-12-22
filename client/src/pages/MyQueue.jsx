import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { button, buttonLight, card } from '../components/ui';
import { formatWait } from '../utils';

function StatusCard({ entry }) {
  switch (entry.status) {
    case 'waiting':
      return (
        <>
          <p className="text-sm text-stone-600">Your position</p>
          <p className="text-6xl font-semibold text-orange-700" data-testid="position">{entry.position ?? '-'}</p>
          <p className="mt-4 text-xl font-medium">{formatWait(entry.estimatedWait)}</p>
          <p className="mt-1 text-sm text-stone-600">This page updates by itself every 5 seconds.</p>
        </>
      );
    case 'called':
      return (
        <>
          <p className="text-2xl font-semibold text-green-800">Your table is ready</p>
          <p className="mt-2">Please come to the restaurant. Table {entry.tableLabel}.</p>
          <p className="mt-2 text-sm text-stone-600">
            We are holding it until about{' '}
            {new Date(entry.expiresAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}.
          </p>
        </>
      );
    case 'seated':
      return (
        <>
          <p className="text-2xl font-semibold">You are seated</p>
          <p className="mt-2">Table {entry.tableLabel}. Enjoy your meal!</p>
        </>
      );
    case 'no_show':
      return (
        <>
          <p className="text-2xl font-semibold">You missed your turn</p>
          <p className="mt-2 text-sm text-stone-600">The table was given to the next group. You can join again.</p>
        </>
      );
    default:
      return (
        <>
          <p className="text-2xl font-semibold">{entry.wasSeated ? 'Thanks for eating with us' : 'You left the queue'}</p>
          <p className="mt-2 text-sm text-stone-600">You can join a queue again any time.</p>
        </>
      );
  }
}

export default function MyQueue() {
  const queryClient = useQueryClient();

  const { data: entry, isPending, error } = useQuery({
    queryKey: ['my-queue'],
    queryFn: () => api.get('/queue/mine').then((res) => res.data.entry),
    refetchInterval: 5000, // polling: ask the server again every 5 seconds
  });

  const leave = useMutation({
    mutationFn: (id) => api.patch(`/queue/${id}/leave`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['my-queue'] }),
  });

  if (isPending) return <p className="text-stone-500">Loading...</p>;
  if (error && entry === undefined) return <p className="text-red-700">{errorMessage(error)}</p>;

  if (!entry) {
    return (
      <div>
        <h1 className="text-2xl font-semibold">My queue</h1>
        <p className="mt-3 text-stone-600">You are not in a queue.</p>
        <Link to="/restaurants" className={`${button} mt-4 inline-block`}>Find a restaurant</Link>
      </div>
    );
  }

  const inQueue = ['waiting', 'called'].includes(entry.status);

  return (
    <div className="mx-auto max-w-sm text-center">
      <h1 className="text-2xl font-semibold">{entry.restaurant.name}</h1>
      <p className="mt-1 text-sm text-stone-600">{entry.partySize} {entry.partySize === 1 ? 'guest' : 'guests'}</p>
      {error && <p className="mt-3 text-sm text-amber-800">Connection problem. Showing the last update and retrying.</p>}
      <div className={`${card} mt-6 p-8`}>
        <StatusCard entry={entry} />
      </div>
      {leave.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(leave.error)}</p>}
      {inQueue ? (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to={`/queue/${entry.id}/pre-order`} className={button}>Pre-order food</Link>
          <button className={buttonLight} disabled={leave.isPending}
            onClick={() => window.confirm('Leave the queue? You will lose your place.') && leave.mutate(entry.id)}>
            Leave the queue
          </button>
        </div>
      ) : (
        entry.status !== 'seated' && entry.restaurant.id && (
          <Link to={`/restaurants/${entry.restaurant.id}/queue`} className={`${button} mt-5 inline-block`}>Join again</Link>
        )
      )}
    </div>
  );
}
