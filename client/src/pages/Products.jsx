import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import ProductCard from "../components/ProductCard";

function Products() {
  const [products, setProducts] = useState([]);
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || "").trim();
  // Which search the products on screen belong to.
  const [loaded, setLoaded] = useState({ query: null, error: false });
  const loading = loaded.query !== query;
  const wanted = (params.get("category") || "").toLowerCase();
  const [sort, setSort] = useState("");

  useEffect(() => {
    let stale = false;
    const request = query
      ? API.get("/products/smart-search", { params: { q: query } }).then((res) => res.data.products)
      : API.get("/products").then((res) => res.data);
    request
      .then((list) => {
        if (stale) return;
        setProducts(list);
        setLoaded({ query, error: false });
      })
      .catch(() => {
        if (stale) return;
        setProducts([]);
        setLoaded({ query, error: true });
      });
    return () => { stale = true; };
  }, [query]);

  if (loading) {
    return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 px-4 py-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
  {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
    <div
      key={item}
      className="overflow-hidden rounded-2xl border border-gray-200 bg-white"
    >
      <div className="h-52 animate-pulse bg-gray-200" />

      <div className="space-y-4 p-5">
        <div className="h-3 w-24 animate-pulse rounded bg-gray-200" />

        <div className="h-5 w-3/4 animate-pulse rounded bg-gray-200" />

        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-gray-200" />
        </div>

        <div className="h-6 w-20 animate-pulse rounded bg-gray-200" />

        <div className="h-10 w-full animate-pulse rounded-xl bg-gray-200" />
      </div>
    </div>
  ))}
</div>
    );
  }

  const categories = [...new Set(products.map((p) => p.category))].sort();
  const category = wanted ? categories.find((c) => c?.toLowerCase().startsWith(wanted)) ?? wanted : "";
  const shown = products.filter((p) => !wanted || p.category === category);
  if (sort) shown.sort((a, b) => (sort === "low" ? a.price - b.price : b.price - a.price));
  const select = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-2xl font-bold text-gray-900">{query ? `Results for “${query}”` : "Products"} ({shown.length})</h1>
          {query && <button type="button" onClick={() => setParams({})} className="text-sm underline">Clear search</button>}
          <select aria-label="Sort by price" value={sort} onChange={(e) => setSort(e.target.value)} className={select}>
            <option value="">{query ? "Best match" : "Sort"}</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
          </select>
        </div>

        <nav aria-label="Categories" className="mb-6 flex flex-wrap gap-2">
          {["", ...categories].map((c) => (
            <button key={c || "all"} type="button" aria-pressed={category === c}
              onClick={() => setParams({ ...(query && { q: query }), ...(c && { category: c }) }, { replace: true })}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm ${category === c ? "border-brand bg-brand text-white" : "border-gray-300 bg-white text-gray-700 hover:border-gray-900"}`}>
              {c || "All"}
            </button>
          ))}
        </nav>

        {shown.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-gray-200 bg-white py-16 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              {loaded.error ? "Products didn’t load" : "No products found"}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              {loaded.error ? "Check your connection and try again." : query ? "Try fewer words or a higher price limit." : "Nothing matches this filter yet."}
            </p>
            <button onClick={() => { setParams({}); setSort(""); }} className="mt-4 text-sm underline">{query ? "Show all products" : "Clear filters"}</button>
          </div>
        )}
      </div>
    </main>
  );
}

export default Products;