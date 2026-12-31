import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../services/api";
import Button from "../components/Button";
import PasswordInput from "../components/PasswordInput";
import { PASSWORD_HINT } from "../utils/password";

// Without a token it asks for an email; with one (from the emailed link) it sets a new password.
function ForgotPassword() {
  const { token } = useParams();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = token
        ? await API.post("/auth/reset-password", { token, password: value })
        : await API.post("/auth/forgot-password", { email: value });
      setMessage(data.message);
      setValue("");
    } catch (error) {
      setMessage(error.response?.data?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="mb-4 text-2xl font-bold text-gray-900">{token ? "Set a new password" : "Forgot password"}</h1>
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="reset-value" className="block text-sm text-gray-700">{token ? "New password" : "Email"}</label>
        {token ? (
          <PasswordInput id="reset-value" strong required value={value} onChange={(e) => setValue(e.target.value)} />
        ) : (
          <input id="reset-value" required type="email" autoComplete="email" value={value}
            onChange={(e) => setValue(e.target.value)} className="form-input" />
        )}
        {token && <p className="text-xs text-gray-500">{PASSWORD_HINT}</p>}
        <Button disabled={busy} className="w-full">{token ? "Save password" : "Send reset link"}</Button>
      </form>
      <p role="status" className="mt-3 text-sm text-gray-600">{message}</p>
      <Link to="/login" className="mt-4 inline-block text-sm underline">Back to login</Link>
    </div>
  );
}

export default ForgotPassword;
