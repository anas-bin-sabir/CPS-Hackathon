import type { ReactNode } from "react";
import { PageTransition } from "@/components/shared/page-transition";

export default function Template({ children }: { children: ReactNode }) {
  return <PageTransition className="gap-6">{children}</PageTransition>;
}
