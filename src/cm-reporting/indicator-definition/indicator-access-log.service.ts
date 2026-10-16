import { Injectable, inject } from '@angular/core';
import { AccessLog, MidasFunctions } from 'projects/cm-midas-api';
import { filter, switchMap, take } from 'rxjs/operators';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService, CoreService, OpenitemsService } from 'src/cm-services/public-api';

export interface IndicatorAccessSession {
  functionCode: MidasFunctions;
  id: number;
  closed: boolean;
  dataSaved: boolean;
}

interface PillAccessSession {
  session: IndicatorAccessSession;
  live: boolean;
}

@Injectable({ providedIn: 'root' })
export class IndicatorAccessLogService {
  private readonly accessLogService = inject(AccessLogService);
  private readonly coreService = inject(CoreService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly openItemsService = inject(OpenitemsService);
  private readonly pills = new Map<number, PillAccessSession>();
  private handedOff: IndicatorAccessSession | null = null;

  constructor() {
    this.openItemsService.pillCloseEvent.subscribe((event) => {
      const pill = this.pills.get(event?.id);
      if (pill && !pill.live && (event.closeDirtyForm || !this.openItemsService.getItemProp(event.id, 'isDirty'))) {
        this.close(pill.session, false);
      }
    });
  }

  open(functionCode: MidasFunctions): IndicatorAccessSession {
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

  restore(pillId: number, functionCode: MidasFunctions, storedId: number): IndicatorAccessSession | null {
    const pill = this.pills.get(pillId);
    if (pill && !pill.session.closed) {
      return pill.session;
    }
    return storedId > 0 ? this.resume(functionCode, storedId) : null;
  }

  close(session: IndicatorAccessSession | null, dataSaved: boolean): void {
    if (!session || session.closed) {
      return;
    }
    session.closed = true;
    session.dataSaved = dataSaved;
    this.forget(session);
    this.postExit(session);
  }

  attach(pillId: number, session: IndicatorAccessSession | null): void {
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

  handOff(session: IndicatorAccessSession | null): void {
    this.forget(session);
    this.handedOff = session;
  }

  takeHandOff(): IndicatorAccessSession | null {
    const session = this.handedOff;
    this.handedOff = null;
    return session && !session.closed ? session : null;
  }

  private resume(functionCode: MidasFunctions, id: number): IndicatorAccessSession {
    return { functionCode, id, closed: false, dataSaved: false };
  }

  private forget(session: IndicatorAccessSession | null): void {
    this.pills.forEach((pill, pillId) => {
      if (pill.session === session) {
        this.pills.delete(pillId);
      }
    });
  }

  private postExit(session: IndicatorAccessSession): void {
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
