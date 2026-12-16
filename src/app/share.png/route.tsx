import { ImageResponse } from "next/og";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        background: "#090f1b",
        color: "#eef4fb",
        padding: "0 84px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          fontSize: 46,
          letterSpacing: -2,
        }}
      >
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          style={{ marginRight: 18 }}
        >
          <rect width="64" height="64" rx="17" fill="#42d8d3" />
          <path
            d="M11 33h11l7-18 9 35 7-17h8"
            stroke="#102b31"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        Signal<span style={{ color: "#42d8d3" }}>Pulse</span>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 86,
          letterSpacing: -4,
          marginTop: 42,
        }}
      >
        Free internet speed test
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 36,
          color: "#a6b6cb",
          marginTop: 18,
        }}
      >
        <span style={{ color: "#42d8d3" }}>Download</span>
        <span style={{ color: "#a799f7", margin: "0 48px" }}>Upload</span>
        <span>Ping</span>
        <span style={{ marginLeft: 48 }}>Jitter</span>
      </div>
      <svg
        width="1030"
        height="86"
        viewBox="0 0 1030 86"
        style={{ marginTop: 50 }}
      >
        <path
          d="M0 45H180L198 31 224 58 248 45H384L408 26 432 65 466 6 496 80 528 33 555 45H702L724 28 756 60 778 45H1030"
          stroke="#42d8d3"
          fill="none"
          strokeWidth="6"
          strokeLinejoin="round"
        />
      </svg>
    </div>,
    { width: 1200, height: 630 },
  );
}
