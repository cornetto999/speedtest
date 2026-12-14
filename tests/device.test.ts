import { describe, expect, it } from "vitest";
import { detectDevice } from "@/lib/network/device";

describe("browser-reported device families", () => {
  it("shows a Mac without guessing its hardware model", () => {
    expect(
      detectDevice(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36",
      ),
    ).toEqual({
      device: "Mac",
      deviceType: "desktop",
      os: "macOS",
      browser: "Chrome",
    });
  });
  it("recognizes iPadOS using a desktop user agent", () => {
    expect(
      detectDevice(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/17.0 Safari/605.1.15",
        5,
      ),
    ).toMatchObject({
      device: "iPad",
      deviceType: "tablet",
      os: "iPadOS",
      browser: "Safari",
    });
  });
  it.each([
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/130.0 Mobile Safari/604.1",
      "iPhone",
      "phone",
      "Chrome",
    ],
    [
      "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) FxiOS/130.0 Mobile Safari/605.1.15",
      "iPad",
      "tablet",
      "Firefox",
    ],
    [
      "Mozilla/5.0 (Linux; Android 14; K) Chrome/130.0 Mobile Safari/537.36 SamsungBrowser/26.0",
      "Android phone",
      "phone",
      "Samsung Internet",
    ],
    [
      "Mozilla/5.0 (Linux; Android 14; K) Chrome/130.0 Safari/537.36",
      "Android tablet",
      "tablet",
      "Chrome",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36 Edg/130.0",
      "Windows PC",
      "desktop",
      "Edge",
    ],
    [
      "Mozilla/5.0 (X11; CrOS x86_64 16002.0.0) Chrome/130.0 Safari/537.36",
      "Chromebook",
      "desktop",
      "Chrome",
    ],
  ])(
    "identifies the device and browser from %s",
    (ua, device, deviceType, browser) => {
      expect(detectDevice(ua)).toMatchObject({ device, deviceType, browser });
    },
  );
  it("keeps unknown devices and browsers unknown", () => {
    expect(detectDevice("")).toEqual({
      device: "This device",
      deviceType: "unknown",
      os: null,
      browser: null,
    });
  });
});
