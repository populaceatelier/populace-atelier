"use client";
import { useEffect, useState } from "react";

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
        <b>Test it</b>
        <p className="small">From a different phone, call your shop&apos;s main number. Your receptionist should answer with your greeting. Ask for a person to check the transfer too.</p>
        <button className="btn" onClick={onDone}>It answered ✓</button>
      </div>
    </div>
  );
}
