import { useEffect, useState } from "react";
import Payouts from "./Payouts";
import API from "../services/api";

function Earnings() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    API.get("/earnings", { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } })
      .then((res) => setData(res.data))
      .catch(() => setFailed(true));
  }, []);

  if (!data) return <p className="p-4 text-gray-500">{failed ? "Can’t load earnings." : "Loading earnings…"}</p>;
  const stats = [["Waiting for payout", data.available], ["On hold", data.pending], ["BuyNest commission", data.commission]];

  return (
    <section className="space-y-3 p-4">
      <h2 className="text-xl font-bold">Earnings</h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {stats.map(([label, value]) => <div key={label} className="rounded-2xl border border-gray-200 p-3"><p className="font-bold">ETB {value}</p><p className="text-xs text-gray-500">{label}</p></div>)}
      </div>
      <Payouts />
      {data.rows.length === 0 && <p className="text-sm text-gray-500">Earnings appear after a delivery is completed.</p>}
      <ul className="space-y-1 text-sm">
        {data.rows.map((r) => (
          <li key={r._id} className="flex justify-between gap-2 border-b border-gray-100 py-1">
            <span>{r.user?.firstName} {r.user?.lastName} · {r.kind} · order {String(r.order).slice(-8)}</span>
            <span className="text-right">ETB {r.amount}{new Date(r.availableAt) > new Date() && ` (from ${new Date(r.availableAt).toLocaleDateString()})`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Earnings;
