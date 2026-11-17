import { CommonModule } from '@angular/common';
import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AccessLogAction,
  MessageQueueService,
  MessageQueueTypeSelection,
  MidasFunctions,
  MessageQueueResult,
  MessageQueueBackupLogs,
  MessageQueueMessage,
  MessageQueueBackupLog,
  MessageQueueErrorRequest,
  MessageQueueError,
  MessageQueueCounts,
  MessageQueueRequest
} from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService, AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { MessageQueueFiltersComponent } from './filters/message-queue-filters.component';
import { MessageQueueResultsComponent } from './results/message-queue-results.component';
import { MessageQueueDetailModalComponent } from './message-queue-detail-modal/message-queue-detail-modal.component';
import { MessageQueueTestIds } from './message-queue.testids';

/**
 * TODO(help-key): the MIDAS help document key for this screen is not known. Same deliberate
 * placeholder as `files-and-interfaces.component.ts` / `dictionary-maintenance.component.ts:582`.
 */
const HELP_DOCUMENT_KEY_TODO = '';

/** 500-message cap, legacy MsgQueueExam.vb:810. */
const MESSAGE_CAP = 500;

/** Shape of the `messageCounts` signal — the filter sidebar's per-queue-type count chips. */
export interface MessageQueueCountsState {
  error: number;
  highPriority: number;
  lowPriority: number;
  interfaceType: number;
  backup: number;
}

/** Session-storage shape for the Message Queue pill. */
export interface MessageQueueStorageEntity extends PillEntity {
  FormValue: Record<string, unknown>;
  Variables: string[];
  Results: MessageQueueMessage[] | null;
  NumberFound: number;
  Mode: 'messages' | 'backupLogs';
  BackupLogs: MessageQueueBackupLog[];
  BackupFolder: string;
  /** Counts from the last Refresh — restored so the count strip keeps its total on pill return. */
  MessageCounts: MessageQueueCountsState | null;
  /** Error-type/variable filters applied to the last Refresh — needed by the Error Detail modal
   *  (onMessageRowClick) if the user reopens a message from a restored result list. */
  CurrentVariablesFilter: string[];
}

/**
 * System Management -> System Management Utilities -> Message Queue (engg-task 18.38).
 *
 * Legacy: SystemManager/MsgQueueExam.vb, function code ERR. Read-only query screen — no save path, no
 * record lock, no user fields. Extends OpenComponent, not ModuleComponent: this is a system-level
 * utility with no patient/encounter/episode context, same choice as `files-and-interfaces` and
 * `system-security`.
 */
@Component({
  selector: 'cm-app-message-queue',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, MessageQueueFiltersComponent, MessageQueueResultsComponent],
  providers: [MessageQueueService],
  templateUrl: './message-queue.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./message-queue.component.scss'],
})
export class MessageQueueComponent extends OpenComponent<MessageQueueStorageEntity> implements OnInit, OnDestroy {
  readonly testIds = MessageQueueTestIds;

  title = 'Message Queue';
  functionCode: MidasFunctions;

  customValidators = new CMValidators();

  theForm: UntypedFormGroup;

  readonly results = signal<MessageQueueMessage[]| null>(null);
  readonly numberFound = signal(0);
  readonly mode = signal<'messages' | 'backupLogs'>('messages');
  readonly backupLogs = signal<MessageQueueBackupLog[]>([]);
  readonly backupFolder = signal('');
  readonly isLoading = signal(false);
  readonly hasQueried = signal(false);
  readonly messageCounts = signal<MessageQueueCountsState | null>(null);
  readonly currentVariablesFilter = signal<string[]>([]);

  /** Message types checked at the last Refresh — the count strip total only moves on Refresh, not on
   *  every checkbox click. Null until the first Refresh. */
  readonly refreshedSelection = signal<MessageQueueTypeSelection | null>(null);

  /**
   * Count strip total — sum of the counts for the types checked at the last Refresh. Zero before
   * the first Refresh; null after a Refresh until the counts load.
   */
  readonly totalMessageCount = computed(() => {
    const selection = this.refreshedSelection();
    if (!selection) {
      return 0;
    }
    const counts = this.messageCounts();
    if (!counts) {
      return null;
    }
    const keys = Object.keys(counts) as Array<keyof MessageQueueTypeSelection>;
    return keys.filter((key) => selection[key]).reduce((sum, key) => sum + counts[key], 0);
  });

