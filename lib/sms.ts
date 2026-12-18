// Transactional texts to customers (booking changes only, never marketing).
// Works once Twilio is set up and the A2P 10DLC registration is approved: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM.
export const textingReady = () => !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM);

export async function sendText(to: string, body: string) {
  if (!textingReady()) return false;
  const d = to.replace(/\D/g, ""); const e164 = d.length === 10 ? "+1" + d : d.length === 11 && d[0] === "1" ? "+" + d : "";
  if (!e164) return false;
  const sid = process.env.TWILIO_ACCOUNT_SID!, auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST", headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: e164, From: process.env.TWILIO_FROM!, Body: body.slice(0, 600) + "\nReply STOP to opt out." }),
  }).catch(() => null);
  return !!r?.ok;
}
