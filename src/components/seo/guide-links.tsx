import Link from "next/link";
import {
  ArrowDownUp,
  ArrowUpRight,
  Globe2,
  RadioTower,
  Smartphone,
  Timer,
  Wifi,
} from "lucide-react";
import { guides, type Guide } from "@/lib/test-guides";
import styles from "./guides.module.css";

const icons = {
  speedtest: ArrowDownUp,
  "wifi-speed-test": Wifi,
  "internet-speed-test-philippines": Globe2,
  "ping-test": Timer,
  "globe-speed-test": RadioTower,
  "smart-speed-test": Smartphone,
};

export function GuideLinks({ current }: { current?: Guide["slug"] }) {
  return (
    <nav
      id="test-guides"
      className={styles.links}
      aria-labelledby="guide-title"
    >
      <h2 id="guide-title">
        {current
          ? "More connection tests"
          : "Speed tests and troubleshooting guides"}
      </h2>
      <ul>
        {guides
          .filter((g) => g.slug !== current)
          .map(({ slug, name }) => {
            const Icon = icons[slug];
            return (
              <li key={slug}>
                <Link href={`/${slug}`} prefetch={false}>
                  <Icon size={19} aria-hidden />
                  {name}
                  <ArrowUpRight size={15} aria-hidden />
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
