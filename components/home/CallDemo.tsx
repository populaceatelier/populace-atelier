// The looping 15-second "example call" phone animation (AI, caller, AI, caller, AI, calendar, text to owner).
export default function CallDemo({ name, lines, cal, text }: { name: string; lines: string[]; cal: string; text: string }) {
  return (
    <div className="hm-phone" aria-label="Example call, shown as an animation">
      <div className="hm-phone-top"><p className="s">Incoming call · 11:47 PM</p><p className="b">{name}</p><div className="hm-wave" aria-hidden="true"><i /><i /><i /><i /><i /></div></div>
      {lines.slice(0, 5).map((l, i) => i % 2 === 0
        ? <p key={i} className={`ai c${i + 1}`}><b>AI:</b> {l}</p>
        : <p key={i} className={`me c${i + 1}`}>{l}</p>)}
      <div className="hm-cal c6"><b>✓ Added to Google Calendar</b><br />{cal}</div>
      <div className="hm-text c7"><b>Text to owner</b><br />{text}</div>
    </div>
  );
}
