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
    <div className="mx-auto max-w-7xl px-4 py-8">
      <section className="rounded-md bg-gray-100 px-6 py-12 sm:px-10">
        <h1 className=" text-4xl font-bold text-gray-900 sm:text-5xl"><b> Find what you need at <i>BuyNest</i></b></h1>
        <p className="mt-3 max-w-lg text-gray-600">Search in your own words, or ask the shopping assistant.</p>
        <Link to="/product" className="mt-6 inline-block rounded-sm bg-gray-900 px-6 py-3 text-sm font-medium text-white">Browse products</Link>
      </section>
      <h2 className="mb-4 mt-10 text-xl font-bold text-gray-900">New arrivals</h2>
      {status && <p className="text-gray-500">{status}</p>}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </div>
  );
}

export default Home;
