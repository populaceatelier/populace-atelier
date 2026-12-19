import Puzzle from "./Puzzle";
import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Puzzle · Populace Atelier", description: "Solve three riddles for 10% off." };

export default function PuzzlePage() {
  return (
    <main>
      <section className="band"><div className="wrap" style={{ maxWidth: 720 }}>
        <p className="eyebrow">🧩 The Atelier puzzle</p>
        <h1>Solve 3 riddles, get 10% off any order</h1>
        <p className="lead">Any plan, any price: website, AI receptionist, or both. Answer all three and your code appears.</p>
        <Puzzle />
      </div></section>
      <LegalFooter />
    </main>
  );
}
