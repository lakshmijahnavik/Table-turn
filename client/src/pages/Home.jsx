import { Link } from 'react-router';

export default function Home() {
  return (
    <div className="max-w-xl py-10">
      <h1 className="text-4xl font-semibold tracking-tight">Know the wait. Plan the food.</h1>
      <p className="mt-4 text-lg text-stone-600">
        Diners book a table or join the queue from wherever they are. Restaurants see who is
        coming and get help deciding how much to cook, so less food is wasted.
      </p>
      <Link to="/register" className="mt-8 inline-block rounded-md bg-orange-700 px-5 py-2.5 text-white hover:bg-orange-800">
        Get started
      </Link>
    </div>
  );
}
