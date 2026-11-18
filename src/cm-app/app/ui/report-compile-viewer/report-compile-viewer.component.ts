import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { Subject, of, EMPTY, Observable } from 'rxjs';
import { catchError, switchMap, takeUntil } from 'rxjs/operators';
import { saveAs } from 'file-saver';
import { ReporTrackService, DocumentViewerService } from 'projects/cm-midas-api';
import { NotificationMessage } from 'src/cm-model/notification-message.model';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { StandardReportService } from 'projects/cm-midas-api/api/standardReport.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  ReportDefinitionCompileRequest,
  ReportDefinitionCompileResult,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import { LoaderComponent } from '../spinner/loader.component';

const STORAGE_KEY = 'report-compile-data';

const OUTPUT_EXTENSION_MAP: Record<string, string> = {
  gen: 'pdf',
  excel: 'xlsx',
  text: 'txt',
  pdf: 'pdf',
  standard: 'pdf',
};

/** Persisted once a job is in flight, so a page refresh can reconnect instead of re-compiling. */
interface InFlightJobState {
  jobId: string;
  progress: number;
  statusMessage: string;
}

const isInFlightJobState = (value: unknown): value is InFlightJobState =>
  !!value && typeof (value as InFlightJobState).jobId === 'string';

@Component({
  selector: 'cm-app-report-compile-viewer',
  templateUrl: './report-compile-viewer.component.html',
  styleUrl: './report-compile-viewer.component.scss',
  standalone: true,
  imports: [CommonModule, NgxSpinnerModule, LoaderComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ReportCompileViewerComponent implements OnInit, OnDestroy {
  loading = true;
  error = false;
  progress = 0;
  statusMessage = '';
  reportName = '';

  private output = '';
  private kind = '';
  private userId = '';
  private jobID = '';
  private storageKey = STORAGE_KEY;
  private destroy$ = new Subject<void>();
  private lastProgress = new Map<string, number>();
  private progressAnimationHandle: number | null = null;
  private hasReloadedOnFailure = false;
  private sessionID = '';
  private reportingService = inject(ReportingService);
  messageRef: BsModalRef;

  private readonly storageListener = (event: StorageEvent): void => {
    if (event.key !== 'doc-viewer-session') return;
    const loggedOutSession = parseInt(localStorage.getItem('LOGOUT_SESSION'), 10);
    if (this.sessionID && loggedOutSession === parseInt(this.sessionID, 10)) {
      this.destroy$.next();
      this.showError('Your session has expired. Please close this tab.');
    }
  };

  constructor(
    private cd: ChangeDetectorRef,
    private route: ActivatedRoute,
    private spinner: NgxSpinnerService,
    private reporTrackService: ReporTrackService,
    private documentViewerService: DocumentViewerService,
    private signalRService: SignalRNotificationService,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private standardReportService: StandardReportService
  ) {}

  private get isStandardReport(): boolean {
    return this.kind === 'standard';
  }

  ngOnInit(): void {
    this.loading = true;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    window.addEventListener('storage', this.storageListener);
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.output = params.get('output') || '';
      this.kind = params.get('kind') || '';
      this.userId = params.get('userId') || '';
      // Claim the one-time nonce: read the real sessionID then immediately delete the entry so the
      // URL key is useless to anyone who copies or edits the URL after this point.
      const sessionTokenKey = params.get('sessionTokenKey') || '';
      this.sessionID = sessionTokenKey ? (localStorage.getItem(sessionTokenKey) ?? '') : '';
      if (sessionTokenKey) localStorage.removeItem(sessionTokenKey);
      this.reportName = params.get('name') || 'Report';

      const dynamicKey = params.get('storageKey');
      this.storageKey = dynamicKey || STORAGE_KEY;
      const stored = localStorage.getItem(this.storageKey);
      if (!stored) {
        this.showError('Missing compilation data. Please try again.');
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(stored);
      } catch {
        localStorage.removeItem(this.storageKey);
        this.showError('Missing compilation data. Please try again.');
        return;
      }

      if (isInFlightJobState(parsed)) {
        // Refresh/reload mid-compile: reattach to the existing job instead of starting a new one.
        this.jobID = parsed.jobId;
        this.lastProgress.set(this.jobID, parsed.progress);
        this.progress = parsed.progress;
        this.statusMessage = parsed.statusMessage;
        this.connectSignalR(this.jobID);
        return;
      }

      localStorage.removeItem(this.storageKey);
      this.startCompilation(parsed);
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('storage', this.storageListener);
    this.destroy$.next();
    this.destroy$.complete();
    if (this.progressAnimationHandle) {
      cancelAnimationFrame(this.progressAnimationHandle);
      this.progressAnimationHandle = null;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private startCompilation(compileData: any): void {
    this.statusMessage = 'Starting report compilation...';
    // ReporTrack Print Date/Time uses the user's clock like legacy, not the worker's.
    if (!this.isStandardReport) {
      compileData = { ...compileData, ClientUtcOffsetMinutes: -new Date().getTimezoneOffset() };
    }

    const compile$: Observable<string | null> = this.isStandardReport
      ? this.standardReportService.apiStandardReportCompilePost(compileData).pipe(
          catchError(() => {
            this.showError('Failed to compile report');
            return of(null);
          })
        )
      : this.kind === 'definition'
        ? this.startDefinitionCompile(compileData as ReportDefinitionCompileRequest)
        : this.reporTrackService.apiReporTrackCompilereportPost(compileData).pipe(
          catchError(() => {
            this.showError('Failed to compile report');
            return of(null);
          })
        );

    this.documentViewerService
      .workerStatus()
      .pipe(
        takeUntil(this.destroy$),
        switchMap((status) => {
          if (!status?.isWorkerRunning) {
            this.showError(
              'Service is currently unavailable. Please try again later or contact your admin if the issue persists.'
            );
            return EMPTY;
          }
          return compile$;
        }),
        catchError(() => {
          this.showError('Failed to start report compilation');
          return EMPTY;
        })
      )
      .subscribe((jobId) => {
        if (jobId) {
          this.jobID = jobId;
          this.persistJobState();
          this.connectSignalR(jobId);
        }
      });
  }

  private persistJobState(): void {
    if (!this.jobID) return;
    const state: InFlightJobState = {
      jobId: this.jobID,
      progress: this.progress,
      statusMessage: this.statusMessage,
    };
    localStorage.setItem(this.storageKey, JSON.stringify(state));
  }

  private clearJobState(): void {
    localStorage.removeItem(this.storageKey);
  }

  /**
   * `kind=definition` — the Report Definition editor's compile of its IN-MEMORY definition (E9,
   * `ReporTrackReportStart`), so an unsaved definition compiles without a save. The endpoint either starts the job,
   * refuses with a message (legacy `CheckReport(True)`), or asks legacy's Cartesian Yes/No first — answered here and
   * re-posted with `CartesianConfirmed`. Output then follows the same SignalR / result path as every other compile.
   */
  private startDefinitionCompile(request: ReportDefinitionCompileRequest): Observable<string | null> {
    return this.reportingService.startDefinitionCompile(request).pipe(
      switchMap((result: ReportDefinitionCompileResult) => {
        if (result?.JobId) {
          if (result.WarningMessage) {
            this.statusMessage = result.WarningMessage;
          }
          return of(result.JobId);
        }
        if (result?.ConfirmationMessage) {
          return this.askCartesian(result.ConfirmationMessage).pipe(
            switchMap((confirmed) => this.startDefinitionCompile({ ...request, CartesianConfirmed: confirmed }))
          );
        }
        this.showError(result?.Message || 'Failed to compile report');
        return of(null);
      }),
      catchError(() => {
        this.showError('Failed to compile report');
        return of(null);
      })
    );
  }

  /** Legacy's Yes/No Cartesian question; resolves to the answer (a dismiss is No). */
  private askCartesian(message: string): Observable<boolean> {
    const answer$ = new Subject<boolean>();
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(takeUntil(this.destroy$)).subscribe(() => {
      answer$.next(ref?.content?.value === 'Yes');
      answer$.complete();
    });
    return answer$.asObservable();
  }

  private connectSignalR(jobId: string): void {
    this.signalRService.startConnection(`${this.environmentService.HubURL}`, jobId);

    this.signalRService.notifications$.pipe(takeUntil(this.destroy$)).subscribe((notif: NotificationMessage) => {
      if (!notif) return;

      const prevPercent = this.lastProgress.get(this.jobID) ?? 0;
      const incomingPercent = Number(notif.percent) || 0;

      this.percentageProgressUpdate(this.progress, incomingPercent);
      this.lastProgress.set(this.jobID, Math.max(prevPercent, incomingPercent));

      if (notif.status === 'Completed') {
        this.statusMessage = 'Compilation completed! Loading output...';
        this.percentageProgressUpdate(this.progress, 100, 600);
        this.persistJobState();

        setTimeout(() => this.retrieveCompiledOutput(), 1000);
        return;
      }

      if (notif.type === 0 && notif.status === 'Error') {
        if (
          (notif.message === 'Compilaton stopped.There is some issue with the report.' ||
            notif.message === 'FileStreamData not found.' ||
            notif.message?.includes('Compile Query')) &&
          !this.hasReloadedOnFailure
        ) {
          this.hasReloadedOnFailure = true;
          this.persistJobState();
          setTimeout(() => window.location.reload(), 1000);
        } else {
          this.showError(notif.message || 'Report compilation failed');
        }
        this.cd.detectChanges();
        return;
      }

      if (notif.message) {
        this.statusMessage = notif.message;
      }
      this.persistJobState();
      this.cd.detectChanges();
    });
  }

  private retrieveCompiledOutput(): void {
    const result$: Observable<string[] | null> = this.isStandardReport
      ? this.standardReportService.apiStandardReportCompileresultUserIdJobIdGet(this.userId, this.jobID)
      : this.reporTrackService.apiReporTrackCompilereportresultUserIdJobIdGet(this.userId, this.jobID);

    result$
      .pipe(
        takeUntil(this.destroy$),
        catchError(() => {
          this.showError('Failed to retrieve compiled output');
          return of(null);
        })
      )
      .subscribe((filePaths: string[]) => {
        if (!filePaths || filePaths.length === 0) {
          this.showError('No output files were generated');
          return;
        }

        const filePath = filePaths[0];
        this.clearJobState();

        if (this.output === 'standard' || this.output === 'gen') {
          this.openPdfViewer(filePath);
        } else {
          const extension = OUTPUT_EXTENSION_MAP[this.output] || 'pdf';
          this.downloadFile(filePath, this.buildFileName(extension));
        }
      });
  }

  private downloadFile(filePath: string, fileName: string): void {
    this.statusMessage = 'Downloading file...';
    this.documentViewerService
      .downloadDocumentViewer(filePath)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob: Blob) => {
          saveAs(blob, fileName);
          this.loading = false;
          this.spinner.hide();
          window.close();
        },
        error: () => {
          this.showError('Failed to download report file');
        },
      });
  }

  private openPdfViewer(filePath: string): void {
    const baseHref = window.location.href.substring(0, window.location.href.indexOf('#'));
    // Forward via a fresh nonce — the pdf-viewer claims and deletes it on load.
    const sessionTokenKey = `pdf-session-${Date.now()}`;
    localStorage.setItem(sessionTokenKey, this.sessionID);
    const url =
      `${baseHref}#/pdf-viewer?filePath=${encodeURIComponent(filePath)}` +
      `&name=${encodeURIComponent(this.reportName)}` +
      `&sessionTokenKey=${encodeURIComponent(sessionTokenKey)}`;
    window.location.href = url;
  }

  private buildFileName(extension: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${this.reportName}_${timestamp}.${extension}`;
  }

  private showError(message: string): void {
    this.clearJobState();
    this.error = true;
    this.statusMessage = message;
    this.loading = false;
    this.spinner.hide();
    this.openMessage(
      '',
      message,
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
      true
    );
  }

  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    responsebuttons: ModalResponseButton[] = [],
    closeOnDismiss: boolean
  ) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: responsebuttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);
    this.messageRef.onHide.subscribe(() => {
      if (closeOnDismiss) {
        window.close();
      }
    });
  }

  private percentageProgressUpdate(from: number, to: number, durationMs = 400) {
    if (this.progressAnimationHandle) {
      cancelAnimationFrame(this.progressAnimationHandle);
      this.progressAnimationHandle = null;
    }

    from = Math.max(0, Math.min(100, from ?? 0));
    to = Math.max(0, Math.min(100, to ?? 0));

    if (to === from) {
      this.progress = to;
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      this.progress = Math.round(from + (to - from) * eased);
      this.cd.detectChanges();
      if (t < 1) {
        this.progressAnimationHandle = requestAnimationFrame(step);
      } else {
        this.progressAnimationHandle = null;
        this.progress = to;
      }
    };
    this.progressAnimationHandle = requestAnimationFrame(step);
  }
}
