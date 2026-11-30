import { useEffect, useRef, useState } from "react";
import type { BoardSize, Filter, Item } from "../../data/types";
import { ZoomControls } from "../wiring/Controls";
import { Board } from "./Board";
import type { BoardSelection } from "./useBoardSelection";

type Props = {
  /** The breadboard; null for a terminal adapter on its own, drawn with only its parts. */
  size: BoardSize | null;
  items: Item[];
  selection: BoardSelection;
  filter?: Filter;
  fixedEsp32?: boolean;
  /** Shown in the toolbar when nothing is pinned. */
  hint?: string;
};

const clampZoom = (z: number) => Math.min(4, Math.max(0.5, z));

/**
 * The sticky board card: a canvas holding the breadboard and anything wired to it from beside it.
 * Drag to pan, Ctrl/⌘ + scroll (or pinch) to zoom around the cursor. Key it by board size to reset zoom.
 */
export function BoardPanel({ size, items, selection, filter = "all", fixedEsp32, hint = "Drag to pan · Ctrl/⌘ + scroll to zoom" }: Props) {
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const { pinned, activeId, svgRef, scrollerRef, togglePin, clearPin } = selection;

  /** Zooms keeping the point under the cursor (or the middle of the view) where it is. */
  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    const sc = scrollerRef.current;
    const from = zoomRef.current, to = clampZoom(next);
    if (!sc || to === from) return;
    const box = sc.getBoundingClientRect();
    const ox = at ? at.x - box.left : sc.clientWidth / 2;
    const oy = at ? at.y - box.top : sc.clientHeight / 2;
    const [left, top] = [sc.scrollLeft, sc.scrollTop];
    zoomRef.current = to;
    setZoom(to);
    requestAnimationFrame(() => {
      sc.scrollLeft = ((left + ox) * to) / from - ox;
      sc.scrollTop = ((top + oy) * to) / from - oy;
    });
  };
  const zoomToRef = useRef(zoomTo);
  zoomToRef.current = zoomTo;

  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    let drag: { x: number; y: number; left: number; top: number; moved: boolean } | null = null;
    let swallowClick = false;

    // Mouse drag pans; touch keeps the browser's own scrolling.
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, left: sc.scrollLeft, top: sc.scrollTop, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) < 4) return;
        drag.moved = true;
        try {
          sc.setPointerCapture(e.pointerId); // keep panning if the mouse leaves the card
        } catch {
          // pointer already gone
        }
        sc.classList.add("panning");
      }
      sc.scrollLeft = drag.left - dx;
      sc.scrollTop = drag.top - dy;
    };
    const up = () => {
      if (drag?.moved) swallowClick = true;
      drag = null;
      sc.classList.remove("panning");
    };
    // A drag that ends over a part shouldn't also pin it.
    const click = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomToRef.current(zoomRef.current * Math.exp(-e.deltaY * 0.0025), { x: e.clientX, y: e.clientY });
    };

    sc.addEventListener("pointerdown", down);
    sc.addEventListener("pointermove", move);
    sc.addEventListener("pointerup", up);
    sc.addEventListener("pointercancel", up);
    sc.addEventListener("click", click, true);
    sc.addEventListener("wheel", wheel, { passive: false });
    return () => {
      sc.removeEventListener("pointerdown", down);
      sc.removeEventListener("pointermove", move);
      sc.removeEventListener("pointerup", up);
      sc.removeEventListener("pointercancel", up);
      sc.removeEventListener("click", click, true);
      sc.removeEventListener("wheel", wheel);
    };
  }, [scrollerRef]);

  return (
    <div className="mapbox">
      <div className="maptools">
        <span>{pinned ? "Tap the row again to stop blinking" : hint}</span>
        <ZoomControls onOut={() => zoomTo(zoomRef.current / 1.25)} onFit={() => zoomTo(1)} onIn={() => zoomTo(zoomRef.current * 1.25)} />
      </div>
      <div className="scroller" ref={scrollerRef}>
        <Board
          size={size}
          items={items}
          filter={filter}
          activeId={activeId}
          zoom={zoom}
          fixedEsp32={fixedEsp32}
          svgRef={svgRef}
          onItemClick={(id) => togglePin(id, true)}
          onBackgroundClick={clearPin}
        />
      </div>
    </div>
  );
}
