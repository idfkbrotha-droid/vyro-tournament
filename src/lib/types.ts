export type SubmissionStatus = "pending" | "accepted" | "declined";

export type Submission = {
  id: string;
  discord: string;
  teammate: string;
  reason: string;
  status: SubmissionStatus;
  createdAt: string;
  reviewedAt: string | null;
  /** Address the entry was sent from. Only ever shown to admins. */
  ip?: string;
};

/** What the security log keeps about one IP address. */
export type IpRecord = {
  ip: string;
  firstSeen: string;
  lastSeen: string;
  visits: number;
  entries: number;
  /** Requests refused by a rate limit. */
  limited: number;
  failedLogins: number;
  logins: number;
  /** The duos this address has applied as, newest first (latest 20). */
  appliedAs?: AppliedAs[];
};

export type AppliedAs = { discord: string; teammate: string; at: string };

export type Ban = { ip: string; at: string };

export type IpEvent = "visit" | "entry" | "limited" | "failedLogin" | "login";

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

/* ───────────── Phase 2: the bracket ───────────── */

/** The bracket holds at most this many duos. */
export const MAX_TEAMS = 10;

export type Team = { id: string; a: string; b: string };

export type Match = {
  /** Team ids; null while the slot is still waiting on an earlier match. */
  teams: [string | null, string | null];
  winner: string | null;
  /** First-round match with one team, who goes straight through. */
  bye?: boolean;
};

export type Phase = "applications" | "bracket" | "finished";

export type Tournament = {
  phase: Phase;
  teams: Team[];
  rounds: Match[][];
  champion: string | null;
  /** Decided matches in order, so the last elimination can be undone. */
  history: { round: number; match: number }[];
};

export const EMPTY_TOURNAMENT: Tournament = {
  phase: "applications",
  teams: [],
  rounds: [],
  champion: null,
  history: [],
};

export function roundName(index: number, total: number) {
  const fromEnd = total - 1 - index;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semifinals";
  if (fromEnd === 2) return "Quarterfinals";
  return `Round ${index + 1}`;
}
