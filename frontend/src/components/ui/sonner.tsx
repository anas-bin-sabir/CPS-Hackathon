"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/** App-wide toasts. Sits above the phone bottom nav and follows the TACIT theme tokens. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      offset={{ bottom: 104 }}
      mobileOffset={{ bottom: 104 }}
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!rounded-3xl !border-line !bg-surface !text-ink !shadow-lg !min-h-14 !p-4 !text-base",
          description: "!text-muted",
          actionButton: "!h-12 !rounded-full !bg-primary-strong !px-5 !text-white",
          closeButton: "!size-8",
        },
      }}
      {...props}
    />
  );
}
