export interface NetworkInfo {
  online: boolean;
  effectiveType: string | null;
  downlink: number | null;
  rtt: number | null;
  saveData: boolean | null;
  browser: string | null;
  os: string | null;
  device: string;
  deviceType: "desktop" | "phone" | "tablet" | "unknown";
}
export interface NativeNetworkAdapter {
  source: "android-native";
  getSignal(): Promise<{
    wifiRssiDbm: number | null;
    cellularDbm: number | null;
    measuredAt: string;
  }>;
}
