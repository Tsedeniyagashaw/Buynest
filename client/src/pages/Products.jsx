import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import ProductCard from "../components/ProductCard";

function Products() {
  const [products, setProducts] = useState([]);
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") || "").trim();
  // Which request the products on screen belong to.
  const [loaded, setLoaded] = useState({ key: null, error: false });
  const wanted = (params.get("category") || "").toLowerCase();
  const sort = params.get("sort") || "";
  const page = Math.max(Number(params.get("page")) || 1, 1);
  const [info, setInfo] = useState({ total: 0, pages: 0, categories: [] });
  // Search results come all at once; plain browsing is paged by the server.
  const key = query ? `search:${query}` : `browse:${wanted}:${sort}:${page}`;
  const loading = loaded.key !== key;

  useEffect(() => {
    let stale = false;
    const request = query
      ? API.get("/products/smart-search", { params: { q: query } }).then((res) => res.data.products)
      : API.get("/products/browse", { params: { category: wanted, sort, page, limit: 12 } }).then((res) => {
        if (!stale) setInfo(res.data);
        return res.data.products;
      });
    request
      .then((list) => {
        if (stale) return;
        setProducts(list);
        setLoaded({ key, error: false });
      })
      .catch(() => {
        if (stale) return;
        setProducts([]);
        setInfo((old) => ({ ...old, total: 0, pages: 0 }));
        setLoaded({ key, error: true });
      });
    return () => { stale = true; };
  }, [key, query, wanted, sort, page]);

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

  const categories = query ? [...new Set(products.map((p) => p.category))].sort() : info.categories;
  const category = wanted ? categories.find((c) => c?.toLowerCase().startsWith(wanted)) ?? wanted : "";
  const shown = query ? products.filter((p) => !wanted || p.category === category) : [...products];
  if (query && sort) shown.sort((a, b) => (sort === "low" ? a.price - b.price : sort === "high" ? b.price - a.price : (b.averageRating || 0) - (a.averageRating || 0)));
  const count = query ? shown.length : info.total;
  // Changing anything other than the page goes back to page 1.
  const update = (changes) => {
    const next = { q: query, category, sort, ...changes };
    setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)), { replace: !changes.page });
  };
  const select = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-2xl font-bold text-gray-900">{query ? `Results for “${query}”` : "Products"} ({count})</h1>
          {query && <button type="button" onClick={() => setParams({})} className="text-sm underline">Clear search</button>}
          <select aria-label="Sort products" value={sort} onChange={(e) => update({ sort: e.target.value })} className={select}>
            <option value="">{query ? "Best match" : "Newest"}</option>
            <option value="low">Price: low to high</option>
            <option value="high">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </div>

        <nav aria-label="Categories" className="mb-6 flex flex-wrap gap-2">
          {["", ...categories].map((c) => (
            <button key={c || "all"} type="button" aria-pressed={category === c}
              onClick={() => update({ category: c })}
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
            <button onClick={() => setParams({})} className="mt-4 text-sm underline">{query ? "Show all products" : "Clear filters"}</button>
          </div>
        )}

        {!query && info.pages > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => { update({ page: String(Math.min(page - 1, info.pages)) }); window.scrollTo(0, 0); }} className={`${select} disabled:opacity-40`}>Previous</button>
            <span>Page {page} of {info.pages}</span>
            <button type="button" disabled={page >= info.pages} onClick={() => { update({ page: String(page + 1) }); window.scrollTo(0, 0); }} className={`${select} disabled:opacity-40`}>Next</button>
          </nav>
        )}
      </div>
    </main>
  );
}

export default Products;