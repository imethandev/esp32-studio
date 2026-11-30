import { useLayoutEffect, useRef, type ReactNode } from "react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NavTrigger } from "./nav/NavSidebar";

type Tab<Id extends string = string> = { id: Id; label: string };

type Props = {
  /** Leave it out when the page puts its title in the body instead (a SectionTitle h1). */
  title?: ReactNode;
  /** Small line above the title, e.g. a breadcrumb. */
  eyebrow?: ReactNode;
  /** Buttons on the right, e.g. the chat toggle. */
  actions?: ReactNode;
  /** Tab labels. The page wraps itself in shadcn's <Tabs>, which owns the selection and the panels. */
  tabs?: readonly Tab[];
  /** The eyebrow already shows the title (a breadcrumb ending in it), so the heading is for screen readers only. */
  titleInEyebrow?: boolean;
};

/** Sticky page header with the navigation toggle, title, actions and optional tabs. */
export function Header({ title, eyebrow, actions, tabs, titleInEyebrow }: Props) {
  const ref = useRef<HTMLElement>(null);

  // Sticky content (the board map) sits just below this header, so publish its height as --hdr.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => document.documentElement.style.setProperty("--hdr", `${el.getBoundingClientRect().height}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const heading = title !== undefined && (
    <h1 className={titleInEyebrow ? "sr-only" : "truncate font-heading text-2xl leading-tight font-semibold tracking-tight"}>{title}</h1>
  );

  // Scrolls sideways on narrow screens instead of wrapping.
  const list = tabs && (
    <div className="min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <TabsList aria-label="Sections">
        {tabs.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="px-3">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </div>
  );

  return (
    <header className="top" ref={ref}>
      <div className="wrap">
        <div className="titlebar pb-3">
          <NavTrigger />
          <div className="min-w-0 flex-1">
            {eyebrow && <div className="truncate text-xs text-muted-foreground">{eyebrow}</div>}
            {heading}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        {tabs && <div className="-mt-1 pb-3">{list}</div>}
      </div>
    </header>
  );
}
