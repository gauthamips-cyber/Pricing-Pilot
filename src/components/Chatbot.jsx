import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { loadCohorts } from "../data/cohorts.js";

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "bot", text: "Hi — ask me things like \"what's the OR of <portfolio>\" or \"compare SLR of book and <portfolio>\"." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setBusy(true);
    try {
      const [cohorts, portfolios] = await Promise.all([loadCohorts(), api("/portfolios")]);
      const ans = await api("/chat", { method: "POST", body: { message: text, cohorts, portfolios } });
      setMessages((m) => [...m, { role: "bot", text: ans.answer || "no answer" }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "bot", text: `Error: ${e.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-6 right-6 z-30 rounded-full w-14 h-14 bg-red-700 text-white shadow-lg hover:bg-red-600"
        title="Pricing assistant"
      >
        <span className="text-2xl">💬</span>
      </button>
      {open && (
        <div className="fixed bottom-24 right-6 z-30 w-96 max-w-[90vw] h-[28rem] card flex flex-col">
          <div className="flex items-center justify-between px-3 py-2 border-b border-stone-300 bg-stone-900 text-stone-50">
            <div className="mono text-[11px] uppercase tracking-[0.15em]">Pricing Assistant</div>
            <button onClick={() => setOpen(false)} className="mono text-xs">✕</button>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-auto p-3 space-y-2 bg-white">
            {messages.map((m, i) => (
              <div key={i} className={`mono text-xs leading-relaxed ${m.role === "user" ? "text-stone-900" : "text-stone-700"}`}>
                <span className={`pill mr-2 ${m.role === "user" ? "bg-stone-100" : ""}`}>{m.role === "user" ? "you" : "bot"}</span>
                {m.text}
              </div>
            ))}
            {busy && <div className="mono text-[11px] text-stone-500 italic">thinking…</div>}
          </div>
          <div className="flex border-t border-stone-300">
            <input
              className="flex-1 px-3 py-2 mono text-xs outline-none"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder='try: "OR of book" or "compare slr of X and Y"'
            />
            <button onClick={send} disabled={busy} className="px-3 mono text-xs uppercase bg-red-700 text-stone-50 disabled:opacity-50">
              Send
            </button>
          </div>
        </div>
      )}
    </>
  );
}
