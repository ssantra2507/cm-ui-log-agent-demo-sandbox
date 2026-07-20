import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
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
import { StandardReportService } from 'src/cm-services/reporting/standard-report.service';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { LoaderComponent } from '../spinner/loader.component';

const STORAGE_KEY = 'report-compile-data';

const OUTPUT_EXTENSION_MAP: Record<string, string> = {
  gen: 'pdf',
  excel: 'xlsx',
  text: 'txt',
  pdf: 'pdf',
  standard: 'pdf',
};

@Component({
  selector: 'cm-app-report-compile-viewer',
  templateUrl: './report-compile-viewer.component.html',
  styleUrl: './report-compile-viewer.component.scss',
  standalone: true,
  imports: [CommonModule, NgxSpinnerModule, LoaderComponent],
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
  private destroy$ = new Subject<void>();
  private lastProgress = new Map<string, number>();
  private progressAnimationHandle: number | null = null;
  private hasReloadedOnFailure = false;
  messageRef: BsModalRef;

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

  /** True when this compile flow is a Standard Report (M/MUMPS text → PDF), not a ReporTrack report.
   *  Keyed off the explicit `kind` query param — NOT `output`. `output=standard` is just the
   *  "Standard Window" output device available to ReporTrack reports and must not route them here. */
  private get isStandardReport(): boolean {
    return this.kind === 'standard';
  }

  ngOnInit(): void {
    this.loading = true;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.output = params.get('output') || '';
      this.kind = params.get('kind') || '';
      this.userId = params.get('userId') || '';
      this.reportName = params.get('name') || 'Report';

      const dynamicKey = params.get('storageKey');
      const key = dynamicKey || STORAGE_KEY;
      const stored = localStorage.getItem(key);
      if (!stored) {
        this.showError('Missing compilation data. Please try again.');
        return;
      }
      localStorage.removeItem(key);

      const compileData = JSON.parse(stored);
      this.startCompilation(compileData);
    });
  }

  ngOnDestroy(): void {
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

    // Standard reports run through a distinct WebAPI pipeline (StandardReportController)
    // that renders M/MUMPS text to PDF. ReporTrack tabular reports use the ReporTrack pipeline.
    const compile$: Observable<string | null> = this.isStandardReport
      ? this.standardReportService.compile(compileData).pipe(
          catchError(() => {
            this.showError('Failed to compile report');
            return of(null);
          })
        )
      : this.reporTrackService.apiReporTrackCompileReportPost(compileData).pipe(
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
          this.connectSignalR(jobId);
        }
      });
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
      this.cd.detectChanges();
    });
  }

  private retrieveCompiledOutput(): void {
    const result$: Observable<string[] | null> = this.isStandardReport
      ? this.standardReportService.getCompileResult(this.userId, this.jobID)
      : this.reporTrackService.apiReporTrackGetCompileReportResultGet(this.userId, this.jobID);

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
    const url = `${baseHref}#/pdf-viewer?filePath=${encodeURIComponent(filePath)}&name=${encodeURIComponent(
      this.reportName
    )}`;
    window.location.href = url;
  }

  private buildFileName(extension: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${this.reportName}_${timestamp}.${extension}`;
  }

  private showError(message: string): void {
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
