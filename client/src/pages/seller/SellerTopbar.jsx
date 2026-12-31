import { Menu } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import API from "../../services/api";
import { useSearch } from "../../context/SearchContext";
import { Search, Bell, User, ChevronDown, Settings, LogOut, HelpCircle, MessageSquare, X, CheckCircle, AlertCircle, ShoppingBag, Package, Truck } from "lucide-react";
import UserMenu from "../../components/UserMenu";
import ThemeToggle from "../../components/ThemeToggle";
import { useNavigate } from "react-router-dom";
import pageFor from "../../utils/notificationPage";

function SellerTopbar({ onMenu }) {
  const [user, setUser] = useState(null);
  const { search, setSearch, searchable } = useSearch();
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const navigate = useNavigate();
  
  const notificationRef = useRef(null);
  const profileRef = useRef(null);

 useEffect(() => {
      const fetchUser = async () => {
        try {
          const token = localStorage.getItem("token");
          if (!token) return;
          
          const res = await API.get("/auth/profile", {
            headers: { Authorization: `Bearer ${token}` }
          });
          setUser(res.data);
        } catch (error) {
          console.log(error.response?.data);
        }
      };
      fetchUser();
    }, []);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const { data } = await API.get("/notifications", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        setNotifications(data);
      } catch (error) {
        console.log(error.response?.data);
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id) => {
    try {
      const token = localStorage.getItem("token");
      await API.put(
        `/notifications/${id}/read`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setNotifications(prev =>
        prev.map(n =>
          n._id === id
            ? { ...n, isRead: true }
            : n
        )
      );
    } catch (err) {
      console.log(err.response?.data);
    }
  };

  const markAllAsRead = async () => {
    try {
      const token = localStorage.getItem("token");
      await API.put(
        "/notifications/mark-all-read",
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setNotifications(prev =>
        prev.map(n => ({ ...n, isRead: true }))
      );
    } catch (err) {
      console.log(err.response?.data);
    }
  };

  const getInitials = (first, last) =>
    `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase();

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'order':
        return <ShoppingBag className="w-4 h-4 text-blue-500" />;
      case 'product':
        return <Package className="w-4 h-4 text-purple-500" />;
      case 'delivery':
        return <Truck className="w-4 h-4 text-green-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-200 shadow-sm">
      <div className="flex items-center justify-between gap-2 px-3 md:px-6 h-16">
        
        <button type="button" onClick={onMenu} aria-label="Open menu" className="-ml-1 shrink-0 rounded-lg p-2 text-gray-600 hover:bg-gray-100 md:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div className={`min-w-0 flex-1 max-w-xl ${searchable ? "" : "invisible"}`}>
          <div className={`
            relative flex items-center transition-all duration-200
            ${isSearchFocused ? 'ring-2 ring-violet-500 ring-opacity-50' : ''}
          `}>
            <Search className={`absolute left-3 w-5 h-5 transition-colors duration-200 ${
              isSearchFocused ? 'text-violet-600' : 'text-gray-400'
            }`} />
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:border-transparent outline-none transition-all duration-200 text-sm placeholder-gray-400"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 p-1 hover:bg-gray-200 rounded-lg transition-colors"
              >
                <X className="w-4 h-4 text-gray-400" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-4">
          
          <ThemeToggle />

          <div className="relative" ref={notificationRef}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2.5 rounded-xl hover:bg-gray-100 transition-all duration-200 group"
            >
              <Bell className="w-5 h-5 text-gray-600 group-hover:text-gray-900 transition-colors" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs font-bold rounded-full flex items-center justify-center px-1.5 animate-pulse shadow-lg shadow-red-500/25">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="fixed inset-x-2 top-16 md:absolute md:inset-x-auto md:right-0 md:top-auto md:mt-2 md:w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gray-50">
                  <div>
                    <h2 className="font-bold text-gray-900">
                      Notifications
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-xs text-violet-600 hover:text-violet-700 font-medium px-3 py-1.5 bg-violet-50 hover:bg-violet-100 rounded-lg transition-colors"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 px-4">
                      <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                        <Bell className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500 text-sm font-medium">
                        No notifications yet
                      </p>
                      <p className="text-gray-400 text-xs mt-1">
                        We'll notify you when something happens
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification, index) => (
                      <div
                        key={notification._id}
                        onClick={() => {
                          markAsRead(notification._id);
                          setShowNotifications(false);
                          navigate(pageFor(notification));
                        }}
                        className={`
                          px-4 py-3 border-b border-gray-50 cursor-pointer 
                          transition-all duration-200 hover:bg-gray-50
                          ${!notification.isRead ? 'bg-violet-50/50 border-l-4 border-l-violet-500' : ''}
                          ${index === notifications.length - 1 ? 'border-b-0' : ''}
                        `}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            {getNotificationIcon(notification.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm ${!notification.isRead ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>
                              {notification.message}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-gray-400">
                                {new Date(notification.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                              {!notification.isRead && (
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
                              )}
                            </div>
                          </div>
                          {!notification.isRead && (
                            <button 
                              className="flex-shrink-0 p-1 hover:bg-gray-200 rounded-lg transition-colors"
                              onClick={(e) => {
                                e.stopPropagation();
                                markAsRead(notification._id);
                              }}
                            >
                              <CheckCircle className="w-4 h-4 text-violet-500" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

<UserMenu user={user}/>
          
        </div>
      </div>
    </header>
  );
}

export default SellerTopbar;