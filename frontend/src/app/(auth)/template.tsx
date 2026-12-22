"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Re-mounts on every auth route change, so each page eases in. Still when reduced motion is on. */
export default function AuthTemplate({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ ease: "easeInOut", duration: 0.35 }}
      className="flex w-full flex-1 flex-col"
    >
      {children}
    </motion.div>
  );
}
