import { useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import PasswordInput from "../components/PasswordInput";
import { PASSWORD_HINT } from "../utils/password";
import { auth } from "../utils/format";

const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };
const fields = [["currentPassword", "Current password"], ["newPassword", "New password"], ["confirmPassword", "Confirm new password"]];

function ChangePassword() {
  const [passwords, setPasswords] = useState(empty);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = passwords;
    if (newPassword !== confirmPassword) return toast.error("Passwords do not match");
    setBusy(true);
    try {
      const res = await API.put("/auth/change-password", { currentPassword, newPassword }, auth());
      toast.success(res.data.message);
      setPasswords(empty);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not change the password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 md:p-6">
      <h1 className="mb-6 text-2xl font-semibold">Change password</h1>
      <form onSubmit={submit} className="max-w-lg space-y-4 rounded-xl bg-white p-6 shadow">
        {fields.map(([name, label]) => (
          <div key={name}>
            <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-gray-700">{label}</label>
            <PasswordInput id={name} required strong={name === "newPassword"}
              autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
              value={passwords[name]} onChange={(e) => setPasswords({ ...passwords, [name]: e.target.value })} />
            {name === "newPassword" && <p className="mt-1 text-xs text-gray-500">{PASSWORD_HINT}</p>}
          </div>
        ))}
        <button disabled={busy} className="rounded bg-brand px-5 py-3 text-white disabled:opacity-50">
          {busy ? "Saving…" : "Change password"}
        </button>
      </form>
    </div>
  );
}

export default ChangePassword;
