import Puzzle from "./Puzzle";
import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Puzzle · Populace Atelier", description: "Solve three riddles for 10% off." };

export default function PuzzlePage() {
  return (
    <main>
      <section className="band"><div className="wrap" style={{ maxWidth: 720 }}>
        <p className="eyebrow">🧩 The Atelier puzzle</p>
        <h1>Solve 3 riddles, get 10% off</h1>
        <p className="lead">Answer all three and we&apos;ll show you a discount code for your first payment.</p>
        <Puzzle />
      </div></section>
      <LegalFooter />
    </main>
  );
}
