import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { button, buttonLight, card } from '../../components/ui';

export default function Approvals() {
  const queryClient = useQueryClient();

  const { data: restaurants, isPending, error } = useQuery({
    queryKey: ['admin-restaurants'],
    queryFn: () => api.get('/restaurants/admin').then((res) => res.data.restaurants),
  });

  const setApproval = useMutation({
    mutationFn: ({ id, isApproved }) => api.patch(`/restaurants/${id}/approval`, { isApproved }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-restaurants'] });
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
    },
  });

  if (isPending) return <p className="text-stone-500">Loading restaurants...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Restaurant approvals</h1>
      {setApproval.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(setApproval.error)}</p>}

      {restaurants.length === 0 && <p className="mt-6 text-stone-600">No restaurants yet.</p>}
      <ul className="mt-6 space-y-3">
        {restaurants.map((r) => (
          <li key={r._id} data-name={r.name} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
            <div className="text-sm">
              <p className="font-medium">{r.name}</p>
              <p className="text-stone-600">{r.cuisine} · {r.address}, {r.city}</p>
              <p className="text-stone-600">Owner: {r.owner ? `${r.owner.name} (${r.owner.email})` : 'account deleted'}</p>
              <p className={r.isApproved ? 'mt-1 text-green-800' : 'mt-1 text-amber-800'}>
                {r.isApproved ? 'Approved' : 'Pending'}
              </p>
            </div>
            <button
              className={r.isApproved ? buttonLight : button}
              disabled={setApproval.isPending}
              onClick={() => setApproval.mutate({ id: r._id, isApproved: !r.isApproved })}
            >
              {r.isApproved ? 'Revoke approval' : 'Approve'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
