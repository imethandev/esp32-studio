import { ZapIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PowerItem, PowerSupply } from "@/data/power";

/** What design_board returns about power alongside a saved layout. */
export type PowerOutput = { supplies: PowerSupply[]; items: PowerItem[]; warnings: string[] };

/**
 * What the power check found when the layout was saved: how hard each supply works, the parts to add
 * (critical ones before powering on), and anything else to watch.
 */
export function PowerCheck({ power, onShowPart }: { power: PowerOutput; onShowPart: (partId: string) => void }) {
  const critical = power.items.filter((i) => i.level === "critical").length;
  const optional = power.items.length - critical;
  const summary = [critical && `${critical} critical`, optional && `${optional} optional`].filter(Boolean).join(", ");
  return (
    <section aria-label="Power check" className="flex flex-col gap-2.5 rounded-lg border bg-card px-2.5 py-2 text-xs">
      <div className="flex items-center gap-1.5">
        <ZapIcon className="size-3.5 shrink-0" style={{ color: "var(--w-led)" }} />
        <span className="font-medium">Power check</span>
        <span className="ml-auto text-muted-foreground">{summary || (power.warnings.length ? "Nothing to add" : "No problems found")}</span>
      </div>
      {power.supplies.map((s) => <SupplyLoad key={s.name} supply={s} />)}
      {power.items.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className="m-0 text-xs font-medium">Parts to add</h3>
          <ul className="m-0 flex list-none flex-col gap-2 pl-0">
            {power.items.map((item) => (
              <li key={`${item.partId ?? item.name}-${item.level}`} className="m-0 flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <Badge variant={item.level === "critical" ? "destructive" : "secondary"}>{item.level === "critical" ? "Critical" : "Optional"}</Badge>
                  {item.partId ? (
                    <button
                      type="button"
                      onClick={() => onShowPart(item.partId!)}
                      className="cursor-pointer text-left font-medium text-primary underline decoration-dotted underline-offset-2 hover:decoration-solid"
                      title="Show the part, and add it to the project"
                    >
                      {item.name}
                    </button>
                  ) : (
                    <span className="font-medium">{item.name}</span>
                  )}
                  <span className="text-muted-foreground tabular-nums">× {item.qty}</span>
                </div>
                <p className="m-0 text-muted-foreground">{item.why}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {power.warnings.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="m-0 text-xs font-medium">Also check</h3>
          <ul className="m-0 list-disc pl-4 text-muted-foreground">{power.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

/** One supply's load: typical draw solid, peaks lighter, on a scale of what it can give. */
function SupplyLoad({ supply: s }: { supply: PowerSupply }) {
  const pct = (mA: number) => `${Math.min(100, (mA / s.limit) * 100)}%`;
  const color = s.mA > s.limit ? "var(--destructive)" : s.peak > s.limit ? "var(--w-led)" : "var(--w-btn)";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate">{s.name}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          ~{s.mA} mA{s.peak > s.mA ? `, peaks ~${s.peak}` : ""} of {s.limit}
        </span>
      </div>
      <div
        className="relative h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label={`${s.name} load`}
        aria-valuemin={0}
        aria-valuemax={s.limit}
        aria-valuenow={Math.min(s.mA, s.limit)}
        aria-valuetext={`About ${s.mA} mA, peaks near ${s.peak} mA, of ${s.limit} mA`}
      >
        <div className="absolute inset-y-0 left-0 opacity-35" style={{ width: pct(s.peak), background: color }} />
        <div className="absolute inset-y-0 left-0" style={{ width: pct(s.mA), background: color }} />
      </div>
    </div>
  );
}
