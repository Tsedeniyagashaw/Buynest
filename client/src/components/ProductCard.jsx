import toast from "react-hot-toast";
import API from "../services/api";
import { Link } from "react-router-dom";
import prod from "../../public/images.jfif";
import { FiPlus, FiHeart } from "react-icons/fi";
import { useEffect, useState } from "react";

function ProductCard({ product }) {
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  useEffect(() => {
    checkWishlist();
  }, []);

  const checkWishlist = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) return;

      const res = await API.get("/wishlist", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const exists = res.data.items?.some(
        (item) => item.product._id === product._id,
      );

      setIsWishlisted(exists);
    } catch (error) {
      console.log(error.response?.data);
    }
  };

  const handleWishlist = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        toast.error("Log in to save items");
        return;
      }

      setWishlistLoading(true);

      if (isWishlisted) {
        await API.delete(`/wishlist/${product._id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setIsWishlisted(false);
        toast((t) => (
          <span className="flex items-center gap-3">
            Removed from wishlist
            <button type="button" className="font-semibold underline" onClick={async () => {
              toast.dismiss(t.id);
              try {
                await API.post(`/wishlist/${product._id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
                setIsWishlisted(true);
              } catch {
                toast.error("Could not add it back");
              }
            }}>Undo</button>
          </span>
        ), { duration: 6000 });
      } else {
        await API.post(
          `/wishlist/${product._id}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );

        setIsWishlisted(true);
      }
    } catch (error) {
      console.log(error.response?.data);
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleAddToCart = async (productId) => {
    try {
      const token = localStorage.getItem("token");

      await API.post(
        "/cart",
        { productId, quantity: 1 },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );
      toast.success("Added to cart");
      window.dispatchEvent(new Event("cartUpdated"));
    } catch (error) {
      toast.error(error.response?.data?.message || "Log in to add to cart");
      console.log(error.response?.data);
    }
  };

  return (
    <div className="group relative flex max-w-sm flex-col overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-gray-400">
      {/* Product Image */}
      <Link
        to={`/products/${product._id}`}
        className="relative block overflow-hidden bg-gray-100"
      >
        <img
          src={product.image || prod}
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = prod; }}
          alt={product.name}
          className="h-36 w-full object-cover sm:h-52"
        />

     <button
  onClick={(e) => {
    e.preventDefault();
    handleWishlist();
  }}
  disabled={wishlistLoading}
  aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
  className="absolute top-3 right-3 p-1 text-gray-700 transition-all duration-200 hover:scale-110 hover:text-gray-900  disabled:cursor-not-allowed disabled:opacity-50 ">
  <FiHeart size={21} strokeWidth={1.8}
    className={`transition-all duration-200 ${isWishlisted ? "fill-red-500 text-red-500" : "text-gray-700" }`} />
</button>
      </Link>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <Link to={`/products/${product._id}`}>
          <h2 className="line-clamp-1 text-sm font-semibold sm:text-base text-gray-900 transition hover:text-gray-600">
            {product.name}
          </h2>
        </Link>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-2 pt-2">
          <p className="whitespace-nowrap text-base font-bold text-gray-900 sm:text-lg">ETB {product.price}</p>
          {product.stock === 0 ? (
            <span className="text-xs text-gray-500">Out of stock</span>
          ) : (
            <button type="button" onClick={() => handleAddToCart(product._id)} aria-label={`Add ${product.name} to cart`} title="Add to cart"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark">
              <FiPlus size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductCard;