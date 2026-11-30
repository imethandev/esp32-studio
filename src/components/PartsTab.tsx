import { partsList } from "../data/parts";
import type { BoardSize } from "../data/types";

export function PartsTab({ size }: { size: BoardSize }) {
  const rows = partsList(size);

  return (
    <>
      <h2>Parts list</h2>
      <p className="lede">Everything runs from the ESP32’s 3.3 V pin over USB, so no separate power supply is needed.</p>
      <div className="tablewrap">
        <table className="std">
          <thead>
            <tr><th>Qty</th><th>Part</th><th>Notes</th></tr>
          </thead>
          <tbody>
            {rows.map(([qty, part, note]) => (
              <tr key={part}><td>{qty}</td><td>{part}</td><td>{note}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
