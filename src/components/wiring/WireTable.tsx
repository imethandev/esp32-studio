import type { Ref } from "react";
import { refName } from "../../data/board";
import { COMPS, ORDER, itemTags } from "../../data/circuit";
import type { Filter, Item } from "../../data/types";
import { WireCells, itemRowProps } from "./itemRows";

type Props = {
  items: Item[];
  filter: Filter;
  activeId: string | null;
  tableRef: Ref<HTMLTableElement>;
  onHover: (id: string | null) => void;
  onToggle: (id: string) => void;
};

export function WireTable({ items, filter, activeId, tableRef, onHover, onToggle }: Props) {
  // P and W numbers run across the whole table, so they stay put when a filter hides groups.
  const tags = itemTags(items);

  const rowProps = (it: Item) => ({
    ...itemRowProps(it.id, activeId === it.id, onHover, onToggle),
    hidden: filter !== "all" && filter !== it.comp,
  });

  return (
    <table className="wt" ref={tableRef}>
      <thead>
        <tr><th>Part or wire</th><th>From</th><th>To</th></tr>
      </thead>
      <tbody>
        {ORDER.map((comp) => [
          <tr key={`group-${comp}`} className="group" hidden={filter !== "all" && filter !== comp}>
            <td colSpan={3}>{COMPS[comp].name}</td>
          </tr>,
          ...items.filter((it) => it.comp === comp).map((it) =>
            it.kind === "part" ? (
              <tr key={it.id} {...rowProps(it)}>
                <td><span className="tag">{tags.get(it.id)}</span><span className="sw part" />{it.name}</td>
                <td colSpan={2}>
                  {it.holes.map((h, i) => (
                    <span key={i}>
                      {i > 0 && ", "}
                      <span className="hole">{refName(h)}</span>
                      {it.legs[i] && <> <small className="inline">{it.legs[i]}</small></>}
                    </span>
                  ))}
                  {it.legText && <small>{it.legText}</small>}
                </td>
              </tr>
            ) : (
              <tr key={it.id} {...rowProps(it)}>
                <WireCells wire={it} tag={tags.get(it.id)} />
              </tr>
            ),
          ),
        ])}
      </tbody>
    </table>
  );
}
