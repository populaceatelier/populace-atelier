import QRCode from "qrcode";
import { InstallNudge } from "@/components/app/AppBits";

export const metadata = { title: "Get the receptionist app", description: "Install the Populace Atelier app on iPhone or Android: calls, bookings, orders and payments from your AI receptionist." };

// Scan with your phone, then add it to your home screen. Works on iPhone and Android, no app store needed.
export default async function GetApp() {
  const url = `${process.env.SITE_URL || "https://populaceatelier.com"}/app`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 1, width: 220, color: { dark: "#141210", light: "#FFFDF8" } });
  return (
    <main className="ga">
      <section className="ga-hero">
        <img src="/icons/icon-192.png" alt="" width={84} height={84} className="ga-icon" />
        <p className="oa-k">FOR BUSINESS OWNERS</p>
        <h1>Your receptionist, in your pocket</h1>
        <p className="ga-lead">See every call, booking, order and payment. Mark orders ready, and your customer gets a text. Works on iPhone and Android.</p>
        <div className="ga-qr">
          <div className="ga-code" dangerouslySetInnerHTML={{ __html: qr }} aria-label="QR code that opens the app" role="img" />
          <p>Scan with your phone&apos;s camera</p>
        </div>
        <a className="oa-btn ga-open" href="/app">Open the app</a>
        <InstallNudge onInstallPage />
      </section>
      <section className="ga-steps">
        <div className="ga-col"><h2>iPhone</h2><ol>
          <li>Scan the code, or open <b>populaceatelier.com/app</b> in <b>Safari</b>.</li>
          <li>Sign in with the email you bought with.</li>
          <li>Tap the <b>Share</b> button (the square with an arrow), then <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        </ol></div>
        <div className="ga-col"><h2>Android (Samsung, Pixel and others)</h2><ol>
          <li>Scan the code, or open <b>populaceatelier.com/app</b> in <b>Chrome</b>.</li>
          <li>Sign in with the email you bought with.</li>
          <li>Tap <b>Install</b> when it pops up. Or tap the <b>⋮</b> menu, then <b>Add to Home screen</b> or <b>Install app</b>.</li>
        </ol></div>
      </section>
      <p className="ga-note">It opens full screen with its own icon, like any app. Updates happen on their own, nothing to download.</p>
    </main>
  );
}
