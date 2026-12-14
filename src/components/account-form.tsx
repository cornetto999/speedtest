"use client";
import { useEffect, useState } from "react";
import { LogOut, Save, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { useApp } from "./providers";
import { api } from "@/lib/utils";
import type { Profile, UserSettings } from "@/types/database";
import type { TestServer } from "@/types/speed-test";
import { Button } from "./ui/button";
import { PageHeading, Notice, AuthRequired } from "./ui/shared";
import { LocalHistorySettings } from "./local-history-settings";
import { NetworkPanel } from "./network-info";
export function AccountForm({
  profileOnly = false,
}: {
  profileOnly?: boolean;
}) {
  const { user, authLoading, theme, setTheme } = useApp();
  const router = useRouter();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [servers, setServers] = useState<TestServer[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user)
      api<{ profile: Profile; settings: UserSettings; servers: TestServer[] }>(
        "/api/account",
      )
        .then((data) => {
          setSettings(data.settings);
          setProfile(data.profile);
          setServers(data.servers);
        })
        .catch((e) => setError(e.message));
  }, [user]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/api/account${profileOnly ? "?type=profile" : ""}`, {
        method: "PATCH",
        body: JSON.stringify(
          profileOnly ? { display_name: profile?.display_name } : settings,
        ),
      });
      if (settings && !profileOnly) setTheme(settings.preferred_theme);
      setMessage(
        profileOnly
          ? "Profile updated."
          : "Your preferences have been saved. Turning off community sharing excludes your previous contributions from future aggregate queries.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    setBusy(true);
    const client = createClient();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.push("/");
    router.refresh();
  };
  const update = <K extends keyof UserSettings>(
    key: K,
    value: UserSettings[K],
  ) => setSettings((s) => (s ? { ...s, [key]: value } : s));
  if (authLoading) return <div className="skeleton" />;
  return (
    <>
      <PageHeading
        eyebrow={profileOnly ? "YOUR ACCOUNT" : "MAKE IT YOURS"}
        title={
          profileOnly
            ? "Your SignalPulse profile."
            : "Your preferences. Your privacy."
        }
        description={
          profileOnly
            ? "A personal space for understanding your connection."
            : "Take control of what you save, share, and see."
        }
      />
      {!profileOnly && <LocalHistorySettings />}
      {!user ? (
        <>
          <section className="panel form-panel">
            <div className="form-row">
              <div>
                <h3>Appearance</h3>
                <p>Choose a theme for this browser.</p>
              </div>
              <select
                aria-label="Appearance"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
                <option value="system">System</option>
              </select>
            </div>
            <div className="consent-detail">
              <ShieldCheck className="text-cyan" size={20} />
              <p>
                Tests can be saved in this browser without signing in. Community
                contributions and cloud history require an account.
              </p>
            </div>
          </section>
          <AuthRequired configured={isSupabaseConfigured} />
        </>
      ) : (
        <>
          {error && <Notice error>{error}</Notice>}
          {message && <Notice>{message}</Notice>}
          {!settings || !profile ? (
            <div className="skeleton" />
          ) : (
            <form className="panel form-panel" onSubmit={save}>
              {profileOnly ? (
                <>
                  <h2>Profile details</h2>
                  <div className="form-field">
                    <label htmlFor="display-name">Display name</label>
                    <input
                      id="display-name"
                      required
                      maxLength={60}
                      value={profile.display_name ?? ""}
                      onChange={(e) =>
                        setProfile({ ...profile, display_name: e.target.value })
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label>Email</label>
                    <input
                      aria-label="Account email"
                      readOnly
                      value={user.email ?? ""}
                    />
                    <small>Used for secure, passwordless sign-in.</small>
                  </div>
                  <p style={{ fontSize: 12 }}>
                    Member since{" "}
                    {new Date(profile.created_at).toLocaleDateString()}
                  </p>
                </>
              ) : (
                <>
                  <h2>General preferences</h2>
                  <div className="form-row">
                    <div>
                      <h3>Appearance</h3>
                      <p>Choose the look that feels right.</p>
                    </div>
                    <select
                      aria-label="Preferred theme"
                      value={settings.preferred_theme}
                      onChange={(e) =>
                        update(
                          "preferred_theme",
                          e.target.value as UserSettings["preferred_theme"],
                        )
                      }
                    >
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                      <option value="system">System</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="default-server">
                      Default testing server
                    </label>
                    <select
                      id="default-server"
                      value={settings.default_test_server ?? ""}
                      onChange={(e) =>
                        update("default_test_server", e.target.value || null)
                      }
                    >
                      <option value="">Automatic · Cloudflare Edge</option>
                      {servers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-row">
                    <div>
                      <h3>Save cloud history</h3>
                      <p>
                        Store future completed tests in your account. Existing
                        results can be deleted from Test History.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="Save cloud history"
                      checked={settings.save_history}
                      onChange={(e) => update("save_history", e.target.checked)}
                    />
                  </div>
                  <div className="form-row">
                    <div>
                      <h3>Contribute to community statistics</h3>
                      <p>
                        Optional. Include future saved results in aggregate
                        statistics. No name, email, IP address, or individual
                        results are published.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="Contribute anonymous results"
                      checked={settings.share_anonymous_results}
                      onChange={(e) =>
                        update("share_anonymous_results", e.target.checked)
                      }
                    />
                  </div>
                  {settings.share_anonymous_results && (
                    <>
                      <div className="consent-detail">
                        You choose these broad labels; they are self-reported
                        and unverified. Groups need at least 10 tests from 5
                        participants. Only completed weeks are published.
                        Disabling sharing also removes past results from future
                        aggregate queries (cached responses may persist for up
                        to 15 minutes).
                      </div>
                      {(
                        ["isp_label", "region_label", "city_label"] as const
                      ).map((key, i) => (
                        <div className="form-field" key={key}>
                          <label htmlFor={key}>
                            {["Internet provider", "Region / state", "City"][i]}
                          </label>
                          <input
                            id={key}
                            maxLength={60}
                            required
                            value={settings[key] ?? ""}
                            onChange={(e) => update(key, e.target.value)}
                          />
                        </div>
                      ))}
                      <div className="form-field">
                        <label htmlFor="connection-label">
                          Connection type (self-reported)
                        </label>
                        <select
                          id="connection-label"
                          required
                          value={settings.connection_label ?? ""}
                          onChange={(e) =>
                            update("connection_label", e.target.value || null)
                          }
                        >
                          <option value="">Choose connection type</option>
                          {["Wi-Fi", "Ethernet", "Cellular", "Other"].map(
                            (v) => (
                              <option key={v}>{v}</option>
                            ),
                          )}
                        </select>
                      </div>
                    </>
                  )}
                </>
              )}
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  marginTop: 26,
                  flexWrap: "wrap",
                }}
              >
                <Button type="submit" disabled={busy}>
                  <Save />
                  {busy ? "Saving…" : "Save changes"}
                </Button>
                {profileOnly && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={signOut}
                    disabled={busy}
                  >
                    <LogOut />
                    Sign out
                  </Button>
                )}
              </div>
            </form>
          )}
        </>
      )}
      <div className="section-gap">
        <NetworkPanel expanded />
      </div>
    </>
  );
}
