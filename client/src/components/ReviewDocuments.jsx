import ask from "../utils/ask";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import { auth } from "../services/upload";

const fail = (error) => toast.error(error.response?.data?.message || "Something went wrong");

// The admin's view of one applicant's documents.
function ReviewDocuments({ person, onClose }) {
  const [status, setStatus] = useState(null);
  useEffect(() => {
    API.get(`/files/documents/user/${person._id}`, auth()).then((res) => setStatus(res.data)).catch(fail);
  }, [person]);

  const view = async (kind) => {
    const tab = window.open("", "_blank"); // opened on the click so it is not blocked
    try {
      const res = await API.get(`/files/documents/user/${person._id}/${kind}`, { ...auth(), responseType: "blob" });
      tab.location.href = URL.createObjectURL(res.data);
    } catch (error) {
      tab?.close();
      fail(error);
    }
  };
  const sendBack = async () => {
    const note = await ask("What needs fixing?", { input: true, confirmLabel: "Send back" });
    if (!note) return;
    await API.post(`/files/documents/user/${person._id}/reject`, { note }, auth())
      .then(() => { toast.success("Sent back"); onClose(); }).catch(fail);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Documents" className="w-full max-w-md space-y-3 rounded-xl bg-white p-6 text-sm">
        <h2 className="text-lg font-bold">{person.firstName} {person.lastName}</h2>
        {!status ? <p>Loading…</p> : (
          <>
            <p>Email: {status.emailVerified ? "confirmed" : "not confirmed"}</p>
            {[...status.required, ...status.optional].map((kind) => (
              <p key={kind} className="flex justify-between gap-2">
                <span className="inline-block first-letter:uppercase">{kind.replaceAll("_", " ").replace("tin", "TIN").replace(" id", " ID")}</span>
                {status.uploaded.includes(kind) ? <button className="underline" onClick={() => view(kind)}>View</button> : <span className="text-gray-400">Not uploaded</span>}
              </p>
            ))}
            {status.note && <p className="text-gray-500">Sent back: {status.note}</p>}
          </>
        )}
        <div className="flex justify-end gap-2">
          {!person.isApproved && <button className="rounded-lg border border-gray-300 px-4 py-2" onClick={sendBack}>Send back</button>}
          <button className="rounded-lg bg-brand px-4 py-2 text-white" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default ReviewDocuments;
