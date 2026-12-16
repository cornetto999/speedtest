import { pageMetadata } from "@/lib/seo";
import { StructuredData } from "@/components/seo/structured-data";
import { PageHeading } from "@/components/ui/shared";
export const metadata = pageMetadata("/methodology");
export default function Methodology() {
  return (
    <>
      <StructuredData path="/methodology" />
      <PageHeading
        eyebrow="TRANSPARENT BY DESIGN"
        title="How we measure internet speed"
        description="Real measurements, documented assumptions, and clear limits."
      />
      <div className="stack">
        <section className="panel methodology">
          <h2>Speed & latency</h2>
          <p>
            SignalPulse uses the official Cloudflare Speedtest engine. Bandwidth
            is the engine’s 90th-percentile estimate from real payloads and
            Resource Timing, converted from bits per second to decimal Mbps (÷
            1,000,000). A sequential ramp from 100 KB to 25 MB is used in each
            direction, with a maximum payload budget of about 170 MB. HTTP
            headers and latency probes add overhead. This bounded profile may
            underestimate very fast or high-latency connections; it is not a
            certified line-rate test.
          </p>
          <p>
            Idle ping is the arithmetic mean of 20 unloaded HTTP latency
            samples. Jitter is the mean absolute difference between consecutive
            idle samples. Loaded latency is the larger of the engine’s median
            download-loaded and upload-loaded latency values, when available.
            Tests stop on engine errors or timeout and are cancelled if the tab
            is hidden. Packet loss is not measured because no TURN
            infrastructure is configured.
          </p>
        </section>
        <section className="panel methodology">
          <h2>Health score thresholds</h2>
          <p>
            The score is a transparent product heuristic, not an industry
            certification. Higher bandwidth earns 15 / 40 / 65 / 85 / 100 points
            across these ascending thresholds. Lower latency earns 100 / 85 / 65
            / 40 / 15 points across these upper bounds.
          </p>
          <div className="table-wrap section-gap">
            <table>
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Thresholds</th>
                  <th>Health weight</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Download</td>
                  <td>5 / 15 / 25 / 100 Mbps</td>
                  <td>20%</td>
                </tr>
                <tr>
                  <td>Upload</td>
                  <td>1 / 3 / 10 / 25 Mbps</td>
                  <td>15%</td>
                </tr>
                <tr>
                  <td>Idle latency</td>
                  <td>20 / 50 / 100 / 200 ms</td>
                  <td>25%</td>
                </tr>
                <tr>
                  <td>Jitter</td>
                  <td>5 / 15 / 30 / 60 ms</td>
                  <td>20%</td>
                </tr>
                <tr>
                  <td>Loaded latency increase</td>
                  <td>10 / 30 / 75 / 150 ms</td>
                  <td>10%</td>
                </tr>
                <tr>
                  <td>Packet loss (when configured)</td>
                  <td>0 / 0.5 / 1 / 3 percent</td>
                  <td>10%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Missing metrics are excluded and the remaining weights are
            normalized. Fewer than 10 idle samples caps every score at 75.
            Ratings are Excellent (85–100), Good (65–84), Fair (40–64), and Poor
            (0–39). Unknown packet loss is never treated as zero loss.
          </p>
          <p>
            Gaming weights ping 40, jitter 30, load 15 and loss 15. Video calls
            use upload 30, download 10, ping 25, jitter 20, load 10 and loss 5.
            Streaming uses download 75, jitter 15 and loss 10. Browsing uses
            download 30, ping 50, jitter 20. These are snapshot estimates.
            Sustained stability requires a separate monitor session.
          </p>
          <p>
            Voice calls use ping 30, jitter 30, load 15, loss 15 and two-way
            bandwidth 10. We score the slower of upload and download at 0.064 /
            0.1 / 0.2 / 0.5 Mbps and cap the rating at that bandwidth tier. This
            is a connection estimate. No voice call is placed.
          </p>
        </section>
        <section className="panel methodology">
          <h2>Stability monitoring</h2>
          <p>
            The monitor times one uncached, zero-byte HTTP response per second,
            with a four-second request timeout. Browser scheduling, connection
            establishment, and server work can affect these timings. Jitter
            excludes transitions across failed requests. The consistency score
            multiplies the successful-request fraction by the jitter tier score.
            Fewer than two successful probes scores zero. An interruption is a
            consecutive run of failed or offline probes, not proof of a physical
            disconnection. It is not packet loss or ICMP ping.
          </p>
        </section>
        <section className="panel methodology">
          <h2>Privacy & community</h2>
          <p>
            Completed tests are saved in browser local storage by default,
            including for guests. Browser history stays on this device and site
            address; anyone using the browser profile can access it. Settings
            lets you disable saving or clear these records. Signed-in users may
            also save private history protected by PostgreSQL Row Level
            Security. Community contribution defaults off. When enabled, results
            and user-supplied broad provider/location labels contribute only to
            fixed weekly groups with 10 or more tests from 5 or more people.
            Public statistics never expose private rows or user IDs. Turning
            sharing off excludes prior contributions from future queries; cached
            aggregates can persist for up to 15 minutes. Browser measurements
            and labels are unverified.
          </p>
          <p>
            Measurement requests go directly to the selected network, which
            necessarily receives normal network request information including
            the public source IP. Optional Cloudflare result logging is
            disabled. SignalPulse does not request Wi-Fi RSSI or cellular signal
            strength. The browser’s effective network type is an estimate, not a
            radio technology measurement.
          </p>
          <p>
            Choose a city or enable device location to sort ISP destinations.
            SignalPulse keeps your city or location preference in this browser.
            Device coordinates stay in memory and are never sent to SignalPulse.
            Distances use published coordinates or approximate city centers from{" "}
            <a className="text-cyan" href="https://www.geonames.org/">
              GeoNames
            </a>{" "}
            (
            <a
              className="text-cyan"
              href="https://creativecommons.org/licenses/by/4.0/"
            >
              CC BY 4.0
            </a>
            ) and{" "}
            <a className="text-cyan" href="https://www.philatlas.com/">
              PhilAtlas
            </a>
            . Physical proximity alone cannot predict latency.
          </p>
        </section>
      </div>
    </>
  );
}
