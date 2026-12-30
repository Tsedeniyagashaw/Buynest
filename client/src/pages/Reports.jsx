import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import API from "../services/api";

// Days are Ethiopian time, the same as on the server.
const day = (daysAgo = 0) => new Date(Date.now() + 3 * 3600e3 - daysAgo * 86400e3).toISOString().slice(0, 10);
const etb = (value) => `ETB ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Quote every cell, and stop spreadsheet programs running text that looks like a formula.
const cell = (value) => {
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

const downloadCsv = (report, isAdmin) => {
  const columns = ["date", "order", ...(isAdmin ? ["seller"] : []), "product", "quantity", "price", "total"];
  const headings = columns.map((c) => (c === "price" || c === "total" ? `${c} (ETB)` : c));
  const rows = [headings, ...report.lines.map((line) => columns.map((c) => line[c]))];
  // The first character tells Excel the file is UTF-8.
  const blob = new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `buynest-sales-${report.from}-to-${report.to}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};

function Table({ title, headings, rows, empty }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white">
      <h2 className="border-b border-gray-200 px-5 py-4 font-semibold text-gray-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-gray-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-gray-500">
              <tr>{headings.map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(({ id, cells }) => (
                <tr key={id}>{cells.map((c, i) => <td key={i} className="px-5 py-3 text-gray-700">{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Reports({ role }) {
  const isAdmin = role === "admin";
  const [dates, setDates] = useState({ from: day(89), to: day() });
  const [range, setRange] = useState(dates);
  const [result, setResult] = useState({});

  useEffect(() => {
    let current = true;
    API.get(isAdmin ? "/admin/report" : "/seller/report", {
      params: range,
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    })
      .then(({ data }) => current && setResult({ range, report: data }))
      .catch((error) => current && setResult({ range, error: error.response?.data?.message || "Could not load the report" }));
    return () => { current = false; };
  }, [isAdmin, range]);

  const loading = result.range !== range;
  const { report, error } = result;
  const input = "mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{isAdmin ? "Platform report" : "Shop report"}</h1>
        <p className="text-sm text-gray-500">Paid orders only. These are test sales, so no real money was received.</p>
      </div>

      <form className="flex flex-wrap items-end gap-3 text-sm text-gray-700" onSubmit={(e) => { e.preventDefault(); setRange({ ...dates }); }}>
        <label>From<input type="date" required max={dates.to} value={dates.from} onChange={(e) => setDates({ ...dates, from: e.target.value })} className={input} /></label>
        <label>To<input type="date" required min={dates.from} value={dates.to} onChange={(e) => setDates({ ...dates, to: e.target.value })} className={input} /></label>
        <button className="rounded-lg bg-brand px-4 py-2 font-medium text-white">Show report</button>
        <button type="button" disabled={loading || !report?.lines.length} onClick={() => downloadCsv(report, isAdmin)}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium disabled:opacity-40">Download CSV</button>
      </form>

      {loading ? <p className="text-gray-500">Loading report…</p> : error ? <p role="alert" className="text-red-600">{error}</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[["Total sales", etb(report.totalSales)], ["Paid orders", report.orders], ["Items sold", report.units]].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-gray-200 bg-white p-5">
                <p className="text-sm text-gray-500">{label}</p>
                <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="mb-4 font-semibold text-gray-900">Sales by month</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={report.monthly}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={70} />
                <Tooltip formatter={(value) => [etb(value), "Sales"]} />
                <Bar dataKey="sales" fill="var(--color-brand)" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </section>

          <Table
            title={isAdmin ? "Top sellers" : "Sales by product"}
            headings={[isAdmin ? "Seller" : "Product", "Orders", "Items", "Sales"]}
            rows={(isAdmin ? report.topSellers : report.topProducts).map((r) => ({ id: r.id, cells: [r.name, r.orders, r.units, etb(r.sales)] }))}
            empty="No sales in these dates."
          />

          {!isAdmin && (
            <Table
              title="Low stock today (5 or fewer)"
              headings={["Product", "Left"]}
              rows={report.lowStock.map((p) => ({ id: p._id, cells: [p.name, p.stock === 0 ? "Out of stock" : p.stock] }))}
              empty="No products are running low."
            />
          )}
        </>
      )}
    </div>
  );
}

export default Reports;
