"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Gauge,
  LayoutDashboard,
  ChartNoAxesCombined,
  History,
  Sparkles,
  Globe2,
  BarChart3,
  Trophy,
  UserRound,
  Settings2,
  Moon,
  Sun,
  Menu,
  X,
  ChevronRight,
  ShieldCheck,
  CircleHelp,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { Button } from "@/components/ui/button";
const groups = [
  {
    label: "WORKSPACE",
    links: [
      { href: "/", label: "Speed Test", icon: Gauge },
      { href: "/dashboard", label: "Network Dashboard", icon: LayoutDashboard },
      {
        href: "/stability",
        label: "Network Stability",
        icon: ChartNoAxesCombined,
      },
      { href: "/history", label: "Test History", icon: History },
      { href: "/intelligence", label: "Network Intelligence", icon: Sparkles },
    ],
  },
  {
    label: "EXPLORE",
    links: [
      { href: "/servers", label: "Philippine Servers", icon: Globe2 },
      {
        href: "/compare",
        label: "Compare Networks",
        icon: ChartNoAxesCombined,
      },
      { href: "/isp-statistics", label: "ISP Statistics", icon: BarChart3 },
      { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { network, user, theme, setTheme } = useApp();
  useEffect(() => {
    if (!open) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        document.querySelector<HTMLButtonElement>(".mobile-menu")?.focus();
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [open]);
  const current =
    groups.flatMap((g) => g.links).find((l) => l.href === path)?.label ??
    (path.startsWith("/history/")
      ? "Test Report"
      : path === "/settings"
        ? "Settings"
        : path === "/profile"
          ? "Your Profile"
          : path === "/auth"
            ? "Sign In"
            : "SignalPulse");
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <button
        className={`mobile-backdrop ${open ? "open" : ""}`}
        aria-label="Close navigation"
        onClick={() => setOpen(false)}
        tabIndex={open ? 0 : -1}
      />
      <aside
        className={`sidebar ${open ? "open" : ""}`}
        aria-label="Main navigation"
      >
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <div className="brand-icon">
            <Activity size={24} strokeWidth={2.3} />
          </div>
          <span>
            Signal<span>Pulse</span>
          </span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="mobile-close"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        >
          <X />
        </Button>
        <nav>
          {groups.map((g) => (
            <div key={g.label}>
              <div className="nav-label">{g.label}</div>
              {g.links.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  prefetch={false}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={`nav-item ${path === href ? "active" : ""}`}
                  aria-current={path === href ? "page" : undefined}
                >
                  <Icon />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className={`nav-item ${path === "/profile" ? "active" : ""}`}
          >
            <UserRound />
            Your Profile
          </Link>
          <Link
            href="/settings"
            onClick={() => setOpen(false)}
            className={`nav-item ${path === "/settings" ? "active" : ""}`}
          >
            <Settings2 />
            Settings
          </Link>
          <div className="sidebar-note">
            <ShieldCheck size={19} className="text-cyan" />
            <strong style={{ display: "block", marginTop: 7, fontSize: 12 }}>
              Your network. Your privacy.
            </strong>
            <p>
              Your results stay yours. Community sharing is always your choice.
            </p>
            <Link href="/settings" onClick={() => setOpen(false)}>
              Manage privacy
            </Link>
          </div>
          <div className="sidebar-footer">
            <Activity size={13} />
            <span>Built for a better connection.</span>
          </div>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="breadcrumb">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu />
            </Button>
            <span>Workspace</span>
            <ChevronRight size={12} />
            <strong>{current}</strong>
          </div>
          <div className="topbar-actions">
            <span className="connection-status">
              <i
                className={`status-dot ${network?.online === false ? "offline" : ""}`}
              />
              {network
                ? network.online
                  ? "You’re online"
                  : "You’re offline"
                : "Checking connection"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={
                theme === "light" ? "Use dark theme" : "Use light theme"
              }
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon /> : <Sun />}
            </Button>
            <Link
              className="avatar"
              href={user ? "/profile" : "/auth"}
              aria-label={user ? "Your profile" : "Sign in"}
            >
              <UserRound size={16} />
            </Link>
          </div>
        </header>
        <main id="main" className="main">
          {children}
          <footer className="app-footer">
            <span>
              <ShieldCheck size={12} />
              Privacy first. Real measurements. Clear insights.
            </span>
            <span>
              <Link href="/methodology">How we measure</Link>
              <span>·</span>
              <Link href="/settings">Privacy & settings</Link>
              <span>·</span>
              <CircleHelp size={12} />
              <Link href="/#test-guides">Test guides</Link>
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
