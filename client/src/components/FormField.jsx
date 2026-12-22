// A label and an input together, so login and register look the same.
export default function FormField({ label, ...inputProps }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-normal outline-none focus:border-orange-700"
        {...inputProps}
      />
    </label>
  );
}
