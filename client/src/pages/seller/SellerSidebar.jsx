import ask from "../../utils/ask";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { LayoutDashboard, Package, ShoppingBag, BarChart3, FileText, LogOut, ChevronDown, Store, CreditCard, Boxes, Star } from "lucide-react";
import { useState, useEffect, useContext } from "react";
import API from "../../services/api";

function SellerSidebar() {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [user, setUser] = useState(null);
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await API.get("/seller/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        setUser(res.data);
      } catch (err) {
        console.log(err);
      }
    };

    fetchUser();
  }, []);

  const getInitials = (first, last) =>
    `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase();

  const linkClass = ({ isActive }) =>
    isActive
      ? "flex items-center gap-3 px-4 py-3 rounded-xl bg-brand text-white shadow-lg shadow-gray-900/20 transition-all duration-200 group"
      : "flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-200 group";

  const iconClass = ({ isActive }) =>
    isActive
      ? "w-5 h-5 text-white"
      : "w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors";

  const navItems = [
    { to: "/seller", end: true, icon: LayoutDashboard, label: "Dashboard" },
    { to: "/seller/products", icon: Package, label: "Products" },
    { to: "/seller/orders", icon: ShoppingBag, label: "Orders" },
    { to: "/seller/returns", icon: Package, label: "Returns" },
    { to: "/seller/payments", icon: CreditCard, label: "Payments" },
    { to: "/seller/earnings", icon: CreditCard, label: "Earnings" },
    { to: "/seller/coupons", icon: CreditCard, label: "Coupons" },
    { to: "/seller/inventory", icon: Boxes, label: "Inventory" },
    { to: "/seller/reviews", icon: Star, label: "Reviews" },
    { to: "/seller/analytics", icon: BarChart3, label: "Analytics" },
    { to: "/seller/reports", icon: FileText, label: "Reports" },
  ];

  return (
    <div className={`
      relative flex flex-col h-full shrink-0 bg-white border-r border-gray-200 
      transition-all duration-300 ${isExpanded ? 'w-64' : 'w-20'}
      shadow-sm
    `}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="hidden md:block absolute -right-3 top-20 bg-white border border-gray-200 rounded-full p-1.5 shadow-md hover:shadow-lg transition-all duration-200 hover:scale-110 z-10"
      >
        <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform duration-300 ${isExpanded ? 'rotate-0' : 'rotate-180'}`} />
      </button>

      <div className="flex items-center gap-3 px-4 py-6 border-b border-gray-100">
        <div className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center shadow-lg shadow-gray-900/20 flex-shrink-0">
          <Store className="w-5 h-5 text-white" />
        </div>
        {isExpanded && (
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 truncate">
              Seller Panel
            </h2>
            <p className="text-xs text-gray-500 truncate">Manage your store</p>
          </div>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        <div className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={linkClass}
              title={!isExpanded ? item.label : ''}
            >
              {({ isActive }) => (
                <>
                  <item.icon className={iconClass({ isActive })} />
                  {isExpanded && (
                    <span className="font-medium text-sm truncate">
                      {item.label}
                    </span>
                  )}
                  {isActive && isExpanded && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white/80 animate-pulse" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>

        <div className="my-6 border-t border-gray-100" />

        <div className="space-y-1">
          <button
            onClick={async () => { if (await ask("Log out of BuyNest?", { confirmLabel: "Log out", danger: true })) { logout(); navigate("/login"); } }}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700 transition-all duration-200 group"
            title={!isExpanded ? 'Logout' : ''}
          >
            <LogOut className="w-5 h-5 text-red-400 group-hover:text-red-600 transition-colors" />
            {isExpanded && (
              <span className="font-medium text-sm">Logout</span>
            )}
          </button>
        </div>
      </nav>

      {/* User Profile */}
      <div className="border-t border-gray-100 p-4">
        <button
          onClick={() => setShowProfileMenu(!showProfileMenu)}
          className="w-full flex items-center gap-3 hover:bg-gray-50 rounded-xl p-2 transition-colors group"
        >
          <div className="w-10 h-10 rounded-full bg-brand text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-md shadow-gray-900/20">
            {user && getInitials(user.firstName, user.lastName)}
          </div>
          {isExpanded && (
            <div className="flex-1 text-left min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {user?.email || 'seller@example.com'}
              </p>
            </div>
          )}
          {isExpanded && (
            <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${showProfileMenu ? 'rotate-180' : ''}`} />
          )}
        </button>

        {/* Profile dropdown menu */}
        {isExpanded && showProfileMenu && (
          <div className="mt-2 py-1 bg-gray-50 rounded-xl border border-gray-100 shadow-sm">
             <Link to="/seller/profile" className="block w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors text-left rounded-xl">
              My Profile
            </Link>
          </div>
        )}
      </div>

    </div>
  );
}

export default SellerSidebar;

