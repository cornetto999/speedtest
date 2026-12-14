"use client";
import dynamic from "next/dynamic";
export const LazyChart = dynamic(() => import("./performance-chart"), {
  ssr: false,
  loading: () => (
    <div className="chart-empty">
      <p>Loading chart…</p>
    </div>
  ),
});
