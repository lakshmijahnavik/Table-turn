import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { button, card } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';

export default function RestaurantDetails() {
  const { id } = useParams();
  const { data: user } = useCurrentUser();

  const { data, isPending, error } = useQuery({
    queryKey: ['restaurants', id],
    queryFn: async () => {
      // Two requests at the same time: the profile and the menu.
      const [profile, menu] = await Promise.all([
        api.get(`/restaurants/${id}`),
        api.get(`/menu/restaurant/${id}`),
      ]);
      return { restaurant: profile.data.restaurant, items: menu.data.items };
    },
    retry: false,
  });

  if (isPending) return <p className="text-stone-500">Loading...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  const { restaurant, items } = data;
  const categories = [...new Set(items.map((item) => item.category))];

  return (
    <div>
      <Link to="/restaurants" className="text-sm text-orange-700 underline">Back to restaurants</Link>
      <h1 className="mt-3 text-2xl font-semibold">{restaurant.name}</h1>
      <p className="mt-1 text-stone-600">{restaurant.cuisine} · {restaurant.address}, {restaurant.city}</p>
      <p className="text-stone-600">
        Open {restaurant.openingHours.open} to {restaurant.openingHours.close} · A meal takes about {restaurant.avgDiningMinutes} minutes
      </p>

      {user?.role === 'customer' && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to={`/restaurants/${id}/book`} className={button}>Book a table</Link>
          <Link to={`/restaurants/${id}/queue`} className={button}>Join the queue</Link>
        </div>
      )}
      {user === null && (
        <p className="mt-5 text-sm">
          <Link to="/login" className="text-orange-700 underline">Log in</Link> as a customer to book a table or join the queue.
        </p>
      )}

      <h2 className="mt-8 text-xl font-semibold">Menu</h2>
      {items.length === 0 && <p className="mt-3 text-stone-600">No dishes are listed yet.</p>}
      {categories.map((category) => (
        <section key={category} className="mt-5">
          <h3 className="text-sm font-medium text-stone-500">{category}</h3>
          <ul className={`${card} mt-2 divide-y divide-stone-100`}>
            {items.filter((item) => item.category === category).map((item) => (
              <li key={item._id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span>
                  {item.name}
                  <span className={`ml-2 text-xs ${item.isVeg ? 'text-green-800' : 'text-red-800'}`}>
                    {item.isVeg ? 'Veg' : 'Non-veg'}
                  </span>
                </span>
                <span>₹{item.price}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
