import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api, { errorMessage } from '../../api/client';
import { button, buttonLight, card, input } from '../../components/ui';

const empty = { label: '', capacity: 4 };

export default function Tables() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null); // null means the form adds a new table

  const { data: tables, isPending, error } = useQuery({
    queryKey: ['my-tables'],
    queryFn: () => api.get('/tables').then((res) => res.data.tables),
    retry: false,
  });

  // One mutation for every change: we pass in the Axios call to run.
  const change = useMutation({
    mutationFn: (request) => request(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-tables'] }),
  });

  function reset() {
    setForm(empty);
    setEditingId(null);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const body = { label: form.label, capacity: Number(form.capacity) };
    change.mutate(
      () => (editingId ? api.patch(`/tables/${editingId}`, body) : api.post('/tables', body)),
      { onSuccess: reset }
    );
  }

  function startEdit(table) {
    change.reset();
    setEditingId(table._id);
    setForm({ label: table.label, capacity: table.capacity });
  }

  function remove(table) {
    if (!window.confirm(`Delete table ${table.label}?`)) return;
    change.mutate(() => api.delete(`/tables/${table._id}`), {
      onSuccess: () => editingId === table._id && reset(),
    });
  }

  if (isPending) return <p className="text-stone-500">Loading tables...</p>;
  if (error) return <p className="text-red-700">{errorMessage(error)}</p>;

  return (
    <div>
      <Link to="/dashboard" className="text-sm text-orange-700 underline">Back to dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">Tables</h1>

      <form onSubmit={handleSubmit} className={`${card} mt-5 grid items-end gap-3 p-4 sm:grid-cols-[1fr_10rem_auto]`}>
        <label className="text-sm font-medium">
          Label
          <input className={`${input} mt-1`} placeholder="T11" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required />
        </label>
        <label className="text-sm font-medium">
          Seats
          <input className={`${input} mt-1`} type="number" min="1" max="50" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} required />
        </label>
        <div className="flex gap-2">
          <button className={button} disabled={change.isPending}>{editingId ? 'Save' : 'Add table'}</button>
          {editingId && <button type="button" className={buttonLight} onClick={reset}>Cancel</button>}
        </div>
      </form>
      {change.isError && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage(change.error)}</p>}

      {tables.length === 0 ? (
        <p className="mt-6 text-stone-600">No tables yet. Add your first one above.</p>
      ) : (
        <ul className={`${card} mt-6 divide-y divide-stone-100`}>
          {tables.map((table) => (
            <li key={table._id} data-label={table.label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span className={table.isActive ? '' : 'text-stone-400'}>
                <strong className="font-medium">{table.label}</strong> · {table.capacity} seats
                {!table.isActive && ' · inactive'}
              </span>
              <span className="flex gap-2">
                <button className={buttonLight} disabled={change.isPending} onClick={() => startEdit(table)}>Edit</button>
                <button className={buttonLight} disabled={change.isPending} onClick={() => change.mutate(() => api.patch(`/tables/${table._id}`, { isActive: !table.isActive }))}>
                  {table.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button className={buttonLight} disabled={change.isPending} onClick={() => remove(table)}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
