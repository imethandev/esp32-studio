import type { BoardSelection } from "@/components/board/useBoardSelection";
import { WireCells, itemRowProps } from "@/components/wiring/itemRows";
import { isPoint, refName } from "@/data/board";
import type { Item, Part, PointRef, Wire } from "@/data/types";

/** A designed layout, part by part then wire by wire, linked to the board like the guide's table. */
export function LayoutTable({ items, selection }: { items: Item[]; selection: BoardSelection }) {
  const parts = items.filter((it): it is Part => it.kind === "part");
  const wires = items.filter((it): it is Wire => it.kind === "wire");

  const rowProps = (it: Item) => itemRowProps(it.id, selection.activeId === it.id, selection.hover, (id) => selection.togglePin(id, false));

  return (
    <table className="wt" ref={selection.tableRef}>
      <thead>
        <tr><th>Part or wire</th><th>From</th><th>To</th></tr>
      </thead>
      <tbody>
        <tr className="group"><td colSpan={3}>Parts — place these first</td></tr>
        {parts.map((p) => (
          <tr key={p.id} {...rowProps(p)}>
            <td><span className="tag">{p.label}</span><span className="sw part" />{p.name.replace(`${p.label} · `, "")}</td>
            <td colSpan={2}>
              {p.draw === "adapter" ? (
                <span>
                  Off the board, the ESP32-S3 on top
                  <small>male-to-male jumpers or bare wire into its screw terminals and spare sockets</small>
                </span>
              ) : p.holes.length > 0 && isPoint(p.holes[0]) ? (
                <span>
                  Off the board
                  <small>{(p.holes[0] as PointRef | undefined)?.plug ? "male-to-male jumpers into its plug" : "jumpers' female ends on its pins"}</small>
                </span>
              ) : (
                <>
                  {p.holes.map((h, i) => (
                    <span key={i}>
                      {i > 0 && ", "}
                      <span className="hole">{refName(h)}</span> <small className="inline">{p.legs[i]}</small>
                    </span>
                  ))}
                  {p.power?.top && <small>Jumpers: top rails {p.power.top}, bottom rails {p.power.bottom}</small>}
                </>
              )}
            </td>
          </tr>
        ))}
        <tr className="group"><td colSpan={3}>Wires</td></tr>
        {wires.map((w, i) => (
          <tr key={w.id} {...rowProps(w)}>
            <WireCells wire={w} tag={`W${i + 1}`} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
