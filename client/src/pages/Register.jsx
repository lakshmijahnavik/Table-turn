import { useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api/client';
import FormField from '../components/FormField';
import { useAuthMutation } from '../hooks/useAuth';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer' });
  const register = useAuthMutation('register');

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    register.mutate(form);
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold">Create your account</h1>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <FormField label="Name" value={form.name} onChange={update('name')} autoComplete="name" required />
        <FormField label="Email" type="email" value={form.email} onChange={update('email')} autoComplete="username" required />
        <FormField label="Password (8+ characters)" type="password" value={form.password} onChange={update('password')} autoComplete="new-password" required />
        <label className="block text-sm font-medium">
          I am a
          <select value={form.role} onChange={update('role')} className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-normal">
            <option value="customer">Customer</option>
            <option value="owner">Restaurant owner / staff</option>
          </select>
        </label>
        {register.isError && (
          <p role="alert" className="text-sm text-red-700">{errorMessage(register.error)}</p>
        )}
        <button disabled={register.isPending} className="w-full cursor-pointer rounded-md bg-orange-700 py-2 text-white hover:bg-orange-800 disabled:opacity-60">
          {register.isPending ? 'Creating account...' : 'Sign up'}
        </button>
      </form>
      <p className="mt-4 text-sm text-stone-600">
        Already registered? <Link to="/login" className="text-orange-700 underline">Log in</Link>
      </p>
    </div>
  );
}
