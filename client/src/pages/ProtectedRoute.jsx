import { Link, Navigate, useLocation } from "react-router-dom";
import { useContext, useEffect, useState } from "react";
import API from "../services/api";
import { AuthContext } from "../context/AuthContext";

function ProtectedRoute({ children, role }) {
    const { token } = useContext(AuthContext);
    const location = useLocation();
    // What the server said about this login. Kept with the token, so a new login is checked again.
    const [check, setCheck] = useState({});

    useEffect(() => {
        if (!role || !token) return;
        API.get("/auth/profile", { headers: { Authorization: `Bearer ${token}` } })
            .then(({ data }) => setCheck({ token, role: data.role }))
            .catch((error) => setCheck({ token, status: error.response?.status || 0 }));
    }, [role, token]);

    if (!token) {
        return (
            <Navigate
                to="/login"
                replace
                state={{
                    from: location,
                    message: "Please login to continue."
                }}
            />
        );
    }

    // The server checks every request too. This explains why a page will not open.
    if (role) {
        const notice = (text) => (
            <div className="p-10 text-center text-gray-600">
                <p>{text}</p>
                <Link to="/login" state={{ from: location }} className="mt-4 inline-block underline">Sign in with another account</Link>
            </div>
        );
        if (check.token !== token) return <p className="p-10 text-center text-gray-500">Loading…</p>;
        if (check.status === 401 || check.status === 403) return notice("Your login has expired or the account is suspended.");
        if (!check.role) return notice("Can't reach the server. Check that it is running, then refresh.");
        if (check.role !== role) return notice(`This page is for ${role} accounts. You are signed in with the role: ${check.role}.`);
    }

    return children;
}

export default ProtectedRoute;