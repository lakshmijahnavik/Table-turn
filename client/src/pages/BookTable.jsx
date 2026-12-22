import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { button, input } from '../components/ui';
import { dayString } from '../utils';

// One form for both jobs. `booking` is null for a new booking,
// or the existing booking when we are rescheduling.
function BookingForm({ restaurantId, booking }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(dayString());
  const [partySize, setPartySize] = useState(booking?.partySize ?? 2);
  const [time, setTime] = useState('');

  const size = Number(partySize);
  const canSearch = Boolean(date) && Number.isInteger(size) && size >= 1 && size <= 50;

  const restaurant = useQuery({
    queryKey: ['restaurants', restaurantId, 'profile'],
    queryFn: () => api.get(`/restaurants/${restaurantId}`).then((res) => res.data.restaurant),
    retry: false,
  });

  const availability = useQuery({
    queryKey: ['availability', restaurantId, date, size, booking?._id],
    queryFn: () =>
      api
        .get('/bookings/availability', {
          params: { restaurant: restaurantId, date, partySize: size, exclude: booking?._id },
        })
        .then((res) => res.data),
    enabled: canSearch,
    refetchInterval: 15000, // other people are booking too
    retry: false,
  });

  const save = useMutation({
    mutationFn: () => {
      const body = { date, time, partySize: size };
      return booking
        ? api.patch(`/bookings/${booking._id}`, body)
        : api.post('/bookings', { ...body, restaurant: restaurantId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['booking'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      navigate('/bookings');
    },
    onError: () => {
      // Probably someone took the slot first. Show the up-to-date picture.
      setTime('');
      queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
  });

  if (restaurant.isPending) return <p className="text-stone-500">Loading...</p>;
  if (restaurant.error) return <p className="text-red-700">{errorMessage(restaurant.error)}</p>;

  const slots = availability.data?.slots ?? [];
  const selectedIsFree = slots.some((s) => s.time === time && s.tablesLeft > 0);

  function changeSearch(setter) {
    return (e) => {
      setter(e.target.value);
      setTime('');
      save.reset();
    };
  }

  return (
    <div className="mx-auto max-w-lg">
      <Link to={booking ? '/bookings' : `/restaurants/${restaurantId}`} className="text-sm text-orange-700 underline">Back</Link>
      <h1 className="mt-3 text-2xl font-semibold">{booking ? 'Reschedule your booking' : 'Book a table'}</h1>
      <p className="mt-1 text-stone-600">{restaurant.data.name}</p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Date
          <input className={`${input} mt-1`} type="date" value={date} min={dayString()} max={dayString(30)} onChange={changeSearch(setDate)} />
        </label>
        <label className="text-sm font-medium">
          Guests
          <input className={`${input} mt-1`} type="number" min="1" max="50" value={partySize} onChange={changeSearch(setPartySize)} />
        </label>
      </div>

      <h2 className="mt-6 text-sm font-medium">Pick a time</h2>
      {!canSearch && <p className="mt-2 text-sm text-stone-600">Choose a date and a number of guests.</p>}
      {canSearch && availability.isPending && <p className="mt-2 text-sm text-stone-500">Checking free tables...</p>}
      {availability.error && <p className="mt-2 text-sm text-red-700">{errorMessage(availability.error)}</p>}
      {availability.data && !availability.data.largeEnough && (
        <p className="mt-2 text-sm text-stone-600">This restaurant has no single table for {size} guests. Try a smaller group.</p>
      )}
      {availability.data?.largeEnough && slots.length === 0 && (
        <p className="mt-2 text-sm text-stone-600">No more booking times on this day. Try another date.</p>
      )}

      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {slots.map((slot) => (
          <button
            key={slot.time}
            type="button"
            data-time={slot.time}
            disabled={slot.tablesLeft === 0}
            aria-pressed={slot.time === time}
            onClick={() => { setTime(slot.time); save.reset(); }}
            className={`cursor-pointer rounded-md border px-2 py-2 text-sm disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400 ${
              slot.time === time
                ? 'border-orange-700 bg-orange-700 text-white'
                : 'border-stone-300 bg-white hover:border-orange-700'
            }`}
          >
            {slot.time}
            <span className="block text-xs opacity-75">
              {slot.tablesLeft === 0 ? 'Full' : `${slot.tablesLeft} left`}
            </span>
          </button>
        ))}
      </div>

      {save.isError && <p role="alert" className="mt-4 text-sm text-red-700">{errorMessage(save.error)}</p>}
      <button className={`${button} mt-6 w-full`} disabled={!selectedIsFree || save.isPending} onClick={() => save.mutate()}>
        {save.isPending ? 'Saving...' : booking ? 'Move my booking' : 'Confirm booking'}
      </button>
    </div>
  );
}

// Route: /restaurants/:id/book
export function NewBooking() {
  const { id } = useParams();
  return <BookingForm restaurantId={id} booking={null} />;
}

// Route: /bookings/:id/reschedule
export function RescheduleBooking() {
  const { id } = useParams();
  const { data, isPending, error } = useQuery({
    queryKey: ['booking', id],
    queryFn: () => api.get(`/bookings/${id}`).then((res) => res.data.booking),
    retry: false,
  });

  if (isPending) return <p className="text-stone-500">Loading...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;
  return <BookingForm restaurantId={data.restaurant} booking={data} />;
}
