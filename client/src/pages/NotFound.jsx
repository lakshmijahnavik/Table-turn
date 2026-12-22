import { Link } from 'react-router';

export default function NotFound() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="mt-3 inline-block text-orange-700 underline">Back to home</Link>
    </div>
  );
}
