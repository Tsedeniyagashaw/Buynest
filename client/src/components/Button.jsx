function Button({ className = "", ...props }) {
  return (
    <button
      {...props}
      className={`flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  );
}

export default Button;
