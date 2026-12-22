import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { card, input } from '../components/ui';

export default function Restaurants() {
  const [text, setText] = useState('');       // what is in the box right now
  const [search, setSearch] = useState('');   // what we actually send to the API
  const [cuisine, setCuisine] = useState('');

  // Debounce: wait until the person stops typing for 300 ms, then search.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, isPending, error } = useQuery({
    queryKey: ['restaurants', { search, cuisine }],
    queryFn: () =>
      api
        .get('/restaurants', { params: { search: search || undefined, cuisine: cuisine || undefined } })
        .then((res) => res.data),
    placeholderData: keepPreviousData, // keep old results on screen while new ones load
  });

  return (
    <div>
      <h1 className="text-2xl font-semibold">Restaurants</h1>
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <input
          className={input}
          placeholder="Search by name, cuisine or area"
          aria-label="Search restaurants"
          value={text}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
        />
        <select className={input} aria-label="Cuisine" value={cuisine} onChange={(e) => setCuisine(e.target.value)}>
          <option value="">All cuisines</option>
          {data?.cuisines.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {isPending && <p className="mt-6 text-stone-500">Loading restaurants...</p>}
      {error && <p className="mt-6 text-red-700">{errorMessage(error)}</p>}
      {data?.restaurants.length === 0 && (
        <p className="mt-6 text-stone-600">No restaurants match. Try a different search.</p>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {data?.restaurants.map((r) => (
          <li key={r._id}>
            <Link to={`/restaurants/${r._id}`} className={`${card} block p-5 hover:border-orange-700`}>
              <h2 className="font-semibold">{r.name}</h2>
              <p className="mt-1 text-sm text-orange-800">{r.cuisine}</p>
              <p className="mt-2 text-sm text-stone-600">{r.address}, {r.city}</p>
              <p className="text-sm text-stone-600">Open {r.openingHours.open} to {r.openingHours.close}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
