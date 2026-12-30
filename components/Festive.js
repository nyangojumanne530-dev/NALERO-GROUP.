/** Christmas and New Year banner: scrolling text, logo in a turning wreath, falling snow. */
export default function Festive({ text }) {
  // Two identical halves, so the loop has no visible jump.
  const items = Array.from({ length: 8 }, (_, i) => <span key={i}>✦ {text} ✦ 🎄</span>);
  return (
    <div className="festive" role="region" aria-label={text}>
      <div className="snow" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 7.3) % 100}%`, animationDelay: `${(i % 7) * -0.9}s`, animationDuration: `${4 + (i % 4)}s` }}>❄</i>)}
      </div>
      <div className="wreath"><span aria-hidden="true" /><img src="/logo" alt="NALERO" /></div>
      <div className="ticker">
        <div aria-hidden="true">{items}</div>
      </div>
    </div>
  );
}
