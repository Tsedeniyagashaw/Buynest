import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";

function AIChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const end = useRef(null);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages, loading, open]);

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    const history = messages.map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    try {
      const { data } = await API.post("/ai/chat", { message: text, history });
      setMessages((m) => [...m, { role: "assistant", content: data.response, products: data.products }]);
    } catch (error) {
      const content = error.response?.data?.message || "Couldn’t send. Please try again.";
      setMessages((m) => [...m, { role: "assistant", content }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-3">
      {open && (
        <section aria-label="Shopping assistant" className="flex h-[28rem] max-h-[70vh] w-[calc(100vw-2rem)] max-w-sm flex-col rounded-2xl border border-gray-200 bg-white shadow-xl">
          <h2 className="border-b border-gray-200 px-4 py-3 font-semibold text-gray-900">Shopping assistant</h2>
          <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {messages.length === 0 && <p className="text-gray-500">Tell me what you need, like “a laptop for a student”.</p>}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : ""}>
                <p className={`inline-block whitespace-pre-wrap rounded-2xl px-3 py-2 text-left ${m.role === "user" ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-800"}`}>{m.content}</p>
                {m.products?.map((p) => (
                  <Link key={p._id} to={`/products/${p._id}`} onClick={() => setOpen(false)} className="mt-2 flex items-center gap-3 rounded-xl border border-gray-200 p-2 hover:bg-gray-50">
                    <img src={p.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    <span className="flex-1 text-gray-900">{p.name}</span>
                    <span className="font-semibold">ETB {p.price}</span>
                  </Link>
                ))}
              </div>
            ))}
            {loading && <p className="text-gray-500">Thinking…</p>}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-gray-200 p-3">
            <input aria-label="Message" value={input} maxLength={500} onChange={(e) => setInput(e.target.value)} placeholder="Ask about products" className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm" />
            <button disabled={loading} className="rounded-xl bg-gray-900 px-4 text-sm text-white disabled:opacity-50">Send</button>
          </form>
        </section>
      )}
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="rounded-full bg-gray-900 px-5 py-3 text-sm font-medium text-white shadow-lg">
        {open ? "Close" : "Ask BuyNest"}
      </button>
    </div>
  );
}

export default AIChat;
