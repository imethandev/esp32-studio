import { useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { MM, RY, pos } from "../../data/board";
import { adapterArea, adapterSpots, powerHeaderSpots, powerModuleArea, uprightArea } from "../../data/layout";
import type { HoleRef, Part, PointRef, RailRef } from "../../data/types";
import { Upright } from "./Upright";

type Props = { part: Part; className?: string; onClick: (e: MouseEvent) => void };
type Box = { x: number; y: number; width: number; height: number };

const BODY: CSSProperties = { fill: "var(--comp)", stroke: "var(--comp-stroke)", strokeWidth: 2 };
const LABEL: CSSProperties = { fill: "var(--label)" };

export function PartItem({ part, className, onClick }: Props) {
  const bodyRef = useRef<SVGGElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  // Size the highlight halo to the drawn part.
  useLayoutEffect(() => {
    try {
      const { x, y, width, height } = bodyRef.current!.getBBox();
      setBox({ x, y, width, height });
    } catch {
      setBox(null); // not rendered (e.g. hidden tab)
    }
  }, [part]);

  return (
    <g className={className} data-id={part.id} data-comp={part.comp} onClick={onClick}>
      <title>{part.name}</title>
      {box && (
        <rect className="halo" x={box.x - 5} y={box.y - 5} width={box.width + 10} height={box.height + 10} rx={6}
          style={{ fill: "none", stroke: "var(--brand)", strokeWidth: 4 }} />
      )}
      <g ref={bodyRef}>
        <PartShape part={part} />
      </g>
    </g>
  );
}

const GAP_Y = (RY.e + RY.f) / 2;

/**
 * Where a single-row part's pin names go: wires usually land in the strip's far rows, so put the
 * names toward the center gap — in the gap itself for rows e and f, else between rows.
 */
const pinLabelY = (y: number) => (y === RY.e || y === RY.f ? GAP_Y : y + Math.sign(GAP_Y - y) * 10);

function Legs({ points }: { points: [number, number][] }) {
  return points.map(([x, y], i) => (
    <rect key={i} x={x - 3.5} y={y - 3.5} width={7} height={7} fill="#c7a74a" stroke="#6f5a1c" />
  ));
}

function PartShape({ part }: { part: Part }) {
  const P = part.holes.map(pos);

  switch (part.draw) {
    case "pot": {
      const knobY = (RY.i + RY.h) / 2 - 1;
      return (
        <>
          {P.map(([x, y], i) => (
            <line key={i} x1={x} y1={y} x2={x} y2={RY.h + 10} style={{ stroke: "var(--comp-stroke)", strokeWidth: 2.5 }} />
          ))}
          <rect x={P[0][0] - 11} y={RY.i - 12} width={P[2][0] - P[0][0] + 22} height={RY.h - RY.i + 22} rx={5} style={BODY} />
          <circle cx={P[1][0]} cy={knobY} r={12} style={{ fill: "var(--bb)", stroke: "var(--comp-stroke)", strokeWidth: 2 }} />
          <line x1={P[1][0]} y1={knobY} x2={P[1][0] + 6} y2={RY.i - 2} style={{ stroke: "var(--comp-stroke)", strokeWidth: 3, strokeLinecap: "round" }} />
          <Legs points={P} />
        </>
      );
    }

    case "resH": {
      const mx = (P[0][0] + P[1][0]) / 2, y = P[0][1];
      const bands: [number, string][] = [[-10, "#d42f2a"], [-4, "#d42f2a"], [2, "#5a3a1a"], [11, "#c9a227"]]; // red red brown gold = 220 Ω
      return (
        <>
          <line x1={P[0][0]} y1={y} x2={P[1][0]} y2={P[1][1]} stroke="#8a8f94" strokeWidth={2} />
          <rect x={mx - 18} y={y - 7} width={36} height={14} rx={6} fill="#d8c39a" stroke="#9d8a62" />
          {bands.map(([dx, fill]) => <rect key={dx} x={mx + dx} y={y - 7} width={3.5} height={14} fill={fill} />)}
          <Legs points={P} />
        </>
      );
    }

    case "resV": {
      const x = P[0][0], my = (P[0][1] + P[1][1]) / 2 - 4;
      const bands: [number, string][] = [[-11, "#5a3a1a"], [-5, "#222"], [1, "#e8762b"], [9, "#c9a227"]]; // brown black orange gold = 10 kΩ
      return (
        <>
          <line x1={x} y1={P[0][1]} x2={P[1][0]} y2={P[1][1]} stroke="#8a8f94" strokeWidth={2} />
          <rect x={x - 7} y={my - 15} width={14} height={30} rx={6} fill="#d8c39a" stroke="#9d8a62" />
          {bands.map(([dy, fill]) => <rect key={dy} x={x - 7} y={my + dy} width={14} height={3.5} fill={fill} />)}
          <Upright x={x + 16} y={my} fontSize={10} fontWeight={600} style={LABEL}>10k</Upright>
          <Legs points={P} />
        </>
      );
    }

    case "led": {
      const lx = (P[0][0] + P[1][0]) / 2, ly = RY.g + 12;
      return (
        <>
          {P.map(([x, y], i) => (
            <line key={i} x1={x} y1={y} x2={lx + (x < lx ? -4 : 4)} y2={ly} stroke="#8a8f94" strokeWidth={2} />
          ))}
          <circle cx={lx} cy={ly} r={9} fill="#ff6b4a" stroke="#b8381c" strokeWidth={2} />
          <Upright x={P[0][0] - 5} y={RY.g - 10} fontSize={10} fontWeight={700} style={LABEL}>+</Upright>
          <Legs points={P} />
        </>
      );
    }

    case "btn":
      return (
        <>
          <rect x={P[0][0] - 10} y={RY.f - 10} width={P[1][0] - P[0][0] + 20} height={RY.e - RY.f + 20} rx={4} style={BODY} />
          <circle cx={(P[0][0] + P[1][0]) / 2} cy={(RY.f + RY.e) / 2} r={11} style={{ fill: "var(--comp-stroke)" }} />
          <Legs points={P} />
        </>
      );

    // Generic shapes for project parts.
    case "lead2": {
      const [[x1, y1], [x2, y2]] = P;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      const bodyLen = Math.max(10, Math.min(30, len - 10));
      const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len]; // label goes beside the body
      const anode = part.legs.findIndex((l) => /^(anode|\+)$/i.test(l));
      return (
        <>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#8a8f94" strokeWidth={2} />
          {part.tone === "led" ? (
            <circle cx={mx} cy={my} r={8} fill="#ff6b4a" stroke="#b8381c" strokeWidth={2} />
          ) : (
            <rect x={mx - bodyLen / 2} y={my - 6} width={bodyLen} height={12} rx={5} transform={`rotate(${angle} ${mx} ${my})`}
              style={part.tone === "resistor" ? { fill: "#d8c39a", stroke: "#9d8a62" } : BODY} />
          )}
          {anode >= 0 && <Upright x={P[anode][0] - nx * 9} y={P[anode][1] - ny * 9 - 8} fontSize={9} fontWeight={700} style={LABEL}>+</Upright>}
          <Upright x={mx + nx * 15} y={my + ny * 15} fontSize={8} fontWeight={700} style={LABEL}>{part.label}</Upright>
          <Legs points={P} />
        </>
      );
    }

    // Seen from above: a round can sitting on its two legs, drawn at its real size. A buzzer shows
    // its sound hole; an electrolytic capacitor its vent cross and the stripe over the − leg.
    case "round": {
      const [[x1, y1], [x2, y2]] = P;
      const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const r = (part.diameter ?? len * 1.6) / 2;
      const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len]; // label goes beside the body
      const plus = part.legs.findIndex((l) => /^(anode|\+)$/i.test(l));
      const label = <Upright x={cx + nx * (r + 11)} y={cy + ny * (r + 11)} fontSize={8} fontWeight={700} style={LABEL}>{part.label}</Upright>;

      if (part.tone === "capacitor") {
        // The stripe is the slice of the can on the − leg's side.
        const minus = P[plus === 0 ? 1 : 0];
        const a = Math.atan2(minus[1] - cy, minus[0] - cx), spread = Math.acos(0.35);
        const edge = (t: number) => `${cx + r * Math.cos(t)} ${cy + r * Math.sin(t)}`;
        const vent = r * 0.32;
        return (
          <>
            <circle cx={cx} cy={cy} r={r} fill="#1f3a5f" stroke="#0e1d30" strokeWidth={1.5} />
            <path d={`M${edge(a - spread)} A${r} ${r} 0 0 1 ${edge(a + spread)} Z`} fill="#b9c4cf" />
            <path d={`M${cx - vent} ${cy - vent}L${cx + vent} ${cy + vent}M${cx - vent} ${cy + vent}L${cx + vent} ${cy - vent}`}
              stroke="#7f95ad" strokeWidth={1.2} />
            <Legs points={P} />
            {/* "−" marks along the stripe, either side of the leg so the pad doesn't hide them. */}
            {[-0.75, 0.75].map((d) => (
              <Upright key={d} x={cx + Math.cos(a + d) * r * 0.78} y={cy + Math.sin(a + d) * r * 0.78} fontSize={8} fontWeight={800} style={{ fill: "#1f3a5f" }}>
                −
              </Upright>
            ))}
            {label}
          </>
        );
      }

      return (
        <>
          <circle cx={cx} cy={cy} r={r} fill="#23292f" stroke="#0d1117" strokeWidth={2} />
          <circle cx={cx} cy={cy} r={r * 0.66} fill="none" stroke="#3b444e" strokeWidth={1.5} />
          <circle cx={cx} cy={cy} r={Math.max(3, r * 0.14)} fill="#0b0e12" stroke="#55606c" />
          {/* The legs are under the body; their holes still show where it plugs in. */}
          <Legs points={P} />
          {plus >= 0 && (
            <Upright x={P[plus][0] + nx * 11} y={P[plus][1] + ny * 11} fontSize={10} fontWeight={700} style={{ fill: "#e6ebef" }}>+</Upright>
          )}
          {label}
        </>
      );
    }

    // A module standing upright on its header, seen from above: its board is a thin bar along the
    // pin row, and what's mounted on its front sticks out on the side its pin order says it faces
    // (its pins come in the part's own order, left to right seen from the front). The HC-SR04's
    // front carries two transducer cans (T beside VCC, R beside GND) with the crystal between them.
    case "upright": {
      const a = uprightArea(part.holes as HoleRef[], part.upright!);
      const toward = (d: number) => [Math.min(a.face, a.face + a.front * d), Math.abs(d)] as const; // [top, height] of a block d deep
      const sonar = part.tone === "sonar";
      // The part's name goes on its front (the HC-SR04's crystal), so the pin names behind it have room.
      const [nameTop, nameH] = toward(sonar ? 4.5 * MM : a.depth);
      const vccSide = Math.sign(P[0][0] - a.mid) || -1; // P[0] is the first pin, VCC on the HC-SR04
      return (
        <>
          <rect x={a.x0} y={Math.min(a.face, a.y - (a.face - a.y))} width={a.x1 - a.x0} height={Math.abs(a.face - a.y) * 2} rx={1.5}
            fill={sonar ? "#1f5fae" : "var(--comp)"} stroke={sonar ? "#123c70" : "var(--comp-stroke)"} />
          {sonar ? (
            <>
              {[vccSide, -vccSide].map((side, i) => {
                const cx = a.mid + side * 13 * MM, w = 16 * MM;
                const [top, h] = toward(a.depth);
                return (
                  <g key={side}>
                    <rect x={cx - w / 2} y={top} width={w} height={h} rx={4} fill="#cfd5db" stroke="#7d868f" />
                    {/* The mesh end of the can. */}
                    <rect x={cx - w / 2} y={a.front > 0 ? top + h - 5 : top} width={w} height={5} rx={2} fill="#9aa3ab" />
                    {[-0.3, -0.1, 0.1, 0.3].map((f) => (
                      <line key={f} x1={cx + f * w} y1={top + 4} x2={cx + f * w} y2={top + h - 4} stroke="#a3acb5" strokeWidth={1.2} />
                    ))}
                    <Upright x={cx} y={top + h / 2} fontSize={12} fontWeight={800} style={{ fill: "#3b4650" }}>{i === 0 ? "T" : "R"}</Upright>
                  </g>
                );
              })}
              <rect x={a.mid - 5.5 * MM} y={nameTop} width={11 * MM} height={nameH} rx={2} fill="#e3e7eb" stroke="#8a939c" />
            </>
          ) : (
            (() => {
              const [top, h] = toward(a.depth);
              return <rect x={a.x0} y={top} width={a.x1 - a.x0} height={h} rx={3} style={BODY} />;
            })()
          )}
          {P.map(([x], i) => (
            <Upright key={i} x={x} y={a.y - a.front * 15} fontSize={8} fontWeight={700} style={{ fill: "var(--label)" }}>{part.legs[i]}</Upright>
          ))}
          <Upright x={a.mid} y={nameTop + nameH / 2} fontSize={8} fontWeight={700} style={sonar ? { fill: "#3b4650" } : LABEL}>{part.label}</Upright>
          <Legs points={P} />
        </>
      );
    }

    case "module": {
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const oneRow = y1 - y0 < 1;
      const dark = part.tone === "dark";
      const box = oneRow
        ? { x: x0 - 10, y: y0 - 9, width: x1 - x0 + 20, height: 18 }
        : { x: x0 - 12, y: y0 - 12, width: x1 - x0 + 24, height: y1 - y0 + 24 };
      const mid = (y0 + y1) / 2;
      return (
        <>
          <rect {...box} rx={4} style={dark ? { fill: "#1d2733", stroke: "#0d141b", strokeWidth: 2 } : BODY} />
          {/* Part name runs along the body, like print on a module; the pin names stay upright. */}
          {oneRow ? (
            <text x={(x0 + x1) / 2} y={y0 + 22} textAnchor="middle" fontSize={9} fontWeight={700} style={LABEL}>{part.label}</text>
          ) : (
            <text x={(x0 + x1) / 2} y={mid + 4} textAnchor="middle" fontSize={box.width > 140 ? 12 : 9} fontWeight={600}
              style={{ fill: dark ? "#8fa0b0" : "var(--label)" }}>
              {box.width > 140 ? part.name : part.label}
            </text>
          )}
          {P.map(([x, y], i) => (
            <Upright key={i} x={x} y={oneRow ? pinLabelY(y) : y + Math.sign(mid - y) * 15} fontSize={7.5} fontWeight={600}
              style={{ fill: dark ? "#c9d3dc" : "var(--fg-muted)" }}>
              {part.legs[i]}
            </Upright>
          ))}
          <Legs points={P} />
        </>
      );
    }

    case "power":
      return <PowerModule part={part} P={P} />;

    case "adapter":
      return <TerminalAdapter part={part} />;

    case "seg7":
      return <SevenSegment part={part} P={P} />;

    // A module beside the board: header pins on the edge facing the board, jumpers plug onto them.
    case "offboard": {
      if ((part.holes[0] as PointRef | undefined)?.plug) return <PlugCard part={part} P={P} />;
      const b = part.bounds!;
      const dark = part.tone === "dark";
      const header = P[0]?.[1] ?? b.y0;
      const inward = Math.sign((b.y0 + b.y1) / 2 - header); // from the pin row into the card
      const xs = P.map((p) => p[0]);
      const mid = (b.x0 + b.x1) / 2;
      const short = part.name.replace(`${part.label} · `, "").split(/,| \(/)[0];
      const ink = dark ? "#c9d3dc" : "var(--label)";
      return (
        <>
          <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={8}
            style={dark ? { fill: "#1d2733", stroke: "#0d141b", strokeWidth: 2 } : BODY} />
          {P.length > 0 && (
            <rect x={Math.min(...xs) - 9} y={header - 6} width={Math.max(...xs) - Math.min(...xs) + 18} height={12} rx={2} fill="#111418" />
          )}
          {P.map(([x, y], i) => (
            <Upright key={i} x={x} y={y + inward * 17} fontSize={7.5} fontWeight={600} style={{ fill: dark ? "#9fb0c0" : "var(--fg-muted)" }}>
              {part.legs[i]}
            </Upright>
          ))}
          <Upright x={mid - 9} y={header + inward * 72} fontSize={11} fontWeight={700} style={{ fill: ink }}>{part.label}</Upright>
          <Upright x={mid + 9} y={header + inward * 72} fontSize={7.5} style={{ fill: ink }}>
            {short.length > 18 ? `${short.slice(0, 17)}…` : short}
          </Upright>
          <Legs points={P} />
        </>
      );
    }

    case "oled":
    case "dht": {
      const dark = part.draw === "oled";
      return (
        <>
          <rect x={P[0][0] - 10} y={RY.e - 9} width={P[3][0] - P[0][0] + 20} height={18} rx={3}
            fill={dark ? "#14304a" : "#eef1f2"} stroke={dark ? "#0b1c2c" : "#9aa3ab"} />
          <text x={(P[0][0] + P[3][0]) / 2} y={231} textAnchor="middle" fontSize={10} fontWeight={700} style={LABEL}>
            {dark ? "OLED" : "DHT22"}
          </text>
          {part.legs.map((leg, i) => (
            <Upright key={i} x={P[i][0]} y={243} fontSize={7.5} fontWeight={600} style={{ fill: "var(--fg-muted)" }}>{leg}</Upright>
          ))}
          <Legs points={P} />
        </>
      );
    }
  }
}

