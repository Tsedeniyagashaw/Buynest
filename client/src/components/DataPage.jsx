import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import API from "../services/api";
import { useSearch } from "../context/SearchContext";
import { auth } from "../utils/format";


// A table page. The search box in the top bar filters it.
// columns: [heading, (row, reload) => cell]
export default function DataPage({ title, description, url, columns, actions }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const { search } = useSearch();

  useEffect(() => {
    API.get(url, auth())
      .then((res) => { setRows(res.data); setError(""); })
      .catch((e) => setError(e.response?.data?.message || "Could not load this page"));
  }, [url, version]);

  const reload = async (request) => {
    try {
      if (request) await request;
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error(e.response?.data?.message || "Something went wrong");
    }
  };

  const words = (search || "").toLowerCase();
  const shown = (rows || []).filter((row) => JSON.stringify(Object.values(row)).toLowerCase().includes(words));

  return (
    <div className="p-4 md:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          <p className="mt-1 text-sm text-gray-500">{description}</p>
        </div>
        {rows && actions?.(shown)}
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-red-600">{error}</p>}
      {!rows && !error && <p className="text-sm text-gray-500">Loading…</p>}
      {rows && (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                {columns.map(([heading]) => <th key={heading} className="px-4 py-3 font-medium">{heading}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row._id} className="border-b border-gray-100 last:border-0">
                  {columns.map(([heading, cell]) => <td key={heading} className="px-4 py-3 text-gray-700">{cell(row, reload)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="p-8 text-center text-sm text-gray-500">Nothing to show.</p>}
        </div>
      )}
    </div>
  );
}
