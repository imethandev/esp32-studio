import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  /** Shown beside the title in muted text, e.g. how many parts; hidden when zero. */
  count?: number;
  /** h1 when this is the page's title (the slim header has none), h2 under a page heading. */
  as?: "h1" | "h2";
  className?: string;
};

/** A page's title in its body, under the slim header. */
export function SectionTitle({ children, count, as: Tag = "h2", className }: Props) {
  return (
    <Tag className={cn("mb-3 flex items-baseline gap-2 font-heading text-lg font-semibold", className)}>
      {children}
      {!!count && <span className="font-sans text-sm font-normal text-muted-foreground">{count}</span>}
    </Tag>
  );
}
