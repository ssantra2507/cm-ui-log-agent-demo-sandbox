import { Injectable, inject } from '@angular/core';
import { AccessLog, MidasFunctions } from 'projects/cm-midas-api';
import { filter, switchMap, take } from 'rxjs/operators';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService, CoreService, OpenitemsService } from 'src/cm-services/public-api';

export interface SmarTrackDefinitionAccessSession {
  functionCode: MidasFunctions;
  id: number;
  closed: boolean;
  dataSaved: boolean;
}

interface PillAccessSession {
  session: SmarTrackDefinitionAccessSession;
  live: boolean;
}

@Injectable({ providedIn: 'root' })
export class SmarTrackDefinitionAccessLogService {
  private readonly accessLogService = inject(AccessLogService);
  private readonly coreService = inject(CoreService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly openItemsService = inject(OpenitemsService);
  private readonly pills = new Map<number, PillAccessSession>();
  /** A session handed from a landing to the editor pill it opens, one per function code (STDF / STDW). */
  private readonly handedOff = new Map<MidasFunctions, SmarTrackDefinitionAccessSession>();

  constructor() {
    this.openItemsService.pillCloseEvent.subscribe((event) => {
      const pill = this.pills.get(event?.id);
      if (pill && !pill.live && (event.closeDirtyForm || !this.openItemsService.getItemProp(event.id, 'isDirty'))) {
        this.close(pill.session, false);
      }
    });
  }

  open(functionCode: MidasFunctions): SmarTrackDefinitionAccessSession {
    const session = this.resume(functionCode, 0);
    if (!this.isLoggedIn()) {
      return session;
    }
    this.coreService
      .getFunctionDefn(functionCode)
      .pipe(
        take(1),
        filter((definition) => !!definition?.LogAccessEntryGenerically),
        switchMap(() => this.accessLogService.addAuditLog(this.buildLog(functionCode, true, 0, false)))
      )
      .subscribe({
        next: (id: number) => {
          session.id = id;
          if (session.closed) {
            this.postExit(session);
          }
        },
        error: (err) => console.error('Failed to create entry access log:', err),
      });
    return session;
  }

  restore(pillId: number, functionCode: MidasFunctions, storedId: number): SmarTrackDefinitionAccessSession | null {
    const pill = this.pills.get(pillId);
    if (pill && !pill.session.closed) {
      return pill.session;
    }
    return storedId > 0 ? this.resume(functionCode, storedId) : null;
  }

  close(session: SmarTrackDefinitionAccessSession | null, dataSaved: boolean): void {
    if (!session || session.closed) {
      return;
    }
    session.closed = true;
    session.dataSaved = dataSaved;
    this.forget(session);
    this.postExit(session);
  }

  attach(pillId: number, session: SmarTrackDefinitionAccessSession | null): void {
    if (session && !session.closed) {
      this.pills.set(pillId, { session, live: true });
    } else {
      this.pills.delete(pillId);
    }
  }

  detach(pillId: number): void {
    const pill = this.pills.get(pillId);
    if (pill) {
      pill.live = false;
    }
  }

  /** Hands a session to the next page of the same function code (landing → editor pill). */
  handOff(functionCode: MidasFunctions, session: SmarTrackDefinitionAccessSession | null): void {
    this.forget(session);
    if (session) {
      this.handedOff.set(functionCode, session);
    } else {
      this.handedOff.delete(functionCode);
    }
  }

  /** Takes the session handed off for `functionCode`, once; null when there is none or it was closed meanwhile. */
  takeHandOff(functionCode: MidasFunctions): SmarTrackDefinitionAccessSession | null {
    const session = this.handedOff.get(functionCode) ?? null;
    this.handedOff.delete(functionCode);
    return session && !session.closed ? session : null;
  }

  private resume(functionCode: MidasFunctions, id: number): SmarTrackDefinitionAccessSession {
    return { functionCode, id, closed: false, dataSaved: false };
  }

  private forget(session: SmarTrackDefinitionAccessSession | null): void {
    this.pills.forEach((pill, pillId) => {
      if (pill.session === session) {
        this.pills.delete(pillId);
      }
    });
  }

  private postExit(session: SmarTrackDefinitionAccessSession): void {
    if (!(session.id > 0) || !this.isLoggedIn()) {
      return;
    }
    const log = this.buildLog(session.functionCode, false, session.id, session.dataSaved);
    session.id = 0;
    this.accessLogService.addAuditLog(log).subscribe({
      error: (err) => console.error('Failed to create exit access log:', err),
    });
  }

  private isLoggedIn(): boolean {
    return this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn;
  }

  private buildLog(functionCode: MidasFunctions, entryLog: boolean, oid: number, dataSaved: boolean): AccessLog {
    const accessLog = GetDefaultAccessLog();
    accessLog.FunctionCode = functionCode;
    accessLog.Action = null;
    accessLog.DataSaved = dataSaved;
    accessLog.EntryLog = entryLog;
    accessLog.OID = oid;
    accessLog.GenericID = null;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.NonPatientName = '';
    return accessLog;
  }
}
