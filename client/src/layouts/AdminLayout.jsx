import Sidebar from "../pages/admin/Sidebar";
import Topbar from "../pages/admin/Topbar";
import { Outlet } from "react-router-dom";
import { SearchProvider } from "../context/SearchContext";

function AdminLayout() {
  return (
    <SearchProvider>
      <div className="flex h-dvh overflow-hidden bg-gray-50">
        <Sidebar />

        {/* Main area */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">

          {/* Topbar */}
          <Topbar />

          {/* Page content */}
          <main className="flex-1 overflow-y-auto p-6">
            <Outlet />
          </main>

        </div>
      </div>
    </SearchProvider>
  );
}

export default AdminLayout;