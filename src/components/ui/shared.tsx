import { Activity, CircleAlert, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Button } from "./button";
export function PageHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Activity size={25} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div
      className={`notice ${error ? "notice-error" : ""}`}
      role={error ? "alert" : "status"}
    >
      <CircleAlert size={17} />
      <div>{children}</div>
    </div>
  );
}
export function AuthRequired({ configured }: { configured: boolean }) {
  return (
    <div className="panel auth-required">
      <LockKeyhole size={30} className="text-cyan" />
      <h2>
        {configured
          ? "Your connection, your history."
          : "Connect your SignalPulse account"}
      </h2>
      <p>
        {configured
          ? "Sign in to keep your measurements private, see trends, and compare your connections over time."
          : "Account features need a Supabase connection. Add the project URL and publishable key to .env.local, then apply the included database migration."}
      </p>
      <Button asChild>
        <Link href={configured ? "/auth" : "/"}>
          {configured ? "Sign in with email" : "Run a speed test"}
        </Link>
      </Button>
    </div>
  );
}
