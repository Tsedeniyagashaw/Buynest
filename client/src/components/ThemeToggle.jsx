import { useEffect, useState } from "react";
import { FiMoon, FiSun } from "react-icons/fi";

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button onClick={() => setDark(!dark)} aria-label={label} title={label} className="p-1 text-gray-700 hover:text-black">
      {dark ? <FiSun className="text-xl" /> : <FiMoon className="text-xl" />}
    </button>
  );
}
