import { DisplayJobsJob, DisplayJobsUser } from 'src/cm-services/system-management/display-jobs.service';
import {
  DISPLAY_JOBS_IDLE_THRESHOLD_MINUTES,
  DISPLAY_JOBS_INACTIVE_THRESHOLD_MINUTES,
  DISPLAY_JOBS_MESSAGES,
  DisplayJobsUserStatus,
  deriveUserStatus,
  formatMemoryMb,
  formatMessage,
  parseLicenseBlob,
  parseMemoryKb,
  toJobRow,
  toUserRow,
} from './display-jobs.model';

/**
 * Pure projection/derivation logic for Display Jobs (legacy SystemManager/JobStatus.vb, `DJB`).
 *
 * No TestBed: every export here is a pure function, so these run as plain unit tests. The emphasis is on
 * the boundaries, because each one encodes a divergence recorded in the engg-task — the Status thresholds
 * (D-3), the kB->MB conversion (D-5) and the value-first license-blob column order (D-1/D-12).
 */
describe('display-jobs.model', () => {
  /** Minimal valid session; individual tests override only the field under test. */
  const userFixture = (overrides: Partial<DisplayJobsUser> = {}): DisplayJobsUser => ({
    IPAddress: '10.0.0.1',
    IdleTime: 0,
    IdleTimeDisplay: '0 min',
    LoginTime: '08:00',
    Namespace: 'MIDAS',
    PID: '1344',
    Server: 'SRV01',
    SessionID: 7,
    UserCode: 'NAWSEC',
    UserName: 'Security, Nate',
    UserOID: 42,
    Workstation: 'WS01',
    ...overrides,
  });

  /** Minimal valid background job; individual tests override only the field under test. */
  const jobFixture = (overrides: Partial<DisplayJobsJob> = {}): DisplayJobsJob => ({
    CacheUserName: 'cacheusr',
    IPAddress: '10.0.0.2',
    MemoryUsed: '734k',
    Namespace: '%SYS',
    OpenDevices: '|TCP|30030|1344',
    PID: 1344,
    Routine: 'ROUTINE',
    State: 'RUN',
    ...overrides,
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE / CONSTANTS
  // ---------------------------------------------------------------------------------------------

  describe('thresholds', () => {
    // Verifies the two D-3 thresholds are the documented values — they are the contract the Status
    // column is read against, so a silent change here silently relabels every session in the grid.
    it('should expose the IDLE threshold as 60 minutes', () => {
      expect(DISPLAY_JOBS_IDLE_THRESHOLD_MINUTES).toBe(60);
    });

    it('should expose the INACTIVE threshold as 240 minutes', () => {
      expect(DISPLAY_JOBS_INACTIVE_THRESHOLD_MINUTES).toBe(240);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // deriveUserStatus — D-3, every branch plus both boundaries
  // ---------------------------------------------------------------------------------------------

  describe('deriveUserStatus()', () => {
    // Verifies the ACTIVE branch: strictly below the IDLE threshold.
    it('should return ACTIVE for 0 idle minutes', () => {
      expect(deriveUserStatus(0)).toBe(DisplayJobsUserStatus.active);
    });

    it('should return ACTIVE just below the IDLE threshold', () => {
      expect(deriveUserStatus(59)).toBe(DisplayJobsUserStatus.active);
    });

    // Verifies the IDLE boundary is inclusive (`>= 60`), not exclusive — an off-by-one here mislabels
    // every session sitting exactly on the hour.
    it('should return IDLE exactly at the IDLE threshold', () => {
      expect(deriveUserStatus(DISPLAY_JOBS_IDLE_THRESHOLD_MINUTES)).toBe(DisplayJobsUserStatus.idle);
    });

    it('should return IDLE just below the INACTIVE threshold', () => {
      expect(deriveUserStatus(239)).toBe(DisplayJobsUserStatus.idle);
    });

    // Verifies the INACTIVE boundary is inclusive (`>= 240`).
    it('should return INACTIVE exactly at the INACTIVE threshold', () => {
      expect(deriveUserStatus(DISPLAY_JOBS_INACTIVE_THRESHOLD_MINUTES)).toBe(DisplayJobsUserStatus.inactive);
    });

    it('should return INACTIVE well above the INACTIVE threshold', () => {
      expect(deriveUserStatus(10000)).toBe(DisplayJobsUserStatus.inactive);
    });

    // Verifies the `?? 0` guard: a nullish IdleTime reads as ACTIVE rather than throwing or producing
    // NaN comparisons (which would fall through to ACTIVE by accident rather than by intent).
    it('should treat null idle minutes as ACTIVE via the nullish guard', () => {
      expect(deriveUserStatus(null as unknown as number)).toBe(DisplayJobsUserStatus.active);
    });

    it('should treat undefined idle minutes as ACTIVE via the nullish guard', () => {
      expect(deriveUserStatus(undefined as unknown as number)).toBe(DisplayJobsUserStatus.active);
    });

    // Verifies a negative figure (a server clock skew) does not fall into IDLE/INACTIVE.
    it('should return ACTIVE for a negative idle figure', () => {
      expect(deriveUserStatus(-5)).toBe(DisplayJobsUserStatus.active);
    });

    // Verifies the enum renders uppercase, since the Status pill prints the value as-is.
    it('should expose uppercase enum values for the status pill', () => {
      expect(DisplayJobsUserStatus.active).toBe('ACTIVE');
      expect(DisplayJobsUserStatus.idle).toBe('IDLE');
      expect(DisplayJobsUserStatus.inactive).toBe('INACTIVE');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // parseMemoryKb
  // ---------------------------------------------------------------------------------------------

  describe('parseMemoryKb()', () => {
    // Verifies the server's `NNNk` form is read as a number.
    it('should parse the trailing-k kilobyte form', () => {
      expect(parseMemoryKb('734k')).toBe(734);
    });

    it('should parse a multi-thousand figure', () => {
      expect(parseMemoryKb('1632k')).toBe(1632);
    });

    // Verifies the decimal alternative in the regex is exercised.
    it('should parse a decimal figure', () => {
      expect(parseMemoryKb('12.5k')).toBe(12.5);
    });

    // Verifies the leading `-?` alternative is exercised.
    it('should parse a negative figure', () => {
      expect(parseMemoryKb('-40k')).toBe(-40);
    });

    // Verifies the no-match branch returns 0 so a missing figure sorts to the bottom (the documented
    // intent) instead of yielding NaN, which breaks every numeric sort it touches.
    it('should return 0 for an empty string', () => {
      expect(parseMemoryKb('')).toBe(0);
    });

    it('should return 0 for a string with no digits', () => {
      expect(parseMemoryKb('n/a')).toBe(0);
    });

    // Verifies the `?? ''` guard on a nullish input.
    it('should return 0 for null', () => {
      expect(parseMemoryKb(null as unknown as string)).toBe(0);
    });

    it('should return 0 for undefined', () => {
      expect(parseMemoryKb(undefined as unknown as string)).toBe(0);
    });

    // Verifies the first number wins when the string carries more than one.
    it('should read the first number when several are present', () => {
      expect(parseMemoryKb('734k of 2048k')).toBe(734);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // formatMemoryMb — D-5, including the 10 MB formatting switch
  // ---------------------------------------------------------------------------------------------

  describe('formatMemoryMb()', () => {
    // Verifies the falsy guard returns the em dash rather than '0.0 MB'.
    it('should return an em dash for 0 kB', () => {
      expect(formatMemoryMb(0)).toBe('—');
    });

    it('should return an em dash for a nullish figure', () => {
      expect(formatMemoryMb(null as unknown as number)).toBe('—');
      expect(formatMemoryMb(undefined as unknown as number)).toBe('—');
    });

    // Verifies the below-10 MB branch keeps one decimal.
    it('should render one decimal below 10 MB', () => {
      expect(formatMemoryMb(734)).toBe('0.7 MB');
    });

    it('should render one decimal just below the 10 MB switch', () => {
      // 10229 / 1024 = 9.989… -> one decimal
      expect(formatMemoryMb(10229)).toBe('10.0 MB');
    });

    // Verifies the at-or-above-10 MB branch rounds to a whole number. 10240 kB is exactly 10 MB, so it
    // takes the `else` arm — this is the boundary that decides which formatter runs.
    it('should round to a whole number at exactly 10 MB', () => {
      expect(formatMemoryMb(10240)).toBe('10 MB');
    });

    it('should round to a whole number above 10 MB', () => {
      expect(formatMemoryMb(20480)).toBe('20 MB');
    });

    // Verifies rounding rather than truncation on the whole-number branch.
    it('should round up when the fraction is at or above .5', () => {
      // 10752 / 1024 = 10.5 -> 11
      expect(formatMemoryMb(10752)).toBe('11 MB');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // toUserRow
  // ---------------------------------------------------------------------------------------------

  describe('toUserRow()', () => {
    // Verifies every server field is carried through untouched alongside the two derived members.
    it('should spread the server session and add the derived members', () => {
      const row = toUserRow(userFixture({ IdleTime: 5, PID: '1344' }));

      expect(row.SessionID).toBe(7);
      expect(row.UserName).toBe('Security, Nate');
      expect(row.UserCode).toBe('NAWSEC');
      expect(row.Namespace).toBe('MIDAS');
      expect(row.pidNumber).toBe(1344);
      expect(row.status).toBe(DisplayJobsUserStatus.active);
    });

    // Verifies the derived Status comes from IdleTime, not from any server field.
    it('should derive IDLE status from the idle minutes', () => {
      expect(toUserRow(userFixture({ IdleTime: 90 })).status).toBe(DisplayJobsUserStatus.idle);
    });

    it('should derive INACTIVE status from the idle minutes', () => {
      expect(toUserRow(userFixture({ IdleTime: 300 })).status).toBe(DisplayJobsUserStatus.inactive);
    });

    // Verifies the string PID is parsed for numeric sorting — the documented reason this member exists.
    it('should parse the string PID into a number', () => {
      expect(toUserRow(userFixture({ PID: '98765' })).pidNumber).toBe(98765);
    });

    // Verifies the `|| 0` fallback: an unparseable PID becomes 0 rather than NaN, which would break the
    // numeric sort the member exists to serve.
    it('should fall back to 0 for a non-numeric PID', () => {
      expect(toUserRow(userFixture({ PID: 'abc' })).pidNumber).toBe(0);
    });

    it('should fall back to 0 for an empty PID', () => {
      expect(toUserRow(userFixture({ PID: '' })).pidNumber).toBe(0);
    });

    it('should fall back to 0 for a nullish PID', () => {
      expect(toUserRow(userFixture({ PID: null as unknown as string })).pidNumber).toBe(0);
    });

    // Verifies parseInt's leading-digits behaviour is what feeds the sort.
    it('should parse the leading digits of a mixed PID', () => {
      expect(toUserRow(userFixture({ PID: '1344abc' })).pidNumber).toBe(1344);
    });

    // Verifies the `user?.` optional chaining guards a null session rather than throwing.
    it('should not throw for a null session', () => {
      const row = toUserRow(null as unknown as DisplayJobsUser);

      expect(row.pidNumber).toBe(0);
      expect(row.status).toBe(DisplayJobsUserStatus.active);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // toJobRow
  // ---------------------------------------------------------------------------------------------

  describe('toJobRow()', () => {
    // Verifies the server fields are carried through and both memory members derived.
    it('should spread the server job and add both memory members', () => {
      const row = toJobRow(jobFixture({ MemoryUsed: '734k' }));

      expect(row.Routine).toBe('ROUTINE');
      expect(row.Namespace).toBe('%SYS');
      expect(row.PID).toBe(1344);
      expect(row.memoryKb).toBe(734);
      expect(row.memoryDisplay).toBe('0.7 MB');
    });

    // Verifies `State` is passed through verbatim (D-4 resolved: the raw Cache code is what shows).
    it('should pass the raw Cache State through unchanged', () => {
      expect(toJobRow(jobFixture({ State: 'HANGW' })).State).toBe('HANGW');
      expect(toJobRow(jobFixture({ State: 'RUNW' })).State).toBe('RUNW');
    });

    // Verifies the unparseable-memory path yields 0 kB and the em dash display.
    it('should yield 0 kB and an em dash when memory is unparseable', () => {
      const row = toJobRow(jobFixture({ MemoryUsed: '' }));

      expect(row.memoryKb).toBe(0);
      expect(row.memoryDisplay).toBe('—');
    });

    // Verifies the whole-number display branch is reachable through the row projection too.
    it('should render a whole-number MB figure for a large job', () => {
      expect(toJobRow(jobFixture({ MemoryUsed: '20480k' })).memoryDisplay).toBe('20 MB');
    });

    // Verifies the `job?.` optional chaining guards a null job rather than throwing.
    it('should not throw for a null job', () => {
      const row = toJobRow(null as unknown as DisplayJobsJob);

      expect(row.memoryKb).toBe(0);
      expect(row.memoryDisplay).toBe('—');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // parseLicenseBlob — D-1 / D-12, value-first column order
  // ---------------------------------------------------------------------------------------------

  describe('parseLicenseBlob()', () => {
    // Verifies the documented column order: the FIRST column is the VALUE, the second the description.
    // Getting this backwards is the failure the function's own comment warns about.
    it('should read the first column as the value and the second as the description', () => {
      const rows = parseLicenseBlob('250   Licensed users');

      expect(rows.length).toBe(1);
      expect(rows[0].value).toBe('250');
      expect(rows[0].description).toBe('Licensed users');
    });

    // Verifies multiple lines each become a row, across all three newline conventions.
    it('should split on LF newlines', () => {
      expect(parseLicenseBlob('250   Licensed users\n12   Current users').length).toBe(2);
    });

    it('should split on CRLF newlines', () => {
      const rows = parseLicenseBlob('250   Licensed users\r\n12   Current users');

      expect(rows.length).toBe(2);
      expect(rows[1].value).toBe('12');
      expect(rows[1].description).toBe('Current users');
    });

    it('should split on bare CR newlines', () => {
      expect(parseLicenseBlob('250   Licensed users\r12   Current users').length).toBe(2);
    });

    // Verifies blank and whitespace-only lines are dropped rather than becoming empty rows.
    it('should drop blank and whitespace-only lines', () => {
      const rows = parseLicenseBlob('250   Licensed users\n\n   \n12   Current users');

      expect(rows.length).toBe(2);
    });

    // Verifies each line is trimmed, so leading alignment padding never lands in the value.
    it('should trim leading and trailing whitespace from a line', () => {
      const rows = parseLicenseBlob('    250   Licensed users    ');

      expect(rows[0].value).toBe('250');
      expect(rows[0].description).toBe('Licensed users');
    });

    // Verifies the `columns.length < 2` branch: a line with no two-space run is carried as a
    // description with no value rather than dropped — losing a license line silently would be worse.
    it('should carry a line with no column break as a description with no value', () => {
      const rows = parseLicenseBlob('LICENSE SUMMARY');

      expect(rows.length).toBe(1);
      expect(rows[0].description).toBe('LICENSE SUMMARY');
      expect(rows[0].value).toBe('');
    });

    // Verifies a single space does NOT split columns — only a run of two or more does, which is the
    // only signal the monospace alignment actually gives.
    it('should not split on a single space', () => {
      const rows = parseLicenseBlob('Licensed users only');

      expect(rows[0].description).toBe('Licensed users only');
      expect(rows[0].value).toBe('');
    });

    // Verifies columns past the second are re-joined into the description, since that is the only
    // column that wraps in the legacy blob.
    it('should join columns past the second into the description', () => {
      const rows = parseLicenseBlob('250   Licensed   users   total');

      expect(rows[0].value).toBe('250');
      expect(rows[0].description).toBe('Licensed users total');
    });

    // Verifies the `?? ''` guard and the empty-input path both yield an empty list, not a throw.
    it('should return an empty array for an empty blob', () => {
      expect(parseLicenseBlob('')).toEqual([]);
    });

    it('should return an empty array for a null blob', () => {
      expect(parseLicenseBlob(null as unknown as string)).toEqual([]);
    });

    it('should return an empty array for a whitespace-only blob', () => {
      expect(parseLicenseBlob('   \n  \n')).toEqual([]);
    });

    // Verifies a tab-aligned blob still parses, since `\s{2,}` matches runs of any whitespace.
    it('should split on a run of tabs', () => {
      const rows = parseLicenseBlob('250\t\tLicensed users');

      expect(rows[0].value).toBe('250');
      expect(rows[0].description).toBe('Licensed users');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // formatMessage + the message catalog
  // ---------------------------------------------------------------------------------------------

  describe('formatMessage()', () => {
    // Verifies a single placeholder is substituted.
    it('should substitute a single placeholder', () => {
      expect(formatMessage('Message sent to {name}.', { name: 'Nate' })).toBe('Message sent to Nate.');
    });

    // Verifies EVERY occurrence is replaced, not just the first — `lockOutConfirm` uses `{area}` three
    // times, so a first-only replace would ship a half-substituted warning.
    it('should substitute every occurrence of the same placeholder', () => {
      const result = formatMessage(DISPLAY_JOBS_MESSAGES.lockOutConfirm, { area: 'MIDAS' });

      expect(result).not.toContain('{area}');
      expect(result).toBe(
        'Disable Midas logins in area MIDAS? If you subsequently log yourself out of MIDAS, you too will be ' +
          'locked out of MIDAS. A Midas system restart will then be required to re-enable logins.'
      );
    });

    // Verifies several distinct keys are all substituted in one pass.
    it('should substitute multiple distinct placeholders', () => {
      expect(formatMessage('{a} then {b}', { a: 'one', b: 'two' })).toBe('one then two');
    });

    // Verifies a nullish value substitutes an empty string rather than the literal 'undefined'.
    it('should substitute an empty string for a nullish value', () => {
      expect(formatMessage('Hello {name}!', { name: undefined as unknown as string })).toBe('Hello !');
    });

    // Verifies an unreferenced key is harmless and a placeholder with no matching key is left intact
    // (visible in the UI, which is preferable to silently blanking it).
    it('should ignore a value whose placeholder is absent from the template', () => {
      expect(formatMessage('No placeholders here', { name: 'Nate' })).toBe('No placeholders here');
    });

    it('should leave a placeholder with no matching key untouched', () => {
      expect(formatMessage('Hello {name}!', {})).toBe('Hello {name}!');
    });

    // Verifies the `values ?? {}` guard.
    it('should return the template unchanged for nullish values', () => {
      expect(formatMessage('Hello {name}!', null as unknown as Record<string, string>)).toBe('Hello {name}!');
    });

    // Verifies the `template ?? ''` guard.
    it('should return an empty string for a nullish template', () => {
      expect(formatMessage(null as unknown as string, { name: 'Nate' })).toBe('');
    });
  });

  describe('DISPLAY_JOBS_MESSAGES', () => {
    // Verifies the legacy-verbatim strings are byte-exact, because each is cited to a legacy line and
    // D-16 resolved them in legacy's favour. The Message-Queue failure keeps TWO spaces after the
    // period (JobStatus.vb:659) — a reformat would silently diverge from the legacy client's wording.
    it('should keep the Message Queue failure string legacy-verbatim, including the double space', () => {
      expect(DISPLAY_JOBS_MESSAGES.msgQueueFailed).toBe(
        'Unable to traverse to Message Queue.  A problem occurred during the attempt.'
      );
      expect(DISPLAY_JOBS_MESSAGES.msgQueueFailed).toContain('.  A problem');
    });

    // Verifies the locked-areas line keeps its `{areas}` placeholder (JobStatus.vb:805).
    it('should keep the locked-areas placeholder', () => {
      expect(DISPLAY_JOBS_MESSAGES.lockedAreas).toBe('Users currently locked out of areas: {areas}');
      expect(formatMessage(DISPLAY_JOBS_MESSAGES.lockedAreas, { areas: 'MIDAS, TEST' })).toBe(
        'Users currently locked out of areas: MIDAS, TEST'
      );
    });

    // Verifies the terminate/message strings carry the `{name}` placeholder the callers substitute.
    it('should carry a name placeholder on the terminate and message strings', () => {
      expect(DISPLAY_JOBS_MESSAGES.terminateConfirm).toContain('{name}');
      expect(DISPLAY_JOBS_MESSAGES.terminatedToast).toContain('{name}');
      expect(DISPLAY_JOBS_MESSAGES.messageSentToast).toContain('{name}');
    });

    // Verifies the lock-out confirm does NOT claim active sessions are terminated — D-16 rejected the
    // prototype's wording precisely because the server contract does not support that claim.
    it('should not claim active sessions are terminated in the lock-out confirm', () => {
      expect(DISPLAY_JOBS_MESSAGES.lockOutConfirm.toLowerCase()).not.toContain('terminated');
    });

    // Verifies the remove-lock confirm states active sessions are unaffected (the deliberate
    // re-divergence back to the prototype's wording for this one line).
    it('should state that active sessions are unaffected in the remove-lock confirm', () => {
      expect(DISPLAY_JOBS_MESSAGES.removeLockConfirm).toBe(
        'Users will be able to log in again. Active sessions are not affected.'
      );
    });

    // Verifies each read-failure string exists, since they are what the component shows when a leg
    // fails rather than leaving an empty grid with no explanation.
    it('should define a failure string for every read', () => {
      expect(DISPLAY_JOBS_MESSAGES.usersReadFailed).toBeTruthy();
      expect(DISPLAY_JOBS_MESSAGES.jobsReadFailed).toBeTruthy();
      expect(DISPLAY_JOBS_MESSAGES.licenseReadFailed).toBeTruthy();
      expect(DISPLAY_JOBS_MESSAGES.lockToggleFailed).toBeTruthy();
    });
  });
});
