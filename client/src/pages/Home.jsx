import PageContainer from "../components/PageContainer";
import { CATEGORIES, categoryPath } from "../utils/categories";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import ProductCard from "../components/ProductCard";

function Home() {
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
      <section className="rounded-md bg-gray-100 px-6 py-6 sm:px-10">
        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Find what you need at BuyNest</h1>
        <p className="mt-3 max-w-lg text-gray-600">Search in your own words, or ask the shopping assistant.</p>
        <Link to="/product" className="mt-4 inline-block rounded-lg bg-gray-900 px-6 py-3 text-sm font-medium text-white">Browse products</Link>
      </section>
      <nav aria-label="Categories" className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((name) => (
          <Link key={name} to={categoryPath(name)} className="shrink-0 rounded-full border border-gray-300 px-4 py-1.5 text-sm text-gray-700 hover:border-gray-900">{name}</Link>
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
