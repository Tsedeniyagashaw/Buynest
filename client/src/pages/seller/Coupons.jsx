import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../../services/api";

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const empty = { code: "", percent: "", maxUses: "", expiresAt: "" };
const fields = [["code", "Code", "text"], ["percent", "Discount (%)", "number"], ["maxUses", "Number of uses", "number"], ["expiresAt", "Last day", "date"]];

function Coupons() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);

  const load = () => API.get("/coupons", auth()).then(({ data }) => setList(data))
    .catch(() => toast.error("Could not load coupons"));
  useEffect(() => { load(); }, []);

  const send = async (request, after) => {
    try {
      await request;
      after?.();
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the coupon");
    }
  };

  return (
    <div className="mx-auto max-w-3xl p-4">
      <h1 className="mb-1 text-2xl font-bold text-gray-900">Coupons</h1>
      <p className="mb-4 text-sm text-gray-500">The discount applies to your products only and comes out of your sales. Each buyer can use a code once.</p>
      <form className="mb-6 grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); send(API.post("/coupons", form, auth()), () => setForm(empty)); }}>
        {fields.map(([name, label, type]) => (
          <label key={name} className="text-sm text-gray-700">{label}
            <input required type={type} min={type === "number" ? 1 : undefined} max={name === "percent" ? 90 : undefined} value={form[name]}
              onChange={(e) => setForm({ ...form, [name]: e.target.value })} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" />
          </label>
        ))}
        <button className="rounded-xl bg-brand py-3 font-medium text-white sm:col-span-2">Create coupon</button>
      </form>
      <ul className="divide-y divide-gray-200 border-y border-gray-200">
        {list.map((c) => (
          <li key={c._id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="font-bold">{c.code}</span>
            <span className="mr-auto text-gray-500">{c.percent}% off, used {c.used} of {c.maxUses}, ends {new Date(c.expiresAt).toLocaleDateString()}</span>
            <button className="underline" onClick={() => send(API.put(`/coupons/${c._id}`, { active: !c.active }, auth()))}>{c.active ? "Stop" : "Restart"}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Coupons;
