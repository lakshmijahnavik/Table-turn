import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../api/client';
import { button, buttonLight, card } from '../components/ui';

function OrderForm({ url, backTo, data }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { menu, order, closedReason } = data;
  const locked = Boolean(closedReason) || (order !== null && order.status !== 'placed');

  // quantities looks like { "<dish id>": 2 }. Start from the saved order, if there is one.
  const [quantities, setQuantities] = useState(() => {
    const available = new Set(menu.map((dish) => dish._id));
    const saved = (order?.items ?? []).filter((i) => available.has(i.menuItem));
    return Object.fromEntries(saved.map((i) => [i.menuItem, i.quantity]));
  });

  const change = useMutation({
    mutationFn: (request) => request(),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['pre-order', url] });
      navigate(backTo);
    },
  });

  function add(id, step) {
    change.reset();
    setQuantities({ ...quantities, [id]: Math.min(50, Math.max(0, (quantities[id] ?? 0) + step)) });
  }

  const items = menu
    .filter((dish) => quantities[dish._id] > 0)
    .map((dish) => ({ menuItem: dish._id, quantity: quantities[dish._id] }));
  const total = menu.reduce((sum, dish) => sum + dish.price * (quantities[dish._id] ?? 0), 0);
  const categories = [...new Set(menu.map((dish) => dish.category))];

  return (
    <>
      {closedReason && <p className={`${card} mt-5 p-4 text-sm text-amber-800`}>{closedReason}</p>}
      {!closedReason && locked && (
        <p className={`${card} mt-5 p-4 text-sm text-amber-800`}>
          The kitchen has already {order.status === 'served' ? 'served' : 'started'} this order, so it cannot be changed.
        </p>
      )}

      {categories.map((category) => (
        <section key={category} className="mt-6">
          <h2 className="text-sm font-medium text-stone-500">{category}</h2>
          <ul className={`${card} mt-2 divide-y divide-stone-100`}>
            {menu.filter((dish) => dish.category === category).map((dish) => (
              <li key={dish._id} data-name={dish.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  {dish.name}
                  <span className="block text-xs text-stone-500">₹{dish.price} · {dish.isVeg ? 'Veg' : 'Non-veg'}</span>
                </span>
                <span className="flex items-center gap-2">
                  <button className={buttonLight} aria-label={`Remove one ${dish.name}`} disabled={locked || !quantities[dish._id]} onClick={() => add(dish._id, -1)}>−</button>
                  <span className="w-6 text-center" data-testid="quantity">{quantities[dish._id] ?? 0}</span>
                  <button className={buttonLight} aria-label={`Add one ${dish.name}`} disabled={locked} onClick={() => add(dish._id, 1)}>+</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {!locked && (
        <div className="sticky bottom-0 mt-6 border-t border-stone-200 bg-stone-50 py-4">
          {change.isError && <p role="alert" className="mb-3 text-sm text-red-700">{errorMessage(change.error)}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">Estimated total: <strong>₹{total}</strong><span className="block text-xs text-stone-500">You pay at the restaurant</span></p>
            <div className="flex gap-2">
              {order && (
                <button className={buttonLight} disabled={change.isPending}
                  onClick={() => window.confirm('Cancel this pre-order?') && change.mutate(() => api.delete(url))}>
                  Cancel pre-order
                </button>
              )}
              <button className={button} disabled={items.length === 0 || change.isPending}
                onClick={() => change.mutate(() => api.put(url, { items }))}>
                {order ? 'Save changes' : 'Place pre-order'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Routes: /bookings/:id/pre-order and /queue/:id/pre-order
export default function PreOrder({ kind }) {
  const { id } = useParams();
  const url = `/orders/${kind}/${id}`;
  const backTo = kind === 'booking' ? '/bookings' : '/queue';

  const { data, isPending, error } = useQuery({
    queryKey: ['pre-order', url],
    queryFn: () => api.get(url).then((res) => res.data),
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (isPending) return <p className="text-stone-500">Loading the menu...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  return (
    <div className="mx-auto max-w-lg">
      <Link to={backTo} className="text-sm text-orange-700 underline">Back</Link>
      <h1 className="mt-3 text-2xl font-semibold">Pre-order</h1>
      <p className="mt-1 text-stone-600">{data.restaurant.name}</p>
      <OrderForm url={url} backTo={backTo} data={data} />
    </div>
  );
}
