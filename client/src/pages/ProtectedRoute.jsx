import { Navigate, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { homeFor } from "../utils/roles";

// The server checks every request too. This only decides which pages are shown.
function ProtectedRoute({ children, role }) {
    const { token, role: userRole, checking, authError, logout } = useContext(AuthContext);
    const location = useLocation();

    if (!token) {
        return <Navigate to="/login" replace state={{ from: location, message: "Please login to continue." }} />;
    }

    if (role) {
        if (checking) return <p className="p-10 text-center text-gray-500">Loading…</p>;
        if (!userRole) {
            return (
                <div className="p-10 text-center text-gray-600">
                    <p>{authError === 401 || authError === 403
                        ? "Your login has expired or the account is suspended."
                        : "Can't reach the server. Check that it is running, then refresh."}</p>
                    <button onClick={logout} className="mt-4 underline">Sign out</button>
                </div>
            );
        }
        if (userRole !== role) return <Navigate to={homeFor(userRole)} replace />;
    }

    return children;
}

export default ProtectedRoute;
