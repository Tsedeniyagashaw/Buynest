import { useCallback, useState } from "react";
import MobileDrawer from "../components/MobileDrawer";
import { Outlet } from "react-router-dom";
import SellerSidebar from "../pages/seller/SellerSidebar";
import SellerTopbar from "../pages/seller/SellerTopbar";
import { SearchProvider } from "../context/SearchContext";


function SellerLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  return (
    <SearchProvider >
    <div className="flex h-dvh overflow-hidden bg-gray-100">
      <MobileDrawer open={menuOpen} onClose={closeMenu}>
          <SellerSidebar />
        </MobileDrawer>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <SellerTopbar onMenu={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto p-2 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
   </SearchProvider>
  );
}

export default SellerLayout;