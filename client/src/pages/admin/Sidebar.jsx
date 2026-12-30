import { Link, NavLink, useLocation } from "react-router-dom";
import { reportTypes } from "../../utils/reportTypes";
import { LayoutDashboard, Users, ShoppingBag, Package, Store, Truck, MessageSquare, FileText, ChevronDown, ShieldCheck, CreditCard, Boxes, Star, Mail, } from "lucide-react";
import { useState } from "react";

function Sidebar() {
  const [isExpanded, setIsExpanded] = useState(true);
  const { pathname } = useLocation();
  const inReports = pathname.startsWith("/admin/reports");
  const [reportsOpen, setReportsOpen] = useState(inReports);

  const linkClass = ({ isActive }) =>
    isActive
      ? "flex items-center gap-3 px-4 py-3 rounded-xl bg-brand text-white shadow-lg shadow-gray-900/20 transition-all duration-200 group"
      : "flex items-center gap-3 px-4 py-3 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-all duration-200 group";

  const iconClass = ({ isActive }) =>
    isActive
      ? "w-5 h-5 text-white"
      : "w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors";

  const navItems = [
    {
      to: "/admin",
      end: true,
      icon: LayoutDashboard,
      label: "Dashboard",
    },
    {
      to: "/admin/users",
      icon: Users,
      label: "Users",
    },
    {
      to: "/admin/orders",
      icon: ShoppingBag,
      label: "Orders",
    },
    {
      to: "/admin/products",
      icon: Package,
      label: "Products",
    },
    {
      to: "/admin/sellers",
      icon: Store,
      label: "Sellers",
    },
    { to: "/admin/deliverers", icon: Truck, label: "Deliverers" },
    { to: "/admin/returns", icon: Package, label: "Returns" },
    { to: "/admin/payments", icon: CreditCard, label: "Payments" },
    { to: "/admin/earnings", icon: CreditCard, label: "Earnings" },
    { to: "/admin/inventory", icon: Boxes, label: "Inventory" },
    { to: "/admin/reviews", icon: Star, label: "Reviews" },
    { to: "/admin/subscribers", icon: Mail, label: "Subscribers" },
    {
      to: "/admin/feedback",
      icon: MessageSquare,
      label: "Users Feedback",
    },
  ];

  return (
    <div
      className={`
        relative flex flex-col h-full shrink-0 bg-white border-r border-gray-200
        transition-all duration-300
        ${isExpanded ? "w-64" : "w-20"}
        shadow-sm
      `}
    >
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="hidden md:block absolute -right-3 top-20 bg-white border border-gray-200 rounded-full p-1.5 shadow-md hover:shadow-lg transition-all duration-200 hover:scale-110 z-10"
      >
        <ChevronDown
          className={`w-4 h-4 text-gray-600 transition-transform duration-300 ${
            isExpanded ? "rotate-0" : "rotate-180"
          }`}
        />
      </button>

      <div className="flex items-center gap-3 px-4 py-6 border-b border-gray-100">
        <div className="w-10 h-10 rounded-xl bg-brand flex items-center justify-center shadow-lg shadow-gray-900/20 flex-shrink-0">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>

        {isExpanded && (
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 truncate">
              Admin Panel
            </h2>

            <p className="text-xs text-gray-500 truncate">
              Manage your platform
            </p>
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
              title={!isExpanded ? item.label : ""}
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

          <button type="button" aria-expanded={reportsOpen && isExpanded}
            onClick={() => { setReportsOpen(!isExpanded || !reportsOpen); setIsExpanded(true); }}
            title={!isExpanded ? "Reports" : ""}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-gray-100 ${inReports ? "text-gray-900 bg-gray-100" : "text-gray-600"}`}>
            <FileText className="w-5 h-5 text-gray-400" />
            {isExpanded && <span className="font-medium text-sm">Reports</span>}
            {isExpanded && <ChevronDown className={`ml-auto w-4 h-4 transition-transform ${reportsOpen ? "rotate-180" : ""}`} />}
          </button>
          {reportsOpen && isExpanded && (
            <div className="ml-6 space-y-1 border-l border-gray-200 pl-3">
              {reportTypes(true).map(([id, label]) => (
                <NavLink key={id} to={id === "summary" ? "/admin/reports" : `/admin/reports/${id}`} end
                  className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? "bg-brand text-white" : "text-gray-600 hover:bg-gray-100"}`}>
                  {label}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </nav>

      <div className="border-t border-gray-100 p-4">
        <div className="flex items-center justify-center">
          {isExpanded ? (
            <p className="text-xs text-gray-400">
              Admin Dashboard
            </p>
          ) : (
            <ShieldCheck className="w-5 h-5 text-gray-400" />
          )}
        </div>
      </div>
    </div>
  );
}

export default Sidebar;
