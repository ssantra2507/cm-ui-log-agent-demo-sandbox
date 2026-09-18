import { DisplayJobsJob, DisplayJobsUser } from 'src/cm-services/system-management/display-jobs.service';

/*
 * UI-shaped projections for Display Jobs (legacy SystemManager/JobStatus.vb, function code DJB).
 *
 * Everything here is DERIVED and display-only. There is no save path on this form and no
 * `ServerClasses` member for any of these values, so the correct answer to CF-018 is "recompute, and
 * say why" — there is nothing to `setValue` back onto a control and nothing legacy reads back.
 *
 * Each rule lives in exactly one function so a change lands in one place: the Status thresholds (D-3),
 * the job-state bucket map (D-4) and the kB->MB conversion (D-5).
 */

/**
 * Users-grid Status (D-3). **Derived in Angular from `IdleTime` only** — legacy has no Status concept
 * and `DisplayJobs_User` has no status or `locked` member. Uppercase because the pill renders it as-is.
 */
export enum DisplayJobsUserStatus {
  active = 'ACTIVE',
  idle = 'IDLE',
  inactive = 'INACTIVE',
}

/**
 * Background-jobs State bucket (D-4). Three buckets, deliberately: **no `Error` bucket** —
 * `DisplayJobs_Job` carries no error member, so the prototype's Error card is held rather than built.
 *
 * Authority: **Convention-derived**, not legacy-verified. Legacy does not bucket at all — it writes the
 * server's `State` string straight into the ListView cell (`JobStatus.vb:988`), so grouping is this
 * screen's addition and the bucket set is ours to justify. See {@link JOB_STATE_BUCKETS}.
 */
export enum DisplayJobsJobStateBucket {
  running = 'Running',
  waiting = 'Waiting',
  idle = 'Idle',
}

/** Idle minutes at or above which a session reads as IDLE rather than ACTIVE (D-3). */
export const DISPLAY_JOBS_IDLE_THRESHOLD_MINUTES = 60;

/** Idle minutes at or above which a session reads as INACTIVE rather than IDLE (D-3). */
export const DISPLAY_JOBS_INACTIVE_THRESHOLD_MINUTES = 240;

/**
 * Raw Cache/IRIS job state code -> bucket (D-4).
 *
 * **This seven-code list appears nowhere in the legacy repo.** Legacy renders `State` raw
 * (`JobStatus.vb:988`) and enumerates nothing, so these codes come from the Cache/IRIS `^$JOB` state
 * vocabulary and the UX prototype — authority `Convention-derived`, NOT `Legacy-verified`. Treat the
 * mapping as provisional until a DBA confirms the vocabulary for the deployed IRIS version.
 *
 * Anything unrecognised falls through to `waiting` rather than inventing a fourth bucket. That fallback
 * is the known weakness: a genuinely bad state (`*BREAK`, `HANG` without the `W`) would be counted as
 * merely waiting. It is tolerable only because the raw code always stays reachable in the cell (and its
 * tooltip), so the mapping groups the list without ever hiding what the server actually said.
 */
const JOB_STATE_BUCKETS: Readonly<Record<string, DisplayJobsJobStateBucket>> = {
  EVTW: DisplayJobsJobStateBucket.waiting,
  HANGW: DisplayJobsJobStateBucket.waiting,
  READ: DisplayJobsJobStateBucket.idle,
  READW: DisplayJobsJobStateBucket.waiting,
  RUN: DisplayJobsJobStateBucket.running,
  RUNW: DisplayJobsJobStateBucket.waiting,
  SEMW: DisplayJobsJobStateBucket.waiting,
};

/** One parsed row of the License Info modal's 2-column table. */
export interface DisplayJobsLicenseRow {
  description: string;
  value: string;
}

/** A Users-grid row: the server's session plus its derived Status. */
export interface DisplayJobsUserRow extends DisplayJobsUser {
  status: DisplayJobsUserStatus;
  /** `PID` parsed for numeric sorting. The server sends it as a `String` on this class. */
  pidNumber: number;
}

/** A Background-jobs row: the server's job plus its derived bucket and MB memory figure. */
export interface DisplayJobsJobRow extends DisplayJobsJob {
  bucket: DisplayJobsJobStateBucket;
  /** Memory in kB, parsed from the server's `734k` form. Sort on this, never on the display string. */
  memoryKb: number;
  /** `memoryKb` rendered in MB (D-5), or `—` when the server sent nothing parseable. */
  memoryDisplay: string;
}

