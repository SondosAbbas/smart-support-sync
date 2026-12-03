import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/", label: "Home" },
  { to: "/my-line", label: "My Line" },
  { to: "/diagnosis", label: "Smart Diagnosis" },
  { to: "/simulator", label: "Simulator" },
  { to: "/requests", label: "My Requests & Fixes" },
] as const;

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span aria-hidden className="flex h-7 -skew-x-[18deg] items-end gap-[3px]">
        <span className="h-4 w-[5px] rounded-[2px] bg-primary" />
        <span className="h-7 w-[5px] rounded-[2px] bg-primary" />
        <span className="mb-1 h-5 w-[5px] rounded-[2px] bg-primary-hover" />
      </span>
      <span className="font-display text-xl font-bold tracking-tight text-foreground">
        FixMyLine<span className="text-primary">.</span>
      </span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="FixMyLine home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {tabs.map((t) => (
              <NavTab key={t.to} to={t.to} label={t.label} />
            ))}
          </nav>
          <span className="shrink-0 rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs font-medium text-muted-foreground">
            Aether mind <span className="text-primary">·</span> Team #4
          </span>
        </div>
        <nav
          className="no-scrollbar flex gap-1 overflow-x-auto px-4 pb-3 sm:px-6 lg:hidden"
          aria-label="Main"
        >
          {tabs.map((t) => (
            <NavTab key={t.to} to={t.to} label={t.label} />
          ))}
        </nav>
      </header>
      <main key={pathname} className="mx-auto w-full max-w-7xl flex-1 animate-page-in px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        FixMyLine · built by Aether mind (Team #4) · demo uses sample subscriber data
      </footer>
    </div>
  );
}

function NavTab({ to, label }: { to: (typeof tabs)[number]["to"]; label: string }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: true }}
      className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
      activeProps={{ className: "bg-primary text-primary-foreground shadow-glow" }}
      inactiveProps={{ className: "text-muted-foreground hover:bg-secondary hover:text-foreground" }}
    >
      {label}
    </Link>
  );
}
