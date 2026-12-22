"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Fades each page in on route change. Opacity only: a transform on this wrapper would turn it into
 * the containing block for `position: fixed` children such as the pictogram bar. Still when
 * reduced motion is on.
 */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ ease: "easeOut", duration: 0.25 }}
      className={cn("flex w-full flex-1 flex-col", className)}
    >
      {children}
    </motion.div>
  );
}
