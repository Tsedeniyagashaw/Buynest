import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import toast from "react-hot-toast";
import API from "../services/api";
import { auth } from "../utils/format";
import { buildTable, localDay, reportTypes, show } from "../utils/reportTypes";
import { download } from "../utils/reportExport";

const day = (daysAgo = 0) => localDay(Date.now() - daysAgo * 86400e3);

function Reports({ role }) {
  const isAdmin = role === "admin";
  const { type = "summary" } = useParams();
  const navigate = useNavigate();
  const [dates, setDates] = useState({ from: day(89), to: day() });
  const [range, setRange] = useState(dates);
  const [result, setResult] = useState({});

  const types = reportTypes(isAdmin);
  const known = types.some(([id]) => id === type);
  const url = type === "inventory" ? (isAdmin ? "/admin/inventory" : "/products/my-products")
    : type === "payments" ? "/admin/payments"
    : isAdmin ? "/admin/report" : "/seller/report";
  const key = `${url} ${range.from} ${range.to}`;

  useEffect(() => {
    let current = true;
    API.get(url, { ...auth(), params: range })
      .then(({ data }) => current && setResult({ key, data }))
      .catch((e) => current && setResult({ key, error: e.response?.data?.message || "Could not load the report" }));
    return () => { current = false; };
  }, [url, range, key]);

  if (!known) return <Navigate to={`/${role}/reports`} replace />;

  const loading = result.key !== key;
  const table = !loading && result.data ? buildTable(type, result.data, { isAdmin, ...range }) : null;
  const input = "mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2";
  const button = "rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium disabled:opacity-40";
  const save = (format) => download(table, format, `buynest-${type}-${range.from}-to-${range.to}`)
    .catch(() => toast.error("Could not create the file"));

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{types.find(([id]) => id === type)[1]}</h1>
        <p className="text-sm text-gray-500">{table?.note || "These are test sales, so no real money was received."}</p>
      </div>

      <form className="flex flex-wrap items-end gap-3 text-sm text-gray-700" onSubmit={(e) => { e.preventDefault(); setRange({ ...dates }); }}>
        {!isAdmin && (
          <label>Report
            <select value={type} onChange={(e) => navigate(`/seller/reports/${e.target.value}`)} className={input}>
              {types.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        )}
        {type !== "inventory" && (
          <>
            <label><span className="req">From</span><input type="date" required max={dates.to} value={dates.from} onChange={(e) => setDates({ ...dates, from: e.target.value })} className={input} /></label>
            <label><span className="req">To</span><input type="date" required min={dates.from} value={dates.to} onChange={(e) => setDates({ ...dates, to: e.target.value })} className={input} /></label>
            <button className="rounded-lg bg-brand px-4 py-2 font-medium text-white">Show report</button>
          </>
        )}
        {[["pdf", "PDF"], ["xlsx", "Excel"], ["csv", "CSV"]].map(([format, label]) => (
          <button key={format} type="button" disabled={!table?.rows.length} onClick={() => save(format)} className={button}>{label}</button>
        ))}
      </form>

      {loading ? <p className="text-gray-500">Loading report…</p> : result.error ? <p role="alert" className="text-red-600">{result.error}</p> : (
        <>
          {type === "summary" && (
            <section className="rounded-xl border border-gray-200 bg-white p-5">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={result.data.monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} width={70} />
                  <Tooltip formatter={(value) => [`ETB ${show(value, "money")}`, "Sales"]} />
                  <Bar dataKey="sales" fill="var(--color-brand)" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </section>
          )}
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-500">
                <tr className="border-b border-gray-200">
                  {table.columns.map((c) => <th key={c.key} className={`px-4 py-3 font-medium ${c.kind === "text" ? "" : "text-right"}`}>{c.head}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...table.rows, ...(table.total ? [table.total] : [])].map((row, i) => (
                  <tr key={i} className={row === table.total ? "font-semibold" : ""}>
                    {table.columns.map((c) => <td key={c.key} className={`px-4 py-3 text-gray-700 ${c.kind === "text" ? "" : "text-right"}`}>{show(row[c.key], c.kind)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            {table.rows.length === 0 && <p className="p-8 text-center text-sm text-gray-500">Nothing to report for this selection.</p>}
          </div>
        </>
      )}
    </div>
  );
}

export default Reports;
