import { CommonModule } from '@angular/common';
import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  signal,
  ChangeDetectionStrategy
} from '@angular/core';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import {
  DISPLAY_JOBS_MESSAGES,
  DisplayJobsUserRow,
  DisplayJobsUserStatus,
  formatMessage,
  toUserRow,
} from '../display-jobs.model';
import { SendMessageModalComponent } from '../send-message-modal/send-message-modal.component';
import { SummaryCardComponent } from '../summary-card/summary-card.component';
import { UsersTabTestIds } from './users-tab.testids';

/** The value the Terminate confirm dialog must answer with. Never `''` — see CF-008 below. */
const TERMINATE_CONFIRM_VALUE = 'Terminate';

/**
 * Display Jobs -> Users tab (legacy `JobStatus` tab 1, `lvUsers`).
 *
 * Owns everything that depends on the selected session: the fetch, the row selection, the detail panel
 * and the two per-session actions. The shell deliberately does not, because a selection that lives in a
 * parent and a grid that lives in a child drift the moment either re-fetches.
 */
@Component({
  selector: 'cm-display-jobs-users-tab',
  templateUrl: './users-tab.component.html',
  styleUrls: ['./users-tab.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    CommonModule,
    AlloyFormsModule,
    TooltipModule,
    TableModule,
    SummaryCardComponent,
  ],
})
export class UsersTabComponent extends CleanUpComponent implements OnInit {
  /**
   * The session id the pill was showing when it was last hidden. Re-selected only **after** the fetch
   * resolves and only if that session still exists — a session that has since logged out must not leave
   * the panel describing a row the grid no longer has.
   */
  @Input() restoredSessionId = 0;

  /** Reported up so the selection survives a pill switch (session storage). 0 when nothing is selected. */
  @Output() selectedSessionChange = new EventEmitter<number>();

  protected readonly rows = signal<DisplayJobsUserRow[]>([]);

  protected readonly isLoading = signal(false);

  /** Set when the GET fails, so an empty grid and an unread grid are not the same message. */
  protected readonly loadFailed = signal(false);

  /** The active filter card, or null for "no filter". Drives {@link filteredRows}. */
  protected readonly selectedStatus = signal<DisplayJobsUserStatus>(null);

  public readonly selectedSession = signal<DisplayJobsUserRow>(null);

  /** True while a terminate POST is in flight; the panel disables every action. */
  public readonly isBusy = signal(false);

  /** The Send Message dialog's broadcast scope, from `DisplayJobs_Users.Servers`. */
  private servers: string[] = [];

  protected readonly statuses = DisplayJobsUserStatus;

  protected readonly messages = DISPLAY_JOBS_MESSAGES;

  protected readonly testIds: Readonly<Record<string, string>> = UsersTabTestIds;

  /**
   * Unused here, and deliberately so. The session panel's own `canOpenUserDefinition` input is bound by
   * the **shell** (`display-jobs.component.html`), which is where the permission check and the navigation
   * both live — it owns the `Router` and the `AuthenticationService`, and this tab owns neither. Kept only
   * so the field's disappearance is a decision rather than a silent drop; the panel never reads this copy.
   *
   * @deprecated Read the shell's `canOpenUserDefinition` instead.
   */
  protected readonly canOpenUserDefinition = false;

  /**
   * Tracks the grid's current sort so the header icons (`si-arrow-up`/`-down`/`-up-down`) can be driven
   * from `[ngClass]` — the codebase convention (certifications-tab, dictionary-maintenance) for a sort
   * icon anchored to the column's trailing edge via `float-end`, rather than PrimeNG's own `p-sortIcon`,
   * which renders immediately after the label.
   */
  protected readonly sortField = signal('UserName');

  protected readonly sortOrder = signal(1);

  protected readonly activeCount = computed(() => this.countByStatus(DisplayJobsUserStatus.active));

  protected readonly idleCount = computed(() => this.countByStatus(DisplayJobsUserStatus.idle));

  protected readonly inactiveCount = computed(() => this.countByStatus(DisplayJobsUserStatus.inactive));

  /**
   * The rows the grid renders. `computed()`, not a getter: a logic-carrying getter bound to `[value]`
   * re-runs on every change-detection pass and hands PrimeNG a new array each time.
   */
  protected readonly filteredRows = computed(() => {
    const status = this.selectedStatus();
    const all = this.rows();

    return status ? all.filter((row) => row.status === status) : all;
  });

  constructor(
    private displayJobsService: DisplayJobsService,
    private modalService: BsModalService,
    private toastService: ToastNotificationService
  ) {
    super();
  }

  ngOnInit(): void {
    this.load(this.restoredSessionId);
  }

  /** Called by the shell's Refresh. Keeps the current selection if that session is still logged in. */
  public reload(): void {
    this.load(this.selectedSession()?.SessionID ?? 0);
  }

  private load(sessionIdToSelect: number): void {
    this.isLoading.set(true);
    this.loadFailed.set(false);

    this.subSink.sink = this.displayJobsService.getUsers().subscribe({
      next: (result) => {
        this.isLoading.set(false);
        this.servers = result.Servers;
        this.rows.set(result.Users.map((user) => toUserRow(user)));
        this.restoreSelection(sessionIdToSelect);
      },
      error: () => {
        this.isLoading.set(false);
        this.loadFailed.set(true);
        this.rows.set([]);
        this.selectSession(null);
        this.toastService.genericToast(DISPLAY_JOBS_MESSAGES.usersReadFailed, '', 'error');
      },
    });
  }

