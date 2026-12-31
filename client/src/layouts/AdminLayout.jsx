import useStackedTables from "../utils/useStackedTables";
import { useCallback, useState } from "react";
import MobileDrawer from "../components/MobileDrawer";
import Sidebar from "../pages/admin/Sidebar";
import Topbar from "../pages/admin/Topbar";
import { Outlet } from "react-router-dom";
import { SearchProvider } from "../context/SearchContext";

function AdminLayout() {
  const mainRef = useStackedTables();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  return (
    <SearchProvider>
      <div className="flex h-dvh overflow-hidden bg-gray-50">
        <MobileDrawer open={menuOpen} onClose={closeMenu}>
          <Sidebar />
        </MobileDrawer>

        {/* Main area */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">

          {/* Topbar */}
          <Topbar onMenu={() => setMenuOpen(true)} />

          {/* Page content */}
          <main ref={mainRef} className="flex-1 overflow-y-auto p-2 md:p-6">
            <Outlet />
          </main>

        </div>
      </div>
    </SearchProvider>
  );
}

export default AdminLayout;