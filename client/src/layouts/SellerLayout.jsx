import useStackedTables from "../utils/useStackedTables";
import { useCallback, useContext, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import MobileDrawer from "../components/MobileDrawer";
import { Link, Outlet } from "react-router-dom";
import SellerSidebar from "../pages/seller/SellerSidebar";
import SellerTopbar from "../pages/seller/SellerTopbar";
import { SearchProvider } from "../context/SearchContext";


function SellerLayout() {
  const mainRef = useStackedTables();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useContext(AuthContext);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  return (
    <SearchProvider >
    <div className="flex h-dvh overflow-hidden bg-gray-100">
      <MobileDrawer open={menuOpen} onClose={closeMenu}>
          <SellerSidebar />
        </MobileDrawer>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <SellerTopbar onMenu={() => setMenuOpen(true)} />
        <main ref={mainRef} className="flex-1 overflow-y-auto p-2 md:p-8">
          {user && !user.isApproved && (
            <p role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              Your seller account is not approved yet.{" "}
              <Link to="/seller/profile" className="font-semibold underline">Upload or check your documents</Link>
            </p>
          )}
          <Outlet />
        </main>
      </div>
    </div>
   </SearchProvider>
  );
}

export default SellerLayout;