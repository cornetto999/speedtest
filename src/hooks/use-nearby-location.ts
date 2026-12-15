"use client";

import { useEffect, useRef, useState } from "react";
import type { Origin } from "@/lib/directory/proximity";

const preferenceKey = "signalpulse-isp-location-v1";
export const deviceLocation = "@device";

function remember(choice: string) {
  try {
    if (choice) localStorage.setItem(preferenceKey, choice);
    else localStorage.removeItem(preferenceKey);
  } catch {
    // Location sorting is still available with browser storage disabled.
  }
}

export function useNearbyLocation() {
  const [origin, setOrigin] = useState<Origin>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<symbol | null>(null);

  function chooseCity(city: string) {
    request.current = null;
    setLocating(false);
    setError("");
    setOrigin(city || null);
    remember(city);
  }

  function locate() {
    const id = Symbol();
    request.current = id;
    setError("");
    setLocating(true);
    function failed(denied = false) {
      if (request.current !== id) return;
      setLocating(false);
      setError(
        denied
          ? "Location blocked. Choose a city instead."
          : "Location unavailable. Choose a city instead.",
      );
    }
    try {
      if (!navigator.geolocation) return failed();
      navigator.geolocation.getCurrentPosition(
        ({ coords: { latitude, longitude } }) => {
          if (request.current !== id) return;
          setOrigin({ latitude, longitude });
          setLocating(false);
          remember(deviceLocation);
        },
        (reason) => failed(reason.code === 1),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    } catch {
      failed();
    }
  }

  useEffect(() => {
    const id = Symbol();
    request.current = id;
    async function restore() {
      try {
        const saved = localStorage.getItem(preferenceKey);
        if (saved === deviceLocation) {
          const permission = await navigator.permissions?.query({
            name: "geolocation",
          });
          if (permission?.state === "granted" && id === request.current)
            locate();
        } else if (saved && id === request.current) {
          setOrigin(saved);
        }
      } catch {
        // No stored preference or permission information. Wait for a user choice.
      }
    }
    void restore();
    return () => {
      request.current = null;
    };
  }, []);

  return { origin, locating, error, locate, chooseCity };
}
