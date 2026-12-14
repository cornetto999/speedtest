"use client";
import { useEffect, useRef } from "react";
import {
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { formatMetric } from "@/lib/utils";
/** Animates the text node without re-rendering charts on every animation frame. */
export function AnimatedNumber({ value }: { value?: number | null }) {
  const node = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const spring = useSpring(value ?? 0, { stiffness: 130, damping: 26 });
  useMotionValueEvent(spring, "change", (current) => {
    if (node.current && value != null && !reduce)
      node.current.textContent = formatMetric(current);
  });
  useEffect(() => {
    if (value == null || reduce) {
      if (node.current) node.current.textContent = formatMetric(value);
      spring.jump(value ?? 0);
    } else spring.set(value);
  }, [value, reduce, spring]);
  return <strong ref={node}>{formatMetric(value)}</strong>;
}
