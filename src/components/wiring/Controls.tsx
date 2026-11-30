import { SIZES, SIZE_KEYS, fitSummary, type SizeKey } from "../../data/board";
import { COMPS, ORDER, SHORT } from "../../data/circuit";
import type { BoardSize, Filter, Item } from "../../data/types";
import { cssVar } from "@/lib/utils";

export function SizePicker({ value, onChange }: { value: SizeKey; onChange: (k: SizeKey) => void }) {
  return (
    <div className="sizes" role="group" aria-label="Breadboard size">
      {SIZE_KEYS.map((k) => (
        <button key={k} type="button" className="size" aria-pressed={k === value} onClick={() => onChange(k)}>
          <strong>{SIZES[k].name}</strong>
          <span>{SIZES[k].holes} holes</span>
        </button>
      ))}
    </div>
  );
}

export function FitStatus({ size }: { size: BoardSize }) {
  const { fits, text } = fitSummary(size);
  return <div className={fits ? "fit" : "fit bad"}>{text}</div>;
}

export function FilterChips({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  const ids: Filter[] = ["all", ...ORDER];
  return (
    <div className="chips" role="group" aria-label="Show part">
      {ids.map((id) => (
        <button key={id} type="button" className="chip" aria-pressed={id === value} onClick={() => onChange(value === id ? "all" : id)}>
          {id !== "all" && <i style={{ background: cssVar(COMPS[id].color) }} />}
          {SHORT[id]}
        </button>
      ))}
    </div>
  );
}

export function Details({ filter, items }: { filter: Filter; items: Item[] }) {
  if (filter === "all") {
    const wires = items.filter((i) => i.kind === "wire").length;
    const parts = items.length - wires;
    return (
      <div className="details" aria-live="polite">
        <h3>Whole build</h3>
        <p>
          {items.length
            ? `${wires} jumper wires and ${parts} parts. Place parts first (P rows), then wires (W rows), group by group.`
            : "Choose a bigger board to see the wiring."}
        </p>
      </div>
    );
  }
  const c = COMPS[filter];
  return (
    <div className="details" aria-live="polite">
      <h3>{c.name}</h3>
      <p>{c.desc}</p>
      <ul>{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </div>
  );
}

export function ZoomControls({ onOut, onFit, onIn }: { onOut: () => void; onFit: () => void; onIn: () => void }) {
  return (
    <div className="zoom">
      <button type="button" aria-label="Zoom out" onClick={onOut}>−</button>
      <button type="button" aria-label="Fit to width" onClick={onFit}>Fit</button>
      <button type="button" aria-label="Zoom in" onClick={onIn}>+</button>
    </div>
  );
}