  /**
   * Count shown in the over-cap warning — the same total as the count strip, so the two never
   * disagree. Server `NumberFound` also counts the date divider rows, so it is only the fallback
   * until the counts load.
   */
  readonly matchedMessageCount = computed(() => this.totalMessageCount() ?? this.numberFound());

  readonly overCap = computed(() => this.matchedMessageCount() > MESSAGE_CAP);

  /**
   * Legacy gate: btnDisplay.Enabled = False until any message type is checked (:508, :754).
   *
   * A plain getter, deliberately NOT `computed()`: `computed()` only invalidates on a *signal* read,
   * and `theForm` is a plain reactive-forms `FormGroup` — its value changes fire DOM/zone events, not
   * signal writes, so a `computed()` here would evaluate once and then never re-run. This component
   * is zone-based (Default change detection), so a plain getter re-evaluates every CD cycle instead.
   */
  get anyTypeChecked(): boolean {
    return this.messageQueueService.anyTypeChecked(this.typeSelectionFromForm());
  }

  /** For the count strip (D-14) — the checked type labels, legacy's own display names. Same reason
   * as `anyTypeChecked` above: a plain getter, not `computed()`. */
  get checkedTypeLabels(): string[] {
    const labels: Record<string, string> = {
      Error: 'Error',
      HighPriority: 'High Priority',
      LowPriority: 'Low Priority',
      Interface: 'Interface',
      Backup: 'Backup',
    };
    if (!this.theForm) {
      return [];
    }
    return Object.keys(labels)
      .filter((key) => this.theForm.get(key)?.value === true)
      .map((key) => labels[key]);
  }

  private accessLogId: number | undefined;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private patientService: PatientService,
    private authenticationService: AuthenticationService,
    private accesslogService: AccessLogService,
    private helpService: HelpService,
    private messageQueueService: MessageQueueService,
    private toastService: ToastNotificationService,
    private environmentService: EnvironmentService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    // CF-030 — no app-patheader on this non-patient screen.
    this.patientService.clearPatient();

    this.buildForm();

    // Legacy MsgTypeCheckedChanged (:754) — Backup forces Message Contains + "BACKUP" on check, and
    // clears the text on uncheck. Wired here (not a child-component output) so the one rule lives in
    // one place regardless of which control raised it.
    this.subSink.sink = this.theForm
      .get('Backup')
      .valueChanges.subscribe((checked: boolean) => this.onBackupChanged(checked));

    const moduleFunction = CMFunctionsTree.MessageQueue;
    const pillKey = moduleFunction.GetPillKey(this.functionCode,0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode,0);
    const newRoute = routeParams.join('');

    const foundPill = this.getOrInitializePill({
      Name: this.title,
      // Empty so the footer pill doesn't render "Message Queue" twice (Name + Description).
      Description: '',
      Route: newRoute,
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        if (storedData.FormValue) {
          this.theForm.patchValue(storedData.FormValue, { emitEvent: false });
        }
        (storedData.Variables ?? []).forEach((value) => this.addVariableRow(value));
        this.results.set(storedData.Results ?? null);
        this.numberFound.set(storedData.NumberFound ?? 0);
        this.mode.set(storedData.Mode ?? 'messages');
        this.backupLogs.set(storedData.BackupLogs ?? []);
        this.backupFolder.set(storedData.BackupFolder ?? '');
        this.hasQueried.set((storedData.Results ?? null) !== null || (storedData.BackupLogs ?? []).length > 0);
        if (storedData.Results) {
          this.refreshedSelection.set(this.typeSelectionFromForm());
        }
        this.messageCounts.set(storedData.MessageCounts ?? null);
        this.currentVariablesFilter.set(storedData.CurrentVariablesFilter ?? []);
      }
    }