/**
 * An off-board part that ends in a female plug on a lead (a servo, a keypad's ribbon): the plug faces
 * the board with the jumpers' male pins in its sockets, and the lead runs back to the part itself.
 */
function PlugCard({ part, P }: { part: Part; P: [number, number][] }) {
  const b = part.bounds!;
  const header = P[0][1];
  const inward = Math.sign((b.y0 + b.y1) / 2 - header); // from the plug into the card
  const at = (d: number) => header + inward * d; // d units into the card
  const xs = P.map((p) => p[0]);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const mid = (b.x0 + b.x1) / 2;
  const span = (d0: number, d1: number) => ({ y: Math.min(at(d0), at(d1)), height: Math.abs(d1 - d0) });
  const body = span(48, 112);
  const bodyMid = body.y + body.height / 2;
  const servo = part.tone === "servo";
  const short = part.name.replace(`${part.label} · `, "").split(/,| \(/)[0];

  return (
    <>
      {servo ? (
        <>
          {/* The servo's brown, red and orange leads, from the plug back to the body. */}
          {P.map(([x], i) => {
            const tx = mid - 8 + i * 8;
            return (
              <path key={i} d={`M${x} ${at(24)} C${x} ${at(36)} ${tx} ${at(34)} ${tx} ${at(50)}`} fill="none"
                stroke={["#6b3f1d", "#d42f2a", "#f08c1a"][i] ?? "#8a8f94"} strokeWidth={3} />
            );
          })}
          <rect x={mid - 46} y={bodyMid - 5} width={92} height={10} rx={2} fill="#5b8fe0" stroke="#2a56a8" />
          {[-40, 40].map((dx) => <circle key={dx} cx={mid + dx} cy={bodyMid} r={2.5} fill="var(--bg)" />)}
          <rect x={mid - 31} {...body} width={62} rx={5} fill="#2f6fd6" stroke="#1e4a99" strokeWidth={1.5} />
          <rect x={mid + 11} y={bodyMid - 22} width={8} height={44} rx={4} fill="#f4f6f8" stroke="#9aa3ab" />
          <circle cx={mid + 15} cy={bodyMid} r={8} fill="#f4f6f8" stroke="#9aa3ab" />
          <circle cx={mid + 15} cy={bodyMid} r={2.5} fill="#9aa3ab" />
          {/* Stacked along the columns, which run top to bottom on screen. */}
          <Upright x={mid - 19} y={bodyMid} fontSize={9} fontWeight={700} style={{ fill: "#ffffff" }}>{part.label}</Upright>
          <Upright x={mid - 7} y={bodyMid} fontSize={7.5} style={{ fill: "#dbe6fa" }}>SG90</Upright>
        </>
      ) : (
        <>
          {/* A flat ribbon from the plug to the part. */}
          <rect x={lo - 9} {...span(24, 50)} width={hi - lo + 18} fill="#d5d9de" stroke="#aab1b8" />
          {xs.map((x) => <line key={x} x1={x} y1={at(24)} x2={x} y2={at(50)} stroke="#aab1b8" />)}
          <rect x={b.x0 + 6} {...body} width={b.x1 - b.x0 - 12} rx={6} style={BODY} />
          <Upright x={mid - 9} y={bodyMid} fontSize={11} fontWeight={700} style={LABEL}>{part.label}</Upright>
          <Upright x={mid + 9} y={bodyMid} fontSize={7.5} style={LABEL}>{short.length > 18 ? `${short.slice(0, 17)}…` : short}</Upright>
        </>
      )}
      {/* The female plug, its sockets facing the board. */}
      <rect x={lo - 10} {...span(-7, 12)} width={hi - lo + 20} rx={2} fill="#15181c" />
      {P.map(([x, y], i) => <rect key={i} x={x - 2.5} y={y - 2.5} width={5} height={5} fill="#000" stroke="#4a525b" />)}
      {P.map(([x], i) => (
        <Upright key={i} x={x} y={at(18)} fontSize={7} fontWeight={600} style={{ fill: "var(--fg-muted)" }}>{part.legs[i]}</Upright>
      ))}
    </>
  );
}


const SILK: CSSProperties = { fill: "#e9edf1" };
const GOLD = { fill: "#c7a74a", stroke: "#6f5a1c" };

/** Shape props for a part drawn in mm on its own grid, where `pt` maps a spot on it to the board. */
function mmShapes(pt: (u: number, v: number) => [number, number]) {
  return {
    box: (u: number, v: number, w: number, h: number) => {
      const [[xa, ya], [xb, yb]] = [pt(u, v), pt(u + w, v + h)];
      return { x: Math.min(xa, xb), y: Math.min(ya, yb), width: Math.abs(xb - xa), height: Math.abs(yb - ya) };
    },
    at: (u: number, v: number) => ({ x: pt(u, v)[0], y: pt(u, v)[1] }),
    dot: (u: number, v: number) => ({ cx: pt(u, v)[0], cy: pt(u, v)[1] }),
  };
}

/**
 * A breadboard power module (the MB102) from above, after its photo: lying across the rails with
 * its USB socket and DC jack hanging off the end of the board. Spots are in mm as on the photo
 * (see powerModuleArea): u along the long edge, v from the edge over the board toward the jacks.
 */
function PowerModule({ part, P }: { part: Part; P: [number, number][] }) {
  const power = part.power!;
  const { pt } = powerModuleArea(part.holes[0] as RailRef, power.out);
  const { box, at, dot } = mmShapes(pt);
  const pin = ([x, y]: [number, number]) => ({ x: x - 2.5, y: y - 2.5, width: 5, height: 5, ...GOLD });

  // The end of the long edge nearest u = 0 sits over the top rails when it hangs off past column 1.
  const [nearSupply, farSupply] = power.out < 0 ? [power.top, power.bottom] : [power.bottom, power.top];

  // Header pins and their names, printed beside each run of same-named pins in a column.
  const names = power.header.map((h) => h.name.slice((part.label?.length ?? 0) + 1));
  const spots = powerHeaderSpots(names.length);
  const rows = Math.ceil(names.length / 2);
  const runs: { name: string; col: number; u: number; v: number[] }[] = [];
  names.forEach((name, i) => {
    const [u, v] = spots[i], col = Math.floor(i / rows), last = runs[runs.length - 1];
    if (last?.name === name && last.col === col) last.v.push(v);
    else runs.push({ name, col, u: col === 0 ? u - 3 : u + 3, v: [v] });
  });
  const us = spots.map(([u]) => u), vs = spots.map(([, v]) => v);

  return (
    <>
      <rect {...box(0, 0, 53, 33)} rx={6} fill="#14181c" stroke="#05070a" strokeWidth={1.5} />
      <circle {...dot(3.4, 29.6)} r={1.3 * MM} fill="#0a0c0e" stroke="#5b636b" />

      {/* Regulator and its capacitor. */}
      <rect {...box(15, 3.6, 6.6, 3.6)} fill="#2a2f35" stroke="#0b0d10" />
      <rect {...box(15.6, 7.4, 5.4, 2.6)} fill="#aab3bb" />
      <circle {...dot(25.6, 6.6)} r={2.2 * MM} fill="#23292f" stroke="#0d1117" />
      <circle {...dot(25.6, 6.6)} r={1.3 * MM} fill="none" stroke="#59636e" />

      {/* The two inputs, a USB socket and a DC barrel jack, with the power button and LED between. */}
      <rect {...box(7, 15.5, 14, 18.6)} rx={2} fill="#c5cbd1" stroke="#7c858e" />
      <rect {...box(9.6, 19, 2.4, 7)} fill="#9aa3ab" />
      <rect {...box(16, 19, 2.4, 7)} fill="#9aa3ab" />
      <Upright {...at(14, 30)} fontSize={7} fontWeight={700} style={{ fill: "#4a5560" }}>USB</Upright>
      <rect {...box(42, 13.5, 11, 21)} rx={2} fill="#0c0e11" stroke="#3a4149" />
      <rect {...box(45.6, 17, 3.8, 17.5)} fill="#1c2127" />
      <Upright {...at(47.5, 15.3)} fontSize={6} fontWeight={700} style={{ fill: "#9aa5af" }}>DC</Upright>
      <rect {...box(32.5, 16, 8.5, 12)} rx={2} fill="#d6dade" stroke="#88919a" />
      <rect {...box(34.5, 18.5, 4.5, 7)} rx={2} fill="#b4bbc2" stroke="#88919a" />
      <Upright {...at(36.75, 30.6)} fontSize={5.5} fontWeight={700} style={SILK}>ON/OFF</Upright>
      <circle {...dot(27, 27)} r={1.5 * MM} fill="#47d05f" stroke="#1d7a33" />
      <circle {...dot(26.6, 26.5)} r={0.45 * MM} fill="#d7f7dc" />

      <Upright {...at(26.5, 15.5)} fontSize={10} fontWeight={700} style={{ fill: "#ffffff" }}>{part.label}</Upright>
      <Upright {...at(26.5, 20)} fontSize={6.5} style={{ fill: "#9aa5af" }}>MB102</Upright>

      {/* A jumper at each end sets the rails beside it: its cap bridges the middle pin to 3.3 V or 5 V. */}
      {([[2.6, nearSupply], [41.96, farSupply]] as const).map(([u0, supply]) => {
        const pins = [u0, u0 + 2.54, u0 + 5.08];
        const cap = supply === "3.3V" ? 0 : supply === "5V" ? 1 : null;
        return (
          <g key={u0}>
            <rect {...box(u0 - 1.27, 2.73, 7.62, 2.54)} fill="#0b0d10" stroke="#2f353c" />
            {pins.map((u) => <rect key={u} {...pin(pt(u, 4))} />)}
            {cap !== null && <rect {...box(pins[cap] - 1.1, 2.55, 4.74, 2.9)} rx={2} fill="#f2c41d" stroke="#9a7a0a" />}
            {["3.3", "OFF", "5V"].map((t, i) => (
              <Upright key={t} {...at(pins[i], 6.9)} fontSize={5.5} fontWeight={700} style={SILK}>{t}</Upright>
            ))}
          </g>
        );
      })}

      {/* The header on top: male pins that take jumpers' female ends. */}
      <rect {...box(Math.min(...us) - 1.27, Math.min(...vs) - 1.27, Math.max(...us) - Math.min(...us) + 2.54, Math.max(...vs) - Math.min(...vs) + 2.54)}
        fill="#0b0d10" stroke="#2f353c" />
      {power.header.map((h, i) => <rect key={i} {...pin(h.at)} />)}
      {runs.map((r) => (
        <Upright key={`${r.col}${r.name}`} {...at(r.u, r.v.reduce((a, b) => a + b, 0) / r.v.length)} fontSize={6.5} fontWeight={700} style={SILK}>
          {r.name}
        </Upright>
      ))}

      {/* Its pins in the rails, under the board; their holes still show where it plugs in. */}
      <Legs points={P} />
      {P.map(([x, y], i) => (
        <Upright key={i} x={x + power.out * 2.4 * MM} y={y} fontSize={8} fontWeight={800} style={SILK}>
          {(part.holes[i] as RailRef).rail.endsWith("+") ? "+" : "−"}
        </Upright>
      ))}
    </>
  );
}

/** "GPIO14" → "14", "GND (2)" or "GND2" → "GND": pin names as the adapter prints them. */
const printed = (pin: string) => pin.replace(/^GPIO/, "").replace(/ \(\d+\)$/, "").replace(/^GND\d$/, "GND");

/**
 * A terminal adapter from above, after the seller's photo: the dev board sits in the inner row of
 * sockets on each side with a spare row outside it, and every pin also has a screw terminal on a long
 * edge, J1's toward the breadboard. Spots are in mm (see adapterArea and adapterSpots).
 */
function TerminalAdapter({ part }: { part: Part }) {
  const a = part.adapter!;
  const [L, D] = [a.length, a.depth];
  const { pt } = adapterArea(part.bounds!);
  const shapes = mmShapes(pt);
  const { box, at, dot } = shapes;
  const half = Math.ceil(part.legs.length / 2);
  const spots = adapterSpots(a, half);
  const pins = part.legs.map((name, i) => ({ name, k: i % half, j3: i >= half }));
  const sides = [false, true];
  const [first] = spots.socket(0, false);

  return (
    <>
      <rect {...box(0, 0, L, D)} rx={6} fill="#15191d" stroke="#05070a" strokeWidth={1.5} />
      {[[4.5, 16], [L - 4.5, 16], [4.5, D - 16], [L - 4.5, D - 16]].map(([u, v]) => (
        <circle key={`${u}-${v}`} {...dot(u, v)} r={1.5 * MM} fill="#0a0c0e" stroke="#5b636b" />
      ))}

      {/* Screw terminals: a green block per pin, the wire goes in at the edge and the screw clamps it. */}
      {sides.map((j3) => <rect key={String(j3)} {...box(0.9, j3 ? D - 8.2 : 0.4, L - 1.8, 7.8)} fill="#2fa84f" stroke="#1d6e33" />)}
      {pins.map(({ name, k, j3 }) => {
        const [u] = spots.terminal(k, j3);
        const screw = dot(u, j3 ? D - 5.4 : 5.4);
        return (
          <g key={name}>
            {k > 0 && <rect {...box(u - 1.8, j3 ? D - 8.2 : 0.4, 0.15, 7.8)} fill="#1d6e33" />}
            <rect {...box(u - 1.2, j3 ? D - 3.4 : 0.9, 2.4, 2.5)} fill="#0e3d1c" />
            <circle {...screw} r={1.15 * MM} fill="#c5ccd2" stroke="#6f7880" />
            <line x1={screw.cx - 5} y1={screw.cy} x2={screw.cx + 5} y2={screw.cy} stroke="#6f7880" strokeWidth={1.5} />
            <Upright {...at(u, j3 ? D - 11.6 : 11.6)} fontSize={6.5} fontWeight={700} style={SILK}>{printed(name)}</Upright>
          </g>
        );
      })}

      {/* Two rows of female sockets a side: the dev board takes the inner ones, the outer ones are spare. */}
      {sides.flatMap((j3) => [spots.socket(0, j3)[1], spots.seat(0, j3)[1]]).map((v) => (
        <rect key={v} {...box(first - 1.27, v - 1.27, (half - 1) * 2.54 + 2.54, 2.54)} fill="#0b0d10" stroke="#2f353c" />
      ))}
      {pins.map(({ name, k, j3 }) => {
        const [u, v] = spots.socket(k, j3);
        return <rect key={name} {...box(u - 0.6, v - 0.6, 1.2, 1.2)} fill="#000" stroke="#3a4149" />;
      })}

      {a.board === "esp32-devkit-v1"
        ? <DevKitV1OnTop {...shapes} pads={pins.filter((p) => !p.j3).map((p) => spots.seat(p.k, false)[0])} mid={D / 2} />
        : <EspS3OnTop {...shapes} du={first - 12.83} dv={D / 2 - 35} />}
      <Upright {...at(4.6, D / 2)} fontSize={10} fontWeight={700} style={{ fill: "#ffffff" }}>{part.label}</Upright>
      <Upright {...at(L - 2.2, D / 2)} fontSize={5} fontWeight={700} style={{ fill: "#9aa5af" }}>TERMINAL ADAPTER</Upright>
    </>
  );
}

/**
 * The ESP32-S3-DevKitC-1 seated on its terminal adapter, after the seller's photo: its yellow headers
 * show along both long edges, two USB-C ports overhang the end nearest u = 0, BOOT and RST buttons,
 * the RGB LED, USB chip and regulator sit between, and the shielded WROOM-1 module's antenna reaches
 * past the far end. Drawn for the S3 adapter's grid, moved by (du, dv) for another.
 */
function EspS3OnTop({ box: box0, at: at0, dot: dot0, du, dv }: ReturnType<typeof mmShapes> & { du: number; dv: number }) {
  const box = (u: number, v: number, w: number, h: number) => box0(u + du, v + dv, w, h);
  const at = (u: number, v: number) => at0(u + du, v + dv);
  const dot = (u: number, v: number) => dot0(u + du, v + dv);
  const pads = Array.from({ length: 22 }, (_, k) => 12.83 + 2.54 * k);
  const ink = { fill: "#e9edf1" };
  return (
    <>
      {[20.9, 46.4].map((v) => <rect key={v} {...box(11.3, v, 56.4, 2.7)} fill="#e8c547" stroke="#a8892a" />)}
      <rect {...box(10.3, 21.6, 58.4, 26.8)} rx={3} fill="#16191c" stroke="#050607" strokeWidth={1.2} />
      {pads.flatMap((u) => [22.3, 47.7].map((v) => <circle key={`${u}-${v}`} {...dot(u, v)} r={0.75 * MM} fill="#c9a64a" stroke="#7a6420" />))}

      {/* WROOM-1 module: its antenna end hangs past the board, the shield carries the name. */}
      <rect {...box(48, 25.6, 26.5, 18.8)} rx={1} fill="#1b1e22" stroke="#050607" />
      <path d={[[67.5, 27.5], [67.5, 42.5], [69.5, 42.5], [69.5, 28.5], [71.5, 28.5], [71.5, 42.5], [73.2, 42.5]].map(([u, v], i) => `${i ? "L" : "M"}${at(u, v).x} ${at(u, v).y}`).join("")}
        fill="none" stroke="#3a4048" strokeWidth={1.4} />
      <rect {...box(48.6, 26.2, 17.6, 17.6)} rx={1} fill="#cfd4d8" stroke="#8a939c" />
      <circle {...dot(50.2, 42.4)} r={0.45 * MM} fill="#7c858e" />
      {/* Stacked along the module's length, which runs top to bottom on screen. */}
      <Upright {...at(56, 35)} fontSize={6.5} fontWeight={700} style={{ fill: "#4a5560" }}>ESP32-S3</Upright>
      <Upright {...at(59, 35)} fontSize={5} style={{ fill: "#5a6570" }}>WROOM-1</Upright>

      {/* Two USB-C ports (USB and COM) overhanging the near end. */}
      {[24.6, 36.8].map((v) => (
        <g key={v}>
          <rect {...box(8.3, v, 7.2, 8.6)} rx={6} fill="#c9ced3" stroke="#7c858e" />
          <rect {...box(9, v + 0.8, 5.8, 7)} rx={5} fill="none" stroke="#9aa3ab" />
        </g>
      ))}

      {/* RST and BOOT buttons, the RGB LED, the USB-to-serial chip and the 3.3 V regulator. */}
      {[[26.2, "RST", 29.8], [43.8, "BOOT", 40.2]].map(([v, name, textV]) => (
        <g key={name}>
          <rect {...box(19.4, (v as number) - 1.6, 3.2, 3.2)} fill="#c5cbd1" stroke="#7c858e" />
          <circle {...dot(21, v as number)} r={0.9 * MM} fill="#1a1d21" />
          <Upright {...at(21, textV as number)} fontSize={4.5} fontWeight={700} style={ink}>{name}</Upright>
        </g>
      ))}
      <rect {...box(25.8, 33.2, 3.6, 3.6)} fill="#f4f6f8" stroke="#9aa3ab" />
      <circle {...dot(27.6, 35)} r={1 * MM} fill="#e0d4ff" stroke="#b9a6f0" />
      <rect {...box(29.5, 26.5, 4.5, 4.5)} fill="#23272c" stroke="#050607" />
      <rect {...box(34, 38.2, 6, 3.4)} fill="#2a2f35" stroke="#050607" />
      <rect {...box(34.6, 41.6, 4.8, 1.8)} fill="#aab3bb" />
      {[39, 41].map((v) => <rect key={v} {...box(41.6, v, 1.6, 0.9)} fill="#b07a3c" />)}
    </>
  );
}

/**
 * The ESP32 DevKit V1 (30-pin, about 51.5 mm long) seated on its terminal adapter, styled like the
 * DevKitC-1 on the 44-pin one: its yellow headers show along both long edges, a micro-USB port
 * overhangs the end nearest u = 0 between the EN and BOOT buttons, then the USB-to-serial chip, the
 * regulator and the red power and blue GPIO 2 LEDs, and the shielded ESP-WROOM-32 module with its
 * antenna at the far end. `pads` are its header pins along the board (u, mm); `mid` is its center line.
 */
function DevKitV1OnTop({ box, at, dot, pads, mid }: ReturnType<typeof mmShapes> & { pads: number[]; mid: number }) {
  const [u0, uN] = [pads[0], pads[pads.length - 1]];
  const ink = { fill: "#e9edf1" };
  return (
    <>
      {[mid - 14.1, mid + 11.4].map((v) => <rect key={v} {...box(u0 - 1.5, v, uN - u0 + 3, 2.7)} fill="#e8c547" stroke="#a8892a" />)}
      <rect {...box(u0 - 2.5, mid - 13.4, 51.5, 26.8)} rx={3} fill="#16191c" stroke="#050607" strokeWidth={1.2} />
      {pads.flatMap((u) => [mid - 12.7, mid + 12.7].map((v) => <circle key={`${u}-${v}`} {...dot(u, v)} r={0.75 * MM} fill="#c9a64a" stroke="#7a6420" />))}

      {/* ESP-WROOM-32 module: the shield carries the name, the PCB antenna is the far end. */}
      <rect {...box(u0 + 23.5, mid - 9.4, 25.5, 18.8)} rx={1} fill="#1b1e22" stroke="#050607" />
      <path d={[[u0 + 42.5, mid - 7.5], [u0 + 42.5, mid + 7.5], [u0 + 44.5, mid + 7.5], [u0 + 44.5, mid - 6.5], [u0 + 46.5, mid - 6.5], [u0 + 46.5, mid + 7.5], [u0 + 48.2, mid + 7.5]].map(([u, v], i) => `${i ? "L" : "M"}${at(u, v).x} ${at(u, v).y}`).join("")}
        fill="none" stroke="#3a4048" strokeWidth={1.4} />
      <rect {...box(u0 + 24.1, mid - 8.8, 17.6, 17.6)} rx={1} fill="#cfd4d8" stroke="#8a939c" />
      <circle {...dot(u0 + 25.7, mid + 7.4)} r={0.45 * MM} fill="#7c858e" />
      {/* Stacked along the module's length, which runs top to bottom on screen. */}
      <Upright {...at(u0 + 31.5, mid)} fontSize={6.5} fontWeight={700} style={{ fill: "#4a5560" }}>ESP32</Upright>
      <Upright {...at(u0 + 34.5, mid)} fontSize={5} style={{ fill: "#5a6570" }}>WROOM-32</Upright>

      {/* Micro-USB between the EN and BOOT buttons, overhanging the near end. */}
      <rect {...box(u0 - 4.2, mid - 3.9, 6.6, 7.8)} rx={3} fill="#c9ced3" stroke="#7c858e" />
      <rect {...box(u0 - 3.6, mid - 3.1, 5.4, 6.2)} rx={2.5} fill="none" stroke="#9aa3ab" />
      {[[mid - 8.6, "EN", mid - 5.2], [mid + 8.6, "BOOT", mid + 5]].map(([v, name, textV]) => (
        <g key={name}>
          <rect {...box(u0 + 3.4, (v as number) - 1.6, 3.2, 3.2)} fill="#c5cbd1" stroke="#7c858e" />
          <circle {...dot(u0 + 5, v as number)} r={0.9 * MM} fill="#1a1d21" />
          <Upright {...at(u0 + 5, textV as number)} fontSize={4.5} fontWeight={700} style={ink}>{name}</Upright>
        </g>
      ))}

      {/* USB-to-serial chip, 3.3 V regulator, and the power (red) and GPIO 2 (blue) LEDs. */}
      <rect {...box(u0 + 9.5, mid - 2.6, 5, 5)} fill="#23272c" stroke="#050607" />
      <rect {...box(u0 + 16, mid + 3.4, 6, 3.4)} fill="#2a2f35" stroke="#050607" />
      <rect {...box(u0 + 16.6, mid + 6.8, 4.8, 1.8)} fill="#aab3bb" />
      {[[16.5, "#ff5a4d"], [19.5, "#4d8dff"]].map(([du, fill]) => <rect key={fill} {...box(u0 + (du as number), mid - 6.8, 1.6, 1)} fill={fill as string} />)}
      {[-3.5, -1.5].map((dv) => <rect key={dv} {...box(u0 + 21, mid + dv, 1.6, 0.9)} fill="#b07a3c" />)}
    </>
  );
}

/**
 * A 7-segment display from above (one digit or four), like the kit parts: a white body with a black
 * face and slanted "8"s 0.5 in apart, a decimal point after each, drawn at its real size. Its pins
 * are under it in two rows near the edges, the first row below the decimal points. On the board
 * they're its holes; beside it they take jumpers' female ends. Each pin's name sits just inside it.
 */
function SevenSegment({ part, P }: { part: Part; P: [number, number][] }) {
  const { length, edge, depth, digits } = part.body!;
  const centers = Array.from({ length: digits }, (_, i) => (i - (digits - 1) / 2) * 12.7);
  const n = P.length / 2;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const read = Math.sign(P[n - 1][0] - P[0][0]) || 1; // pin 1 to pin 6: left to right
  const up = Math.sign(P[P.length - 1][1] - P[0][1]) || -1; // from the decimal-point row to the far row
  const halfSpan = Math.abs(P[P.length - 1][1] - P[0][1]) / 2;
  // Across the rows the board squeezes the center gap, so scale to the pins rather than the mm.
  const across = (halfSpan + edge * MM) / (depth / 2);
  const pt = (x: number, y: number): [number, number] => [cx + read * x * MM, cy + up * y * across];
  const { box, at } = mmShapes(pt);
  const poly = (pts: [number, number][]) => pts.map(([x, y]) => pt(x, y).join(",")).join(" ");

  // One digit's segments as six-sided bars, slanted like the real display.
  const [w, h, t, gap, slant] = [7.4, 12.2, 1.25, 0.3, 0.14];
  const bar = (x1: number, y1: number, x2: number, y2: number): [number, number][] => {
    const [dx, dy] = x1 === x2 ? [t / 2, 0] : [0, t / 2];
    const [ax, ay] = x1 === x2 ? [0, t / 2] : [t / 2, 0];
    return [[x1, y1], [x1 + ax + dx, y1 + ay + dy], [x2 - ax + dx, y2 - ay + dy], [x2, y2], [x2 - ax - dx, y2 - ay - dy], [x1 + ax - dx, y1 + ay - dy]];
  };
  const segments: [number, number][][] = [
    bar(-w / 2 + gap, h / 2, w / 2 - gap, h / 2), // a
    bar(w / 2, gap, w / 2, h / 2 - gap), // b
    bar(w / 2, -h / 2 + gap, w / 2, -gap), // c
    bar(-w / 2 + gap, -h / 2, w / 2 - gap, -h / 2), // d
    bar(-w / 2, -h / 2 + gap, -w / 2, -gap), // e
    bar(-w / 2, gap, -w / 2, h / 2 - gap), // f
    bar(-w / 2 + gap, 0, w / 2 - gap, 0), // g
  ];
  const lean = (x0: number) => ([x, y]: [number, number]): [number, number] => [x0 + x + y * slant, y];

  return (
    <>
      <rect {...box(-length / 2, -depth / 2, length, depth)} rx={2} fill="#f1f1ec" stroke="#b9b9b2" strokeWidth={1.2} />
      <rect {...box(-length / 2 + 0.45, -depth / 2 + 0.45, length - 0.9, depth - 0.9)} rx={1.5} fill="#151515" />
      {centers.map((x0) => (
        <g key={x0}>
          {segments.map((seg, i) => <polygon key={i} points={poly(seg.map(lean(x0)))} fill="#e6e6e2" fillOpacity={0.9} />)}
          <circle cx={pt(x0 + w / 2 + 1.5 - (h / 2) * slant, -h / 2)[0]} cy={pt(0, -h / 2)[1]} r={0.75 * MM} fill="#e6e6e2" fillOpacity={0.9} />
        </g>
      ))}
      {/* Between the middle digits, or in the top of a lone digit's "8". */}
      {digits > 1
        ? <Upright {...at(0, 0)} fontSize={7} fontWeight={700} style={{ fill: "#8f9aa3" }}>{part.label}</Upright>
        : <Upright {...at((h / 4) * slant, h / 4)} fontSize={5.5} fontWeight={700} style={{ fill: "#8f9aa3" }}>{part.label}</Upright>}
      <Legs points={P} />
      {/* Names in the black strip between each pin and the edge it's nearest; the two common pins,
          joined inside, are printed "COM" in smaller type to fit. */}
      {P.map(([x, y], i) => {
        const name = part.legs[i].replace(/^COM\d$/, "COM");
        return (
          <Upright key={i} x={x} y={y + (i < n ? -up : up) * 7.6} fontSize={name.length > 2 ? 4.5 : 5.5} fontWeight={700} style={{ fill: "#f4f4f0" }}>
            {name}
          </Upright>
        );
      })}
    </>
  );
}
