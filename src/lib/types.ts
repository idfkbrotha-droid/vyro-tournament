export type SubmissionStatus = "pending" | "accepted" | "declined";

export type Submission = {
  id: string;
  discord: string;
  teammate: string;
  reason: string;
  status: SubmissionStatus;
  createdAt: string;
  reviewedAt: string | null;
};

export const SUBMISSION_COOKIE = "vyro_submission_id";
export const ADMIN_COOKIE = "vyro_admin_session";

export const LIMITS = {
  nameMin: 2,
  nameMax: 32,
  reasonMin: 20,
  reasonMax: 800,
} as const;

/** Discord usernames: 2–32 chars, letters, digits, underscore and period. */
export const DISCORD_NAME = /^[a-zA-Z0-9_.]{2,32}$/;

export function shortId(id: string) {
  return id.slice(0, 8).toUpperCase();
}