/**
 * `IdleTime` (minutes) -> Status (D-3). `< 60` ACTIVE, `60-239` IDLE, `>= 240` INACTIVE.
 *
 * INACTIVE means "idle >= 240 minutes", full stop. The prototype also shows an INACTIVE row at 0 min
 * idle, driven by a prototype-only `locked` flag with no legacy equivalent — deliberately not ported.
 */
export const deriveUserStatus = (idleTimeMinutes: number): DisplayJobsUserStatus => {
  const idle = idleTimeMinutes ?? 0;

  if (idle >= DISPLAY_JOBS_INACTIVE_THRESHOLD_MINUTES) {
    return DisplayJobsUserStatus.inactive;
  }

  if (idle >= DISPLAY_JOBS_IDLE_THRESHOLD_MINUTES) {
    return DisplayJobsUserStatus.idle;
  }

  return DisplayJobsUserStatus.active;
};

/** Raw Cache state code -> bucket (D-4). Case- and whitespace-insensitive; unknown codes read as Waiting. */
export const deriveJobStateBucket = (state: string): DisplayJobsJobStateBucket => {
  const code = (state ?? '').trim().toUpperCase();
  return JOB_STATE_BUCKETS[code] ?? DisplayJobsJobStateBucket.waiting;
};

/**
 * `MemoryUsed` (`'734k'`, `'1632k'`, `''`) -> kilobytes. Returns 0 when there is no number to read, so
 * a missing figure sorts to the bottom instead of throwing.
 */
export const parseMemoryKb = (memoryUsed: string): number => {
  const match = /-?\d+(\.\d+)?/.exec(memoryUsed ?? '');
  return match ? Number(match[0]) : 0;
};

/**
 * kB -> the MB string the grid shows (D-5): `NNNk / 1024`, one decimal below 10 MB and whole numbers
 * above, and an em dash when there is nothing to show. The unit change is the divergence; the
 * underlying value is still the server's.
 */
export const formatMemoryMb = (memoryKb: number): string => {
  if (!memoryKb) {
    return '—';
  }

  const megabytes = memoryKb / 1024;
  return `${megabytes < 10 ? megabytes.toFixed(1) : Math.round(megabytes)} MB`;
};

/** Projects a server session onto its grid row, deriving Status (D-3) and the sortable numeric PID. */
export const toUserRow = (user: DisplayJobsUser): DisplayJobsUserRow => ({
  ...user,
  pidNumber: Number.parseInt(user?.PID ?? '', 10) || 0,
  status: deriveUserStatus(user?.IdleTime),
});

/** Projects a server job onto its grid row, deriving the bucket (D-4) and the MB figure (D-5). */
export const toJobRow = (job: DisplayJobsJob): DisplayJobsJobRow => {
  const memoryKb = parseMemoryKb(job?.MemoryUsed);

  return {
    ...job,
    bucket: deriveJobStateBucket(job?.State),
    memoryDisplay: formatMemoryMb(memoryKb),
    memoryKb,
  };
};

/**
 * `{total} MB running` (D-5) — the sum of the **Running**-bucket jobs' memory only, not every job's.
 * Returns `''` when nothing is running, so the caller can omit the line rather than print `0 MB`.
 */
export const totalRunningMemoryDisplay = (rows: DisplayJobsJobRow[]): string => {
  const totalKb = (rows ?? [])
    .filter((row) => row?.bucket === DisplayJobsJobStateBucket.running)
    .reduce((sum, row) => sum + (row?.memoryKb ?? 0), 0);

  return totalKb ? `${formatMemoryMb(totalKb)} running` : '';
};

/**
 * Splits the license blob into Description / Value rows for the modal (D-1, D-12).
 *
 * The blob is a monospace, column-aligned text block that legacy showed verbatim in a read-only
 * `WordProcessTextBoxNew`, and it is **value-first, description-second** — so the parse must not
 * assume `label: value`. Columns are separated by a run of two or more spaces (that run is the only
 * thing the alignment gives us), and the FIRST column is the value.
 *
 * A line with no column break is carried as a description with no value rather than dropped — losing a
 * line of a license record silently would be worse than rendering it in one cell. See the task's open
 * questions: the exact column contract is only known from the legacy screenshot, so a real blob should
 * be eyeballed against this during dev testing.
 */
