import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import { auth, upload } from "../services/upload";

const label = (kind) => kind.replaceAll("_", " ").replace("tin", "TIN").replace(" id", " ID");
const fail = (error) => toast.error(error.response?.data?.message || "Something went wrong");

function Verification() {
  const [status, setStatus] = useState(null);
  const load = () => API.get("/files/documents/mine", auth()).then((res) => setStatus(res.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const resend = () => API.post("/auth/resend-verification", null, auth()).then((res) => toast.success(res.data.message)).catch(fail);
  const choose = async (kind, file) => {
    if (!file) return;
    try {
      await upload(`/files/documents/${kind}`, file);
      toast.success("Uploaded");
      await load();
    } catch (error) {
      fail(error);
    }
  };

  if (!status) return null;
  const kinds = status.approved ? [] : [...status.required, ...status.optional];
  if (status.emailVerified && !kinds.length) return null;

  return (
    <section className="mt-6 space-y-3 rounded-2xl border border-gray-200 p-5 text-sm">
      <h2 className="text-lg font-bold">Verification</h2>
      {!status.emailVerified && (
        <p>Your email is not confirmed yet. <button className="underline" onClick={resend}>Send the link again</button></p>
      )}
      {status.note && <p className="text-red-600">Please fix: {status.note}</p>}
      {kinds.map((kind) => (
        <label key={kind} className="block">
          <span className="inline-block font-medium first-letter:uppercase">{label(kind)}</span>
          {status.optional.includes(kind) && " (optional)"}
          {status.uploaded.includes(kind) && " ✓ uploaded"}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1 block"
            onChange={(e) => choose(kind, e.target.files[0])} />
        </label>
      ))}
      {kinds.length > 0 && <p className="text-gray-500">{status.complete ? "All set. An admin will review your account." : "Upload the required files (up to 2 MB each) to be approved."}</p>}
    </section>
  );
}

export default Verification;
