import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { button, buttonLight, card } from '../../components/ui';
import { formatWait } from '../../utils';

const minutesSince = (value) => Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000));
const guests = (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`;

function Section({ title, groups, emptyText, renderDetails, actions, run, busy }) {
  return (
    <section className="mt-8" data-section={title}>
      <h2 className="text-lg font-semibold">{title} ({groups.length})</h2>
      {groups.length === 0 && <p className="mt-2 text-sm text-stone-600">{emptyText}</p>}
      <ul className="mt-3 space-y-2">
        {groups.map((g) => (
          <li key={g.id} data-id={g.id} className={`${card} flex flex-wrap items-center justify-between gap-3 p-3`}>
            <div className="text-sm">
              <p><span className="font-medium">{g.name}</span> · {guests(g.partySize)}</p>
              <p className="text-stone-600">{renderDetails(g)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {actions.map(({ label, path }) => (
                <button key={path} className={buttonLight} disabled={busy}
                  onClick={() => run(() => api.patch(`/queue/${g.id}/${path}`))}>
                  {label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function QueueConsole() {
  const queryClient = useQueryClient();

  const { data, isPending, error } = useQuery({
    queryKey: ['staff-queue'],
    queryFn: () => api.get('/queue/staff').then((res) => res.data),
    refetchInterval: 5000,
    retry: false,
  });

  // One mutation for every button: we pass in the Axios call to run.
  const action = useMutation({
    mutationFn: (request) => request(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['staff-queue'] }),
  });
  const run = (request) => action.mutate(request);

  if (isPending) return <p className="text-stone-500">Loading the queue...</p>;
  if (error && !data) return <p className="text-red-700">{errorMessage(error)}</p>;

  const { waiting, called, seated, freeTables } = data;

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Live queue</h1>
          <p className="mt-1 text-sm text-stone-600" data-testid="free-tables">
            {freeTables.length === 0
              ? 'No tables are free for walk-ins right now'
              : `Free for walk-ins: ${freeTables.map((t) => `${t.label} (${t.capacity})`).join(', ')}`}
          </p>
        </div>
        <button className={button} disabled={action.isPending || waiting.length === 0}
          onClick={() => run(() => api.post('/queue/call-next'))}>
          Call next
        </button>
      </div>
      {action.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(action.error)}</p>}
      {error && <p className="mt-3 text-sm text-amber-800">Connection problem. Showing the last update and retrying.</p>}

      <Section title="Called" groups={called} emptyText="Nobody has been called." run={run} busy={action.isPending}
        renderDetails={(g) => `Table ${g.tableLabel} · called ${minutesSince(g.calledAt)} min ago`}
        actions={[{ label: 'Seat', path: 'seat' }, { label: 'Skip', path: 'skip' }, { label: 'No-show', path: 'no-show' }]} />
      <Section title="Waiting" groups={waiting} emptyText="The queue is empty." run={run} busy={action.isPending}
        renderDetails={(g) => `Waiting ${minutesSince(g.joinedAt)} min · Estimate: ${formatWait(g.estimatedWait)}`}
        actions={[{ label: 'Skip', path: 'skip' }]} />
      <Section title="Eating now" groups={seated} emptyText="No queue groups are seated." run={run} busy={action.isPending}
        renderDetails={(g) => `Table ${g.tableLabel} · seated ${minutesSince(g.seatedAt)} min ago`}
        actions={[{ label: 'Free table', path: 'finish' }]} />
    </div>
  );
}