export const parseLicenseBlob = (blob: string): DisplayJobsLicenseRow[] => {
  return (blob ?? '')
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const columns = line.split(/\s{2,}/).filter((column) => column.length > 0);

      if (columns.length < 2) {
        return { description: columns[0] ?? line, value: '' };
      }

      // Value first, description second — legacy's ordering. Anything past the second column belongs
      // to the description, which is the only column that ever wraps in the legacy blob.
      return { description: columns.slice(1).join(' '), value: columns[0] };
    });
};

/**
 * Every literal string this screen shows, in one place.
 *
 * Each entry carries its own authority, because they are NOT uniform: the lock-out confirms and the
 * locked-areas / Message-Queue-failure lines are legacy verbatim (`SystemManager/JobStatus.vb:659`,
 * `:746-775`, `:786-807`), while the terminate confirm and toast are the prototype's wording — recorded as
 * divergences D-15/D-17 in the task file, with legacy's own strings quoted beside them.
 * `{name}` / `{area}` / `{areas}` are substituted by {@link formatMessage}.
 */
export const DISPLAY_JOBS_MESSAGES = {
  /**
   * Legacy `JobStatus.vb:755-758` (the `Not ... Like` branch of `btnToggle_Click`) — first and third
   * paragraphs verbatim. The middle sentence is the prototype's addition, not legacy's (D-15).
   */
  lockOutConfirm:
    'Disable Midas logins in area {area}?\n\n' +
    'No new logins will be allowed. Active sessions are not affected.\n\n' +
    'If you subsequently log yourself out of {area}, you too will be locked out of {area}. ' +
    'A Midas system restart will then be required to re-enable logins.',
  /** Legacy `JobStatus.vb:762` for the question, plus the prototype's reassurance sentence. */
  removeLockConfirm: 'Enable logins to Midas area {area}?\n\nUsers will be able to log in again. Active sessions are not affected.',
  lockOutTitle: 'Lock out system',
  removeLockTitle: 'Remove lockout',
  lockedToast: 'System locked. No new logins allowed.',
  unlockedToast: 'System lockout removed. Users can log in.',
  /** Legacy verbatim, `JobStatus.vb:805` (`DisplayLockoutAreas`). */
  lockedAreas: 'Users currently locked out of areas: {areas}',
  terminateTitle: 'Terminate session',
  /** Prototype wording (D-17). Legacy: "Are you sure you want to terminate user {name}?" */
  terminateConfirm: '{name} will be logged out immediately. Their account will not be affected.',
  /** Prototype wording (D-17). Legacy: "User {name} has been terminated." */
  terminatedToast: 'Session for {name} has been terminated.',
  refreshedToast: 'Session list refreshed.',
  jobsRefreshedToast: 'Background job list refreshed.',
  messageSentToast: 'Message sent to {name}.',
  messageSentAllToast: 'Message sent to all users.',
  /**
   * Legacy verbatim, `SystemManager/SendMessage.vb:330-334` — the empty-message guard, shown on the
   * control here rather than in a MessageBox. (There is no `JobStatusMessage.vb`; the popup's file is
   * `SendMessage.vb`.)
   */
  messageRequired: 'There is no message to send.',
  /** Client-side backstop for the server's own `SessionId <= 0` rejection on a single-user message. */
  messageNoSession: 'A valid session id is required to message a single user.',
  /** Legacy verbatim, `JobStatus.vb:659` — note the two spaces after the period. */
  msgQueueFailed: 'Unable to traverse to Message Queue.  A problem occurred during the attempt.',
  usersReadFailed: 'The session list could not be read.',
  jobsReadFailed: 'The background job list could not be read.',
  licenseReadFailed: 'The license information could not be read.',
  lockToggleFailed: 'The system lock-out could not be changed.',
} as const;

/** Substitutes `{name}` / `{area}` / `{areas}` placeholders in a {@link DISPLAY_JOBS_MESSAGES} entry. */
export const formatMessage = (template: string, values: Record<string, string>): string => {
  return Object.keys(values ?? {}).reduce(
    (text, key) => text.split(`{${key}}`).join(values[key] ?? ''),
    template ?? ''
  );
};
