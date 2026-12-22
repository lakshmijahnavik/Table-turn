import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { button, buttonLight, card, input } from '../../components/ui';

const empty = { name: '', price: '', category: '', isVeg: true };

export default function Menu() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null); // null means the form adds a new dish

  const { data: items, isPending, error } = useQuery({
    queryKey: ['my-menu'],
    queryFn: () => api.get('/menu').then((res) => res.data.items),
    retry: false,
  });

  const change = useMutation({
    mutationFn: (request) => request(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-menu'] });
      queryClient.invalidateQueries({ queryKey: ['restaurants'] }); // the public menu changed too
    },
  });

  function reset() {
    setForm(empty);
    setEditingId(null);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const body = { ...form, price: Number(form.price) };
    change.mutate(
      () => (editingId ? api.patch(`/menu/${editingId}`, body) : api.post('/menu', body)),
      { onSuccess: reset }
    );
  }

  function startEdit(item) {
    change.reset();
    setEditingId(item._id);
    setForm({ name: item.name, price: item.price, category: item.category, isVeg: item.isVeg });
    window.scrollTo({ top: 0, behavior: 'smooth' }); // the form is at the top
  }

  function remove(item) {
    if (!window.confirm(`Delete ${item.name}?`)) return;
    change.mutate(() => api.delete(`/menu/${item._id}`), {
      onSuccess: () => editingId === item._id && reset(),
    });
  }

  if (isPending) return <p className="text-stone-500">Loading menu...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Menu</h1>

      <form onSubmit={handleSubmit} className={`${card} mt-5 grid gap-3 p-4 sm:grid-cols-2`}>
        <label className="text-sm font-medium">
          Dish name
          <input className={`${input} mt-1`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </label>
        <label className="text-sm font-medium">
          Category
          <input className={`${input} mt-1`} placeholder="Starters" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
        </label>
        <label className="text-sm font-medium">
          Price (₹)
          <input className={`${input} mt-1`} type="number" min="0" step="any" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
        </label>
        <label className="text-sm font-medium">
          Type
          <select className={`${input} mt-1`} value={form.isVeg ? 'veg' : 'non-veg'} onChange={(e) => setForm({ ...form, isVeg: e.target.value === 'veg' })}>
            <option value="veg">Veg</option>
            <option value="non-veg">Non-veg</option>
          </select>
        </label>
        <div className="flex gap-2 sm:col-span-2">
          <button className={button} disabled={change.isPending}>{editingId ? 'Save dish' : 'Add dish'}</button>
          {editingId && <button type="button" className={buttonLight} onClick={reset}>Cancel</button>}
        </div>
      </form>
      {change.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(change.error)}</p>}

      {items.length === 0 ? (
        <p className="mt-6 text-stone-600">No dishes yet. Add your first one above.</p>
      ) : (
        <ul className={`${card} mt-6 divide-y divide-stone-100`}>
          {items.map((item) => (
            <li key={item._id} data-name={item.name} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className={item.isAvailable ? '' : 'text-stone-400'}>
                <strong className="font-medium">{item.name}</strong> · ₹{item.price} · {item.category} · {item.isVeg ? 'Veg' : 'Non-veg'}
                {!item.isAvailable && ' · unavailable'}
              </span>
              <span className="flex gap-2">
                <button className={buttonLight} disabled={change.isPending} onClick={() => startEdit(item)}>Edit</button>
                <button className={buttonLight} disabled={change.isPending} onClick={() => change.mutate(() => api.patch(`/menu/${item._id}`, { isAvailable: !item.isAvailable }))}>
                  {item.isAvailable ? 'Mark unavailable' : 'Mark available'}
                </button>
                <button className={buttonLight} disabled={change.isPending} onClick={() => remove(item)}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
