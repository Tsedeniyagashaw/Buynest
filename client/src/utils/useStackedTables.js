import { useEffect, useRef } from "react";

// Copies each column heading onto its cells, so CSS can show table rows as cards on phones.
export default function useStackedTables() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    const label = () => root.querySelectorAll("table").forEach((table) => {
      const headings = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
      table.classList.add("stack");
      table.querySelectorAll("tbody tr").forEach((row) => [...row.cells].forEach((cell, i) => {
        const text = cell.colSpan > 1 ? "" : headings[i] || "";
        if (cell.dataset.label !== text) cell.dataset.label = text;
      }));
    });
    label();
    const observer = new MutationObserver(label);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);
  return ref;
}
