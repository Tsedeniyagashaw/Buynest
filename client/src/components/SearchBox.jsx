import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import API from "../services/api";

// Product search with suggestions under the box. `large` is the home page version.
function SearchBox({ initial = "", large = false }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initial);
  const [found, setFound] = useState({ text: "", products: [] });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const text = query.trim();
  // Never show suggestions that belong to different text.
  const products = open && found.text === text ? found.products : [];

  useEffect(() => {
    if (!open || text.length < 2) return;
    let stale = false;
    const timer = setTimeout(() => {
      API.get("/products/suggest", { params: { q: text } })
        .then((res) => !stale && setFound({ text, products: res.data }))
        .catch(() => {}); // Enter still searches
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [open, text]);

  const go = (path) => {
    setOpen(false);
    document.activeElement?.blur();
    navigate(path);
  };

  const submit = (e) => {
    e.preventDefault();
    if (products[active]) go(`/products/${products[active]._id}`);
    else if (text) go(`/product?q=${encodeURIComponent(text)}`);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") setOpen(false);
    if (!products.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    // -1 is the text box itself.
    setActive((i) => ((i + 1 + step + products.length + 1) % (products.length + 1)) - 1);
  };

  const button = (
    <button aria-label="Search" className={large
      ? "rounded-full bg-brand p-3 text-white hover:bg-brand-dark"
      : "absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"}>
      <FiSearch />
    </button>
  );

  return (
    <form onSubmit={submit} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      className={large ? "relative mt-6 flex items-center gap-2 rounded-full border-2 border-gray-300 p-1.5 pl-5 focus-within:border-weaver" : "relative"}>
      {!large && button}
      <input type="search" enterKeyHint="search" value={query} aria-label="Search products" autoComplete="off"
        onChange={(e) => { setQuery(e.target.value); setActive(-1); setOpen(true); }}
        onKeyDown={onKeyDown} onFocus={() => setOpen(true)}
        placeholder={large ? "Describe it in your own words" : "Try “cheap laptop under 1000”"}
        className={large ? "min-w-0 flex-1 bg-transparent outline-none" : "w-full rounded-xl border border-gray-300 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand"} />
      {large && button}

      {products.length > 0 && (
        // preventDefault keeps focus in the box, so the list is still there when the click lands.
        <ul onMouseDown={(e) => e.preventDefault()}
          className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white text-left shadow-xl">
          {products.map((p, i) => (
            <li key={p._id}>
              <button type="button" onClick={() => go(`/products/${p._id}`)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-100 ${i === active ? "bg-gray-100" : ""}`}>
                <img src={p.image || "/images.jfif"} alt="" className="h-10 w-10 rounded-lg bg-gray-100 object-cover" />
                <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{p.name}</span>
                <span className="whitespace-nowrap text-sm font-semibold text-gray-900">ETB {p.price}</span>
              </button>
            </li>
          ))}
          <li className="border-t border-gray-100">
            <button type="submit" className="w-full px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
              See all results for “{text}”
            </button>
          </li>
        </ul>
      )}
    </form>
  );
}

export default SearchBox;
