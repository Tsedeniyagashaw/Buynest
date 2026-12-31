import ThemeToggle from "./ThemeToggle";
import logo from "../assets/logo.png";
import logosm from "../assets/logosm.png";
import { FiShoppingCart, FiMenu, FiHeart, FiSearch } from "react-icons/fi";
import { Link, useNavigate, useLocation, NavLink } from "react-router-dom";
import { useState, useEffect } from "react";
import API from "../services/api";
import UserMenu from "./UserMenu";

function Header({ onMenuToggle, menuOpen }) {
  const [query, setQuery] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const onHome = useLocation().pathname === "/"; // the home page has its own large search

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
        <div className={`order-last w-full md:order-none md:w-auto md:flex-1 md:px-6 lg:px-19 ${onHome ? "hidden md:invisible md:block" : ""}`}>
          <div className="relative">
            <button type="button" aria-label="Search" onClick={() => handleSearch({ key: "Enter" })} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black">
              <FiSearch />
            </button>
            <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleSearch}
            placeholder="Try “cheap laptop under 1000”"
            aria-label="Search products"
            className="w-full rounded-xl border border-gray-300 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand"
          />
          </div>
        </div>
        <nav className="flex items-center gap-4 text-sm font-medium text-gray-700">
          <NavLink to="/product" className={({ isActive }) => `hidden border-b-2 py-1 hover:text-black md:block ${isActive ? "border-brand text-gray-900" : "border-transparent"}`}>Shop</NavLink>
          <NavLink to="/orders" className={({ isActive }) => `hidden border-b-2 py-1 hover:text-black md:block ${isActive ? "border-brand text-gray-900" : "border-transparent"}`}>My orders</NavLink>
          <NavLink to="/wishlist" aria-label="Wishlist" title="Wishlist" className={({ isActive }) => `hidden p-1 hover:text-black md:block border-b-2 ${isActive ? "border-brand" : "border-transparent"}`}>
            <FiHeart className="text-xl" />
          </NavLink>
          <NavLink to="/cart" aria-label={`Cart, ${cartCount} items`} title="Cart" className={({ isActive }) => `relative p-1 hover:text-black block border-b-2 ${isActive ? "border-brand" : "border-transparent"}`}>
            <FiShoppingCart className="text-xl" />
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-weaver px-1 text-[10px] font-bold text-[#1d2430]">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </NavLink>
          <ThemeToggle />
          <UserMenu user={user} />
        </nav>
      </div>
    </header>
  );
}

export default Header;
