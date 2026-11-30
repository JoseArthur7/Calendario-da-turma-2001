export type AnimationKind = "graduate" | "lock" | "unlock";
export function SteelBars({ opening = false, animate = false }: { opening?: boolean; animate?: boolean }) {
  return <div className={"steel-bars " + (opening ? "opening" : "closing") + (animate ? " animate" : "")} aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => <div className="steel-bar" key={i} style={{ "--bar-index": i } as React.CSSProperties} />)}
    <div className="steel-crossbeam" /><div className="steel-lock"><span>⌑</span><i /></div>
    {animate && <div className="lock-sparks">{Array.from({length: 12}, (_, i) => <i key={i} style={{"--spark":i} as React.CSSProperties} />)}</div>}
  </div>;
}
export { default as YearTransition } from "./YearTransition";
