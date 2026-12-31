import { Routes, Route, Link, Navigate, useLocation } from "react-router-dom"
import { Toaster } from "react-hot-toast"
import Home from "./pages/Home"
import ForgotPassword from "./pages/ForgotPassword"
import Login from "./pages/Login"
import Register from "./pages/Register"
import Navbar from "./components/Navbar"
import Products from "./pages/Products"
import Cart from "./pages/Cart"
import Orders from "./pages/Orders"
import SellerDashboard from "./pages/seller/SellerDashboard"
import SellerOrders from "./pages/seller/Orders"
import ProductDetails from "./pages/ProductDetails"
import AdminLayout from "./layouts/AdminLayout"
import AdminHome from "./pages/admin/AdminHome"
import Users from "./pages/admin/Users"
import Sellers from "./pages/admin/Sellers"
import Header from "./components/Header"
import Layout from "./layouts/Layout"
import AdminProducts from "./pages/admin/Products"
import AdminOrders from "./pages/admin/Orders"
import SellerLayout from "./layouts/SellerLayout"
import SellerCoupons from "./pages/seller/Coupons"
import SellerOverview from "./pages/seller/Overview"
import SellerProducts from "./pages/seller/Products"
import SellerAnalytics from "./pages/seller/Analytics"
import Profile from "./pages/Profile"
import ChangePassword from "./pages/ChangePassword"
import AboutUs from "./pages/AboutUs"
import ContactUs from "./pages/ContactUs"
import AdminFeedback from "./pages/admin/AdminFeedback"
import Wishlist from "./pages/Wishlist"
import ProtectedRoute from "./pages/ProtectedRoute"
import Reports from "./pages/Reports"
import Returns from "./pages/Returns"
import VerifyEmail from "./pages/VerifyEmail"
import { AdminPayments, AdminInventory, AdminReviews, AdminSubscribers } from "./pages/admin/Monitor"
import { SellerPayments, SellerInventory, SellerReviews } from "./pages/seller/Monitor"
import Earnings from "./components/Earnings"
import Deliverer from "./pages/Deliverer"
import StorefrontRoute from "./pages/StorefrontRoute"


// Search results now show on the Shop page; keep old /search links working.
function OldSearchLink() {
  return <Navigate to={`/product${useLocation().search}`} replace />
}

function App() {
 

  return (
  <div >
    <Toaster position="top-center" />
    {/* <Header />
    <Navbar /> */}

   <Routes>
  <Route path="/" element={<StorefrontRoute><Layout /></StorefrontRoute>}>
    <Route index element={<Home />} />
    <Route path="search" element={<OldSearchLink />} />
    <Route path="*" element={<p className="p-10 text-center text-gray-500">Page not found.</p>} />
    <Route path="login" element={<Login />} />
    <Route path="forgot-password" element={<ForgotPassword />} />
    <Route path="reset-password/:token" element={<ForgotPassword />} />
    <Route path="register" element={<Register />} />
    <Route path="product" element={<Products />} />
    <Route path="cart" element={<ProtectedRoute> <Cart /></ProtectedRoute>} />
    <Route path="orders" element={<ProtectedRoute> <Orders /> </ProtectedRoute>} />
    <Route path="profile" element={<ProtectedRoute> <Profile /> </ProtectedRoute>} />
    <Route path="returns" element={<ProtectedRoute> <Returns /> </ProtectedRoute>} />
    <Route path="about" element={<AboutUs />} />
    <Route path="contact" element={<ContactUs />} />

    <Route 
 path="/wishlist" 
 element={<ProtectedRoute>  <Wishlist /> </ProtectedRoute>}
/>

    {/* <Route path="seller-orders" element={<SellerOrders />} /> */}
    <Route path="products/:id" element={<ProductDetails />} />
    <Route 
 path="/change-password"
 element={<ProtectedRoute><ChangePassword /></ProtectedRoute>}
/>
  </Route>

     <Route path="/verify-email/:token" element={<VerifyEmail />} />
     <Route path="/deliverer" element={<ProtectedRoute role="deliverer"><Deliverer /></ProtectedRoute>} />
     <Route path="/deliverer/profile" element={<ProtectedRoute role="deliverer"><main className="mx-auto max-w-3xl p-4"><Link to="/deliverer" className="underline">Back to deliveries</Link><Profile /></main></ProtectedRoute>} />
     <Route path="/admin"  element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
        <Route index element={<AdminHome />} />
        <Route path="users" element={<Users />} />
        <Route path="returns" element={<Returns role="admin" />} />
        <Route path="reports/:type?" element={<Reports key="admin" role="admin" />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="sellers" element={<Sellers key="seller" />} />
        <Route path="deliverers" element={<Sellers key="deliverer" kind="deliverer" />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="earnings" element={<Earnings />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="reviews" element={<AdminReviews />} />
        <Route path="subscribers" element={<AdminSubscribers />} />
    <Route path="profile" element={<Profile />} />
    <Route path="feedback" element={<AdminFeedback />} />
     <Route 
 path="change-password"
 element={<ChangePassword />}
/>

      </Route>

      <Route path="/seller" element={<ProtectedRoute role="seller"><SellerLayout /></ProtectedRoute>}>
    <Route index element={<SellerDashboard />} />
    <Route path="products" element={<SellerProducts />} />
    <Route path="orders" element={<SellerOrders />} />
    <Route path="returns" element={<Returns role="seller" />} />
    <Route path="analytics" element={<SellerAnalytics />} />
    <Route path="payments" element={<SellerPayments />} />
    <Route path="earnings" element={<Earnings />} />
    <Route path="inventory" element={<SellerInventory />} />
    <Route path="reviews" element={<SellerReviews />} />
    <Route path="coupons" element={<SellerCoupons />} />
    <Route path="reports/:type?" element={<Reports key="seller" role="seller" />} />
    <Route path="profile" element={<Profile />} />
     <Route 
 path="change-password"
 element={<ChangePassword />}
/>

</Route>
</Routes>

    

  </div>
  )
}

export default App
