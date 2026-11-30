export { cn } from "cn"

/** "--w-pwr" → "var(--w-pwr)", for wire colors kept as CSS variable names. */
export const cssVar = (name: string) => `var(${name})`
