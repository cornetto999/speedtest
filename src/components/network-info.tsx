"use client";
import { Globe2 } from "lucide-react";
import { useApp } from "./providers";
export function NetworkPanel({ expanded = false }: { expanded?: boolean }) {
  const { network, server, test } = useApp();
  const unsupported = "Not supported by this browser.";
  const rows = [
    [
      "Connection",
      network ? (network.online ? "Online" : "Offline") : "Checking…",
    ],
    ["Test network", server.name],
    ["Device", network?.device ?? "Detecting…"],
    [
      "Effective type",
      network?.effectiveType
        ? `${network.effectiveType} (estimate)`
        : unsupported,
    ],
    ["Browser", network?.browser ?? unsupported],
  ];
  if (expanded)
    rows.push(
      [
        "Estimated downlink",
        network?.downlink == null ? unsupported : `${network.downlink} Mbps`,
      ],
      [
        "Estimated RTT",
        network?.rtt == null ? unsupported : `${network.rtt} ms`,
      ],
      [
        "Save data",
        network?.saveData == null
          ? unsupported
          : network.saveData
            ? "Enabled"
            : "Disabled",
      ],
      ["Operating system", network?.os ?? unsupported],
      ["Wi-Fi / cellular signal", unsupported],
      [
        "Last measurement",
        test.result
          ? new Date(test.result.created_at).toLocaleString()
          : "No test yet",
      ],
    );
  return (
    <section className="panel network-panel">
      <div className="panel-head">
        <h2>Connection details</h2>
        <Globe2 size={16} className="text-muted" />
      </div>
      <dl className="network-list">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd title={v}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="network-note">
        Browser estimates are separate from measured results. Optional location
        sorting keeps your coordinates on this device.
      </p>
    </section>
  );
}
