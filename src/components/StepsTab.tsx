import { createStore, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { STEPS, TROUBLESHOOTING } from "../data/steps";

type Done = Record<number, boolean>;
const isDone = (v: unknown): v is Done => typeof v === "object" && v !== null && !Array.isArray(v);

/** Ticked build steps, remembered in this browser. */
const doneSteps = createStore<Done>("esp32-breadboard-steps-v2", {}, isDone);

export function StepsTab() {
  const done = useStore(doneSteps);
  const count = STEPS.filter((_, i) => done[i]).length;

  return (
    <>
      <h2>Build steps</h2>
      <p className="lede">
        Work with USB unplugged whenever you move wires. Hole numbers are in the table on the Wiring tab. Your progress is
        saved in this browser.
      </p>
      <div className="progress" aria-hidden="true">
        <div style={{ width: `${(count / STEPS.length) * 100}%` }} />
      </div>
      <ol className="steps">
        {STEPS.map(([title, body], i) => (
          <li key={title} className={cn(done[i] && "done")}>
            <input
              type="checkbox"
              id={`step-${i}`}
              checked={!!done[i]}
              onChange={(e) => doneSteps.set((d) => ({ ...d, [i]: e.target.checked }))}
            />
            <label htmlFor={`step-${i}`}>
              <strong>{title}</strong>
              <span className="desc">{body}</span>
            </label>
          </li>
        ))}
      </ol>

      <h3>If something doesn’t work</h3>
      <dl className="trouble">
        {TROUBLESHOOTING.map(([problem, fix]) => (
          <div key={problem}>
            <dt>{problem}</dt>
            <dd>{fix}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
