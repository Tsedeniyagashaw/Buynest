import { useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";

function ReportProblem({ order, item, onClose }) {
  const delivered = (item.fulfillment || order.status) === "delivered";
  const reasons = delivered
    ? [["damaged", "It arrived damaged"], ["wrong_item", "Wrong item"], ["not_as_described", "Not as described"], ["changed_mind", "I changed my mind (return delivery is deducted)"]]
    : [["not_received", "It has not arrived"]];
  const [reason, setReason] = useState(reasons[0][0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await API.post("/returns", { orderId: order._id, sellerId: item.seller, reason, details },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
      toast.success("Sent. Follow it under Returns and problems.");
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <form role="dialog" aria-modal="true" aria-label="Report a problem" onSubmit={submit} className="w-full max-w-md space-y-3 rounded-xl bg-white p-6">
        <h2 className="text-lg font-bold text-gray-900">Report a problem</h2>
        <p className="text-sm text-gray-500">This covers everything this seller sent on the order.</p>
        <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded-lg border border-gray-300 p-2 text-sm">
          {reasons.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <textarea required maxLength={500} rows={4} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What happened?" className="w-full rounded-lg border border-gray-300 p-2 text-sm" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-sm">Close</button>
          <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send</button>
        </div>
      </form>
    </div>
  );
}

export default ReportProblem;
