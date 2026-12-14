import "server-only";
import { listSubmissions, readDoc, writeDoc } from "./store";
import { EMPTY_TOURNAMENT, MAX_TEAMS, type Match, type Team, type Tournament } from "./types";

const DOC = "tournament";

export class TournamentError extends Error {}

export async function getTournament(): Promise<Tournament> {
  return (await readDoc<Tournament>(DOC)) ?? EMPTY_TOURNAMENT;
}

function shuffle<T>(items: T[]): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Puts a decided match's winner into its slot in the next round. */
function advance(rounds: Match[][], round: number, match: number, teamId: string | null) {
  const next = rounds[round + 1];
  if (!next) return;
  next[Math.floor(match / 2)].teams[match % 2] = teamId;
}

/**
 * Seeds every accepted duo into a single-elimination bracket in random order.
 * When the count isn't a power of two, the spare first-round slots become
 * byes, which are resolved immediately.
 */
export async function startBracket(): Promise<Tournament> {
  const current = await getTournament();
  if (current.phase !== "applications") {
    throw new TournamentError("Phase 2 has already started.");
  }

  const accepted = (await listSubmissions()).filter((s) => s.status === "accepted");
  if (accepted.length < 2) {
    throw new TournamentError("Accept at least two duos before starting Phase 2.");
  }
  if (accepted.length > MAX_TEAMS) {
    throw new TournamentError(
      `The bracket holds ${MAX_TEAMS} duos at most, and ${accepted.length} are accepted.`,
    );
  }

  const teams: Team[] = shuffle(accepted).map((s) => ({
    id: s.id,
    a: s.discord,
    b: s.teammate,
  }));

  let size = 2;
  while (size < teams.length) size *= 2;
  const byes = size - teams.length;

  const rounds: Match[][] = [];
  for (let count = size / 2; count >= 1; count /= 2) {
    rounds.push(
      Array.from({ length: count }, (): Match => ({ teams: [null, null], winner: null })),
    );
  }

  let next = 0;
  rounds[0].forEach((match, i) => {
    if (i < byes) {
      const team = teams[next++].id;
      match.teams = [team, null];
      match.winner = team;
      match.bye = true;
      advance(rounds, 0, i, team);
    } else {
      match.teams = [teams[next++].id, teams[next++].id];
    }
  });

  const tournament: Tournament = {
    phase: "bracket",
    teams,
    rounds,
    champion: null,
    history: [],
  };
  await writeDoc(DOC, tournament);
  return tournament;
}

/** Knocks a team out of its current match; the other team goes through. */
export async function eliminate(teamId: string): Promise<Tournament> {
  const tournament = await getTournament();
  if (tournament.phase !== "bracket") {
    throw new TournamentError("There is no bracket in play.");
  }

  for (let r = 0; r < tournament.rounds.length; r++) {
    const m = tournament.rounds[r].findIndex(
      (match) => match.winner === null && match.teams.includes(teamId),
    );
    if (m === -1) continue;

    const match = tournament.rounds[r][m];
    const other = match.teams[0] === teamId ? match.teams[1] : match.teams[0];
    if (!other) {
      throw new TournamentError("That duo's opponent isn't decided yet.");
    }

    match.winner = other;
    tournament.history.push({ round: r, match: m });
    if (r === tournament.rounds.length - 1) {
      tournament.phase = "finished";
      tournament.champion = other;
    } else {
      advance(tournament.rounds, r, m, other);
    }
    await writeDoc(DOC, tournament);
    return tournament;
  }

  throw new TournamentError("That duo isn't in an open match.");
}

/** Reverses the most recent elimination. */
export async function undoLast(): Promise<Tournament> {
  const tournament = await getTournament();
  const last = tournament.history.pop();
  if (!last) throw new TournamentError("Nothing to undo.");

  tournament.rounds[last.round][last.match].winner = null;
  advance(tournament.rounds, last.round, last.match, null);
  tournament.phase = "bracket";
  tournament.champion = null;
  await writeDoc(DOC, tournament);
  return tournament;
}

/** Throws the bracket away and reopens applications. */
export async function resetTournament(): Promise<Tournament> {
  await writeDoc(DOC, null);
  return EMPTY_TOURNAMENT;
}