    // CF-005 — pill "X" must close this page.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    this.postEntryAccessLog();
  }

  /** OpenComponent.ngOnDestroy only unsubscribes — the pill's session-storage write is the derived
   *  class's job (same convention as files-and-interfaces.component.ts), so the filters/dates and
   *  results survive navigating away and back. Without this override nothing ever got written, so
   *  getStoredData() in ngOnInit always found nothing to restore. */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    // AB#1778958: the page's Access row is opened on every visit, so it is closed on every exit
    this.accessLogDestroyed = true;
    this.postExitAccessLog();
    super.ngOnDestroy();
  }

  /** AB#1778958: set once the page is torn down - an entry id that lands later is closed at once. */
  private accessLogDestroyed = false;

  /** postExitAccessLog - closes the page's Access row (Access / Data Saved No), once (AB#1778958). */
  private postExitAccessLog(): void {
    if (!(this.accessLogId > 0) || !(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    const exitLog = this.accesslogService.setAccessLogAction(AccessLogAction.Cancel, this.accessLogId, GetDefaultAccessLog());
    exitLog.FunctionCode = this.functionCode;
    exitLog.GenericID = this.functionCode;
    exitLog.EncounterOID = 0;
    exitLog.PatientOID = 0;
    exitLog.EmployeeOID = 0;
    exitLog.IncorrectPatientOID = 0;
    exitLog.NonPatientName = null;
    this.accessLogId = 0;
    this.accesslogService.addAuditLog(exitLog).subscribe({ error: (err) => console.error('Error adding audit log', err) });
  }

  // -----------------------------------------------------------------------------------------------
  // Form
  // -----------------------------------------------------------------------------------------------

  /**
   * Authority note (common-validator-pattern.md §0): there is NO mandatory field on this form
   * (`SetMandatory False` on every legacy control). The four date rules (D-10) and the text/variable
   * character rules (D-8) are `Codebase standard` divergence rows — legacy never had them — added here
   * as the pattern library prescribes. The "at least one type checked" rule is deliberately NOT a
   * validator; it is the `anyTypeChecked` computed() driving [disabled] on Refresh and the filter/date
   * sections, matching legacy's `btnDisplay.Enabled = False` (a disabled action, not a validation error).
   */
  private buildForm(): void {
    const today = this.todayFormatted();

    this.theForm = new UntypedFormGroup(
      {
        Error: new UntypedFormControl(false),
        HighPriority: new UntypedFormControl(false),
        LowPriority: new UntypedFormControl(false),
        Interface: new UntypedFormControl(false),
        Backup: new UntypedFormControl(false),
        ContainsMode: new UntypedFormControl('contains'),
        ContainsText: new UntypedFormControl('', [
          Validators.maxLength(40),
          this.customValidators.noInvalidCacheCharacters(),
        ]),
        Variables: new UntypedFormArray([]),
        // Search Error type filters (prototype feature - only shown when Error is checked)
        ErrorDatabase: new UntypedFormControl(false),
        ErrorDiscard: new UntypedFormControl(false),
        ErrorFileFull: new UntypedFormControl(false),
        ErrorLicenseLimit: new UntypedFormControl(false),
        StartDate: new UntypedFormControl(today, [
          this.customValidators.dateSyntaxValidator('Start'),
          this.customValidators.noFutureDateValidator(),
        ]),
        EndDate: new UntypedFormControl(today, [
          this.customValidators.dateSyntaxValidator('End'),
          this.customValidators.noFutureDateValidator(),
        ]),
        WrapText: new UntypedFormControl(false),
      },
      [this.customValidators.startNotAfterEndValidator('StartDate', 'EndDate', 'Date range')]
    );
  }

  get variables(): UntypedFormArray {
    return this.theForm.get('Variables') as UntypedFormArray;
  }

  addVariableRow(value = ''): void {
    this.variables.push(new UntypedFormControl(value, [Validators.maxLength(60)]));
  }

  removeVariableRow(index: number): void {
    this.variables.removeAt(index);
  }

  /** True while the last variable row is invalid — gates "+ Add variable" (CF-021). */
  get canAddVariableRow(): boolean {
    const last = this.variables.at(this.variables.length - 1);
    return !last || last.valid;
  }

  private todayFormatted(): string {
    const now = new Date();
    return `${now.getMonth() + 1}/${now.getDate()}/${now.getFullYear()}`;
  }

  private typeSelectionFromForm(): MessageQueueTypeSelection {
    return {
      error: this.theForm.get('Error').value === true,
      highPriority: this.theForm.get('HighPriority').value === true,
      lowPriority: this.theForm.get('LowPriority').value === true,
      interfaceType: this.theForm.get('Interface').value === true,
      backup: this.theForm.get('Backup').value === true,
    };
  }

  // -----------------------------------------------------------------------------------------------
  // Backup checkbox — legacy MsgTypeCheckedChanged (:754)
  // -----------------------------------------------------------------------------------------------

  onBackupChanged(checked: boolean): void {
    if (checked) {
      this.theForm.get('ContainsMode').setValue('contains');
      this.theForm.get('ContainsText').setValue('BACKUP');
    } else {
      this.theForm.get('ContainsText').setValue('');
    }
  }

  // -----------------------------------------------------------------------------------------------
  // Refresh — legacy btnDisplay_Click (:810). Filters commit only here, per the prototype's
  // committedFilters state, which happens to match legacy's explicit gate exactly.
  // -----------------------------------------------------------------------------------------------

  refresh(): void {
    if (!this.anyTypeChecked || this.theForm.invalid) {
      this.theForm.markAllAsTouched();
      return;
    }

    this.mode.set('messages');
    this.isLoading.set(true);

    const selection = this.typeSelectionFromForm();
    this.refreshedSelection.set(selection);
    const variablesValue = (this.variables.value as string[]).map((v) => (v ?? '').trim()).filter((v) => v !== '');

    // Collect error type keywords from checkboxes and add to Variables array
    const errorTypeKeywords: string[] = [];
    if (selection.error) {
      if (this.theForm.get('ErrorDatabase').value === true) {
        errorTypeKeywords.push('DATABASE');
      }
      if (this.theForm.get('ErrorDiscard').value === true) {
        errorTypeKeywords.push('DISCARD');
      }
      if (this.theForm.get('ErrorFileFull').value === true) {
        errorTypeKeywords.push('FILE FULL');
      }
      if (this.theForm.get('ErrorLicenseLimit').value === true) {
        errorTypeKeywords.push('LICENSE');
      }
    }

    // Combine user-entered variables with error type keywords
    const allVariables = selection.error ? [...variablesValue, ...errorTypeKeywords] : [];

    // Store the current variables filter so it can be used when opening error detail modal
    this.currentVariablesFilter.set(allVariables);

    // Build the request payload that will be used for both messages and counts
    const requestPayload: MessageQueueRequest = {
      Queues: this.messageQueueService.buildQueuesString(selection),
      Contains: this.theForm.get('ContainsMode').value === 'contains',
      ContainsText: this.theForm.get('ContainsText').value ?? '',
      WordWrap: this.theForm.get('WrapText').value === true,
      StartDate: this.theForm.get('StartDate').value,
      EndDate: this.theForm.get('EndDate').value,
      Variables: allVariables,
      Namespace: this.environmentService.Config.DBServerNameSpace || 'ALL',
    };

    this.subSink.sink = this.messageQueueService
      .getMessageQueueMessages(requestPayload)
      .subscribe({
        next: (result: MessageQueueResult) => {
          this.isLoading.set(false);
          this.hasQueried.set(true);
          this.results.set(result?.Messages ?? []);
          this.numberFound.set(result?.NumberFound ?? 0);
          this.selectResultTypesIfBackupUnfiltered(selection, requestPayload.ContainsText);
          this.toastService.genericToast('Message queue refreshed.', '', 'success');

          // Update counts using the exact same request payload
          this.fetchMessageCounts(requestPayload);
        },
        error: () => {
          this.isLoading.set(false);
          this.hasQueried.set(true);
          this.results.set([]);
          this.numberFound.set(0);
          this.toastService.ErrorToast('Unable to refresh the message queue', 'An error occurred while loading messages.');
        },
      });
  }

  /**
   * Backup shares queue 'H' with High Priority and is only distinguished by the "BACKUP" text filter.
   * Once the user removes that text, the grid returns plain messages, so keep Backup checked and also
   * check every type present in the grid (emitEvent false — onBackupChanged must not touch the text)
   * to keep the sidebar selection and count strip in line with what the grid shows.
   */
  private selectResultTypesIfBackupUnfiltered(selection: MessageQueueTypeSelection, containsText: string): void {
    if (!selection.backup || (containsText ?? '').toUpperCase().includes('BACKUP') || !this.results()?.length) {
      return;
    }
    const controlByQueue: Record<string, string> = {
      E: 'Error',
      Error: 'Error',
      H: 'HighPriority',
      'High Priority': 'HighPriority',
      L: 'LowPriority',
      'Low Priority': 'LowPriority',
      I: 'Interface',
      Interface: 'Interface',
    };
    new Set(this.results().map((message) => controlByQueue[message?.Queue ?? ''])).forEach((controlName) => {
      if (controlName) {
        this.theForm.get(controlName).setValue(true, { emitEvent: false });
      }
    });
    this.refreshedSelection.set(this.typeSelectionFromForm());
  }

  // -----------------------------------------------------------------------------------------------
  // Backup log mode — legacy btnBkupLog_Click (:707): mutually exclusive with the message query.
  // -----------------------------------------------------------------------------------------------

  showBackupLogs(): void {
    this.theForm.get('Error').setValue(false, { emitEvent: false });
    this.theForm.get('HighPriority').setValue(false, { emitEvent: false });
    this.theForm.get('LowPriority').setValue(false, { emitEvent: false });
    this.theForm.get('Interface').setValue(false, { emitEvent: false });
    this.theForm.get('Backup').setValue(false, { emitEvent: false });

    this.mode.set('backupLogs');
    this.isLoading.set(true);

    this.subSink.sink = this.messageQueueService.getMessageQueueBackupLogs().subscribe({
      next: (result: MessageQueueBackupLogs) => {
        this.isLoading.set(false);
        this.hasQueried.set(true);
        this.backupFolder.set(result?.Folder ?? '');
        this.backupLogs.set( result?.Logs ?? []);
      },
      error: () => {
        this.isLoading.set(false);
        this.hasQueried.set(true);
        this.backupFolder.set('');
        this.backupLogs.set([]);
      },
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Download — client-side CSV of the visible table (no server round trip).
  // -----------------------------------------------------------------------------------------------

  get canDownload(): boolean {
    return this.mode() === 'messages' && (this.results()?.length ?? 0) > 0;
  }

  downloadCsv(): void {
    const rows = this.results() ?? [];
    if (!rows.length) {
      return;
    }

    const header = ['Type', 'Time', 'Message'];
    const lines = [header.join(',')].concat(
      rows.map((row) => [row.Queue, row.Time, this.csvEscape(row.Message)].join(','))
    );

    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'message-queue.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  private csvEscape(value: string): string {
    const v = value ?? '';
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }

  // -----------------------------------------------------------------------------------------------
  // Close / help / pill storage
  // -----------------------------------------------------------------------------------------------

  cancelForm(): void {
    // No lock to release — no MsgQueue_* class carries an OID/LockID.
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  onHelp(): void {
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY_TODO);
  }

  protected getDataToStore(): MessageQueueStorageEntity {
    return {
      FormValue: this.theForm.getRawValue(),
      Variables: this.variables.value as string[],
      Results: this.results(),
      NumberFound: this.numberFound(),
      Mode: this.mode(),
      BackupLogs: this.backupLogs(),
      BackupFolder: this.backupFolder(),
      MessageCounts: this.messageCounts(),
      CurrentVariablesFilter: this.currentVariablesFilter(),
    };
  }

  /**
   * Access-only entry log on open, mirroring `system-security.component.ts`'s bespoke
   * `logTabAccessLog`. Deliberately stricter than `files-and-interfaces`, which posts none at all —
   * legacy's `ModuleBaseForm` writes an entry log on open, so shipping nothing here would drop an
   * audit row legacy produces. No PatientOID/EncounterOID/EpisodeOID: this is a non-patient form.
   */
  private postEntryAccessLog(): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accesslogService.setAccessLogAction(AccessLogAction.Access, undefined, GetDefaultAccessLog());
    accessLog.FunctionCode = this.functionCode;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accesslogService.addAuditLog(accessLog).subscribe({
      next: (response) => {
        this.accessLogId = response;
        if (this.accessLogDestroyed) {
          this.postExitAccessLog();
        }
      },
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  /**
   * Fetches message counts per queue type for the filter sidebar display.
   * New feature from the prototype (MCM-AWS-Proto-2026-06/message-queue) — legacy MsgQueueExam.vb
   * does not show per-type counts.
   *
   * Uses the same MessageQueueRequest payload as the main messages query to ensure counts
   * use exactly the same filters (date range, variables, contains text, etc.).
   *
   * @param filterRequest Optional MessageQueueRequest to use for filtering. When provided, counts
   *                      will use the exact same filters as the main query. If not provided,
   *                      builds a request from current form values with defaults.
   */
  private fetchMessageCounts(filterRequest?: MessageQueueRequest): void {
    // If no request provided, build a default one from current form values
    const request: MessageQueueRequest = filterRequest || {
      Queues: 'E,H,L,I', // Query all queue types for initial counts
      Contains: this.theForm?.get('ContainsMode')?.value === 'contains' || false,
      ContainsText: this.theForm?.get('ContainsText')?.value || '',
      WordWrap: false,
      StartDate: this.theForm?.get('StartDate')?.value || this.todayFormatted(),
      EndDate: this.theForm?.get('EndDate')?.value || this.todayFormatted(),
      Variables: [],
      Namespace: this.environmentService.Config.DBServerNameSpace || 'ALL',
    };

    if (typeof this.messageQueueService.getMessageQueueCounts !== 'function') {
      console.error('[MessageQueue] getMessageQueueCounts method not found on service!');
      return;
    }

    this.subSink.sink = this.messageQueueService.getMessageQueueCounts(request).subscribe({
      next: (counts: MessageQueueCounts) => {
        const mappedCounts = {
          error: counts.Error ?? 0,
          highPriority: counts.HighPriority ?? 0,
          lowPriority: counts.LowPriority ?? 0,
          interfaceType: counts.Interface ?? 0,
          backup: counts.Backup ?? 0,
        };
        this.messageCounts.set(mappedCounts);
      },
      error: (err) => {
        console.error('[MessageQueue] Error fetching message counts:', err);
        // Set to null on error so the UI doesn't show counts
        this.messageCounts.set(null);
      },
    });
  }

  // -----------------------------------------------------------------------------------------------
  // Message row click — opens Error Detail modal with message info and variables
  // -----------------------------------------------------------------------------------------------

  /**
   * Handles clicking a message row. Fetches the message detail (including variables) and displays
   * the Error Detail modal matching the prototype at MCM-AWS-Proto-2026-06/message-queue.
   *
   * Passes the current Variables filter (from error type checkboxes and user-entered variables)
   * so the modal only shows relevant variables.
   */
  onMessageRowClick(message: MessageQueueMessage): void {
    if (!message?.Code) {
      return;
    }

    this.isLoading.set(true);
    const request: MessageQueueErrorRequest = {
      Code: message.Code,
      Namespace: this.environmentService.Config.DBServerNameSpace || 'ALL',
      ContainsMode: 'ShowAllVariables',
      Contains: false,
      ContainsText: '',
      Variables: this.currentVariablesFilter(), // Pass the current variables filter from the main query
    };

    this.subSink.sink = this.messageQueueService.getMessageQueueError(request).subscribe({
      next: (detail) => {
        this.isLoading.set(false);
        this.showMessageDetailModal(detail);
      },
      error: (err) => {
        this.isLoading.set(false);
        console.error('Error fetching message detail:', err);
        this.toastService.ErrorToast('Unable to load message details', 'An error occurred while loading the message details.');
      },
    });
  }

  /**
   * Opens the Error Detail modal with the provided message detail. The modal displays the full
   * message text, a searchable variables table, and a download-variables action.
   */
  private showMessageDetailModal(messageDetail: MessageQueueError): void {
    const modalOptions = {
      ...Utilities.getModalOptions<MessageQueueDetailModalComponent>(
        { messageDetail },
        'message-queue-detail-modal'
      ),
      // Close only via the Close / X buttons (or Esc), not an outside click.
      ignoreBackdropClick: true,
    };

    this.modalService.show(MessageQueueDetailModalComponent, modalOptions);
  }
}
