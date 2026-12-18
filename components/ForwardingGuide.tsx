"use client";
import { useEffect, useRef, useState } from "react";

// Step 7: point the shop's main number at its AI receptionist.
const CARRIERS: { id: string; name: string; all?: string; noanswer?: string; off?: string; app?: boolean }[] = [
  { id: "verizon", name: "Verizon", all: "*72 then the number", noanswer: "*71 then the number", off: "*73" },
  { id: "att", name: "AT&T (mobile)", all: "**21*the number#", noanswer: "**61*the number#", off: "##21#" },
  { id: "tmobile", name: "T-Mobile", all: "**21*1 then the number#", noanswer: "**61*1 then the number#", off: "##21#" },
  { id: "landline", name: "Landline (Spectrum, Comcast, Cox, other)", all: "*72 then the number", noanswer: "*92 then the number", off: "*73" },
  { id: "app", name: "Phone system app (RingCentral, Ooma, Grasshopper, Vonage, Square)", app: true },
];

export default function ForwardingGuide({ session, onDone }: { session: string; onDone: () => void }) {
  const [phone, setPhone] = useState(""); const [forwarding, setForwarding] = useState("all"); const [carrier, setCarrier] = useState("");
  useEffect(() => {
    fetch(`/api/receptionist?session=${encodeURIComponent(session)}`).then((r) => r.json()).then((j) => { setPhone(j.phone || ""); setForwarding(j.config?.forwarding || "all"); setCarrier(j.config?.carrier || ""); }).catch(() => {});
  }, [session]);
  const [check, setCheck] = useState<"" | "waiting" | "ok" | "fail">(""); const [left, setLeft] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  function startCheck() {
    if (timer.current) clearInterval(timer.current);
    const since = Date.now(); setCheck("waiting"); setLeft(180);
    const tick = setInterval(async () => {
      const remaining = Math.round(180 - (Date.now() - since) / 1000); setLeft(Math.max(0, remaining));
      const r = await fetch(`/api/forwarding-check?session=${encodeURIComponent(session)}&since=${since}`).then((x) => x.json()).catch(() => ({}));
      if (r.heard) { clearInterval(tick); setCheck("ok"); }
      else if (remaining <= 0) { clearInterval(tick); setCheck("fail"); }
    }, 5000);
    timer.current = tick;
  }
  const pretty = phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
  const digits = phone.replace(/^\+1/, "").replace(/\D/g, "");
  const cr = CARRIERS.find((x) => x.id === carrier);
  const code = (tpl?: string) => (tpl || "").replace("the number", digits || "[your AI number]").replace(" then ", "").replace("then ", "");

  if (!phone) return <p className="rec-explain">Your receptionist&apos;s number shows up here once it&apos;s ready, usually within 1 business day. We&apos;ll text you too. Then come back to finish this step.</p>;
  return (
    <div className="rs">
      <p>Your AI receptionist&apos;s number: <b className="big-num">{pretty}</b> <button className="btn tiny ghost" onClick={() => navigator.clipboard?.writeText(digits)}>Copy</button></p>
      <p className="small">Customers keep calling your usual number. You just forward it here, so the receptionist answers {forwarding === "all" ? "every call first" : forwarding === "noanswer" ? "when nobody picks up" : "when you're busy or closed"}.</p>
      <label className="rs-field">Who&apos;s your shop&apos;s phone company?
        <select value={carrier} onChange={(e) => setCarrier(e.target.value)}>
          <option value="">Pick one</option>
          {CARRIERS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      {cr && !cr.app && (
        <ol className="ob-ol">
          <li>On the <b>shop phone</b> (your main number), dial: <code>{code(forwarding === "noanswer" ? cr.noanswer : cr.all)}</code> and press call.</li>
          <li>Wait for the confirmation tone or message, then hang up.</li>
          <li>To turn it off later, dial <code>{cr.off}</code>.</li>
        </ol>
      )}
      {cr?.app && (
        <ol className="ob-ol">
          <li>Open your phone system&apos;s app or website and go to <b>Settings → Call forwarding</b> (sometimes &quot;Call handling&quot; or &quot;Rules&quot;).</li>
          <li>Forward {forwarding === "all" ? "all calls" : "unanswered calls"} from your main number to <b>{pretty}</b>. Save.</li>
        </ol>
      )}
      {cr && <p className="small">Code didn&apos;t work? Call your phone company and say: &quot;Please forward {forwarding === "all" ? "all calls" : "unanswered calls"} on this line to {pretty}.&quot; It takes 2 minutes.</p>}
      <div className="rs-cal">
        <b>Check it&apos;s working</b>
        <p className="small">Tap the button, then <b>from your cell</b> call your shop&apos;s <b>main number</b> (not the AI number, or the check proves nothing). We&apos;ll watch for the call and tell you if forwarding works.</p>
        {check === "" && <button className="btn" onClick={startCheck}>Check it for me</button>}
        {check === "waiting" && <p className="ob-ok">📞 Call your shop&apos;s main number now… we&apos;re listening ({left}s)</p>}
        {check === "ok" && <p className="ob-ok">✅ It works! Your receptionist answered a call to your shop number.</p>}
        {check === "fail" && <p className="note">We didn&apos;t hear a call. Check the code above was dialed on the <b>shop</b> phone, wait a minute, and try again. Still stuck? Call your phone company and read them the line above, or tap Help.</p>}
        {check === "fail" && <button className="btn ghost" onClick={startCheck}>Try again</button>}
        <button className={check === "ok" ? "btn" : "btn tiny ghost"} onClick={onDone}>{check === "ok" ? "Finish ✓" : "Skip, I tested it myself"}</button>
      </div>
    </div>
  );
}
