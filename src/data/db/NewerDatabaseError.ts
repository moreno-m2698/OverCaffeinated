// Contract: thrown when the database was written by a newer version of the app (feature rule S7).
// Written by the orchestrator because both migrations (003a T1) and error handling (T2) use it.
// Read-only to subagents.

export class NewerDatabaseError extends Error {
  constructor(
    /** The database's `PRAGMA user_version`. */
    public readonly found: number,
    /** The latest migration this app knows. */
    public readonly latest: number,
  ) {
    super(`Database version ${found} is newer than this app's latest migration (${latest}).`);
    this.name = 'NewerDatabaseError';
  }
}
