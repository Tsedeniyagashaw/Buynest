import ThemeToggle from "./ThemeToggle";
import logo from "../assets/logo.png";
import logosm from "../assets/logosm.png";
import { FiShoppingCart, FiMenu } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import API from "../services/api";
import UserMenu from "./UserMenu";

function Header({ onMenuToggle, menuOpen }) {
  const [query, setQuery] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const res = await API.get("/auth/profile", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (error) {
        console.log(error.response?.data);
      }
    };
    fetchUser();
  }, []);

  const fetchCartCount = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        const localCart = JSON.parse(localStorage.getItem("cart") || "[]");
        const totalItems = localCart.reduce((sum, item) => sum + (item.quantity || 1), 0);
        setCartCount(totalItems);
        return;
      }

      const res = await API.get("/cart", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const cartData = res.data;
      if (cartData && cartData.items) {
        const totalItems = cartData.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
        setCartCount(totalItems);
      } else {
        setCartCount(0);
      }
    } catch (error) {
      console.log("Error fetching cart:", error);
      const localCart = JSON.parse(localStorage.getItem("cart") || "[]");
      const totalItems = localCart.reduce((sum, item) => sum + (item.quantity || 1), 0);
      setCartCount(totalItems);
    }
  };

  useEffect(() => {
    const handleAuthChange = (event) => {
      if (event.detail?.action === "logout") {
        setUser(null);
        setCartCount(0);
      } else if (event.detail?.action === "login") {
        const fetchUser = async () => {
          try {
            const token = localStorage.getItem("token");
            if (!token) {
              setUser(null);
              return;
            }

            const res = await API.get("/auth/profile", {
              headers: { Authorization: `Bearer ${token}` },
            });
            setUser(res.data);
          } catch (error) {
            console.log(error.response?.data);
          }
        };
        fetchUser();
      }
    };

    window.addEventListener("authChange", handleAuthChange);

    return () => {
      window.removeEventListener("authChange", handleAuthChange);
    };
  }, []);
  useEffect(() => {
    fetchCartCount();

    const handleCartUpdate = () => {
      fetchCartCount();
    };

    window.addEventListener("cartUpdated", handleCartUpdate);

    return () => {
      window.removeEventListener("cartUpdated", handleCartUpdate);
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "token") {
        fetchCartCount();
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);


  const handleSearch = (e) => {
    if (e.key === "Enter" && query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <button onClick={onMenuToggle} aria-label="Menu" aria-expanded={menuOpen} className="p-1 text-xl md:hidden">
          <FiMenu />
        </button>
        <Link to="/" className="mr-auto md:mr-0">
          <img src={logosm} alt="BuyNest" className="h-8 object-contain lg:hidden" />
          <img src={logo} alt="BuyNest" className="hidden h-12 object-contain lg:block" />
        </Link>
        <div className="order-last w-full md:order-none md:w-auto md:flex-1">
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearch}
            placeholder="Try “cheap laptop under 1000”"
            aria-label="Search products"
            className="w-full rounded-xl border border-gray-300 px-4 py-2 text-sm outline-none focus:border-gray-900"
          />
        </div>
        <nav className="flex items-center gap-4 text-sm font-medium text-gray-700">
          <Link to="/product" className="hidden hover:text-black md:block">Products</Link>
          <Link to="/orders" className="hidden hover:text-black md:block">Orders</Link>
          <Link to="/wishlist" className="hidden hover:text-black md:block">Wishlist</Link>
          <Link to="/cart" className="flex items-center gap-1 hover:text-black">
            <FiShoppingCart className="text-lg" /> Cart{cartCount > 0 && ` (${cartCount})`}
          </Link>
          <ThemeToggle />
          <UserMenu user={user} />
        </nav>
      </div>
    </header>
  );
}

export default Header;
