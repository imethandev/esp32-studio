import { refName } from "../data/board";
import { espWires } from "../data/circuit";
import { AVOIDED_PINS } from "../data/parts";
import type { Item } from "../data/types";
import { cssVar } from "@/lib/utils";

export function PinsTab({ items }: { items: Item[] }) {
  const rows = espWires(items);

  return (
    <>
      <h2>ESP32 pins</h2>
      <p className="lede">
        The ESP32 covers rows b–j, so only its 3V3-side header (row b) has a free hole beside each pin, in row a. That’s where
        every jumper starts; the other header, in row j, isn’t used.
      </p>
      <div className="tablewrap">
        <table className="std">
          <thead>
            <tr><th>ESP32 pin</th><th>Free hole</th><th>Wire goes to</th></tr>
          </thead>
          <tbody>
            {rows.length ? rows.map((w) => (
              <tr key={w.id}>
                <td><strong>{w.an.replace("ESP32 ", "")}</strong></td>
                <td>{refName(w.a)}</td>
                <td><span className="dot" style={{ background: cssVar(w.color) }} />{refName(w.b)} — {w.name}</td>
              </tr>
            )) : (
              <tr><td colSpan={3}>Pick a half or full breadboard to see hole positions.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <h3>Pins this build avoids, and why</h3>
      <ul className="plain">
        {AVOIDED_PINS.map(([pins, reason]) => (
          <li key={pins}><strong>{pins}</strong> {reason}</li>
        ))}
      </ul>
    </>
  );
}
