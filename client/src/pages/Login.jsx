import { useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../api/client';
import FormField from '../components/FormField';
import { useAuthMutation } from '../hooks/useAuth';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const login = useAuthMutation('login');

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function handleSubmit(e) {
    e.preventDefault();
    // On success, the GuestOnly guard sees the user and sends us to /dashboard.
    login.mutate(form);
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <FormField label="Email" type="email" value={form.email} onChange={update('email')} autoComplete="username" required />
        <FormField label="Password" type="password" value={form.password} onChange={update('password')} autoComplete="current-password" required />
        {login.isError && (
          <p role="alert" className="text-sm text-red-700">{errorMessage(login.error)}</p>
        )}
        <button disabled={login.isPending} className="w-full cursor-pointer rounded-md bg-orange-700 py-2 text-white hover:bg-orange-800 disabled:opacity-60">
          {login.isPending ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-sm text-stone-600">
        New here? <Link to="/register" className="text-orange-700 underline">Create an account</Link>
      </p>
    </div>
  );
}
