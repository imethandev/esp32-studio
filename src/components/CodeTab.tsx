import { useEffect, useRef, useState } from "react";
import { IDE_SETUP, SKETCH, SKETCH_FILENAME } from "../data/sketch";

export function CodeTab() {
  const [label, setLabel] = useState("Copy code");
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SKETCH);
      setLabel("Copied");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLabel("Copy code"), 1600);
    } catch {
      setLabel("Select the code to copy");
    }
  };

  return (
    <>
      <h2>Test code</h2>
      <p className="lede">
        One sketch that exercises every part: the OLED shows temperature, humidity and a bar for the knob, and the button
        toggles the LED.
      </p>
      <h3>Set up the Arduino IDE</h3>
      <ul className="plain">
        {IDE_SETUP.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <div className="codehead">
        <span>{SKETCH_FILENAME}</span>
        <button type="button" onClick={copy}>{label}</button>
      </div>
      <pre><code>{SKETCH}</code></pre>
    </>
  );
}
