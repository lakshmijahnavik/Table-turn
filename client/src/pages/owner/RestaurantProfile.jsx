import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import FormField from '../../components/FormField';
import { button } from '../../components/ui';
import { useMyRestaurant } from '../../hooks/useMyRestaurant';

// Used for both "create" (restaurant is null) and "edit".
function ProfileForm({ restaurant }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: restaurant?.name ?? '',
    address: restaurant?.address ?? '',
    city: restaurant?.city ?? '',
    cuisine: restaurant?.cuisine ?? '',
    open: restaurant?.openingHours.open ?? '11:00',
    close: restaurant?.openingHours.close ?? '23:00',
    avgDiningMinutes: restaurant?.avgDiningMinutes ?? 60,
  });

  const save = useMutation({
    mutationFn: (body) =>
      restaurant ? api.patch('/restaurants/mine', body) : api.post('/restaurants/mine', body),
    onSuccess: (res) => {
      queryClient.setQueryData(['my-restaurant'], res.data.restaurant);
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
      navigate('/dashboard');
    },
  });

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    // Reshape the flat form into the shape the API expects.
    const { open, close, avgDiningMinutes, ...rest } = form;
    save.mutate({ ...rest, openingHours: { open, close }, avgDiningMinutes: Number(avgDiningMinutes) });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
      <FormField label="Restaurant name" value={form.name} onChange={update('name')} required />
      <FormField label="Address" value={form.address} onChange={update('address')} required />
      <FormField label="City" value={form.city} onChange={update('city')} required />
      <FormField label="Cuisine" placeholder="Andhra" value={form.cuisine} onChange={update('cuisine')} required />
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Opens at" type="time" value={form.open} onChange={update('open')} required />
        <FormField label="Closes at" type="time" value={form.close} onChange={update('close')} required />
      </div>
      <FormField label="Average dining time (minutes)" type="number" min="10" max="300" value={form.avgDiningMinutes} onChange={update('avgDiningMinutes')} required />
      {save.isError && <p role="alert" className="text-sm text-red-700">{errorMessage(save.error)}</p>}
      <button className={button} disabled={save.isPending}>
        {save.isPending ? 'Saving...' : restaurant ? 'Save changes' : 'Create restaurant'}
      </button>
    </form>
  );
}

export default function RestaurantProfile() {
  const { data: restaurant, isPending, error } = useMyRestaurant();

  if (isPending) return <p className="text-stone-500">Loading...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  return (
    <div className="mx-auto max-w-md">
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">{restaurant ? 'Edit restaurant profile' : 'Create restaurant profile'}</h1>
      <ProfileForm restaurant={restaurant} />
    </div>
  );
}
