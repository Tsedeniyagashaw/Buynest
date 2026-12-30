function Button({ className = "", ...props }) {
  return (
    <button
      {...props}
      className={`flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  );
}

export default Button;
