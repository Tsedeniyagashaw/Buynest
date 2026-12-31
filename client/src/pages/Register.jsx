import toast from "react-hot-toast";
import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import GoogleButton from "../components/GoogleButton";
import PasswordInput from "../components/PasswordInput";
import { PASSWORD_HINT } from "../utils/password";
import { AuthContext } from "../context/AuthContext";
import { homeFor } from "../utils/roles";

function Register() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    password: "",
    role: "buyer",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await API.post("/auth/register", form);

      toast.success("Registered Successfully");
      login(res.data.token);
      navigate(homeFor(res.data.user.role), { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Registration failed",
      );

      console.log(err.response?.data || err.message);
    } finally {
      setLoading(false);
    }
  };

  const signUpWithGoogle = async ({ credential }) => {
    setError("");
    try {
      const res = await API.post("/auth/google", { credential, role: form.role, phoneNumber: form.phoneNumber });
      const { role } = res.data.user;
      if (role !== form.role) toast(`You already have a ${role} account, so we signed you in to it.`);
      login(res.data.token);
      navigate(homeFor(role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Google sign-up failed");
    }
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    if (error) setError("");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-8 shadow-sm sm:p-10">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Create Account
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Join us and start shopping today
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-700">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="register-firstName" className="mb-2 block text-sm font-medium text-gray-700">
                First Name
              </label>

              <input
                id="register-firstName" name="firstName"
                placeholder="John"
                value={form.firstName}
                onChange={handleChange}
                required
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
              />
            </div>

            <div>
              <label htmlFor="register-lastName" className="mb-2 block text-sm font-medium text-gray-700">
                Last Name
              </label>

              <input
                id="register-lastName" name="lastName"
                placeholder="Doe"
                value={form.lastName}
                onChange={handleChange}
                required
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-middleName" className="mb-2 block text-sm font-medium text-gray-700">
              Middle Name{" "}
              <span className="text-xs font-normal text-gray-400">
                (optional)
              </span>
            </label>

            <input
              id="register-middleName" name="middleName"
              placeholder="Middle Name"
              value={form.middleName}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="register-email" className="mb-2 block text-sm font-medium text-gray-700">
              Email Address
            </label>

            <input
              id="register-email" name="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="register-phoneNumber" className="mb-2 block text-sm font-medium text-gray-700">
              Phone Number
            </label>

            <input
              id="register-phoneNumber" name="phoneNumber"
              type="tel"
              placeholder="+1 234 567 8900"
              value={form.phoneNumber}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
            />
          </div>

          <div>
            <label htmlFor="register-password" className="mb-2 block text-sm font-medium text-gray-700">
              Password
            </label>

            <PasswordInput
              id="register-password" name="password"
              strong
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              required
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-brand focus:ring-1 focus:ring-brand"
            />

            <p className="mt-1.5 text-xs text-gray-400">
              {PASSWORD_HINT}
            </p>
          </div>

          <div>
            <label htmlFor="register-role" className="mb-2 block text-sm font-medium text-gray-700">
              I want to register as a
            </label>

            <select
              id="register-role" name="role" required
              value={form.role}
              onChange={handleChange}
              className="w-full cursor-pointer rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none transition focus:border-brand focus:ring-1 focus:ring-brand"
            >
              <option value="buyer">Buyer</option>
              <option value="seller">Seller</option>
              <option value="deliverer">Deliverer</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg
                  className="mr-3 h-5 w-5 animate-spin text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />

                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>

                Creating Account...
              </span>
            ) : (
              "Create Account"
            )}
          </button>

          <p className="text-center text-sm text-gray-400">
            or use Google. Choose your role first{form.role !== "buyer" && " and enter your phone number"}.
          </p>
          <div>
            <GoogleButton text="signup_with" onSuccess={signUpWithGoogle} onError={() => setError("Google sign-up failed")} />
          </div>

          <p className="pt-1 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <a
              href="/login"
              className="font-semibold text-gray-900 transition hover:text-gray-600 hover:underline"
            >
              Sign in
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}

export default Register;