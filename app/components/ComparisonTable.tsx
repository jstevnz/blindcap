import type {CSSProperties, ReactNode} from "react";

/** Keep the bottle visible without covering the scores on narrow screens. */
export default function ComparisonTable({tasters, blind = false, children}: {tasters: number; blind?: boolean; children: ReactNode}) {
  return <>
    <p className="comparison-scroll-hint">Swipe to compare tasters →</p>
    <div className="table-scroll comparison-scroll" tabIndex={0} role="region" aria-label="Taster rankings, scroll horizontally to compare">
      <table className={`comparison-matrix compact-comparison${blind ? " blind-comparison" : ""}`} style={{"--taster-count": tasters} as CSSProperties}>
        <colgroup><col className="comparison-place-col"/><col className="comparison-bottle-col"/><col className="comparison-score-col"/>{Array.from({length: tasters}, (_, i) => <col className="comparison-taster-col" key={i}/>)}</colgroup>
        {children}
      </table>
    </div>
  </>;
}
