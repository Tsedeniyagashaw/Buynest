import { useEffect } from "react";

// A slide-out menu on phones; an ordinary sidebar from the md breakpoint up.
function MobileDrawer({ open, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={onClose} />}
      <div
        onClick={(e) => e.target.closest("a") && onClose()}
        className={`fixed inset-y-0 left-0 z-50 shrink-0 transition-all duration-300 md:visible md:static md:translate-x-0 ${open ? "visible translate-x-0" : "invisible -translate-x-full"}`}
      >
        {children}
      </div>
    </>
  );
}

export default MobileDrawer;
