import type { Workspace } from "./board";
import type { AdapterWiring, BoardLayout } from "./layout";
import type { LibraryPart } from "./library";

/** What the chat sends the server about a project: the board, the parts in full, the current layout. */
export type ProjectContext = {
  name: string;
  description: string;
  /** From the breadboard in the parts list, or "adapter" for the terminal adapter alone; null with neither. */
  board: Workspace | null;
  /** Where wires go on the terminal adapter first, if the project has one. */
  adapterWiring?: AdapterWiring;
  /** Everything except the breadboard, which is the board above. */
  parts: (Omit<LibraryPart, "custom" | "board"> & { qty: number })[];
  layout: BoardLayout | null;
  /** The latest version of the project's sketch. */
  code: { version: number; text: string } | null;
};

export const DESIGN_TOOL = "design_board";
export const CODE_TOOL = "write_code";

/** What write_code receives: the whole sketch, and what changed since the last version. */
export type CodeInput = { code: string; summary: string };
