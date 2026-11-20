import {
  ChangeDetectorRef,
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  EventEmitter,
  Output,
  CUSTOM_ELEMENTS_SCHEMA,
  Input,
  ViewChild,
  ElementRef,
  inject,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl, Title } from '@angular/platform-browser';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { Configuration } from 'projects/cm-midas-api/configuration';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { SubSink } from 'subsink';
import { ActivatedRoute } from '@angular/router';
import { GetDocumentRequest } from 'projects/cm-midas-api/model/getDocumentRequest';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import {
  ReportType,
  extReporTrackDocument,
} from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { Observable, forkJoin, Subscription, of, Subject, EMPTY } from 'rxjs';
import { catchError, map, switchMap, takeUntil, finalize } from 'rxjs/operators';
import { saveAs } from 'file-saver';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { GetAddDocToListRequest } from 'projects/cm-midas-api/model/getAddDocToListRequest';
import { MergeDocxToPdfRequest } from 'projects/cm-midas-api/model/mergeDocxToPdfRequest';
import { NotificationMessage } from 'src/cm-model/notification-message.model';
import JSZip from 'jszip';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { ReporTrackReportParameter } from 'projects/cm-midas-api';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { GeneratedDocumentFile } from 'projects/cm-midas-api/model/generatedDocumentFile';
import { DocumentGenerateRequest, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { DocumentListPopupComponent } from '../document-list-popup/document-list-popup.component';
import { buildDocumentSelectGrid } from '../document-list-popup/document-select-columns';
import { LoaderComponent } from '../spinner/loader.component';
import { UserpromptsComponent } from '../../userprompts/userprompts.component';

/** The job's temp data (display values, tracking data) is gone — the viewer has been open past its lifetime. */
const DOCUMENT_DATA_EXPIRED = 'Document data is no longer available. Please regenerate the document.';

/** Persisted once a job is in flight, so a page refresh can reconnect instead of re-fetching/re-compiling. */
interface InFlightDocumentJobState {
  jobId: string;
  documentName: string;
  progress: number;
  statusMessage: string;
}

const isInFlightDocumentJobState = (value: unknown): value is InFlightDocumentJobState =>
  !!value &&
  typeof (value as InFlightDocumentJobState).jobId === 'string' &&
  typeof (value as InFlightDocumentJobState).documentName === 'string';

@Component({
  selector: 'cm-app-document-viewer',
  templateUrl: './document-viewer.component.html',
  styleUrl: './document-viewer.component.scss',
  standalone: true,
  imports: [CommonModule, NgxSpinnerModule, LoaderComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DocumentViewerComponent implements OnInit, OnDestroy {
  title = 'Document Viewer';
  cancelSubscription: Subscription;
  documentName: string = '';
  isNewDocument: boolean = false;
  showDownloadOptions = false;
  showDocumentListOptions = false;
  selectedOptionKey: number | null = null;
  paginator = true;
  @Input() isInquiry;
  public isSingle;
  @Output() getEpisode = new EventEmitter<{ key: number; icon: string; text: string }>();
  files: string[];
  messageRef: BsModalRef;

  frameSource: SafeResourceUrl;
  hasReloadedOnFailure: boolean;
  fileIndex: number = 0;
  iframeUrlDoc: string;
  public bsModalRef: BsModalRef;
  completionDone:boolean;

  // Pagination fields
  paging = {
    BatchNumber: 1,
    TotalBatches: 35,
  };
  private popupRef: BsModalRef;
  loading: boolean = true;
  public subSink = new SubSink();
  numOfDocuments;
  filePath: string;
  decodedString: string;
  public documentDetails: ReporTrackDocument;
  jobID: string;
  statusMessage: string;
  error: boolean = false;
  progress = 0;
  currentPage = 1;
  documentList = false;
  documents = [];
  DocsToAdd: number[];
  docAddedList: number[] = [];
  isTabDevice: boolean;
  wasEdited: boolean = false;
  editedPages = new Set<number>();
  userId: string;
  sessionID: string;
  private destroy$ = new Subject<void>();
  private lastProgress = new Map<string, number>();
  private progressAnimationHandle: number | null = null;
  public isDocTypeWordDocument: boolean = false;
  // Legacy hides Add to Document List for definition Generate (no tracking data, WordDocumentPreview.vb:366)
  public isDefinitionPreview: boolean = false;
  type: string = 'not-scheduled';
  buttonsDisabled: boolean;
  @ViewChild('devExpressIframe') iFrame!: ElementRef<HTMLIFrameElement>;
  functionCode: string | null;
  downloadId: string | null;
  outputOption: string | null;
  private reportingService = inject(ReportingService);
  private titleService = inject(Title);
  /** For `downloadMergedPdf()` — see the comment there for why the generated client is bypassed. */
  private httpClient = inject(HttpClient);
  private configuration = inject(Configuration, { optional: true });
  /** Report FriendlyName — legacy preview/chooser captions use it before the report name (WordDocumentPreview.vb:987-1008). */
  friendlyName: string | null = null;
  private compileDataStorageKey: string | null;
  selectionCriteria?: Array<ReporTrackReportParameter>;
  public schedOid: string;
  public schedItemIndex: number | null = null;
  constructor(
    private cd: ChangeDetectorRef,
    public sanitizer: DomSanitizer,
    private environmentService: EnvironmentService,
    private modalService: BsModalService,
    private reportService: ReporTrackService,
    private spinner: NgxSpinnerService,
    private route: ActivatedRoute,
    private documentViewerService: DocumentViewerService,
    private documentReport: DocumentViewerService,
    protected toastService: ToastNotificationService,
    protected modalRef: BsModalRef,
    private authenticationService: AuthenticationService,
    protected reporTrackService: ReporTrackService,
    private signalRService: SignalRNotificationService,
    private envService: EnvironmentService,
    private scheduleReportingService: ScheduleReportingService
  ) {
    this.isTabDevice = isIOSDevice();
    window.addEventListener('storage', this.storageListener);
  }
  openPrompt$<T>(prompts): Observable<T | null> {
    return new Observable((observer) => {
      const modalOptions = Utilities.getModalOptions<UserpromptsComponent>(
        {
          title: 'Insert Text',
          prompts,
          functionCode: this.functionCode,
        },
        'change-password-modal'
      );
      const bsModalRef = this.modalService.show(UserpromptsComponent, modalOptions);
      bsModalRef.content?.save.subscribe((userPrompts) => {
        observer.next(userPrompts);
        observer.complete();
        bsModalRef.hide();
      });

      bsModalRef.onHidden?.subscribe(() => {
        observer.next(null);
        observer.complete();
      });
    });
  }
  ngOnInit(): void {
    this.loading = true;
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loading = true;

    // cleanup subscription on destroy
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.type = params.get('type');
    });

    // cleanup subscription on destroy
    this.route.queryParamMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.isSingle = params.get('isSingle');
      this.userId = params.get('userId');
      this.sessionID = params.get('sessionID');
      this.downloadId = params.get('downloadId');
      this.schedOid = params.get('schedOid');
      this.documentName = params.get('name');
      const rawIndex = params.get('index');
      this.schedItemIndex = rawIndex != null && rawIndex !== '' ? Number(rawIndex) : null;
      if (this.schedItemIndex != null && Number.isNaN(this.schedItemIndex)) {
        this.schedItemIndex = null;
      }
    });

    const userId = parseInt(this.userId);
    const sessionID = parseInt(this.sessionID);
    let functionCode;
    let patientOID;
    let encounterOID;
    let episodeOID;
    let selectedPatients = [];
    let userReportName: string | null = null;
    let isGroupItem = false;

    if (this.type === 'scheduled' && this.schedOid) {
      // ── Scheduled report: call API, show spinner, display files when ready ──
      this.isDocTypeWordDocument = true;
      const capturedItemIndex = this.schedItemIndex;
      this.scheduleReportingService
        .schedReportPreview(this.schedOid)
        .pipe(
          takeUntil(this.destroy$),
          switchMap((schedReportResults) => {
            const promptItems: (string | null)[] = [];
            const reportItems =
              schedReportResults?.ReporTrackDocumentItems?.[0]?.ReporTrackDocument?.Report?.ReportItems ?? [];
            this.friendlyName =
              schedReportResults?.ReporTrackDocumentItems?.[capturedItemIndex ?? 0]?.ReporTrackDocument?.Report
                ?.FriendlyName || null;

            reportItems.forEach((item) => {
              if (!item.DisplayName) return;
              if (item.DisplayName.includes('Prompt')) {
                const match = item.DisplayName.match(/^Prompt\s*(\d+)\s*(.*)$/i);
                if (match) {
                  promptItems[parseInt(match[1], 10) - 1] = match[2]?.trim() || null;
                } else {
                  promptItems.push(null);
                }
              }
            });

            if (promptItems.length > 0) {
              return this.openPrompt$<{ [key: string]: string }>(promptItems).pipe(
                switchMap((userPrompts) => {
                  return this.scheduleReportingService.schedReportPreviewAsyncDocuments({
                    SchedReportResults: schedReportResults,
                    userPrompts: userPrompts ?? {},
                    ...(capturedItemIndex != null && { ItemIndex: capturedItemIndex }),
                  });
                })
              );
            }

            return this.scheduleReportingService.schedReportPreviewAsyncDocuments({
              SchedReportResults: schedReportResults,
              ...(capturedItemIndex != null && { ItemIndex: capturedItemIndex }),
            });
          }),
          finalize(() => {
            // Ensure loading state and spinner are always cleaned up
            this.loading = false;
            this.spinner.hide();
          })
        )
        .subscribe({
          next: (response) => {
            if (response.JobId != null) {
              this.jobID = response.JobId;
            }
            const files = response.DocumentFiles ?? [];
            if (files.length) {
              this.displayScheduledFiles(files);
            } else {
              this.showScheduledError(
                'There are no records to match the requested document. You may wish to review Selection Criteria for this document.'
              );
            }
          },
          error: (err: unknown) => {
            console.error('Failed to preview scheduled report:', err);
            this.showScheduledError('Failed to preview scheduled report');
          },
        });
    } else if (this.route.snapshot.queryParamMap.get('kind') === 'definition') {
      this.startDefinitionJob(userId);
    } else if (this.tryResumeDocumentJob(userId)) {
      // Refresh/reload mid-generation: reattached to the existing job in tryResumeDocumentJob.
    } else {
      this.route.queryParamMap
        .pipe(
          takeUntil(this.destroy$),
          switchMap((params) => {
            this.documentName = params.get('name');
            functionCode = params.get('functionCode');
            patientOID = params.get('patientOID');
            encounterOID = params.get('encounterOID');
            episodeOID = params.get('episodeOID');
            this.outputOption = params.get('outputOption');
            this.functionCode = functionCode;

            // Support unique storageKey (from group compilation) or default key
            this.compileDataStorageKey = params.get('storageKey') || 'document-compile-data';
            const localStorageData = localStorage.getItem(this.compileDataStorageKey);
            if (localStorageData) {
              const compileData = JSON.parse(localStorageData);
              // Verify the data matches current document
              if (compileData.documentName === this.documentName) {
                selectedPatients = compileData.selectedPatients || [];
                userReportName = compileData.UserReportName || null;
                isGroupItem = compileData.IsGroupItem || false;
                // Restore other parameters if needed
                if (!functionCode && compileData.functionCode) {
                  functionCode = compileData.functionCode;
                  this.functionCode = functionCode;
                }
                if (!this.outputOption && compileData.outputOption) {
                  this.outputOption = compileData.outputOption;
                }
                if (!this.selectionCriteria && compileData.selectionCriteria) {
                  this.selectionCriteria = compileData.selectionCriteria;
                }
              }
            }
            return this.documentReport
              .getDocument({
                Name: this.documentName,
                InquiryMode: false,
                IncludeReport: true,
                ReportDisplayed: true,
              })
              .pipe(
                catchError(() => {
                  this.loading = false;
                  this.error = true;
                  this.statusMessage = 'Failed to fetch document';
                  this.openMessage(
                    '',
                    this.statusMessage,
                    MessageIcon.error,
                    [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
                    true
                  );
                  return of(null);
                })
              );
          }),
          switchMap((val: ReporTrackDocument | null) => {
            if (val == null || val === undefined) {
              this.loading = false;
              this.error = true;
              this.statusMessage = 'Failed to fetch document';
              this.openMessage(
                '',
                this.statusMessage,
                MessageIcon.error,
                [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
                true
              );
              return EMPTY;
            }
            this.friendlyName = val.Report?.FriendlyName || null;
            if (val?.Report?.ReportItems) {
              let reportItems = val.Report?.ReportItems;
              let promptItems = [];
              if (val.Report.ReportStyle === 2) {
                this.isDocTypeWordDocument = true;
              }
              reportItems.forEach((item) => {
                if (!item.DisplayName) return;
                if (item.DisplayName.includes('Prompt')) {
                  const match = item.DisplayName.match(/^Prompt\s*(\d+)\s*(.*)$/i);
                  if (match) {
                    const matchedNumber = parseInt(match[1], 10);
                    const label = match[2]?.trim() || null;
                    promptItems[matchedNumber - 1] = label;
                  } else {
                    promptItems.push(null);
                  }
                }
              });
              if (promptItems.length > 0) {
                return this.openPrompt$(promptItems).pipe(
                  map((userpromptItems: { [key: string]: string }) => [val, userpromptItems] as const)
                );
              } else {
                return of([val, {} as { [key: string]: string }] as const);
              }
            } else {
              return of([val, {} as { [key: string]: string }] as const);
            }
          }),
          switchMap(([val, promptItems]: [ReporTrackDocument, { [key: string]: string }]) =>
            this.documentViewerService.workerStatus().pipe(
              switchMap((status) => {
                if (!status?.isWorkerRunning) {
                  this.loading = false;
                  this.error = true;
                  this.spinner.hide();

                  this.openMessage(
                    '',
                    'Service is currently unavailable. Please try again later or contact your admin if the issue persists.',
                    MessageIcon.error,
                    [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
                    true
                  );

                  return of(null);
                }

                return of([val, promptItems] as const);
              })
            )
          ),

          switchMap(([val, promptItems]: [ReporTrackDocument, { [key: string]: string }]) => {
            if (val.Report.Message === '') {
              let userPrompts = promptItems;
              this.statusMessage = 'Report generation started...';

              // If Functions array contains only one element, use its FunctionCode
              let effectiveFunctionCode = this.functionCode;
              if (val.Functions && val.Functions.length === 1 && !this.functionCode) {
                effectiveFunctionCode = val.Functions[0].FunctionCode;
              }

              return this.reporTrackService
                .apiReporTrackCompilePost({
                  FileName: this.documentName,
                  Report: val,
                  functionCode: effectiveFunctionCode,
                  patientOID,
                  encounterOID,
                  episodeOID,
                  sessionID,
                  userPrompts,
                  UserName: this.authenticationService.getUser()?.Name || '',
                  selectedPatients,
                  selectionCriteria: this.selectionCriteria,
                  ...(userReportName && { UserReportName: userReportName }),
                  ...(isGroupItem && { IsGroupItem: true }),
                  ClientUtcOffsetMinutes: -new Date().getTimezoneOffset(),
                })
                .pipe(
                  catchError(() => {
                    this.error = true;
                    this.statusMessage = 'Failed to compile documents';
                    this.openMessage(
                      '',
                      this.statusMessage,
                      MessageIcon.error,
                      [
                        {
                          text: 'OK',
                          value: 'OK',
                          buttonType: MessageButtonType.secondary,
                          action: MessageAction.close,
                        },
                      ],
                      true
                    );
                    this.loading = false;
                    this.spinner.hide();
                    return of(null);
                  })
                );
            } else {
              this.loading = false;
              this.error = true;
              this.openMessage(
                val.Report.Name,
                val.Report.Message,
                MessageIcon.error,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                true
              );
            }
            return of(null);
          })
        )
        .subscribe((jobId) => this.followDocumentJob(jobId, userId));
    } // end else (regular document path)

    document.body.classList.add('no-fixed-header-padding');

    window.addEventListener('blur', () => {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
      this.cd.detectChanges();
    });
  }

  /** Document Definition editor (17.18): post D7 with the in-memory document from localStorage, then follow its job. */
  private startDefinitionJob(userId: number): void {
    const params = this.route.snapshot.queryParamMap;
    this.isDefinitionPreview = true;
    this.documentName = params.get('name');
    this.functionCode = params.get('functionCode');
    this.outputOption = params.get('outputOption') || null;
    const key = params.get('storageKey') ?? '';
    this.compileDataStorageKey = key || null;
    const stored = key ? localStorage.getItem(key) : null;

    let parsed: unknown;
    try {
      parsed = stored ? JSON.parse(stored) : null;
    } catch {
      parsed = null;
    }

    if (isInFlightDocumentJobState(parsed) && parsed.documentName === this.documentName) {
      // Refresh/reload mid-generation: reattach to the existing job instead of re-posting D7.
      this.jobID = parsed.jobId;
      this.lastProgress.set(this.jobID, parsed.progress);
      this.progress = parsed.progress;
      this.statusMessage = parsed.statusMessage;
      this.followDocumentJob(this.jobID, userId);
      return;
    }

    const data = parsed as { request: DocumentGenerateRequest; reportStyle: number } | null;
    if (!data?.request) {
      this.showDefinitionError('Failed to fetch document');
      return;
    }
    this.isDocTypeWordDocument = data.reportStyle === 2 && this.outputOption !== 'word';
    this.friendlyName = data.request.Document?.Report?.FriendlyName || null;
    this.statusMessage = 'Report generation started...';
    this.reportingService
      .startDocumentDefinitionGenerate({ ...data.request, ClientUtcOffsetMinutes: -new Date().getTimezoneOffset() })
      .pipe(
        takeUntil(this.destroy$),
        catchError(() => {
          this.showDefinitionError('Failed to compile documents');
          return of(null);
        })
      )
      .subscribe((result) => {
        if (!result) {
          return;
        }
        if (result.Message || !result.JobId) {
          this.showDefinitionError(result.Message || 'Failed to compile documents');
          return;
        }
        this.followDocumentJob(result.JobId, userId);
      });
  }

  /** Refresh/reload mid-generation on the regular (non-definition) document path: reattach instead of re-fetching/re-compiling. */
  private tryResumeDocumentJob(userId: number): boolean {
    const params = this.route.snapshot.queryParamMap;
    const key = params.get('storageKey') || 'document-compile-data';
    const stored = localStorage.getItem(key);
    if (!stored) return false;

    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch {
      return false;
    }

    const name = params.get('name');
    if (!isInFlightDocumentJobState(parsed) || parsed.documentName !== name) return false;

    this.compileDataStorageKey = key;
    this.documentName = name;
    this.functionCode = params.get('functionCode');
    this.outputOption = params.get('outputOption');
    this.jobID = parsed.jobId;
    this.lastProgress.set(this.jobID, parsed.progress);
    this.progress = parsed.progress;
    this.statusMessage = parsed.statusMessage;
    this.followDocumentJob(this.jobID, userId);
    return true;
  }

  private persistDocumentJobState(): void {
    if (!this.jobID || !this.compileDataStorageKey) return;
    const state: InFlightDocumentJobState = {
      jobId: this.jobID,
      documentName: this.documentName,
      progress: this.progress,
      statusMessage: this.statusMessage,
    };
    localStorage.setItem(this.compileDataStorageKey, JSON.stringify(state));
  }

  private showDefinitionError(message: string): void {
    this.loading = false;
    this.error = true;
    this.statusMessage = message;
    this.spinner.hide();
    this.openMessage(
      '',
      message,
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
      true
    );
  }

  /** Follow a generation job over SignalR and show / download its documents (shared by both compile paths). */
  private followDocumentJob(jobId: string | null, userId: number): void {
          if (jobId) {
            this.signalRService.startConnection(`${this.envService.HubURL}`, jobId);
            this.jobID = jobId;
            this.persistDocumentJobState();

            // Join SignalR group for this jobId
            //this.signalRService.joinGroup(this.jobID);

            // Listen for SignalR notifications
            this.signalRService.notifications$
              .pipe(takeUntil(this.destroy$))
              .subscribe((notif: NotificationMessage) => {
                if (notif) {
                  const prevPercent = this.lastProgress.get(this.jobID) ?? 0;
                  const incomingPercent = Number(notif.percent) || 0;

                  // Update percentage
                  this.percentageProgressUpdate(this.progress, incomingPercent);
                  this.lastProgress.set(this.jobID, Math.max(prevPercent, incomingPercent));
                  this.persistDocumentJobState();

                  if (notif.status === 'Completed') {
                    if (this.completionDone) return;
                    this.completionDone = true;
                    this.statusMessage = 'Report generation completed! Loading document...';
                    // progress update to 100%
                    this.percentageProgressUpdate(this.progress, 100, 600);

                    setTimeout(() => {
                      this.reportService
                        .apiReporTrackGetreportrackdocumentUserIdJobIdGet(userId.toString(), this.jobID)
                        .pipe(
                          catchError(() => {
                            this.error = true;
                            this.statusMessage = 'Failed to load generated documents';
                            this.openMessage(
                              '',
                              this.statusMessage,
                              MessageIcon.error,
                              [
                                {
                                  text: 'OK',
                                  value: 'OK',
                                  buttonType: MessageButtonType.secondary,
                                  action: MessageAction.close,
                                },
                              ],
                              true
                            );
                            this.loading = false;
                            this.spinner.hide();
                            return of(null);
                          })
                        )
                        .subscribe((response) => {
                          this.cleanupDocumentCompileData();
                          this.files = response;
                          this.filePath = this.files[0];
                          this.numOfDocuments = response?.length;
                          if (response && response.length > 0) {
                            // AB#1807971: single pdf downloads directly, same as single word export below.
                            if (this.outputOption === 'pdf' && response.length === 1) {
                              this.loading = false;
                              this.cd.markForCheck();
                              this.downloadMergedPdf([this.files[0]]).catch(() => undefined);
                              return;
                            }
                            // A multi-episode WORD EXPORT (not a plain View, which still pages through the
                            // iframe below) needs the picker too, same as pdf — without it, it silently
                            // downloaded only `files[0]` and dropped the rest.
                            if (this.outputOption === 'pdf' || (this.outputOption === 'word' && response.length > 1)) {
                              this.loading = false;
                              this.spinner.hide();
                              this.openDocumentListPopup(
                                this.outputOption === 'pdf'
                                  ? 'Select documents to download as PDF'
                                  : 'Select documents to download as Word',
                                'Download selected documents',
                                'download',
                                // Allow multiple Word document downloads, same as PDF - multiple .docx files
                                // will download separately.
                                false
                              );
                            } else if (!this.isDocTypeWordDocument) {
                              this.loading = false;
                              this.spinner.hide();
                              this.documentViewerService.downloadDocumentViewer(this.filePath).subscribe((blob) => {
                                saveAs(blob, `${this.documentName}.docx`);
                                if (this.downloadId && typeof BroadcastChannel !== 'undefined') {
                                  const channel = new BroadcastChannel(this.downloadId);
                                  channel.postMessage('success');
                                  channel.close();
                                }
                                window.close();
                              });
                            } else {
                              this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[0]}`;
                              this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
                              this.statusMessage = 'Report loaded successfully';
                              this.updateTabTitle();
                            }
                          } else {
                            this.error = true;
                            this.statusMessage = 'No documents generated';
                            this.openMessage(
                              '',
                              this.statusMessage,
                              MessageIcon.error,
                              [
                                {
                                  text: 'OK',
                                  value: 'OK',
                                  buttonType: MessageButtonType.secondary,
                                  action: MessageAction.close,
                                },
                              ],
                              true
                            );
                          }
                          this.loading = false;
                          this.spinner.hide();
                          // Schedule a render now rather than waiting for the next unrelated zone tick (see
                          // SignalRNotificationService.listenForNotifications). markForCheck, not detectChanges: this
                          // callback runs after a timer + HTTP call, so the view may already be destroyed — markForCheck
                          // is a no-op there, and the hybrid scheduler still renders even outside the Angular zone.
                          this.cd.markForCheck();
                        });
                    }, 1000);
                  }

                  if (notif.type === 0 && notif.status === 'Error') {
                    if (
                      notif.message === 'Compilaton stopped.There is some issue with the report.' ||
                      notif.message === 'FileStreamData not found.' ||
                      notif.message.includes('Compile Query')
                    ) {
                      if (!this.hasReloadedOnFailure) {
                        this.hasReloadedOnFailure = true;
                        setTimeout(() => {
                          window.location.reload();
                        }, 1000);
                      }
                    } else {
                      this.cleanupDocumentCompileData();
                      this.statusMessage = `Report generation failed: ${notif.message}`;
                      this.openMessage(
                        '',
                        notif.message,
                        MessageIcon.error,
                        [
                          {
                            text: 'OK',
                            value: 'OK',
                            buttonType: MessageButtonType.secondary,
                            action: MessageAction.close,
                          },
                        ],
                        true
                      );
                      this.error = true;
                      this.loading = false;
                      this.spinner.hide();
                    }
                    this.cd.detectChanges();
                  }
                }
                this.cd.detectChanges();
              });
          }
          }

  private displayScheduledFiles(files: GeneratedDocumentFile[]): void {
    const filePaths = files.map((f) => f.FilePath).filter(Boolean) as string[];
    this.files = filePaths;
    this.filePath = filePaths[0];
    this.numOfDocuments = filePaths.length;
    this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[0]}`;
    this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
    this.updateTabTitle();
    this.loading = false;
    this.spinner.hide();
    this.cd.detectChanges();
  }

  private showScheduledError(message: string): void {
    this.error = true;
    this.openMessage(
      '',
      message,
      MessageIcon.error,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
      true
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    window.removeEventListener('storage', this.storageListener);
    this.destroy$.complete();
    if (this.progressAnimationHandle) {
      cancelAnimationFrame(this.progressAnimationHandle);
      this.progressAnimationHandle = null;
    }
    // Clean up localStorage on component destroy
    this.cleanupDocumentCompileData();
  }

  /**
   * Clean up document compile data from localStorage
   */
  private cleanupDocumentCompileData(): void {
    const key = this.compileDataStorageKey || 'document-compile-data';
    const localStorageData = localStorage.getItem(key);
    if (localStorageData) {
      try {
        const compileData = JSON.parse(localStorageData);
        if (compileData.documentName === this.documentName) {
          localStorage.removeItem(key);
        }
      } catch (error) {
        console.error('Failed to parse document compile data during cleanup:', error);
      }
    }
  }

  stopEventPropagation(event: Event): void {
    event.stopPropagation();
  }

  private resetPaginator(): void {
    this.paginator = false;
    this.cd.detectChanges();
    this.paginator = true;
  }

  async onPageChange(event) {
    const success = await this.saveAndSyncDocument();
    if (!success) {
      this.currentPage = event.detail.previous.page;
      this.resetPaginator();
      return;
    }
    this.showDocument(event.detail.page);
  }

  /**
   * Jump to a document chosen outside the paginator ("Select Document to Display" OK): the current document's edits
   * are saved first, as on a page change, then the paginator is redrawn on the new number.
   */
  async goToDocument(documentNumber: number): Promise<void> {
    if (!this.files?.length || documentNumber < 1 || documentNumber > this.files.length) {
      return;
    }
    if (documentNumber === this.currentPage) {
      return;
    }
    const success = await this.saveAndSyncDocument();
    if (!success) {
      return;
    }
    this.showDocument(documentNumber);
    this.resetPaginator();
  }

  /** Legacy `DisplayDocument(n)` (WordDocumentPreview.vb:2773-2819): load document n and caption the window with it. */
  private showDocument(documentNumber: number): void {
    const page = documentNumber - 1;
    this.currentPage = documentNumber;
    this.iframeUrlDoc = `${this.environmentService.DocViewerURL}?encodedFilePath=${this.files[page]}`;
    this.frameSource = this.sanitizer.bypassSecurityTrustResourceUrl(this.iframeUrlDoc);
    this.filePath = this.files[page];
    this.updateTabTitle();
  }

  /** FriendlyName, else the report name (WordDocumentPreview.vb:987-1008). */
  get previewName(): string {
    return this.friendlyName || this.documentName || '';
  }

  /** "Document Preview - <name> - Document n" (WordDocumentPreview.DisplayDocument). */
  private updateTabTitle(): void {
    this.titleService.setTitle(`Document Preview - ${this.previewName} - Document ${this.currentPage}`);
  }

  /**
   * "Choose Document To Display" (WordDocumentPreview.vb:987-1008 → WordDocumentChoose, UseCase.DocumentToDisplay):
   * "No." plus the display-field columns; OK / double-click shows that document.
   */
  openChooseDocument(): void {
    this.showDownloadOptions = false;
    this.showDocumentListOptions = false;
    if (!this.jobID) {
      this.showChooserMessage(DOCUMENT_DATA_EXPIRED);
      return;
    }
    this.documentViewerService
      .documentSelectList(this.jobID)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          const grid = buildDocumentSelectGrid(response, this.files?.length ?? 0);
          if (!grid.rows.length) {
            this.showChooserMessage('There are no documents to choose.');
            return;
          }
          const chooserRef = this.modalService.show(DocumentListPopupComponent, {
            class: 'modal-dialog-centered document-list-modal',
            backdrop: true,
            keyboard: true,
            initialState: {
              modalData: {
                popupTitle: `Select Document to Display - ${this.previewName}`,
                actionBtnText: 'OK',
                documents: grid.rows,
                docAddedList: [],
                action: 'display',
                columns: grid.columns,
                selectionMode: 'single',
                helpTopic: 'ReporTrack_WordDocumentChoose',
              },
            },
          });
          chooserRef.content.documentChosen.pipe(takeUntil(this.destroy$)).subscribe((documentNumber: number) => {
            void this.goToDocument(documentNumber);
          });
        },
        error: (err: HttpErrorResponse) => {
          this.documentListFailed(err);
        },
      });
  }

  /** Expired (404) or failed document-list load: tell the user, and complete the stream. */
  private documentListFailed(err: HttpErrorResponse, closeWindow = false): Observable<never> {
    this.showChooserMessage(err?.status === 404 ? DOCUMENT_DATA_EXPIRED : 'Failed to load the document list.', closeWindow);
    return EMPTY;
  }

  private showChooserMessage(message: string, closeWindow = false): void {
    this.openMessage(
      message,
      '',
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.secondary, action: MessageAction.close }],
      closeWindow
    );
  }
  loadDocumentName(): void {
    this.documentName = 'Denial letter';
  }

  isComplianceEnabled = false;
  hasSecurityEnabled(): boolean {
    return true;
  }
  hasDeletePermission(): boolean {
    return true;
  }
  hasCopyPermission(): boolean {
    return false;
  }

  viewDetails() {}

  // Download Options
  downloadOptions = [
    { key: 0, icon: 'si-file-down', text: 'Download current document' },
    { key: 1, icon: 'si-file-check', text: 'Download selected documents' },
    { key: 2, icon: 'si-file-stack', text: 'Download all documents' },
  ];
  // Add Document to Document List Options
  documentListOptions = [
    { key: 0, icon: 'si-file', text: 'Add current document to the document list' },
    { key: 1, icon: 'si-file-plus-2', text: 'Add selected documents to the document list' },
    { key: 2, icon: 'si-file-stack', text: 'Add all documents to the document list' },
  ];

  toggleDownloadDropdown(event: MouseEvent) {
    event.stopPropagation();
    this.showDownloadOptions = !this.showDownloadOptions;
    if (this.showDownloadOptions) {
      this.showDocumentListOptions = false;
    }
    this.cd.detectChanges();
  }

  toggleDocumentListDropdown(event: MouseEvent) {
    if (!this.buttonsDisabled) {
      event.stopPropagation();
      this.showDocumentListOptions = !this.showDocumentListOptions;
      if (this.showDocumentListOptions) {
        this.showDownloadOptions = false;
      }
      this.cd.detectChanges();
    } else {
      this.toastService.ErrorToast(
        'Session Expired. You will not be able to view the document details or add documents to the document list.'
      );
    }
  }

  async onDownloadOptionSelected(event) {
    if (event.detail === 0) {
      this.downloadCurrentDocx();
    } else if (event.detail === 2) {
      this.downloadAllDocx();
    } else if (event.detail === 1) {
      const success = await this.saveAndSyncDocument();
      if (!success) {
        this.showDownloadOptions = false;
        return;
      }
      this.openDocumentListPopup('Select documents to download', 'Download selected documents', 'download');
    }
    this.showDownloadOptions = false;
  }

  async onDocumentOptionSelected(event) {
    this.showDocumentListOptions = false;
    if (event.detail === 1) {
      const success = await this.saveAndSyncDocument();
      if (!success) {
        return;
      }
      const hasEditedDocs = this.editedPages.size > 0;
      if (this.docAddedList.length === this.files.length && !hasEditedDocs) {
        const message = 'All documents have already been added to the Document List';
        this.openMessage(
          message,
          '',
          MessageIcon.error,
          [
            {
              text: 'OK',
              value: 'OK',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
          ],
          false
        );
      } else {
        this.openDocumentListPopup(
          `Select Documents to send to document List - ${this.documentName} `,
          'Add selected documents',
          'add'
        );
      }
    } else if (event.detail === 0) {
      const success = await this.saveAndSyncDocument();
      if (!success) {
        return;
      }
      if (this.docAddedList.includes(this.currentPage) && !this.wasEdited) {
        const message = 'Current document has already been added to the Document List';
        this.openMessage(
          message,
          '',
          MessageIcon.error,
          [
            {
              text: 'OK',
              value: 'OK',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
          ],
          false
        );
      } else {
        this.addCurrentDocumentToList();
      }
    } else {
      const success = await this.saveAndSyncDocument();
      if (!success) {
        return;
      }
      const hasEditedDocs = this.editedPages.size > 0;
      if (this.docAddedList.length === this.files.length && !hasEditedDocs) {
        const message = 'All documents have already been added to the Document List';
        this.openMessage(
          message,
          '',
          MessageIcon.error,
          [
            {
              text: 'OK',
              value: 'OK',
              buttonType: MessageButtonType.secondary,
              action: MessageAction.close,
            },
          ],
          false
        );
      } else {
        if (!(await this.saveAndSyncDocument())) {
          return;
        }
        this.addAllDocumentToList();
      }
    }
  }
  addNumberToArray(numberToAdd) {
    numberToAdd.forEach((doc) => {
      if (!this.docAddedList.includes(doc)) {
        this.docAddedList.push(doc);
      }
    });
  }

  addCurrentDocumentToList() {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Add this item to the Document List',
        message: '',
        icon: MessageIcon.info,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    const closePillSubscription = saveWarningRef.onHide.subscribe(() => {
      closePillSubscription.unsubscribe();
      if (saveWarningRef.content.value === 'Yes') {
        this.documentList = true;
        const request: GetAddDocToListRequest = {
          SelectedOption: 1,
          FilePath: this.filePath,
          TotalPages: this.numOfDocuments,
          CurrentPage: this.currentPage,
          JobID: this.jobID,
          DocsToAdd: [],
        };
        this.documentViewerService.addDocumentToDocList(request).subscribe((response) => {
          if (response.length > 0 && response[0] !== -1) {
            this.documentList = false;
            const message = 'Item  has been added to the Document List';
            this.openMessage(
              message,
              '',
              MessageIcon.success,
              [
                {
                  text: 'OK',
                  value: 'OK',
                  buttonType: MessageButtonType.secondary,
                  action: MessageAction.close,
                },
              ],
              false
            );
            localStorage.setItem('doc-updated', Date.now().toString());
            this.addNumberToArray([this.currentPage]);
            this.editedPages.delete(this.currentPage);
            this.wasEdited = false;
          } else {
            this.documentList = false;
            const message = 'Item already added to document list';
            this.openMessage(
              message,
              '',
              MessageIcon.warning,
              [
                {
                  text: 'OK',
                  value: 'OK',
                  buttonType: MessageButtonType.secondary,
                  action: MessageAction.close,
                },
              ],
              false
            );
          }
        });
      }
    });
  }

  async downloadCurrentDocx() {
    const success = await this.saveAndSyncDocument();
    if (!success) {
      return;
    }
    this.documentViewerService.downloadDocumentViewer(this.filePath).subscribe((blob) => {
      saveAs(blob, `${this.documentName}.docx`);
    });
  }

  openDocumentListPopup(title: string, buttonText: string, action: string, restrictToOneDocument = false) {
    // pdf output has no viewer behind the popup: a load failure closes the window with the message
    const documentList$ = this.documentViewerService
      .documentSelectList(this.jobID)
      .pipe(
        takeUntil(this.destroy$),
        catchError((err: HttpErrorResponse) => this.documentListFailed(err, this.outputOption === 'pdf'))
      );
    documentList$.subscribe((response) => {
      // STEP 1: Rows carry their own document number ("No."); columns follow the display-field rules
      const grid = buildDocumentSelectGrid(response, this.files?.length ?? 0);
      this.documents = grid.rows;

      // STEP 2: Filter documents not in docAddedList
      const filteredDocuments = this.documents.filter((d) => {
        const alreadyAdded = this.docAddedList.includes(d.id);
        const wasEdited = this.editedPages.has(d.id);
        return !alreadyAdded || wasEdited;
      });

      // OPEN POPUP WITH FILTERED DOCUMENTS
      this.popupRef = this.modalService.show(DocumentListPopupComponent, {
        class: 'modal-dialog-centered document-list-modal',
        backdrop: true,
        keyboard: true,
        initialState: {
          modalData: {
            popupTitle: title,
            actionBtnText: buttonText,
            documents: action === 'add' ? filteredDocuments : this.documents, // Use filtered list
            docAddedList: this.docAddedList,
            action,
            columns: grid.columns,
            restrictToOneDocument,
            restrictionMessage: restrictToOneDocument ? 'Please select only one document to download.' : undefined,
          },
        },
      });

      // Track if download was initiated
      let downloadInitiated = false;

      // EVENT WHEN USER SUBMITS SELECTED DOCUMENTS
      this.popupRef.content.submitClicked.subscribe((selectedRows: number[]) => {
        this.DocsToAdd = selectedRows;
        downloadInitiated = true;

        if (action === 'add') {
          this.addSelectedDocumentToList();
        } else {
          if (this.isTabDevice) {
            this.downloadZip();
          } else {
            this.downloadMultipleDocsSequential(this.DocsToAdd, 'select');
          }
        }
      });

      // Export popups (pdf, and now word) have no viewer behind them: close the window when the modal is
      // hidden WITHOUT a download (Cancel or the X), or Cancel leaves this same empty tab behind.
      if (this.outputOption === 'pdf' || this.outputOption === 'word') {
        this.popupRef.onHidden.subscribe(() => {
          if (!downloadInitiated) {
            window.close();
          }
        });
      }
    });
  }
  saveEditedDocument() {
    const iframe: HTMLIFrameElement = this.iFrame?.nativeElement;
    if (iframe) iframe.contentWindow?.postMessage({ command: 'saveDocument' }, '*');
  }
  waitForEditedDocumentSave(): Promise<boolean> {
    return new Promise((resolve) => {
      let resolved = false;
      const handler = (event: MessageEvent) => {
        if (event.data?.command === 'richEditSaveData') {
          resolved = true;
          const { base64, format, encodedPath } = event.data.data;
          this.subSink.sink = this.documentViewerService
            .apiDocumentViewerExportPostForm(base64, format, encodedPath)
            .subscribe((res) => {
              if (!res?.success) {
                this.toastService.ErrorToast(
                  'Something went wrong',
                  'The temporary folder for storing reporting files is either not specified or lacks read/write permissions. Please reach out to your system administrator.'
                );
                window.removeEventListener('message', handler);
                resolve(false);
              } else {
                if (res?.isEdited) {
                  this.editedPages.add(this.currentPage);
                  this.wasEdited = true;
                  this.docAddedList = this.docAddedList.filter((id) => id !== this.currentPage);
                } else {
                  this.wasEdited = false;
                }
                window.removeEventListener('message', handler);
                resolve(true);
              }
            });
        }
      };
      window.addEventListener('message', handler);
      //resolving promise when user didn't edit the document
      setTimeout(() => {
        if (!resolved) {
          window.removeEventListener('message', handler);
          resolve(true);
        }
      }, 500);
    });
  }

  async downloadAllDocx() {
    const success = await this.saveAndSyncDocument();
    if (!success) {
      return;
    }
    if (this.isTabDevice) {
      this.downloadAllZip();
    } else {
      this.downloadMultipleDocsSequential(this.files, 'all');
    }
  }

  downloadAllZip() {
    this.spinner.show();

    const requests = this.files.map((filePath) => {
      return this.getDocBlob(filePath); // MUST return Observable<Blob>
    });

    this.createZip(requests);
  }

  downloadZip() {
    this.spinner.show();

    const requests = this.DocsToAdd.map((docNumber) => {
      const fileNumber = docNumber - 1;
      const filePath = this.files[fileNumber];

      return this.getDocBlob(filePath); // MUST return Observable<Blob>
    });
    this.createZip(requests);
  }

  createZip(requests) {
    forkJoin(requests).subscribe(
      async (blobs: Blob[]) => {
        const zip = new JSZip();

        blobs.forEach((blob, index) => {
          // OPTION 1 → Create file name using documentName
          const internalFileName = `${this.documentName}_${index + 1}.docx`;

          // Add to ZIP
          zip.file(internalFileName, blob);
        });

        // Create ZIP
        const zipBlob = await zip.generateAsync({ type: 'blob' });

        // Download ZIP → documentName.zip
        saveAs(zipBlob, `${this.documentName}.zip`);

        this.spinner.hide();
      }
    );
  }
  // eslint-disable-next-line  @typescript-eslint/no-explicit-any
  getDocBlob(filePath: string): Observable<any> {
    return this.documentViewerService.downloadDocumentViewer(filePath);
  }

  private buildFileName(extension: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `${this.documentName}_${timestamp}.${extension}`;
  }

  // single document download
  downloadSelectedDocx(filePath: string, fileName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.documentViewerService.downloadDocumentViewer(filePath).subscribe({
        next: (blob) => {
          saveAs(blob, fileName);
          resolve();
        },
        error: (err) => reject(err),
      });
    });
  }

  // sequential multiple downloads
  async downloadMultipleDocsSequential(docAdd, mode) {
    // For PDF output option, collect all file paths and merge into a single PDF
    if (this.outputOption === 'pdf') {
      const filePaths: string[] = [];

      if (mode === 'select') {
        // Collect file paths for selected documents
        for (const docNumber of docAdd) {
          const fileNumber = docNumber - 1;
          if (fileNumber >= 0 && fileNumber < this.files.length) {
            filePaths.push(this.files[fileNumber]);
          }
        }
      } else {
        // Collect all file paths
        filePaths.push(...docAdd);
      }

      // Download merged PDF with all selected documents
      await this.downloadMergedPdf(filePaths);
    } else {
      // Original DOCX download logic
      if (mode === 'select') {
        for (let index = 0; index < docAdd.length; index++) {
          const docNumber = docAdd[index];
          const fileNumber = docNumber - 1;
          const filePath = this.files[fileNumber];
          const fileName = `${this.documentName}_${index + 1}.docx`;
          await this.downloadSelectedDocx(filePath, fileName); // ✅ waits before next
        }
      } else {
        for (let index = 0; index < docAdd.length; index++) {
          const fileName = `${this.documentName}_${index + 1}.docx`;
          await this.downloadSelectedDocx(docAdd[index], fileName); // ✅ waits before next
        }
      }
      // A Word EXPORT's popup is a one-shot download window, same as pdf's — close it once the download
      // completes instead of leaving the empty viewer behind. (The "download selected" menu inside an
      // actively-open VIEW session reaches this too, but `outputOption` is not 'word' there, so it is
      // unaffected and the window stays open as before.)
      if (this.outputOption === 'word') {
        if (this.downloadId && typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel(this.downloadId);
          channel.postMessage('success');
          channel.close();
        }
        window.close();
      }
    }
  }

  // Download merged PDF from multiple file paths
  private downloadMergedPdf(filePaths: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

      const request: MergeDocxToPdfRequest = {
        FilePaths: filePaths,
        OutputFileName: this.documentName,
        JobId: this.jobID,
      };

      // The endpoint returns the merged PDF as a raw binary stream, but the generated
      // `apiReporTrackMergedocxtopdfPost` has no `responseType: 'blob'` (unlike its sibling blob
      // endpoints), so Angular tries to JSON-parse the PDF body and the call always errors. Bypassed
      // with a direct `HttpClient` call instead, same pattern as `CrystalReportFileService.fileGet()`.
      const url = `${this.configuration?.basePath ?? ''}/api/ReporTrack/mergedocxtopdf`;
      this.httpClient.post(url, request, { responseType: 'blob' }).subscribe({
        next: (blob) => {
          saveAs(blob, `${this.buildFileName('pdf')}`);
          this.spinner.hide();
          if (this.downloadId && typeof BroadcastChannel !== 'undefined') {
            const channel = new BroadcastChannel(this.downloadId);
            channel.postMessage('success');
            channel.close();
          }
          window.close();
          resolve();
        },
        error: (err) => {
          this.spinner.hide();
          this.toastService.ErrorToast('Failed to download PDF documents. Please try again.');
          reject(err);
        },
      });
    });
  }

  addSelectedDocumentToList() {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: `Add items to Document List`,
        message: '',
        icon: MessageIcon.info,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    const closePillSubscription = saveWarningRef.onHide.subscribe(() => {
      closePillSubscription.unsubscribe();
      if (saveWarningRef.content.value === 'Yes') {
        this.documentList = true;
        const request: GetAddDocToListRequest = {
          SelectedOption: 2,
          FilePath: this.filePath,
          TotalPages: this.numOfDocuments,
          CurrentPage: this.currentPage,
          JobID: this.jobID,
          DocsToAdd: this.DocsToAdd,
        };
        this.documentViewerService.addDocumentToDocList(request).subscribe((response) => {
          if (response.length > 0) {
            const filtered = response.filter((num) => num !== -1);
            const length = filtered.length;
            if (length > 0) {
              this.documentList = false;
              const message =
                length === 1
                  ? `${length} item were added to the Document List`
                  : `${length} items were added to the Document List`;
              this.openMessage(
                message,
                '',
                MessageIcon.success,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                false
              );
              localStorage.setItem('doc-updated', Date.now().toString());
              this.addNumberToArray(this.DocsToAdd);
              this.DocsToAdd.forEach((page) => this.editedPages.delete(page));
              this.wasEdited = false;
            } else {
              this.documentList = false;
              const message = 'All documents have already been added to the Document List';
              this.openMessage(
                message,
                '',
                MessageIcon.error,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                false
              );
            }
          } else {
            this.documentList = false;
            this.openMessage(
              '',
              'Error in adding documents to document list',
              MessageIcon.success,
              [
                {
                  text: 'OK',
                  value: 'OK',
                  buttonType: MessageButtonType.secondary,
                  action: MessageAction.close,
                },
              ],
              false
            );
          }
        });
      }
    });
  }

  getDocumentDetails(): void {
    this.showDownloadOptions = false;
    this.showDocumentListOptions = false;
    // This method is used to fetch document details data.
    if (!this.buttonsDisabled) {
      const documentRequest: GetDocumentRequest = {
        Name: this.documentName,
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: false,
      };
      this.subSink.sink = this.documentReport.getDocument(documentRequest).subscribe((document) => {
        if (document) {
          this.documentDetails = document; // Store the document details
          this.loadDocDetail(this.documentDetails);
        } else {
          this.toastService.ErrorToast('No details found!');
        }
      });
    } else {
      this.toastService.ErrorToast(
        'Session Expired. You will not be able to view the document details or add documents to the document list.'
      );
    }
  }

  public loadDocDetail(documentDetails: extReporTrackDocument): void {
    documentDetails.ReportType = this.getReportTypeName(documentDetails.Report.ReportStyle);
    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'Single Document List',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: false,
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  getReportTypeName(reportType: ReportType): string {
    switch (reportType) {
      case ReportType.Tabular:
        return 'Tabular';
      case ReportType.Worksheet:
        return 'Work Sheet';
      case ReportType.WordDocument:
        return 'Word Document';
      case ReportType.WordEnvelope:
        return 'Word Envelope';
      case ReportType.WordLabels:
        return 'Word Label';
      case ReportType.WordListing:
        return 'Word Listing (Directory)';
      default:
        return 'Unknown';
    }
  }

  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    responsebuttons: ModalResponseButton[] = [],
    error: boolean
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
      if (error) {
        window.close();
      }
    });
  }
  addAllDocumentToList() {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Add items to Document List',
        message: '',
        icon: MessageIcon.info,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const saveWarningRef = this.modalService.show(MessageComponent, modalOptions);
    const closePillSubscription = saveWarningRef.onHide.subscribe(() => {
      closePillSubscription.unsubscribe();
      if (saveWarningRef.content.value === 'Yes') {
        this.documentList = true;
        const request: GetAddDocToListRequest = {
          SelectedOption: 3,
          FilePath: this.filePath,
          TotalPages: this.numOfDocuments,
          CurrentPage: this.currentPage,
          JobID: this.jobID,
          DocsToAdd: [],
        };
        this.documentViewerService.addDocumentToDocList(request).subscribe((response) => {
          if (response.length > 0) {
            const filtered = response.filter((num) => num !== -1);
            const length = filtered.length;
            if (length > 0) {
              this.documentList = false;
              const message =
                length === 1
                  ? `${length} item was added to Document list`
                  : `${length} items was added to Document list`;
              this.openMessage(
                message,
                '',
                MessageIcon.success,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                false
              );
              this.files.forEach((file, index) => {
                this.addNumberToArray([index + 1]);
              });
              this.editedPages.clear();
              this.wasEdited = false;
              localStorage.setItem('doc-updated', Date.now().toString());
            } else {
              this.documentList = false;
              const message = 'All documents have already been added to Document List';
              this.openMessage(
                message,
                '',
                MessageIcon.error,
                [
                  {
                    text: 'OK',
                    value: 'OK',
                    buttonType: MessageButtonType.secondary,
                    action: MessageAction.close,
                  },
                ],
                false
              );
            }
          }
        });
      }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    const clickedElement = target.closest('.download-group, .dropdown-menu, sympl-tertiary-button');
    if (!clickedElement) {
      this.showDownloadOptions = false;
      this.showDocumentListOptions = false;
      this.cd.detectChanges();
    }
  }

  /** Percentage progress from(0-100). */
  private percentageProgressUpdate(from: number, to: number, durationMs = 400) {
    if (this.progressAnimationHandle) {
      cancelAnimationFrame(this.progressAnimationHandle);
      this.progressAnimationHandle = null;
    }

    // clamp
    from = Math.max(0, Math.min(100, from ?? 0));
    to = Math.max(0, Math.min(100, to ?? 0));

    if (to === from) {
      this.progress = to;
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // ease-out interpolation
      const eased = 1 - Math.pow(1 - t, 3);
      this.progress = Math.round(from + (to - from) * eased);
      if (t < 1) {
        this.progressAnimationHandle = requestAnimationFrame(step);
      } else {
        this.progressAnimationHandle = null;
        this.progress = to;
      }
    };
    this.progressAnimationHandle = requestAnimationFrame(step);
  }

  public storageListener = (event: StorageEvent) => {
    if (event.key === 'doc-viewer-session') {
      const loggedOutSessionID = parseInt(localStorage.getItem('LOGOUT_SESSION'));
      const sessionID = parseInt(this.sessionID);
      if (loggedOutSessionID === sessionID) {
        this.buttonsDisabled = true;
        this.environmentService.ApiToken = null;
      }
    }
  };

  /**
   * Saves the current document and waits until export completes.
   */
  private async saveAndSyncDocument(): Promise<boolean> {
    this.saveEditedDocument();
    return await this.waitForEditedDocumentSave();
  }
}
