"use client";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Activity, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/shared";
import { useApp } from "@/components/providers";
function AuthForm() {
  const search = useSearchParams();
  const { user } = useApp();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(
    search.has("error")
      ? "This sign-in link has expired or is invalid. Request a new one."
      : "",
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createClient();
    if (!client) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error } = await client.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          shouldCreateUser: true,
        },
      });
      if (error) throw error;
      setMessage(
        "Check your inbox for a secure sign-in link. Open it in this browser to finish signing in.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel auth-card">
      <div className="auth-logo">
        <Activity size={38} />
      </div>
      <h1>A better connection starts here.</h1>
      <p>
        Save your tests, discover trends, and keep your network insights
        together.
      </p>
      {user ? (
        <div className="section-gap">
          <Notice>You’re signed in as {user.email}.</Notice>
          <Button asChild>
            <Link href="/dashboard">Open your dashboard</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!isSupabaseConfigured}
            />
          </div>
          <Button type="submit" disabled={busy || !isSupabaseConfigured}>
            <Mail />
            {busy ? "Sending your link…" : "Send me a sign-in link"}
          </Button>
          <p className="footnote">
            New here? Your account is created automatically. No password to
            remember.
          </p>
        </form>
      )}
      {!isSupabaseConfigured && (
        <Notice>
          Authentication needs Supabase setup. Add NEXT_PUBLIC_SUPABASE_URL and
          NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local and run the
          included migration.
        </Notice>
      )}
      {message && <Notice>{message}</Notice>}
      {error && <Notice error>{error}</Notice>}
      <p className="footnote">
        <ShieldCheck size={12} style={{ display: "inline", marginRight: 5 }} />
        Your private results are visible only to you.
      </p>
    </section>
  );
}
export default function Auth() {
  return (
    <Suspense fallback={<div className="skeleton" />}>
      <AuthForm />
    </Suspense>
  );
}
