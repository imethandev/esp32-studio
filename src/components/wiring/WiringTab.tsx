import { useState } from "react";
import type { SizeKey } from "../../data/board";
import type { BoardSize, Filter, Item } from "../../data/types";
import { BoardPanel } from "../board/BoardPanel";
import { useBoardSelection } from "../board/useBoardSelection";
import { Details, FilterChips, FitStatus, SizePicker } from "./Controls";
import { WireTable } from "./WireTable";

type Props = {
  sizeKey: SizeKey;
  size: BoardSize;
  items: Item[];
  onSizeChange: (k: SizeKey) => void;
};

export function WiringTab({ sizeKey, size, items, onSizeChange }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const selection = useBoardSelection();

  const changeSize = (k: SizeKey) => {
    onSizeChange(k);
    selection.reset();
  };

  // Board on the left, everything else in the column beside it. When the panel is too narrow
  // for two columns (guide.css), they stack and the board sticks to the top instead.
  return (
    <div className="wiring">
      <BoardPanel key={sizeKey} size={size} items={items} selection={selection} filter={filter} fixedEsp32 />

      <div className="wiring-main">
        <p className="lede">
          Pick your breadboard, then use the table to place every part and wire hole by hole. Hover a row (or tap it on a
          phone) to make that wire blink on the board.
        </p>

        <div className="config">
          <SizePicker value={sizeKey} onChange={changeSize} />
          <FitStatus size={size} />
          <FilterChips value={filter} onChange={setFilter} />
        </div>

        <Details filter={filter} items={items} />

        {size.rails && (
          <WireTable
            items={items}
            filter={filter}
            activeId={selection.activeId}
            tableRef={selection.tableRef}
            onHover={selection.hover}
            onToggle={(id) => selection.togglePin(id, false)}
          />
        )}
        <p className="caption">
          Rows a–j run left to right as shown, with column 1 at the top. If your board prints them the other way round, flip
          it — the connections stay the same. Any hole along the same colored rail line works for power and ground.
        </p>
      </div>
    </div>
  );
}
