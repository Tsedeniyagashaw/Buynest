import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import API from "../services/api";
import ProductCard from "../components/ProductCard";

function Search() {
  const [params] = useSearchParams();
  const query = params.get("q") || "";
  const [state, setState] = useState({ query: null, products: [], error: false });

  useEffect(() => {
    let stale = false;
    API.get("/products/smart-search", { params: { q: query } })
      .then((res) => !stale && setState({ query, products: res.data.products, error: false }))
      .catch(() => !stale && setState({ query, products: [], error: true }));
    return () => { stale = true; };
  }, [query]);

  const loading = state.query !== query;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Results for “{query}”</h1>
      {loading ? (
        <p className="text-gray-500">Searching…</p>
      ) : state.error ? (
        <p className="text-gray-500">Search didn’t load. Check your connection and try again.</p>
      ) : state.products.length === 0 ? (
        <p className="text-gray-500">No matches. Try fewer words or a higher price limit.</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {state.products.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </div>
  );
}

export default Search;
