import { useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import { AuthContext } from "../context/AuthContext";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const box = "rounded-lg border border-gray-300 px-3 py-2 text-sm";

function Deliverer() {
  const { logout } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [codes, setCodes] = useState({});

  const load = () => API.get("/deliveries/me", auth()).then((res) => setData(res.data)).catch(() => {});
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  const send = async (request) => {
    try { await request; await load(); }
    catch (error) { toast.error(error.response?.data?.message || "Something went wrong"); }
  };

  if (!data) return <p className="p-10 text-center">Loading…</p>;
  const { me, zones, jobs } = data;

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <div className="flex justify-between"><h1 className="text-2xl font-bold">Deliveries</h1><button className={box} onClick={logout}>Sign out</button></div>
      {!me.isApproved && <p>Your account is waiting for admin approval.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Your sub-city" className={box} value={me.zone || ""} onChange={(e) => send(API.put("/deliveries/me", { zone: e.target.value }, auth()))}>
          <option value="" disabled>Your sub-city</option>
          {zones.map((z) => <option key={z}>{z}</option>)}
        </select>
        <label className="text-sm"><input type="checkbox" checked={!!me.available} onChange={(e) => send(API.put("/deliveries/me", { available: e.target.checked }, auth()))} /> Available for jobs</label>
      </div>
      {jobs.length === 0 && <p className="text-gray-500">No jobs right now.</p>}
      {jobs.map((job) => {
        const step = job.status === "assigned" ? "pickup" : "dropoff";
        const a = job.order?.shippingAddress || {};
        return (
          <article key={job._id} className="space-y-2 rounded-2xl border border-gray-200 p-4 text-sm">
            <p><b>Pick up:</b> {job.seller?.firstName} {job.seller?.lastName}, {job.seller?.phoneNumber}</p>
            <p><b>Deliver:</b> {a.fullName}, {a.subcity}, {a.address} ({a.phone})</p>
            <div className="flex gap-2">
              <input className={box} inputMode="numeric" maxLength={6} placeholder={step === "pickup" ? "Seller's code" : "Buyer's code"}
                value={codes[job._id + step] || ""} onChange={(e) => setCodes({ ...codes, [job._id + step]: e.target.value })} />
              <button className="rounded-lg bg-brand px-4 py-2 text-white" onClick={() => send(API.post(`/deliveries/${job._id}/${step}`, { code: codes[job._id + step] }, auth()))}>
                {step === "pickup" ? "Confirm pickup" : "Confirm delivery"}
              </button>
            </div>
          </article>
        );
      })}
    </main>
  );
}

export default Deliverer;
