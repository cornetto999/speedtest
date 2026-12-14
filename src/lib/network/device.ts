import type { NetworkInfo } from "@/types/network";

type DeviceInfo = Pick<NetworkInfo, "device" | "deviceType" | "os" | "browser">;

/** Device families only: a user agent cannot reliably identify hardware models. */
export function detectDevice(
  userAgent: string,
  maxTouchPoints = 0,
): DeviceInfo {
  let device = "This device";
  let deviceType: DeviceInfo["deviceType"] = "unknown";
  let os: string | null = null;
  if (
    /iPad/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  ) {
    device = "iPad";
    deviceType = "tablet";
    os = "iPadOS";
  } else if (/iPhone|iPod/.test(userAgent)) {
    device = /iPod/.test(userAgent) ? "iPod" : "iPhone";
    deviceType = "phone";
    os = "iOS";
  } else if (/Android/.test(userAgent)) {
    deviceType = /Mobile/.test(userAgent) ? "phone" : "tablet";
    device = deviceType === "phone" ? "Android phone" : "Android tablet";
    os = "Android";
  } else if (/CrOS/.test(userAgent)) {
    device = "Chromebook";
    deviceType = "desktop";
    os = "ChromeOS";
  } else if (/Macintosh|Mac OS X/.test(userAgent)) {
    device = "Mac";
    deviceType = "desktop";
    os = "macOS";
  } else if (/Windows/.test(userAgent)) {
    device = "Windows PC";
    deviceType = "desktop";
    os = "Windows";
  } else if (/Linux|X11/.test(userAgent)) {
    device = "Linux computer";
    deviceType = "desktop";
    os = "Linux";
  }
  const browser = /Edg(?:e|A|iOS)?\//.test(userAgent)
    ? "Edge"
    : /(?:Firefox|FxiOS)\//.test(userAgent)
      ? "Firefox"
      : /SamsungBrowser\//.test(userAgent)
        ? "Samsung Internet"
        : /(?:OPR|OPiOS)\//.test(userAgent)
          ? "Opera"
          : /(?:Chrome|CriOS)\//.test(userAgent)
            ? "Chrome"
            : /Safari\//.test(userAgent)
              ? "Safari"
              : null;
  return { device, deviceType, os, browser };
}
