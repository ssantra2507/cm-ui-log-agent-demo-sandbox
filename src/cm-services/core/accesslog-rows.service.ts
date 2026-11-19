import { Injectable, Injector } from '@angular/core';
import { forkJoin, map, Observable, of, ReplaySubject } from 'rxjs';
import { AccessLog, AccessLogAction } from 'projects/cm-midas-api';
import { AccessLogService } from './accesslog.service';

/** One row a page has written and not yet closed (AB#1778958). `log` is the entry as posted; the exit is the same
 * row with `EntryLog: false` and `OID` = the ^MPLOG id. */
interface OpenAccessRow {
  /** ^MPLOG id returned by the entry post; null while the post is in flight */
  id: number | null;
  /** the entry row as posted (Action / Data Saved are re-sent on the exit) */
  log: AccessLog;
  /** posted through the blank-Action door (addNoActionAuditLog) - the exit goes through it too */
  noAction?: boolean;
  /** the page closed while the entry post was in flight: post the exit as soon as the id arrives */
  closeOnId?: boolean;
  /** emits and completes once the exit of a row closed while its entry post was in flight has been sent (or the
   * entry failed) - lets a caller that must not proceed before the exits are sent (logout) wait for it */
  exitDone?: ReplaySubject<void>;
}

/** session storage key of the ledger, so a refresh (which drops every pill) can still close the rows */
const OPEN_ROWS_STORAGE_KEY = 'AccessLogOpenRows';

/** Scope key of the page shown in footer pill `pillIndex` - shared by ModuleComponent and the open-items service,
 * so a pill closed from the footer while in the background closes the rows of its page. */
export const accessLogPillScope = (pillIndex: number): string => 'pill:' + pillIndex;

/**
 * AB#1778958 — the rows each open page has written, keyed by the page's scope (`pill:<n>`, sub-scopes
 * `pill:<n>:<part>`). Every row a page writes — its Access row on open, one Create / Modify row per Save — stays open
 * (blank Date/Time Out) until the page closes; the close then exits all of them at once, so they share the close
 * time as their Date/Time Out.
 *
 * Rows are posted through AccessLogService (`addAuditLog(log, keepOpen)`), resolved only when a row is written, so
 * this service adds no construction-time dependency anywhere it is injected.
 */
@Injectable({
  providedIn: 'root',
})
export class AccessLogRowsService {
  /** open rows per scope */
  private openRows = new Map<string, OpenAccessRow[]>();

  constructor(private injector: Injector) {
    this.restoreOpenRows();
  }

  private get accessLogService(): AccessLogService {
    return this.injector.get(AccessLogService);
  }

  /** Writes an entry row into a page's scope and keeps it open until closeScope. With no scope the row has no page
   * to close it, so it is closed as soon as it is written.
   * @param scope the page's scope key, or null for a row with no page
   * @param log the row to write (OID: a record OID, never an ^MPLOG id)
   * @param noAction post through the blank-Action door (AccessLogService.addNoActionAuditLog)
   * @return the ^MPLOG id of the row
   */
  public openRow(scope: string | null, log: AccessLog, noAction = false): Observable<number> {
    const entry: AccessLog = { ...log, EntryLog: true };
    const row: OpenAccessRow = { id: null, log: entry, noAction, closeOnId: !scope };
    if (scope) {
      const rows = this.openRows.get(scope) ?? [];
      rows.push(row);
      this.openRows.set(scope, rows);
    }
    const result = new ReplaySubject<number>(1);
    const post = noAction
      ? this.accessLogService.addNoActionAuditLog(entry, true)
      : this.accessLogService.addAuditLog(entry, true);
    // not on any page subSink - a page closing right after must not cancel it in flight (CF-034)
    post?.subscribe({
      next: (logID: number) => {
        row.id = logID > 0 ? logID : null;
        if (row.closeOnId) {
          this.postExit(row);
        } else {
          this.storeOpenRows();
        }
        result.next(logID);
        result.complete();
      },
      error: (err) => {
        if (scope) {
          this.removeRow(scope, row);
        }
        // nothing was written, so there is no exit to wait for
        row.closeOnId = false;
        this.settleExit(row);
        result.error(err);
      },
    });
    return result.asObservable();
  }

  /** Whether the page's scope has a row still open (written, or in flight). */
  public hasOpenRows(scope: string): boolean {
    return (this.openRows.get(scope)?.length ?? 0) > 0;
  }

  /** Whether ^MPLOG row `id` is one of the page's open rows (written through openRow). */
  public isTrackedRow(scope: string, id: number): boolean {
    return id > 0 && !!this.openRows.get(scope)?.some((r) => r.id === id);
  }

  /** A Delete takes over the page's open Access row, as legacy (the form's entry row is exited as Delete).
   * Returns false when the scope has no open Access row. */
  public retagAccessRow(scope: string, changes: Partial<AccessLog>): boolean {
    const row = this.openRows.get(scope)?.find((r) => r.log.Action === AccessLogAction.Access && !r.noAction);
    if (!row) {
      return false;
    }
    row.log = { ...row.log, ...changes, EntryLog: true };
    this.storeOpenRows();
    return true;
  }

