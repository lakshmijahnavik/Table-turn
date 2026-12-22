import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { button, card, input } from '../components/ui';
import { formatWait } from '../utils';

export default function JoinQueue() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [partySize, setPartySize] = useState(2);

  const size = Number(partySize);
  const validSize = Number.isInteger(size) && size >= 1 && size <= 50;

  const preview = useQuery({
    queryKey: ['queue-preview', id, size],
    queryFn: () =>
      api.get('/queue/preview', { params: { restaurant: id, partySize: size } }).then((res) => res.data),
    enabled: validSize,
    refetchInterval: 10000,
    retry: false,
  });

  const join = useMutation({
    mutationFn: () => api.post('/queue', { restaurant: id, partySize: size }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['my-queue'] });
      navigate('/queue');
    },
  });

  return (
    <div className="mx-auto max-w-sm">
      <Link to={`/restaurants/${id}`} className="text-sm text-orange-700 underline">Back</Link>
      <h1 className="mt-3 text-2xl font-semibold">Join the queue</h1>

      <label className="mt-6 block text-sm font-medium">
        Guests
        <input className={`${input} mt-1`} type="number" min="1" max="50" value={partySize}
          onChange={(e) => { setPartySize(e.target.value); join.reset(); }} />
      </label>

      {validSize && preview.data && (
        <div className={`${card} mt-4 p-4`}>
          <p className="text-2xl font-semibold">{formatWait(preview.data.estimatedWait)}</p>
          <p className="mt-1 text-sm text-stone-600">
            {preview.data.groupsAhead === 1 ? '1 group is' : `${preview.data.groupsAhead} groups are`} waiting right now
          </p>
        </div>
      )}
      {validSize && preview.error && <p className="mt-4 text-sm text-red-700">{errorMessage(preview.error)}</p>}
      {join.isError && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {errorMessage(join.error)}{' '}
          {join.error.response?.status === 409 && <Link to="/queue" className="underline">See my queue</Link>}
        </p>
      )}

      <button className={`${button} mt-6 w-full`} disabled={!validSize || !preview.isSuccess || join.isPending} onClick={() => join.mutate()}>
        {join.isPending ? 'Joining...' : 'Join the queue'}
      </button>
    </div>
  );
}
