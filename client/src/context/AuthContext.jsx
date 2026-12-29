import { createContext, useEffect, useState } from "react";
import API from "../services/api";
import { useNavigate } from "react-router-dom";

export const AuthContext = createContext();

function AuthProvider({ children }) {
    const navigate = useNavigate(); 
    const [token, setToken] = useState(
        localStorage.getItem("token") || null
    );
    // The profile is kept with the token it belongs to, so a new login is never mistaken for the old one.
    const [session, setSession] = useState({});
    const current = token && session.token === token ? session : {};
    const user = current.user ?? null;
    const role = user?.role ?? null;
    const checking = Boolean(token) && session.token !== token;
    const authError = current.status;
    const setUser = (next) => setSession({ token, user: next });

    useEffect(() => {
        if (!token) return;
        API.get("/auth/profile", { headers: { Authorization: `Bearer ${token}` } })
            .then(({ data }) => setSession({ token, user: data }))
            .catch((error) => setSession({ token, status: error.response?.status || 0 }));
    }, [token]);

    const login = (newToken, userData) => {
        localStorage.setItem("token", newToken);
        setToken(newToken);
        if (userData) {
            setUser(userData);
            localStorage.setItem("user", JSON.stringify(userData));
        }
    }

    const logout = async () => {
        try {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            
            setToken(null);
            setSession({});
            
            window.dispatchEvent(new CustomEvent('authChange', { 
                detail: { action: 'logout' } 
            }));
            
            window.dispatchEvent(new Event('storage'));            
            navigate('/');
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    return (
        <AuthContext.Provider value={{  token, user, role, checking, authError, setUser, login, logout, isAuthenticated: !!token  }} >
            {children}
        </AuthContext.Provider>
    );
}

export default AuthProvider;