  /** Closes every row of the scope and of its sub-scopes (`<scope>:<part>`): one exit per row, all at the same
   * moment, each re-sending the row's own Action / Data Saved. A row still in flight is closed when its id arrives.
   * Safe to call more than once.
   * @return completes once every exit has been sent (or failed) - a caller that must not end the session before the
   * exits are processed (logout) waits on it; every other caller can ignore it. The exits are already in flight
   * whether or not it is subscribed to. */
  public closeScope(scope: string): Observable<void> {
    const rows = [...this.openRows.keys()]
      .filter((key) => key === scope || key.startsWith(scope + ':'))
      .flatMap((key) => {
        const keyRows = this.openRows.get(key);
        this.openRows.delete(key);
        return keyRows;
      });
    const pending: Observable<void>[] = rows.map((row) => {
      if (row.id > 0) {
        return this.postExit(row);
      }
      // the entry post is still in flight: its exit goes out as soon as the id arrives
      row.closeOnId = true;
      row.exitDone ??= new ReplaySubject<void>(1);
      return row.exitDone.asObservable();
    });
    this.storeOpenRows();
    return this.allDone(pending);
  }

  /** Closes the rows of the page shown in footer pill `pillIndex` - a pill closed from the footer while in the
   * background, or by Close All, never runs its page's close. */
  public closePillScope(pillIndex: number): Observable<void> {
    return this.closeScope(accessLogPillScope(pillIndex));
  }

  /** Closes the rows of every open page - logout, and the refresh that drops every pill.
   * @return completes once every exit has been sent (see closeScope) */
  public closeAllScopes(): Observable<void> {
    const pending: Observable<void>[] = [];
    [...this.openRows.keys()].forEach((key) => {
      if (this.openRows.has(key)) {
        pending.push(this.closeScope(key));
      }
    });
    return this.allDone(pending);
  }

  /** Forgets every open row without posting - the session is already gone (timeout, expiry), so an exit would only
   * fail. Those rows keep a blank Date/Time Out, as legacy when the application is killed. */
  public discardAllScopes(): void {
    this.openRows.forEach((rows) =>
      rows.forEach((row) => {
        row.closeOnId = false;
        this.settleExit(row);
      })
    );
    this.openRows.clear();
    this.storeOpenRows();
  }

  /** Posts the exit of an open row: the same row with EntryLog false and OID = its ^MPLOG id.
   * @return completes once the exit has been sent (or failed) */
  private postExit(row: OpenAccessRow): Observable<void> {
    const done = new ReplaySubject<void>(1);
    const finish = () => {
      done.next();
      done.complete();
      this.settleExit(row);
    };
    if (!(row.id > 0)) {
      finish();
      return done.asObservable();
    }
    const exit: AccessLog = { ...row.log, EntryLog: false, OID: row.id };
    row.id = null;
    const post = row.noAction ? this.accessLogService.addNoActionAuditLog(exit) : this.accessLogService.addAuditLog(exit);
    if (!post) {
      finish();
      return done.asObservable();
    }
    post.subscribe({
      error: (err) => {
        console.error('Error adding audit log', err);
        finish();
      },
      complete: finish,
    });
    return done.asObservable();
  }

  /** Releases whoever waits for a row that was closed while its entry post was in flight. */
  private settleExit(row: OpenAccessRow): void {
    row.exitDone?.next();
    row.exitDone?.complete();
    row.exitDone = undefined;
  }

  /** One observable that completes when all of `pending` have (immediately when there is nothing pending). */
  private allDone(pending: Observable<void>[]): Observable<void> {
    return pending.length
      ? (forkJoin(pending) as Observable<unknown[]>).pipe(map((): void => undefined))
      : of(undefined);
  }

  /** Drops a row whose entry post failed (nothing was written). */
  private removeRow(scope: string, row: OpenAccessRow): void {
    const rows = this.openRows.get(scope)?.filter((r) => r !== row);
    if (rows?.length) {
      this.openRows.set(scope, rows);
    } else {
      this.openRows.delete(scope);
    }
    this.storeOpenRows();
  }

  /** Mirrors the written rows (those with an id) into session storage, so they can be closed after a refresh. */
  private storeOpenRows(): void {
    try {
      const stored: Record<string, OpenAccessRow[]> = {};
      this.openRows.forEach((rows, scope) => {
        const written = rows.filter((r) => r.id > 0).map((r) => ({ id: r.id, log: r.log, noAction: r.noAction }));
        if (written.length) {
          stored[scope] = written;
        }
      });
      if (Object.keys(stored).length) {
        sessionStorage.setItem(OPEN_ROWS_STORAGE_KEY, JSON.stringify(stored));
      } else {
        sessionStorage.removeItem(OPEN_ROWS_STORAGE_KEY);
      }
    } catch {
      // storage unavailable or full - the rows still close in this session
    }
  }

  /** Reloads the rows written before a refresh (closed by closeAllScopes when the open items are rebuilt). */
  private restoreOpenRows(): void {
    try {
      const stored = JSON.parse(sessionStorage.getItem(OPEN_ROWS_STORAGE_KEY) ?? 'null') as Record<
        string,
        OpenAccessRow[]
      > | null;
      Object.entries(stored ?? {}).forEach(([scope, rows]) => {
        if (Array.isArray(rows) && rows.length) {
          this.openRows.set(scope, rows);
        }
      });
    } catch {
      // nothing to restore
    }
  }
}
