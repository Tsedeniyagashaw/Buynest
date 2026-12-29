import { Outlet } from "react-router-dom";
import SellerSidebar from "../pages/seller/SellerSidebar";
import SellerTopbar from "../pages/seller/SellerTopbar";
import { SearchProvider } from "../context/SearchContext";


function SellerLayout() {
  return (
    <SearchProvider >
    <div className="flex h-dvh overflow-hidden bg-gray-100">
      <SellerSidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <SellerTopbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
   </SearchProvider>
  );
}

export default SellerLayout;