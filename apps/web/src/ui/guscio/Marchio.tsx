// La tessera del marchio: tre pietre bianche impilate su fondo teal, come una varde, il mucchio di
// pietre che segna il sentiero. È lo stesso disegno dell'icona dell'app (scripts/genera-icone.mjs):
// se cambia la geometria qui, va cambiata anche là.

/** Le pietre, dal basso: centro e raggi in frazioni del lato della tessera. */
export const PIETRE = [
  { cx: 0.5, cy: 0.68, rx: 0.26, ry: 0.1 },
  { cx: 0.49, cy: 0.47, rx: 0.19, ry: 0.085 },
  { cx: 0.51, cy: 0.29, rx: 0.12, ry: 0.07 },
] as const;

export function Marchio() {
  return (
    <svg className="marchio-tessera" viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="27" fill="var(--marchio-tessera)" />
      {PIETRE.map((p) => (
        <ellipse key={p.cy} cx={p.cx * 100} cy={p.cy * 100} rx={p.rx * 100} ry={p.ry * 100} fill="var(--marchio)" />
      ))}
    </svg>
  );
}
