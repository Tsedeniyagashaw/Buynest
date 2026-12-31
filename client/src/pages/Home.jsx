import PageContainer from "../components/PageContainer";
import { CATEGORIES, categoryPath } from "../utils/categories";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiSearch } from "react-icons/fi";
import { ZONES } from "../utils/zones";
import API from "../services/api";
import ProductCard from "../components/ProductCard";

const EXAMPLES = ["cheap laptop under 1000", "a gift for a reader", "school bag"];

function Home() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [zone, setZone] = useState(() => localStorage.getItem("zone") || "");
  const search = (text) => text.trim() && navigate(`/search?q=${encodeURIComponent(text.trim())}`);
  const chooseZone = (value) => {
    setZone(value);
    localStorage.setItem("zone", value);
  };
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState("Loading products…");

  useEffect(() => {
    API.get("/products/new")
      .then((res) => {
        setProducts(res.data);
        setStatus(res.data.length ? "" : "No products yet.");
      })
      .catch(() => setStatus("Products didn’t load. Check that the server is running."));
  }, []);

  return (
    <PageContainer>
      <section className="mx-auto max-w-2xl py-8 text-center sm:py-12">
        <h1 className="text-3xl font-bold text-gray-900 sm:text-5xl">What do you need?</h1>
        <form onSubmit={(e) => { e.preventDefault(); search(query); }} className="mt-6 flex items-center gap-2 rounded-full border-2 border-gray-300 p-1.5 pl-5 focus-within:border-weaver">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search products"
            placeholder="Describe it in your own words" className="min-w-0 flex-1 bg-transparent outline-none" />
          <button aria-label="Search" className="rounded-full bg-brand p-3 text-white hover:bg-brand-dark"><FiSearch /></button>
        </form>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {EXAMPLES.map((text) => (
            <button key={text} type="button" onClick={() => search(text)} className="rounded-full bg-brand-light px-3 py-1 text-sm text-gray-700">{text}</button>
          ))}
        </div>
        <label className="mt-5 inline-flex items-center gap-2 text-sm text-gray-600">
          Deliver to
          <select value={zone} onChange={(e) => chooseZone(e.target.value)} className="rounded-lg border border-gray-300 px-2 py-1 text-gray-900">
            <option value="">Choose sub-city</option>
            {ZONES.map((z) => <option key={z}>{z}</option>)}
          </select>
        </label>
      </section>
      <nav aria-label="Categories" className="flex gap-6 overflow-x-auto border-b border-gray-200 pb-3">
        {CATEGORIES.map((name) => (
          <Link key={name} to={categoryPath(name)} className="shrink-0 text-sm font-medium text-gray-700 hover:text-gray-900 hover:underline decoration-weaver decoration-2 underline-offset-8">{name}</Link>
        ))}
      </nav>
      <h2 className="mb-4 mt-6 text-xl font-bold text-gray-900">New arrivals</h2>
      {status && <p className="text-gray-500">{status}</p>}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {products.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </PageContainer>
  );
}

export default Home;
