import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  HostListener,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { SortEvent } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { MidasFunctions, MsgBoardMessageDefinition } from 'projects/cm-midas-api';
import moment from 'moment';
import { take } from 'rxjs/operators';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog, PillEntity } from 'src/cm-model/public-api';
import { MessageBoardFormSnapshot } from 'src/cm-model/sidebarComments';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';

interface MessageBoardState extends PillEntity {
  selectedFilter?: string;
  includeExpired?: boolean;
  searchText?: string;
  /** Non-null when the entry panel was open at navigation time — triggers sidebar restore on return. */
  pendingEntry?: MessageBoardFormSnapshot;
}

@Component({
  selector: 'cm-app-message-board',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AlloyFormsModule,
    CmCoreModule,
    NgxSpinnerModule,
    TableModule,
  ],
  templateUrl: './message-board.component.html',
  styleUrl: './message-board.component.scss',
})
export class MessageBoardComponent
  extends OpenComponent<MessageBoardState>
  implements OnInit
{
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private messageBoardService = inject(MessageBoardService);
  private sidebarCommentService = inject(SidebarCommentsService);
  private patientService = inject(PatientService);
  private authenticationService = inject(AuthenticationService);
  private helpService = inject(HelpService);
  private accessLogService = inject(AccessLogService);
  private loaderService = inject(LoaderService);
  private spinner = inject(NgxSpinnerService);
  private cdr = inject(ChangeDetectorRef);

  /** Set once the entry Access row's id comes back, so the exit log (logExit) can close it out. */
  private accessLogId = 0;

  functionCode: MidasFunctions = 'MBALL' as MidasFunctions;

  /** Display filter: 'all' | 'sentByYou' | 'sentToYou' */
  selectedFilter = signal<string>('all');
  includeExpired = signal<boolean>(false);
  /** Current subject search text — filters the grid client-side as the user types */
  searchInputValue = signal<string>('');
  messages = signal<MsgBoardMessageDefinition[]>([]);
  filteredMessages = computed(() => {
    const term = this.searchInputValue().trim().toLowerCase();
    if (!term) return this.messages();
    return this.messages().filter(m => m.Subject?.toLowerCase().includes(term));
  });
  isLoading = signal<boolean>(false);
  hasMBALL = signal<boolean>(false);

  // Custom sorting variables
  sortField: string = '';
  sortOrder: number = 1;

  private sidebarOpen = false;
  private exitPending = false;

  // Header configuration for custom sorting
  headerConfig: { field: string; dataType: 'string' | 'number' | 'date'; isDictionary?: boolean }[] = [
    { field: 'EndDate', dataType: 'date' },
    { field: 'EndTime', dataType: 'string' },
    { field: 'From.Name', dataType: 'string' },
    { field: 'Subject', dataType: 'string' },
  ];

  /** Handler to store data on page close/refresh */
  @HostListener('window:pagehide')
  pagehideHandler() {
    this.saveDataToSessionStorage();
  }

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService()
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    // Without this, Angular reuses this instance when a Favorite/mega-menu link re-navigates here
    // with a different FunctionCode while the route path itself hasn't changed — the URL updates but
    // ngOnInit never re-runs. MBALL/MBME now each key their own pill entry (see
    // `CMFunctionsTree.MessageBoard.GetPillKey`), so that re-navigation is the normal same-shell
    // path. Mirrors system-security.component.ts:472 and files-and-interfaces.component.ts:171.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    // Show spinner on first load (mirrors ModuleComponent.beforeOnInit)
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    // Track HTTP activity via interceptor (mirrors ModuleComponent constructor)
    this.loaderService.isLoading
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((v) => this.isLoading.set(v));

    this.functionCode =
      (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? this.functionCode;

    // CF-030: Clear patient context for system-level utility
    this.patientService.clearPatient();

    // Check MBALL ("Access to Messages from all Users") security. Mirror legacy
    // MsgBoardEntry.vb:691 — mbLimitedToUser = Not CurrentUser.HasFunctionSecurity("MBALL"),
    // where HasFunctionSecurity = AuthorizedFunctions.ContainsKey (UserInfo.vb:219-222). That is
    // an AUTH-functions-only presence check: NOT the worklist union, and no edit-from-view/module
    // gating. Using the default (worklist-unioned) overload wrongly grants "All Messages" to users
    // who only carry MBALL as a worklist function.
    this.hasMBALL.set(
      this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        'MBALL' as MidasFunctions,
        true,
        false,
        false,
        false
      )
    );

    // Default filter: users without MBALL only see "sentByYou"
    if (!this.hasMBALL()) {
      this.selectedFilter.set('sentByYou');
    }

    // Initialize pill tracking
    this.initializePageTracking();

    // One Access entry per open, mirroring DisplayJobsComponent - this is a system-level utility
    // with no record of its own, so there is nothing to key the entry to beyond the function code.
    this.logEntry();

    // Subscribe to save events from the sidebar entry panel
    this.sidebarCommentService.messageBoardSaved$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.loadMessages();
      });

    this.sidebarCommentService
      .getMessageBoardSidebarStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((open) => {
        this.sidebarOpen = open;
        if (!open) {
          this.openItemsService.setItemIsDirty(this.footerItemIndex, false);
        }
        if (!open && this.exitPending) {
          this.exitPending = false;
          this.finishExit();
        }
      });

    // Drive the pill save indicator from the entry panel's dirty state
    this.sidebarCommentService.messageBoardDirtyChanged$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isDirty) => {
        this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
      });

    this.sidebarCommentService.messageBoardCloseDeclined$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.exitPending = false;
      });

    // Subscribe to pill close events
    this.openItemsService.pillCloseEvent
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => {
        if (event?.id === this.footerItemIndex) {
          this.requestExit();
        }
      });

    // When navigating away to another pill the component is destroyed without going through
    // requestExit(). Save current state (including any in-progress entry panel snapshot) so
    // it can be restored on return, then close the global sidebar so it never bleeds into
    // other pills.
    this.destroyRef.onDestroy(() => {
      this.spinner?.hide();
      this.saveDataToSessionStorage();
      this.sidebarCommentService.setMessageBoardSidebarStatus(false);
      this.logExit();
    });
  }

  /**
   * Entry access log. `GenericID` carries the function code so the row is identifiable in the audit
   * trail; every patient/encounter/employee OID is zeroed because this is a system-level function.
   * Mirrors DisplayJobsComponent.logEntry - `Action` stays null since `General.SetAccessLogAction`
   * is only invoked for Patient/Encounter-level functions (`FormFunctions/General.vb:55-73`).
   */
  private logEntry(): void {
    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = this.functionCode;
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = 0;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.accessLogId = logId;
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      },
    });
  }

  /**
   * Exit access log. Fire-and-forget, deliberately not on `takeUntilDestroyed` - the component is
   * already tearing down when this fires, so nothing must be left around to cancel the request.
   */
  private logExit(): void {
    if (!this.accessLogId) {
      return;
    }

    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = this.functionCode;
    accessLog.Action = null;
    accessLog.DataSaved = false;
    accessLog.EntryLog = false;
    accessLog.OID = this.accessLogId;
    accessLog.GenericID = this.functionCode;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => {
        console.error('Failed to create exit access log:', err);
      },
    });
  }

  loadMessages(): void {
    this.isLoading.set(true);
    const filter = this.selectedFilter();
    // 'sentToYou' requires fetching all messages; client-side filtering narrows to recipient matches
    const getAll = filter === 'all' || filter === 'sentToYou';

    this.messageBoardService
      .getMessageBoardDefinitions(getAll, false, this.includeExpired())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          let definitions = response?.Definitions ?? [];

          // Enforce the expired rule client-side for every filter when the
          // checkbox is unchecked. The backend does not reliably exclude
          // expired messages (it ignores includeExpired when getAll=true, and
          // its date-only definition differs from our time-based isExpired),
          // so isExpired() is the single source of truth for display.
          if (!this.includeExpired()) {
            definitions = definitions.filter(m => !this.isExpired(m));
          }

          // For 'sentToYou': keep only messages where the logged-in user is an explicit recipient
          // or the message was broadcast to all users.
          if (filter === 'sentToYou') {
            const currentUserOID = this.authenticationService.getUser()?.OID;
            definitions = definitions.filter(m =>
              m.SendToAll === true ||
              m.Recipients?.some(r => r.Recipient?.OID === currentUserOID)
            );
          }

          this.messages.set(definitions);
          this.isLoading.set(false);
          this.spinner.hide();
        },
        error: () => {
          this.messages.set([]);
          this.isLoading.set(false);
          this.spinner.hide();
        },
      });
  }

  onFilterChange(filter: string): void {
    this.selectedFilter.set(filter);
    this.loadMessages();
    this.saveDataToSessionStorage();
  }

  onIncludeExpiredChange(value: boolean): void {
    this.includeExpired.set(value);
    this.loadMessages();
    this.saveDataToSessionStorage();
  }

  onSearchInputChange(value: string): void {
    this.searchInputValue.set(value);
    this.saveDataToSessionStorage();
  }

  openCreatePanel(): void {
    this.sidebarCommentService.setMessageBoardSidebarStatus(true);
    this.sidebarCommentService.setMessageBoardDetails({
      message: null,
      recipients: [],
      isCreateMode: true,
      id: 'sidebarMessageBoard',
    });
  }

  openEditPanel(definition: MsgBoardMessageDefinition): void {
    this.sidebarCommentService.setMessageBoardSidebarStatus(true);
    this.sidebarCommentService.setMessageBoardDetails({
      message: definition,
      recipients: definition.Recipients ?? [],
      isCreateMode: false,
      viewOnly: this.isViewOnly(definition),
      id: 'sidebarMessageBoard',
    });
  }

  /**
   * Returns true when the message was sent TO the current user (they are a recipient — explicit or
   * broadcast — but not the author). Mirrors the filter predicate in loadMessages so the read-only
   * guard applies regardless of which filter tab is active.
   */
  private isSentToCurrentUser(message: MsgBoardMessageDefinition): boolean {
    if (this.isAuthor(message)) return false;
    const currentUserOID = this.authenticationService.getUser()?.OID;
    return (
      message.SendToAll === true ||
      (message.Recipients?.some(r => r.Recipient?.OID === currentUserOID) ?? false)
    );
  }

  /**
   * A row is view-only when the "Sent to you" filter is active, when the message was sent TO the
   * current user (regardless of active filter), or when the user otherwise can't modify it.
   * Drives both the row's Open/Delete affordances and the panel's read-only state.
   */
  isViewOnly(message: MsgBoardMessageDefinition): boolean {
    return (
      this.selectedFilter() === 'sentToYou' ||
      this.isSentToCurrentUser(message) ||
      !this.canModify(message)
    );
  }

  deleteMessage(definition: MsgBoardMessageDefinition): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Delete message',
        message: `Are you sure you want to delete <b>"${definition.Subject}"</b>? This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    this.modalService.onHidden
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (modalRef.content?.value === 'Delete') {
          this.messageBoardService
            .deleteMessageBoardMessages([definition])
            .pipe(take(1), takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: () => {
                this.loadMessages();
              },
            });
        }
      });
  }

  /** Check if current user is the author of a message */
  isAuthor(message: MsgBoardMessageDefinition): boolean {
    const currentUserOID = this.authenticationService.getUser()?.OID;
    return message?.From?.OID === currentUserOID;
  }

  /** Check if user can edit/delete a message (author OR has MBALL) */
  canModify(message: MsgBoardMessageDefinition): boolean {
    return this.isAuthor(message) || this.hasMBALL();
  }

  /**
   * Returns true when the message end date/time is in the past (expired).
   * Expiry is stored across two fields — EndDate ('MM/DD/YYYY') and
   * EndTime ('h:mm A') — so both are combined to respect the time of day
   * rather than expiring at the start of the EndDate. Single source of truth
   * for expiry, used for both display and filtering.
   */
  isExpired(message: MsgBoardMessageDefinition): boolean {
    if (!message?.EndDate) return false;
    const dateTimeFormats = ['MM/DD/YYYY h:mm A', 'MM/DD/YYYY H:mm', 'MM/DD/YYYY HH:mm:ss'];
    let end = message.EndTime
      ? moment(`${message.EndDate} ${message.EndTime}`, dateTimeFormats, false)
      : moment(message.EndDate);
    if (!end.isValid()) {
      // Fall back to a date-only parse if the combined value can't be parsed.
      end = moment(message.EndDate);
    }
    return end.isValid() && end.valueOf() < Date.now();
  }

  formatName(name?: string): string {
    return Utilities.formatLastFirst(name);
  }

  /** Format time string for display */
  formatTime(timeString?: string): string {
    if (!timeString) {
      return '';
    }

    // If already in 12-hour format (contains 'AM' or 'PM'), return as-is
    if (timeString.includes('AM') || timeString.includes('PM') || timeString.includes('am') || timeString.includes('pm')) {
      return timeString;
    }

    // Parse HH:mm:ss or HH:mm format
    const timeParts = timeString.split(':');
    if (timeParts.length < 2) {
      return timeString; // Return as-is if format is unexpected
    }

    const hours = parseInt(timeParts[0], 10);
    const minutes = timeParts[1];

    if (isNaN(hours)) {
      return timeString; // Return as-is if parsing fails
    }

    // Convert to 12-hour format
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;

    return `${displayHours}:${minutes} ${period}`;
  }

  /** Custom sort handler — uses direct property access since messages are plain objects, not FormGroups */
  customSort(event: SortEvent): void {
    this.sortField = event.field;
    this.sortOrder = event.order;

    // Traverse dot-notation paths (e.g. "From.Name") on plain objects
    const getNestedValue = (obj: unknown, path: string): unknown =>
      path.split('.').reduce((curr, key) => (curr as Record<string, unknown>)?.[key], obj);

    const messagesToSort = [...this.messages()].sort((a, b) => {
      const aVal = getNestedValue(a, event.field);
      const bVal = getNestedValue(b, event.field);
      const col = this.headerConfig.find(c => c.field === event.field);

      let result: number;
      if (col?.dataType === 'date') {
        const aTime = aVal ? new Date(aVal as string).getTime() : 0;
        const bTime = bVal ? new Date(bVal as string).getTime() : 0;
        result = aTime - bTime;
      } else {
        result = (aVal ?? '').toString().localeCompare(
          (bVal ?? '').toString(),
          undefined,
          { numeric: true, sensitivity: 'base' }
        );
      }

      return event.order * result;
    });

    this.messages.set(messagesToSort);
  }

  /** Initialize pill tracking and restore state if returning to existing pill */
  protected initializePageTracking(): void {
    const foundPill = this.getOrInitializePill({
      Name: 'Message Board',
      Description: '',
      Route: `/message-board/${this.functionCode}`,
      componentKey: `${this.functionCode}`,
    });

    // Update footer with current info
    this.updateMyFooter({
      description: '',
      selected: true,
    });

    // Restore state if returning to existing pill
    if (foundPill) {
      this.assignDataFromStorage();
    }

    // Load messages with current filters (either restored or default)
    this.loadMessages();
  }

  /** Restore state from session storage */
  protected assignDataFromStorage(): void {
    const storedData = this.getStoredData();
    if (storedData) {
      if (storedData.selectedFilter) {
        // Never restore 'all' for a user without MBALL security — that selection isn't
        // available to them (Scenario 16). Fall back to 'sentByYou' instead.
        const restoredFilter =
          storedData.selectedFilter === 'all' && !this.hasMBALL()
            ? 'sentByYou'
            : storedData.selectedFilter;
        this.selectedFilter.set(restoredFilter);
      }
      if (storedData.includeExpired !== undefined) {
        this.includeExpired.set(storedData.includeExpired);
      }
      if (storedData.searchText) {
        this.searchInputValue.set(storedData.searchText);
      }
      if (storedData.pendingEntry) {
        // Seed the service snapshot so the entry panel can read it on init (covers page-refresh case
        // where the in-memory service snapshot has been lost but session storage still has the data).
        this.sidebarCommentService.setMessageBoardFormSnapshot(storedData.pendingEntry);
        this.reopenSidebarFromSnapshot(storedData.pendingEntry);
      }
    }
  }

  /** Save current state to session storage */
  protected getDataToStore(): MessageBoardState | string {
    return {
      selectedFilter: this.selectedFilter(),
      includeExpired: this.includeExpired(),
      searchText: this.searchInputValue(),
      pendingEntry: this.sidebarCommentService.getMessageBoardFormSnapshot() ?? undefined,
    };
  }

  private reopenSidebarFromSnapshot(snapshot: MessageBoardFormSnapshot): void {
    this.sidebarCommentService.setMessageBoardSidebarStatus(true);
    this.sidebarCommentService.setMessageBoardDetails({
      message: snapshot.originalMessage ?? null,
      recipients: snapshot.recipients ?? [],
      isCreateMode: snapshot.isCreateMode,
      id: 'sidebarMessageBoard',
    });
  }

  private requestExit(): void {
    if (this.sidebarOpen) {
      this.exitPending = true;
      this.sidebarCommentService.requestCloseMessageBoardSidebar();
      return;
    }

    this.sidebarCommentService.setMessageBoardSidebarStatus(false);
    this.finishExit();
  }

  /** Small delay to allow the sidebar to finish collapsing before the route changes */
  private finishExit(): void {
    setTimeout(() => {
      this.cleanupAndNavigate();
    }, 100);
  }

  /** Cleanup page and navigate to previously opened pill */
  private cleanupAndNavigate(): void {
    // Save current state before closing
    if (this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }

    // Get return route before purging pill (must be called before purgeSelf)
    const returnRoute = this.getReturnRoute();

    // Close pill and remove pill tracking data from session
    this.purgeSelf();

    // Navigate to previously accessed pill or home
    // Ensure we have a valid route, default to /home if none found
    const targetRoute = returnRoute && returnRoute !== '' ? returnRoute : '/home';
    this.router.navigate([targetRoute]);
  }

  onCancel(): void {
    this.requestExit();
  }

  onHelp(): void {
    this.helpService.loadHelpDocument('');
  }
}
