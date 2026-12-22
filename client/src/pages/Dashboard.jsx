import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import api, { errorMessage } from '../api/client';
import { button, buttonLight, card } from '../components/ui';
import { useCurrentUser } from '../hooks/useAuth';
import { useMyRestaurant } from '../hooks/useMyRestaurant';

function CustomerHome() {
  return (
    <div className="mt-6">
      <p className="text-stone-600">Find a place to eat, then book a table or join the live queue.</p>
      <Link to="/restaurants" className={`${button} mt-4 inline-block`}>Browse restaurants</Link>
    </div>
  );
}

function OwnerHome() {
  const { data: restaurant, isPending, error } = useMyRestaurant();

  if (isPending) return <p className="mt-6 text-stone-500">Loading your restaurant...</p>;
  if (error) return <p className="mt-6 text-red-700">{errorMessage(error)}</p>;

  if (!restaurant) {
    return (
      <div className="mt-6">
        <p className="text-stone-600">You have not added your restaurant yet.</p>
        <Link to="/owner/restaurant" className={`${button} mt-4 inline-block`}>Create restaurant profile</Link>
      </div>
    );
  }

  return (
    <div className={`${card} mt-6 p-5`}>
      <h2 className="text-lg font-semibold">{restaurant.name}</h2>
      <p className="mt-1 text-sm text-stone-600">{restaurant.address}, {restaurant.city}</p>
      <p className={`mt-3 text-sm ${restaurant.isApproved ? 'text-green-800' : 'text-amber-800'}`}>
        {restaurant.isApproved
          ? 'Approved: customers can see this restaurant.'
          : 'Waiting for admin approval: customers cannot see this restaurant yet.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/owner/queue" className={button}>Live queue</Link>
        <Link to="/owner/kitchen" className={button}>Kitchen</Link>
        <Link to="/owner/log" className={buttonLight}>Log sales</Link>
        <Link to="/owner/waste" className={buttonLight}>Waste report</Link>
        <Link to="/owner/forecast" className={buttonLight}>Forecast</Link>
        <Link to="/owner/restaurant" className={buttonLight}>Edit profile</Link>
        <Link to="/owner/tables" className={buttonLight}>Manage tables</Link>
        <Link to="/owner/menu" className={buttonLight}>Manage menu</Link>
      </div>
    </div>
  );
}

function UserTable() {
  const { data, isPending, error } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get('/auth/users').then((res) => res.data.users),
  });

  if (isPending) return <p className="mt-6 text-stone-500">Loading users...</p>;
  if (error) return <p className="mt-6 text-red-700">{errorMessage(error)}</p>;

  return (
    <div className={`${card} mt-6 overflow-x-auto`}>
      <table className="w-full text-left text-sm">
        <thead className="bg-stone-100 text-stone-600">
          <tr>
            <th className="px-4 py-2 font-medium">Name</th>
            <th className="px-4 py-2 font-medium">Email</th>
            <th className="px-4 py-2 font-medium">Role</th>
          </tr>
        </thead>
        <tbody>
          {data.map((u) => (
            <tr key={u.id} className="border-t border-stone-100">
              <td className="px-4 py-2">{u.name}</td>
              <td className="px-4 py-2">{u.email}</td>
              <td className="px-4 py-2">{u.role}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AdminHome() {
  return (
    <div className="mt-6">
      <Link to="/admin/restaurants" className={`${button} inline-block`}>Restaurant approvals</Link>
      <h2 className="mt-8 text-lg font-semibold">All users</h2>
      <UserTable />
    </div>
  );
}

const homes = { customer: CustomerHome, owner: OwnerHome, admin: AdminHome };

export default function Dashboard() {
  const { data: user } = useCurrentUser();
  const RoleHome = homes[user.role];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Hello, {user.name}</h1>
      <p className="mt-2">
        You are logged in as{' '}
        <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-sm font-medium text-orange-900">{user.role}</span>
      </p>
      <RoleHome />
    </div>
  );
}
