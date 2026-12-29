import { Navigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { homeFor, isStaff } from "../utils/roles";

// The shop is for guests and buyers. Sellers and admins go to their dashboard.
function StorefrontRoute({ children }) {
    const { role, checking } = useContext(AuthContext);

    if (checking) return <p className="p-10 text-center text-gray-500">Loading…</p>;
    if (isStaff(role)) return <Navigate to={homeFor(role)} replace />;

    return children;
}

export default StorefrontRoute;
