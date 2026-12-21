export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <main className="nf">
      <p className="nf-k">404</p>
      <h1>This page took the day off.</h1>
      <p>The link may be old, or the page moved. Here&apos;s where to go next:</p>
      <div className="nf-ctas"><a className="hm-btn grad glow" href="/">Back to home</a><a className="hm-btn line" href="/start">Get your free designs</a></div>
    </main>
  );
}
