import { FiCheck } from "react-icons/fi";

const STEPS = ["Ordered", "Paid", "On the way", "Delivered"];
const REACHED = { pending: 0, paid: 1, shipped: 2, delivered: 3 };

// The order follows its slowest parcel. Cancelled and returned orders have no path to show.
export default function OrderTracker({ order }) {
  if (!(order.status in REACHED)) return null;
  const parcels = order.orderItems.map((i) => i.fulfillment || order.status).filter((s) => s !== "refunded");
  const paid = order.status !== "pending" && order.status !== "cancelled";
  const steps = paid && parcels.length ? parcels.map((s) => REACHED[s] ?? 1) : [REACHED[order.status]];
  const current = Math.min(...steps);
  const mixed = Math.max(...steps) !== current;

  return (
    <div className="my-4">
      <ol className="flex" aria-label="Order progress">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === current ? "step" : undefined} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={`absolute right-1/2 top-3 w-full border-t-2 ${i <= current ? "border-brand" : "border-gray-200"}`} />}
            <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs ${
              i <= current ? "border-brand bg-brand text-white" : "border-gray-300 bg-white"} ${i === current && current < 3 ? "ring-4 ring-weaver/40" : ""}`}>
              {i <= current && <FiCheck />}
            </span>
            <span className={`mt-1.5 text-xs ${i === current ? "font-bold text-gray-900" : "text-gray-500"}`}>{label}</span>
          </li>
        ))}
      </ol>
      {mixed && <p className="mt-2 text-center text-xs text-gray-500">Your parcels are moving separately. See each item above.</p>}
    </div>
  );
}
