// Shared types. Must match docs/api.md and supabase/migrations/ (init schema + summary lifecycle).

export type Role = "patient" | "doctor" | "admin";
export type Source = "speech" | "text" | "pictogram" | "patient_edit";
export type InputMode = "speech" | "text" | "pictogram";
export type PictogramCategory = "body" | "pain" | "symptom" | "duration";

export type Field = { value: string; evidence: string; source: Source };

export type StructuredSummary = {
  chief_complaint: Field | null;
  location: Field | null;
  onset: Field | null;
  duration: Field | null;
  severity: Field | null;
  associated_symptoms: Field[];
  aggravating_factors: Field[];
  relieving_factors: Field[];
  missing_information: string[];
};

export const SINGLE_FIELDS = ["chief_complaint", "location", "onset", "duration", "severity"] as const;
export const LIST_FIELDS = ["associated_symptoms", "aggravating_factors", "relieving_factors"] as const;

export type StructuredBy =
  | "medgemma-space"
  | "medgemma-ollama"
  | "gemini-fallback"
  | "demo-sample"
  | "pictograms-only";

export type TranslationBy = "ai" | "none" | "demo-sample";
export type ItemConfirmation = "correct" | "wrong";

export type PictogramTap = { id: string; category: PictogramCategory };

/**
 * draft -> processing -> awaiting_confirmation -> confirmed -> shared -> reviewed
 * processing -> failed -> processing (retry)
 */
export type SummaryStatus =
  | "draft"
  | "processing"
  | "failed"
  | "awaiting_confirmation"
  | "confirmed"
  | "shared"
  | "reviewed";

export type FailureReason = "no_details" | "error" | "timeout";

/** The patient's own words (original and English) and exact pictogram taps. */
export type SummaryInputs = {
  original_text: string | null;
  translated_text: string | null;
  input_modes: InputMode[];
  pictograms: PictogramTap[];
};

export type Summary = {
  id: string;
  patient_id: string;
  status: SummaryStatus;
  patient_language: string;
  inputs: SummaryInputs;
  /** What the patient is reviewing. Patient only. */
  draft_content: StructuredSummary | null;
  /** The snapshot the patient approved. The only content doctors get. */
  confirmed_content: StructuredSummary | null;
  /** Field values in the patient's language. Patient only. */
  localized: Record<string, string> | null;
  structured_by: StructuredBy | null;
  translation_by: TranslationBy | null;
  item_confirmations: Record<string, ItemConfirmation>;
  failure_reason: FailureReason | null;
  urgent: boolean;
  max_pain: number | null;
  flagged: boolean;
  confirmed_at: string | null;
  shared_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Patient may edit and confirm in these states. */
export const EDITABLE_STATUSES: readonly SummaryStatus[] = ["awaiting_confirmation", "confirmed"];
/** Sent to the doctor; content is frozen. */
export const SENT_STATUSES: readonly SummaryStatus[] = ["shared", "reviewed"];

export const isEditable = (s: Pick<Summary, "status">) => EDITABLE_STATUSES.includes(s.status);
export const isSent = (s: Pick<Summary, "status">) => SENT_STATUSES.includes(s.status);

export type Preferences = {
  preferred_mode?: "speech" | "text" | "pictograms";
  language?: string;
  text_size?: "normal" | "large" | "xlarge";
  high_contrast?: boolean;
  read_aloud?: boolean;
};

export type Profile = {
  id: string;
  display_name: string;
  role: Role;
  requested_role: "doctor" | null;
  approved: boolean;
  suspended: boolean;
  preferences: Preferences;
  communication_needs: string | null;
  created_at: string;
};

export type Pictogram = {
  id: string;
  category: PictogramCategory;
  arasaac_id: number | null;
  labels: Record<string, string>;
  value: string | null;
  sort_order: number;
  active: boolean;
};

export type AuditEntry = {
  id: number;
  actor_id: string | null;
  action: string;
  summary_id: string | null;
  target_id: string | null;
  created_at: string;
};

/** Doctor view of a summary: never includes the patient's working draft or localized values. */
export type RedFlag = { id: string; reason: string };

export type DoctorSummary = Omit<Summary, "draft_content" | "localized" | "updated_at"> & {
  /** Rule-based reasons this summary may need quick attention. Not a diagnosis. */
  red_flags?: RedFlag[];
  patient: Pick<Profile, "id" | "display_name" | "preferences" | "communication_needs">;
};

/** Flatten a structured summary into [key, field] pairs, e.g. ["aggravating_factors.0", {...}]. */
export function fieldEntries(s: StructuredSummary | null): [string, Field][] {
  if (!s) return [];
  const out: [string, Field][] = [];
  for (const k of SINGLE_FIELDS) {
    const f = s[k];
    if (f) out.push([k, f]);
  }
  for (const k of LIST_FIELDS) s[k].forEach((f, i) => out.push([`${k}.${i}`, f]));
  return out;
}

/** GET /admin/stats: counts and per-day series only (public.admin_overview). No content, no ids. */
export type AdminStats = {
  days: number;
  generated_at: string;
  users: {
    total: number;
    patients: number;
    guests: number;
    doctors: number;
    doctors_unapproved: number;
    admins: number;
    suspended: number;
    doctor_requests: number;
    new_in_period: number;
    patients_without_doctor: number;
  };
  signups_by_day: { day: string; registered: number; guests: number }[];
  summaries: {
    total: number;
    in_period: number;
    by_status: Partial<Record<SummaryStatus, number>>;
    waiting_review: number;
    flagged_waiting: number;
    urgent_in_period: number;
    median_review_minutes: number | null;
  };
  summaries_by_day: { day: string; created: number; shared: number; reviewed: number }[];
  input_modes: Record<InputMode, number>;
  languages: { language: string; count: number }[];
  structured_by: Partial<Record<StructuredBy | "not_structured", number>>;
  pain_levels: { level: number; count: number }[];
  pictograms: Partial<Record<PictogramCategory, number>>;
  contact_messages_in_period: number;
  audit_actions: { action: string; count: number }[];
};

/** One ARASAAC search hit (GET /admin/pictograms/arasaac). */
export type ArasaacResult = {
  arasaac_id: number;
  keywords: string[];
  categories: string[];
  suggested_category: PictogramCategory;
};

/** Where a suggested pictogram label came from. */
export type LabelSource = "admin" | "ai" | "arasaac" | "none";
