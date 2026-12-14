"use client";
import { useSyncExternalStore } from "react";
import {
  getHistorySnapshot,
  serverHistorySnapshot,
  subscribeHistory,
} from "@/lib/history/local";
export function useLocalHistory() {
  return useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    () => serverHistorySnapshot,
  );
}
