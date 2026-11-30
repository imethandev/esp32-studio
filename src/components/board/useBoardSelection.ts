import { useEffect, useRef, useState } from "react";

/**
 * Shared hover/pin state between a board and its table: hovering a row highlights the item,
 * clicking pins it, and the board scrolls the highlighted item into view.
 */
export function useBoardSelection() {
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);

  const activeId = pinned ?? hovered;

  // Bring the highlighted item into view when the board is taller or wider than its scroll box.
  useEffect(() => {
    const sc = scrollerRef.current;
    const g = activeId && svgRef.current?.querySelector<SVGGElement>(`.item[data-id="${activeId}"]`);
    if (!g || !sc || (sc.scrollWidth <= sc.clientWidth + 2 && sc.scrollHeight <= sc.clientHeight + 2)) return;
    // Screen rects rather than getBBox, which is in the board's unrotated coordinates.
    const item = g.getBoundingClientRect(), box = sc.getBoundingClientRect();
    sc.scrollTo({
      left: sc.scrollLeft + item.left - box.left + item.width / 2 - sc.clientWidth / 2,
      top: sc.scrollTop + item.top - box.top + item.height / 2 - sc.clientHeight / 2,
      behavior: "smooth",
    });
  }, [activeId]);

  const togglePin = (id: string, fromBoard: boolean) => {
    const next = pinned === id ? null : id;
    setPinned(next);
    setHovered(null);
    if (next && fromBoard) {
      tableRef.current?.querySelector(`tr[data-id="${next}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  };

  return {
    pinned,
    activeId,
    scrollerRef,
    svgRef,
    tableRef,
    togglePin,
    hover: (id: string | null) => !pinned && setHovered(id),
    clearPin: () => pinned && togglePin(pinned, false),
    reset: () => {
      setPinned(null);
      setHovered(null);
    },
  };
}

export type BoardSelection = ReturnType<typeof useBoardSelection>;
