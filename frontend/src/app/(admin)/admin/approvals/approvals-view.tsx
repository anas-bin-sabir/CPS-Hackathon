"use client";

import { Check, UserCheck, X } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorState } from "@/components/shared/query-states";
import { ActionCardGridSkeleton } from "@/components/shared/skeletons";
import { patchProfile, useAllProfiles, useOptimisticAdminWrite } from "@/hooks/use-admin-data";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/clinical";
import type { Profile } from "@/types";

export default function AdminApprovalsPage() {
  const profiles = useAllProfiles();
  const [pending, setPending] = useState<{ user: Profile; approve: boolean } | null>(null);
  // The card leaves the list as soon as the admin confirms, and comes back if the API refuses.
  const decide = useOptimisticAdminWrite(
    ({ user, approve }: { user: Profile; approve: boolean }) => api.approveDoctor(user.id, approve),
    ({ user, approve }) => ({
      profiles: patchProfile(
        user.id,
        approve ? { role: "doctor", approved: true, requested_role: null } : { approved: false, requested_role: null },
      ),
    }),
  );

  // Approving or rejecting clears requested_role, so this list only holds open requests.
  const requests = (profiles.data ?? []).filter((p) => p.requested_role === "doctor");

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Doctor <span className="font-bold">approvals</span>
        </h1>
        <p className="text-muted">A doctor account can&apos;t see any patient data until you approve it.</p>
      </section>

      {profiles.isLoading ? (
        <ActionCardGridSkeleton label="Loading requests…" />
      ) : profiles.isError ? (
        <ErrorState error={profiles.error} onRetry={() => profiles.refetch()} />
      ) : !requests.length ? (
        <EmptyState title="No pending requests" icon={<UserCheck size={22} aria-hidden />}>
          New doctor sign-ups appear here.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {requests.map((u) => (
            <li key={u.id} className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm">
              <div className="flex flex-col gap-1">
                <span className="text-lg font-semibold text-ink">{u.display_name}</span>
                <span className="text-sm text-muted">
                  Current role: {u.role} · Joined {formatDateTime(u.created_at)}
                </span>
                {u.suspended ? (
                  <StatusBadge tone="urgent" className="w-fit">
                    Suspended
                  </StatusBadge>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPending({ user: u, approve: true })}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-primary-strong px-5 font-medium text-white transition hover:bg-primary"
                >
                  <Check size={16} aria-hidden /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => setPending({ user: u, approve: false })}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-destructive/10 px-5 font-medium text-destructive transition hover:bg-destructive/20"
                >
                  <X size={16} aria-hidden /> Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pending ? (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={pending.approve ? `Approve ${pending.user.display_name} as a doctor?` : `Reject ${pending.user.display_name}'s request?`}
          description={
            pending.approve
              ? "They get the doctor role and can see shared summaries of patients you assign to them."
              : "The request is removed. They keep their current role and can request again."
          }
          confirmLabel={pending.approve ? "Approve" : "Reject"}
          destructive={!pending.approve}
          successMessage={pending.approve ? `${pending.user.display_name} approved as a doctor` : "Request rejected"}
          onConfirm={() => decide.mutateAsync(pending)}
        />
      ) : null}
    </>
  );
}
