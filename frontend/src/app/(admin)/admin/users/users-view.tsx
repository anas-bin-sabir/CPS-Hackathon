"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Link2, Loader2, Search, Trash2, Unlink, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState, ErrorState, InlineError } from "@/components/shared/query-states";
import { RowListSkeleton, TableSkeleton } from "@/components/shared/skeletons";
import { SimpleSelect } from "@/components/shared/simple-select";
import { StatusBadge } from "@/components/ui/status-badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  adminKeys,
  patchProfile,
  useAllProfiles,
  useAssignments,
  useOptimisticAdminWrite,
  type Assignment,
} from "@/hooks/use-admin-data";
import { useProfile } from "@/hooks/use-profile";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/clinical";
import { cn } from "@/lib/utils";
import type { Profile, Role } from "@/types";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "patient", label: "Patient" },
  { value: "doctor", label: "Doctor" },
  { value: "admin", label: "Admin" },
];

type Pending =
  | { kind: "role"; user: Profile; role: Role }
  | { kind: "suspend"; user: Profile }
  | { kind: "delete"; user: Profile }
  | { kind: "unassign"; doctor: Profile | undefined; patient: Profile | undefined; doctorId: string; patientId: string };

function StatusBadges({ user }: { user: Profile }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {user.suspended ? (
        <StatusBadge tone="urgent">Suspended</StatusBadge>
      ) : null}
      {user.role === "doctor" && !user.approved ? (
        <StatusBadge tone="warning">Not approved</StatusBadge>
      ) : null}
      {user.requested_role === "doctor" ? (
        <StatusBadge tone="info">Requested doctor</StatusBadge>
      ) : null}
    </span>
  );
}

