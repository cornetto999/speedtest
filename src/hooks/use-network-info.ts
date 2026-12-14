"use client";
import { useEffect, useState } from "react";
import type { NetworkInfo } from "@/types/network";
import { detectDevice } from "@/lib/network/device";
interface Connection extends EventTarget {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
}
export function useNetworkInfo() {
  const [info, setInfo] = useState<NetworkInfo | null>(null);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: Connection })
      .connection;
    const update = () => {
      setInfo({
        ...detectDevice(navigator.userAgent, navigator.maxTouchPoints),
        online: navigator.onLine,
        effectiveType: connection?.effectiveType ?? null,
        downlink: connection?.downlink ?? null,
        rtt: connection?.rtt ?? null,
        saveData: connection?.saveData ?? null,
      });
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    connection?.addEventListener("change", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      connection?.removeEventListener("change", update);
    };
  }, []);
  return info;
}
