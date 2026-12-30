import { useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import { AuthContext } from "../context/AuthContext";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const box = "rounded-lg border border-gray-300 px-3 py-2 text-sm";

function Payouts() {
  const { role } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ account: "", name: "" });
  const load = () => API.get("/payouts", auth()).then((res) => setData(res.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  const act = async (request) => {
    try { const res = await request; toast.success(res.data.message); load(); }
    catch (error) { toast.error(error.response?.data?.message || "Something went wrong"); }
  };
  if (!data) return null;

  return (
    <div className="space-y-2">
      <h3 className="font-bold">Payouts</h3>
      {role !== "admin" && (
        <>
          <p className="text-sm text-gray-500">
            {!data.method ? "Add your telebirr account to get paid." : data.method.paused ? "The last payout failed. Check the number and save it again." : `Paid automatically to ${data.method.account} (${data.method.name}).`}
          </p>
          <div className="flex flex-wrap gap-2">
            <input className={box} type="tel" placeholder="telebirr number" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })} />
            <input className={box} placeholder="Account holder's name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <button className={box} onClick={() => act(API.put("/payouts/method", form, auth()))}>Save</button>
          </div>
        </>
      )}
      <ul className="space-y-1 text-sm">
        {data.list.map((p) => (
          <li key={p._id}>
            {new Date(p.createdAt).toLocaleDateString()} · {role === "admin" && `${p.user?.firstName} ${p.user?.lastName} · `}ETB {p.amount} · {p.status}
            {role === "admin" && p.status === "failed" && p.attempts >= 5 && <button className={`${box} ml-2`} onClick={() => act(API.post(`/payouts/${p._id}/retry`, null, auth()))}>Retry</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Payouts;