function UserControls({
  user,
  isSelf,
  onPending,
  onUnsuspend,
}: {
  user: Profile;
  isSelf: boolean;
  onPending: (p: Pending) => void;
  onUnsuspend: (u: Profile) => void;
}) {
  return (
    <>
      <SimpleSelect
        label={`Role for ${user.display_name}`}
        value={user.role}
        options={ROLE_OPTIONS}
        disabled={isSelf}
        onChange={(v) => {
          if (v !== user.role) onPending({ kind: "role", user, role: v as Role });
        }}
      />
      <label className={cn("inline-flex min-h-12 items-center gap-3 px-1 text-sm text-ink", isSelf && "opacity-50")}>
        <Switch
          checked={user.suspended}
          disabled={isSelf}
          onCheckedChange={(checked) => (checked ? onPending({ kind: "suspend", user }) : onUnsuspend(user))}

        />
        Suspended
      </label>
      <button
        type="button"
        disabled={isSelf}
        onClick={() => onPending({ kind: "delete", user })}
        className="inline-flex h-12 items-center gap-2 rounded-full bg-destructive/10 px-4 text-sm font-medium text-destructive transition hover:bg-destructive/20 disabled:opacity-50"
      >
        <Trash2 size={16} aria-hidden /> Delete
      </button>
    </>
  );
}

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const { profile: me } = useProfile();
  const profiles = useAllProfiles();
  const assignments = useAssignments();
  const [q, setQ] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [rowError, setRowError] = useState<unknown>(null);

  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<unknown>(null);

  const byId = useMemo(() => new Map((profiles.data ?? []).map((p) => [p.id, p])), [profiles.data]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const rows = profiles.data ?? [];
    return term ? rows.filter((p) => p.display_name.toLowerCase().includes(term) || p.role.includes(term)) : rows;
  }, [profiles.data, q]);
  const doctors = (profiles.data ?? []).filter((p) => p.role === "doctor");
  const patients = (profiles.data ?? []).filter((p) => p.role === "patient");

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: adminKeys.profiles }),
      qc.invalidateQueries({ queryKey: adminKeys.assignments }),
      qc.invalidateQueries({ queryKey: ["admin", "audit"] }),
    ]);

  // Role, suspend and assignment changes show in the lists at once and roll back if the API refuses.
  const setRole = useOptimisticAdminWrite(
    ({ user, role }: { user: Profile; role: Role }) => api.setRole(user.id, role),
    ({ user, role }) => ({
      // Making someone a doctor also approves them and closes any open request (as the API does).
      profiles: patchProfile(user.id, role === "doctor" ? { role, approved: true, requested_role: null } : { role }),
    }),
  );
  const setSuspended = useOptimisticAdminWrite(
    ({ user, suspended }: { user: Profile; suspended: boolean }) => api.suspend(user.id, suspended),
    ({ user, suspended }) => ({ profiles: patchProfile(user.id, { suspended }) }),
  );
  const assignWrite = useOptimisticAdminWrite(
    (a: Pick<Assignment, "doctor_id" | "patient_id">) => api.assign(a.doctor_id, a.patient_id),
    (a) => ({
      assignments: (list) =>
        list.some((x) => x.doctor_id === a.doctor_id && x.patient_id === a.patient_id)
          ? list
          : [{ ...a, created_at: new Date().toISOString() }, ...list],
    }),
  );
  const unassignWrite = useOptimisticAdminWrite(
    (a: Pick<Assignment, "doctor_id" | "patient_id">) => api.unassign(a.doctor_id, a.patient_id),
    (a) => ({ assignments: (list) => list.filter((x) => !(x.doctor_id === a.doctor_id && x.patient_id === a.patient_id)) }),
  );

  function unsuspend(u: Profile) {
    setRowError(null);
    setSuspended.mutate({ user: u, suspended: false }, { onError: setRowError });
  }

  function assign() {
    if (!doctorId || !patientId) return;
    setAssignError(null);
    const chosen = patientId;
    setPatientId(null);
    // On failure the row disappears again and the patient goes back in the picker.
    assignWrite.mutate(
      { doctor_id: doctorId, patient_id: chosen },
      {
        onError: (e) => {
          setAssignError(e);
          setPatientId(chosen);
        },
      },
    );
  }

  const dialog = (() => {
    if (!pending) return null;
    switch (pending.kind) {
      case "role":
        return {
          title: `Change ${pending.user.display_name}'s role?`,
          description:
            pending.role === "doctor"
              ? "They become an approved doctor and can see shared summaries of patients assigned to them."
              : pending.role === "admin"
                ? "They get full admin access: users, roles, pictograms and the audit log."
                : "They lose any doctor or admin access.",
          confirmLabel: `Make ${pending.role}`,
          destructive: false,
          run: () => setRole.mutateAsync({ user: pending.user, role: pending.role }),
        };
      case "suspend":
        return {
          title: `Suspend ${pending.user.display_name}?`,
          description: "They are signed out of the API and can't use TACIT until you turn this off.",
          confirmLabel: "Suspend",
          destructive: true,
          run: () => setSuspended.mutateAsync({ user: pending.user, suspended: true }),
        };
      case "delete":
        return {
          title: `Delete ${pending.user.display_name}?`,
          description: "This permanently deletes the account, its summaries and its care assignments. It can't be undone.",
          confirmLabel: "Delete user",
          destructive: true,
          // Not optimistic: deleting also removes summaries and assignments on the server.
          run: async () => {
            await api.deleteUser(pending.user.id);
            await refresh();
          },
        };
      case "unassign":
        return {
          title: "Remove this assignment?",
          description: `${pending.doctor?.display_name ?? "The doctor"} will no longer see ${pending.patient?.display_name ?? "this patient"}'s shared summaries.`,
          confirmLabel: "Unassign",
          destructive: true,
          run: () => unassignWrite.mutateAsync({ doctor_id: pending.doctorId, patient_id: pending.patientId }),
        };
    }
  })();

  return (
    <>
      <section className="flex flex-col gap-2">
        <h1 className="text-4xl font-light leading-tight tracking-tight text-ink sm:text-5xl">
          Users and <span className="font-bold">roles</span>
        </h1>
        <p className="text-muted">Change roles, suspend or delete accounts, and decide which doctor sees which patient.</p>
      </section>

      <section aria-labelledby="users-heading" className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="users-heading" className="text-xl font-semibold text-ink">
            Accounts
          </h2>
          <div className="relative w-full sm:w-72">
            <label htmlFor="user-search" className="sr-only">
              Search users by name or role
            </label>
            <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              id="user-search"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or role"
              className="h-12 rounded-full border-line pl-11 text-base"
            />
          </div>
        </div>
        <InlineError error={rowError} />

        {profiles.isLoading ? (
          <TableSkeleton label="Loading users…" columns={["Name", "Status", "Role and access"]} rows={4} controls />
        ) : profiles.isError ? (
          <ErrorState error={profiles.error} onRetry={() => profiles.refetch()} className="shadow-none" />
        ) : !filtered.length ? (
          <EmptyState title={q ? "No matches" : "No users yet"} icon={<Users size={22} aria-hidden />} className="shadow-none" />
        ) : (
          <>
            {/* Phones: cards */}
            <ul className="flex flex-col gap-3 md:hidden">
              {filtered.map((u) => (
                <li key={u.id} className="flex flex-col gap-3 rounded-3xl border border-line p-4">
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold text-ink">
                      {u.display_name} {u.id === me?.id ? <span className="text-sm font-normal text-muted">(you)</span> : null}
                    </span>
                    <span className="text-xs text-muted">Joined {formatDateTime(u.created_at)}</span>
                    <StatusBadges user={u} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <UserControls user={u} isSelf={u.id === me?.id} onPending={setPending} onUnsuspend={unsuspend} />
                  </div>
                </li>
              ))}
            </ul>

            {/* Wider screens: table */}
            <div className="hidden md:block">
              <Table>
                <caption className="sr-only">All accounts</caption>
                <TableHeader>
                  <TableRow className="border-line">
                    <TableHead scope="col" className="text-muted">Name</TableHead>
                    <TableHead scope="col" className="text-muted">Status</TableHead>
                    <TableHead scope="col" className="text-muted">Role and access</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((u) => (
                    <TableRow key={u.id} className="border-line hover:bg-tint/60">
                      <TableHead scope="row" className="h-auto py-3 font-medium text-ink">
                        <span className="flex flex-col">
                          <span>
                            {u.display_name} {u.id === me?.id ? <span className="font-normal text-muted">(you)</span> : null}
                          </span>
                          <span className="text-xs font-normal text-muted">Joined {formatDateTime(u.created_at)}</span>
                        </span>
                      </TableHead>
                      <TableCell>
                        <StatusBadges user={u} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <UserControls user={u} isSelf={u.id === me?.id} onPending={setPending} onUnsuspend={unsuspend} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="assign-heading" className="flex flex-col gap-4 rounded-[2rem] bg-surface p-5 shadow-sm sm:p-6">
        <div>
          <h2 id="assign-heading" className="text-xl font-semibold text-ink">
            Doctor-patient access
          </h2>
          <p className="text-sm text-muted">A doctor only sees shared summaries of patients assigned here.</p>
        </div>

        <div className="flex flex-col gap-3 rounded-3xl bg-tint p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">
              Doctor
            </span>
            <SimpleSelect
              label="Doctor"
              value={doctorId}
              onChange={setDoctorId}
              placeholder={doctors.length ? "Choose a doctor" : "No doctors yet"}
              disabled={!doctors.length}
              options={doctors.map((d) => ({ value: d.id, label: d.display_name + (d.approved ? "" : " (not approved)") }))}
              className="w-full sm:w-64"
            />
          </div>
          <ArrowRight size={18} className="hidden text-muted sm:mb-3 sm:block" aria-hidden />
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">Patient</span>
            <SimpleSelect
              label="Patient"
              value={patientId}
              onChange={setPatientId}
              placeholder={patients.length ? "Choose a patient" : "No patients yet"}
              disabled={!patients.length}
              options={patients.map((p) => ({ value: p.id, label: p.display_name }))}
              className="w-full sm:w-64"
            />
          </div>
          <button
            type="button"
            onClick={assign}
            disabled={!doctorId || !patientId || assignWrite.isPending}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary-strong px-6 font-medium text-white transition hover:bg-primary disabled:opacity-50"
          >
            {assignWrite.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Link2 size={16} aria-hidden />}
            Assign
          </button>
        </div>
        <InlineError error={assignError} />

        {assignments.isLoading ? (
          <RowListSkeleton label="Loading assignments…" />
        ) : assignments.isError ? (
          <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} className="shadow-none" />
        ) : !assignments.data?.length ? (
          <EmptyState title="No assignments yet" className="shadow-none">
            Choose a doctor and a patient above.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-2">
            {assignments.data.map((a) => {
              const doctor = byId.get(a.doctor_id);
              const patient = byId.get(a.patient_id);
              return (
                <li key={`${a.doctor_id}:${a.patient_id}`} className="flex flex-wrap items-center gap-3 rounded-3xl border border-line p-3 pl-5">
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-ink">
                    <span className="font-medium">{doctor?.display_name ?? "Unknown doctor"}</span>
                    <ArrowRight size={16} className="text-muted" aria-label="sees" />
                    <span className="font-medium">{patient?.display_name ?? "Unknown patient"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPending({ kind: "unassign", doctor, patient, doctorId: a.doctor_id, patientId: a.patient_id })
                    }
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-destructive/10 px-4 text-sm font-medium text-destructive transition hover:bg-destructive/20"
                  >
                    <Unlink size={16} aria-hidden /> Unassign
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {dialog ? (
        <ConfirmDialog
          open={!!pending}
          onOpenChange={(o) => !o && setPending(null)}
          title={dialog.title}
          description={dialog.description}
          confirmLabel={dialog.confirmLabel}
          destructive={dialog.destructive}
          successMessage="Saved"
          onConfirm={dialog.run}
        />
      ) : null}
    </>
  );
}
