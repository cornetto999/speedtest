"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const preference = "signalpulse-analytics";
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(preference, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(preference, listener);
  };
}
function optedIn() {
  try {
    return localStorage.getItem(preference) === "yes";
  } catch {
    return false;
  }
}
function useConsent() {
  return useSyncExternalStore(subscribe, optedIn, () => false);
}

export function AnalyticsSettings() {
  const enabled = useConsent();
  const [failure, setFailure] = useState(false);
  return (
    <section className="panel form-panel" style={{ marginBottom: 20 }}>
      <h2>Website analytics</h2>
      <div className="form-row">
        <div>
          <h3>Share public page visits with Google Analytics</h3>
          <p>
            Optional for this browser. Google uses cookies to measure visits and
            device information. SignalPulse excludes test results, private pages
            and URL parameters. Turning this off stops future collection.
          </p>
        </div>
        <input
          type="checkbox"
          checked={enabled}
          aria-label="Allow Google Analytics"
          onChange={(event) => {
            try {
              localStorage.setItem(
                preference,
                event.target.checked ? "yes" : "no",
              );
              window.dispatchEvent(new Event(preference));
              setFailure(false);
            } catch {
              setFailure(true);
            }
          }}
        />
      </div>
      {failure && (
        <p role="alert">
          Could not change the analytics preference. Check browser storage
          permissions.
        </p>
      )}
    </section>
  );
}

declare global {
  interface Window {
    dataLayer?: IArguments[];
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}
const gtag: (...args: unknown[]) => void = function () {
  // The Google tag processes Arguments objects in the data layer.
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer.push(arguments);
};

export function Analytics({
  id,
  origin,
  titles,
}: {
  id: string;
  origin: string;
  titles: Record<string, string>;
}) {
  const path = usePathname();
  const consent = useConsent();
  const initialized = useRef(false);
  const last = useRef<string | null>(null);
  const title = Object.hasOwn(titles, path) ? titles[path] : null;
  const allowed = consent && title && window.location.origin === origin;

  useEffect(() => {
    window[`ga-disable-${id}`] = !allowed;
    if (!allowed) {
      last.current = null;
      return;
    }
    if (!initialized.current) {
      gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      gtag("js", new Date());
      gtag("config", id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: origin + path,
        page_referrer: "",
      });
      initialized.current = true;
    }
    if (last.current !== path) {
      gtag("event", "page_view", {
        send_to: id,
        page_title: title,
        page_location: origin + path,
        page_referrer: "",
      });
      last.current = path;
    }
  }, [allowed, id, origin, path, title]);

  return allowed ? (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
      strategy="lazyOnload"
    />
  ) : null;
}