  /**
   * Re-applies a selection against the rows that actually came back.
   *
   * The re-fetch is the authority: a session that has logged out — or been terminated by this very
   * screen — is dropped and the panel closes, rather than continuing to offer Terminate on a session
   * that no longer exists.
   */
  private restoreSelection(sessionId: number): void {
    if (!sessionId) {
      this.selectSession(null);
      return;
    }

    this.selectSession(this.rows().find((row) => row.SessionID === sessionId) ?? null);
  }

  private countByStatus(status: DisplayJobsUserStatus): number {
    return this.rows().filter((row) => row.status === status).length;
  }

  /** Clicking the selected row again clears it, so the panel can be closed from the grid too. */
  protected onRowClick(row: DisplayJobsUserRow): void {
    this.selectSession(this.selectedSession()?.SessionID === row?.SessionID ? null : row);
  }

  public selectSession(row: DisplayJobsUserRow): void {
    this.selectedSession.set(row);
    this.selectedSessionChange.emit(row?.SessionID ?? 0);
  }

  /** A card toggles its own bucket: clicking the active one clears the filter (D-20). */
  protected onCardClick(status: DisplayJobsUserStatus): void {
    this.selectedStatus.set(this.selectedStatus() === status ? null : status);
  }

  protected clearFilter(): void {
    this.selectedStatus.set(null);
  }

  protected onMessageUser(row: DisplayJobsUserRow): void {
    if (!row?.SessionID) {
      return;
    }

    this.modalService.show(
      SendMessageModalComponent,
      Utilities.getModalOptions<SendMessageModalComponent>(
        {
          allUsers: false,
          sessionId: row.SessionID,
          userName: row.UserName,
          server: '',
        },
        'send-message-modal'
      )
    );
  }

  /**
   * Broadcast. `sessionId` is deliberately left at 0 and `allUsers` carries the intent — the server
   * refuses a single-user message with a non-positive id, so a defaulted id can never *become* a
   * broadcast by accident.
   *
   * `server` is passed only when the namespace has exactly one, which is the only case where scoping
   * the broadcast is unambiguous; with several the server's own "all" scope is correct (D-18).
   */
  protected onMessageAllUsers(): void {
    this.modalService.show(
      SendMessageModalComponent,
      Utilities.getModalOptions<SendMessageModalComponent>(
        {
          allUsers: true,
          sessionId: 0,
          userName: '',
          server: this.servers.length === 1 ? this.servers[0] : '',
        },
        'send-message-modal'
      )
    );
  }

  /**
   * Confirm, then terminate.
   *
   * CF-008: `MessageComponent.value` starts as `''` and stays `''` when the dialog is dismissed with the
   * backdrop or Escape, so the confirm branch tests for a distinct non-empty sentinel. Treating "no
   * answer" as "yes" here would log a user out on an accidental Escape.
   *
   * The confirm button is `primary` rather than a red destructive one: `MessageButtonType` offers only
   * primary/secondary/tertiary, so the design's destructive styling is not reachable without changing
   * the shared modal. Recorded as a divergence instead of hand-coloured here.
   */
  protected onTerminateSession(row: DisplayJobsUserRow): void {
    if (!row?.SessionID || this.isBusy()) {
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: DISPLAY_JOBS_MESSAGES.terminateTitle,
        message: formatMessage(DISPLAY_JOBS_MESSAGES.terminateConfirm, { name: row.UserName }),
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: DISPLAY_JOBS_MESSAGES.terminateTitle,
            value: TERMINATE_CONFIRM_VALUE,
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ],
      },
      'message-dialog'
    );

    const modalRef = this.modalService.show(MessageComponent, modalOptions);
    const hideSub = modalRef.onHide.subscribe(() => {
      hideSub.unsubscribe();

      if (modalRef.content?.value !== TERMINATE_CONFIRM_VALUE) {
        return;
      }

      this.terminate(row);
    });
  }

  private terminate(row: DisplayJobsUserRow): void {
    this.isBusy.set(true);

    this.subSink.sink = this.displayJobsService.terminateSession(row.SessionID).subscribe((result) => {
      this.isBusy.set(false);

      // CF-008 again: `OK` is the only success signal. An empty `ErrorMessage` is not one.
      if (!result.OK) {
        this.toastService.genericToast(result.ErrorMessage || 'The session could not be terminated.', '', 'error');
        return;
      }

      this.toastService.genericToast(
        formatMessage(DISPLAY_JOBS_MESSAGES.terminatedToast, { name: row.UserName }),
        '',
        'success'
      );

      // Legacy re-reads the list after terminating (`SelectedTabPageIndexChanged()`, JobStatus.vb:711)
      // rather than deleting the row
      // locally: the flag is a *request* to the session, and only the server knows whether it is gone
      // yet. Removing it client-side would claim more than the server has confirmed.
      this.load(0);
    });
  }

  /** PrimeNG row-identity. Keyed on SessionID so a re-fetch does not rebuild every row. */
  protected trackBySessionId = (index: number, row: DisplayJobsUserRow): number => row?.SessionID ?? index;

  protected onSort(event: { field: string; order: number }): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
  }
}
