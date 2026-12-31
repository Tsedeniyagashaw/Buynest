import ask from "../utils/ask";
import { useContext, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import Earnings from "../components/Earnings";
import API from "../services/api";
import { AuthContext } from "../context/AuthContext";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const box = "rounded-lg border border-gray-300 px-3 py-2 text-sm";

function Deliverer() {
  const { logout } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [codes, setCodes] = useState({});
  const [failed, setFailed] = useState(false);

  const seen = useRef(null); // job ids already on screen
  const load = () => API.get("/deliveries/me", auth()).then((res) => {
    if (seen.current && res.data.jobs.some((j) => !seen.current.has(j._id))) toast.success("New delivery job", { id: "new-job", duration: 10000 });
    seen.current = new Set(res.data.jobs.map((j) => j._id));
    setData(res.data);
    setFailed(false);
  }).catch(() => setFailed(true));
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  const send = async (request) => {
    try { await request; await load(); }
    catch (error) { toast.error(error.response?.data?.message || "Something went wrong"); }
  };

  if (!data) return <p className="p-10 text-center">{failed ? "Can’t load your deliveries. Check that the server is running, then refresh." : "Loading…"}</p>;
  const { me, zones, jobs, history = [], total = 0 } = data;
  const stats = [["To pick up", jobs.filter((j) => j.status === "assigned").length], ["On the way", jobs.filter((j) => j.status === "picked_up").length], ["Delivered", total]];

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Deliveries</h1>
          <p className="text-sm text-gray-500">{me.firstName} {me.lastName} · Deliverer</p>
        </div>
        <div className="flex gap-2"><Link className={box} to="/deliverer/profile">Profile</Link><button className={box} onClick={async () => (await ask("Sign out of BuyNest?", { confirmLabel: "Sign out", danger: true })) && logout()}>Sign out</button></div>
      </header>
      <div className="grid grid-cols-3 gap-2 text-center">
        {stats.map(([label, value]) => <div key={label} className="rounded-2xl border border-gray-200 p-3"><p className="text-2xl font-bold">{value}</p><p className="text-xs text-gray-500">{label}</p></div>)}
      </div>
      {!me.isApproved && <p>Your account is not approved yet. <Link to="/deliverer/profile" className="underline">Upload or check your documents</Link></p>}
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Your sub-city" className={box} value={me.zone || ""} onChange={(e) => send(API.put("/deliveries/me", { zone: e.target.value }, auth()))}>
          <option value="" disabled>Your sub-city</option>
          {zones.map((z) => <option key={z}>{z}</option>)}
        </select>
        <label className="text-sm"><input type="checkbox" checked={!!me.available} onChange={(e) => send(API.put("/deliveries/me", { available: e.target.checked }, auth()))} /> Available for jobs</label>
      </div>
      {jobs.length === 0 && <p className="text-gray-500">{!me.zone || !me.available ? "Choose your sub-city and tick “Available” to get jobs." : "No jobs yet. A job appears when a seller taps “Ready for pickup”."}</p>}
      {jobs.map((job) => {
        const back = job.isReturn; // from the buyer to the seller
        const step = job.status === "assigned" ? "pickup" : "dropoff";
        const a = job.order?.shippingAddress || {};
        return (
          <article key={job._id} className="space-y-2 rounded-2xl border border-gray-200 p-4 text-sm">
            {back && <p className="font-bold">Return</p>}
            <p><b>{back ? "Take back to" : "Pick up"}:</b> {job.seller?.firstName} {job.seller?.lastName}, {job.seller?.phoneNumber}</p>
            <p><b>{back ? "Collect from" : "Deliver"}:</b> {a.fullName}, {a.subcity}, {a.address} ({a.phone})</p>
            <div className="flex gap-2">
              <input className={box} inputMode="numeric" maxLength={6} placeholder={(step === "pickup") !== !!back ? "Seller's code" : "Buyer's code"}
                value={codes[job._id + step] || ""} onChange={(e) => setCodes({ ...codes, [job._id + step]: e.target.value })} />
              <button className="rounded-lg bg-brand px-4 py-2 text-white" onClick={() => send(API.post(back ? `/returns/${job._id}/code` : `/deliveries/${job._id}/${step}`, { code: codes[job._id + step] }, auth()))}>
                {step === "pickup" ? "Confirm pickup" : "Confirm delivery"}
              </button>
            </div>
          </article>
        );
      })}
      <h2 className="pt-2 font-bold">Recent deliveries</h2>
      {history.length === 0 && <p className="text-sm text-gray-500">Completed deliveries will appear here.</p>}
      <ul className="space-y-1 text-sm">
        {history.map((d) => <li key={d._id}>{new Date(d.updatedAt).toLocaleDateString()} · {d.zone} · {d.order?.shippingAddress?.address}</li>)}
      </ul>
      <Earnings />
    </main>
  );
}

export default Deliverer;
