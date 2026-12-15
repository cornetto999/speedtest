"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MotionConfig } from "framer-motion";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { useNetworkInfo } from "@/hooks/use-network-info";
import { useSpeedTest } from "@/hooks/use-speed-test";
import { CLOUDFLARE_SERVER } from "@/lib/speed-test/servers";
import { useLocalHistory } from "@/hooks/use-local-history";
import { saveLocalResult } from "@/lib/history/local";
import { api } from "@/lib/utils";
import type { TestResult, TestServer } from "@/types/speed-test";
import type { UserSettings } from "@/types/database";
function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("signalpulse-theme", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("signalpulse-theme", callback);
  };
}
function getTheme() {
  try {
    return localStorage.getItem("signalpulse-theme") ?? "dark";
  } catch {
    return "dark";
  }
}
function useAppState() {
  const network = useNetworkInfo();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [server, setServer] = useState<TestServer>(CLOUDFLARE_SERVER);
  const [servers, setServers] = useState<TestServer[]>([CLOUDFLARE_SERVER]);
  const [serversLoading, setServersLoading] = useState(true);
  const [serversError, setServersError] = useState<string | null>(null);
  const [serverRequest, setServerRequest] = useState(0);
  function retryServers() {
    setServersLoading(true);
    setServersError(null);
    setServerRequest((count) => count + 1);
  }
  const manualServerSelection = useRef(false);
  const localHistory = useLocalHistory();
  const recentResults = localHistory.history.results;
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "dark");
  const setTheme = useCallback((value: string) => {
    try {
      localStorage.setItem("signalpulse-theme", value);
    } catch {
      /* Storage may be disabled. */
    }
    window.dispatchEvent(new Event("signalpulse-theme"));
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<{ servers: TestServer[] }>("/api/servers", {
      signal: controller.signal,
    })
      .then(({ servers: available }) => {
        if (controller.signal.aborted) return;
        setServersError(null);
        const active = available.filter((s) => s.is_active);
        setServers(active);
        setServer(
          (current) =>
            active.find((s) => s.id === current.id) ?? active[0] ?? current,
        );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setServersError(
            "Could not load additional servers. Cloudflare Edge is still available.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setServersLoading(false);
      });
    return () => controller.abort();
  }, [serverRequest]);
  useEffect(() => {
    const client = createClient();
    if (!client) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    client.auth
      .getUser()
      .then(({ data }) => {
        setUser(data.user);
        setAuthLoading(false);
      })
      .catch(() => setAuthLoading(false));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) return;
    api<{ settings: UserSettings; servers: TestServer[] }>("/api/account")
      .then(({ settings, servers }) => {
        if (settings) {
          setTheme(settings.preferred_theme);
          const preferred = servers.find(
            (s) => s.id === settings.default_test_server,
          );
          if (preferred && !manualServerSelection.current) setServer(preferred);
        }
      })
      .catch(() => {});
  }, [user, setTheme]);
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: light)");
    const update = () => {
      document.documentElement.classList.toggle(
        "light",
        theme === "light" || (theme === "system" && query.matches),
      );
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [theme]);
  const onComplete = useCallback(
    (result: TestResult) => {
      let localMessage: string;
      try {
        localMessage = saveLocalResult(result)
          ? "Result saved in this browser."
          : "Browser history saving is turned off in Settings.";
      } catch (e) {
        localMessage = `Result measured, but not saved locally: ${(e as Error).message}`;
      }
      setSaveStatus(localMessage);
      if (!user) return;
      api<{ saved: boolean; id?: string }>("/api/results", {
        method: "POST",
        body: JSON.stringify(result),
      })
        .then(({ saved }) =>
          setSaveStatus(
            saved
              ? `${localMessage} Also saved to your cloud history.`
              : `${localMessage} Cloud history saving is turned off.`,
          ),
        )
        .catch((e) =>
          setSaveStatus(`${localMessage} Cloud save failed: ${e.message}`),
        );
    },
    [user],
  );
  const test = useSpeedTest(server, network, onComplete);
  const selectServer = (value: TestServer) => {
    const available = servers.find((s) => s.id === value.id && s.is_active);
    if (!test.running && available) {
      manualServerSelection.current = true;
      setServer(available);
    }
  };
  return {
    network,
    user,
    authLoading,
    server,
    servers,
    serversLoading,
    serversError,
    retryServers,
    selectServer,
    recentResults,
    saveStatus,
    test,
    theme,
    setTheme,
  };
}
type AppState = ReturnType<typeof useAppState>;
const Context = createContext<AppState | null>(null);
export function Providers({ children }: { children: React.ReactNode }) {
  const value = useAppState();
  return (
    <MotionConfig reducedMotion="user">
      <Context.Provider value={value}>{children}</Context.Provider>
    </MotionConfig>
  );
}
export function useApp() {
  const app = useContext(Context);
  if (!app) throw new Error("Missing application provider");
  return app;
}
