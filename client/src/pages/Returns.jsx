import ask from "../utils/ask";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const button = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm";
const LABELS = { requested: "Waiting for the seller", disputed: "BuyNest is reviewing", waiting: "Finding a deliverer",
  assigned: "Deliverer on the way", picked_up: "Going back to the seller", refunding: "Refund in progress",
  refunded: "Refunded", rejected: "Not accepted" };
const person = (p) => [p?.firstName, p?.lastName].filter(Boolean).join(" ");

// One page for buyers, sellers and the admin: what each can do depends on their role.
function Returns({ role = "buyer" }) {
  const [list, setList] = useState(null);
  const load = () => API.get("/returns", auth()).then((res) => setList(res.data)).catch(() => toast.error("Can’t load returns"));
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  const act = async (id, action, question) => {
    let note;
    if (question) {
      note = await ask(question, { input: true, confirmLabel: "Send" });
      if (!note) return;
    } else if (!(await ask("Are you sure?"))) return;
    try {
      await API.put(`/returns/${id}`, { action, note }, auth());
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    }
  };

  if (!list) return <p className="p-6 text-gray-500">Loading returns…</p>;
  const open = (c) => c.status === "requested" || (role === "admin" && c.status === "disputed");

  return (
    <section className="mx-auto max-w-3xl space-y-3 p-4">
      <h1 className="text-2xl font-bold">Returns and problems</h1>
      {list.length === 0 && <p className="text-gray-500">Nothing here.</p>}
      {list.map((c) => (
        <article key={c._id} className="space-y-2 rounded-2xl border border-gray-200 p-4 text-sm">
          <div className="flex justify-between gap-2">
            <b>Order {String(c.order).slice(-8)} · ETB {c.amount}</b>
            <span className="rounded-full bg-gray-100 px-3 py-0.5">{LABELS[c.status]}</span>
          </div>
          <p><span className="inline-block first-letter:uppercase">{c.reason.replaceAll("_", " ")}</span>{c.details && `: ${c.details}`}</p>
          <p className="text-gray-500">Buyer: {person(c.buyer)} · Seller: {person(c.seller)}</p>
          {c.note && <p className="text-gray-500">Answer: {c.note}</p>}
          {c.pickupCode && <p className="font-medium">Give this code to the deliverer who collects the item: {c.pickupCode}</p>}
          {c.dropoffCode && <p className="font-medium">Give this code to the deliverer when the item is back with you: {c.dropoffCode}</p>}
          {role !== "buyer" && (
            <div className="flex flex-wrap gap-2">
              {open(c) && c.reason !== "not_received" && <button className={button} onClick={() => act(c._id, "approve")}>Approve return</button>}
              {open(c) && <button className={button} onClick={() => act(c._id, "reject", "Why are you rejecting this?")}>Reject</button>}
              {role === "admin" && ["requested", "disputed", "waiting", "assigned", "picked_up"].includes(c.status) && (
                <button className={button} onClick={() => act(c._id, "refund")}>Refund now</button>
              )}
              {role === "admin" && c.refundFailed && (
                <button className={button} onClick={() => act(c._id, "mark_refunded")}>Refunded in Chapa, mark done</button>
              )}
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

export default Returns;
