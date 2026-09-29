import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import moment from 'moment';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AccessLogAction,
  DictTerm,
  MidasFunctions,
  MsgBoardMessageDefinition,
  MsgBoardMessageRecipient,
} from 'projects/cm-midas-api';
import { Subject } from 'rxjs';
import { take, takeUntil } from 'rxjs/operators';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MessageBoardFormSnapshot } from 'src/cm-model/sidebarComments';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-app-message-board-entry-panel',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  providers: [CMValidators],
  templateUrl: './message-board-entry-panel.component.html',
  styleUrl: './message-board-entry-panel.component.scss',
})
export class MessageBoardEntryPanelComponent implements OnInit {
  // Angular 21 signal-based inputs/outputs
  messageData = input<MsgBoardMessageDefinition>(null);
  recipients = input<MsgBoardMessageRecipient[]>([]);
  isCreateMode = input<boolean>(true);
  /** When true, the panel is opened purely to view a message (e.g. from the "Sent to you" filter):
   *  every input and the Send button are disabled regardless of author/MBALL. */
  viewOnly = input<boolean>(false);

  saved = output<void>();
  cancelled = output<void>();
  closeDeclined = output<void>();

  // Services with inject()
  private destroyRef = inject(DestroyRef);
  private messageBoardService = inject(MessageBoardService);
  private authenticationService = inject(AuthenticationService);
  private accessLogService = inject(AccessLogService);
  private sidebarCommentsService = inject(SidebarCommentsService);
  private modalService = inject(BsModalService);
  private customValidators = inject(CMValidators);
  private cdr = inject(ChangeDetectorRef);
  private uiControlService = inject(UIControlComponentService);
  private toastService = inject(ToastNotificationService);
  private elementRef = inject(ElementRef);

  // Signal-based component state
  entryForm = signal<FormGroup>(null);
  recipientList = signal<MsgBoardMessageRecipient[]>([]);
  isReadOnly = signal(false);
  submittedInvalid = signal(false);
  recipientSearch = new FormControl<DictTerm | null>(null);

  // Plain signal, not computed() - FormControl.setValue() doesn't notify Angular's signal
  // graph, so a computed() derived from entryForm().get('sendToAll').value would never
  // invalidate. onSendToAllChange() keeps this in sync with the control on every toggle.
  sendToAll = signal(false);
  isSaving = signal(false);
  formDirty = signal<boolean>(false);

  // A MsgBoardRecipients dictionary OID and the Recipient.OID it resolves to are different OID
  // spaces - getMessageBoardRecipient translates between them. The saved payload needs the resolved
  // OID, the typeahead/modal filters need the dictionary OID, so both are tracked. Keyed by
  // resolved OID because that is all removeRecipient has to go on.
  dictOidByRecipientOid = signal<Map<number, number>>(new Map());

  // Dictionary OIDs picked but not yet resolved, so a re-pick during that window is rejected.
  pendingDictOids = signal<number[]>([]);

  private formResetSubject = new Subject<void>();

  // Static validation helpers exposed for template use (hasError/validationError also
  // defer 'required' errors until submittedInvalid, matching the rest of the app)
  protected readonly hasError = Utilities.hasError;
  protected readonly validationError = Utilities.validationError;

  // Group-level error helpers. Not computed(): form errors don't invalidate the entryForm signal.
  protected dateRangeError(): string {
    return (this.entryForm()?.getError('dateRangeInvalid') as string) ?? '';
  }
  protected startDatePastError(): string {
    return this.pastError('startDatePast');
  }
  protected endDatePastError(): string {
    return this.pastError('endDatePast');
  }
  protected endTimePastError(): string {
    return this.pastError('endTimePast');
  }

  // An existing message legitimately holds past dates - it may have been written before the
  // no-past-dates rule, or simply have expired - so surfacing them on open would put the panel in
  // an error state over data the user has not touched. Edit mode therefore withholds these three
  // until a save is attempted; create mode, where any past value was just entered, shows them at
  // once. The validator itself runs in both modes either way, so a past date always blocks the save.
  private pastError(errorKey: string): string {
    if (!this.isCreateMode() && !this.submittedInvalid()) {
      return '';
    }
    return (this.entryForm()?.getError(errorKey) as string) ?? '';
  }

  // Feeds cm-dictionary's oidIgnoreList (drops them from the typeahead) and its dictionaryFilter
  // (greys them out in the lookup modal), so these must be dictionary OIDs, never resolved ones.
  selectedIds = computed(() => [...this.dictOidByRecipientOid().values(), ...this.pendingDictOids()]);

  protected readonly noPastDatesDpConfig: Partial<BsDatepickerConfig> = {
    minDate: moment().startOf('day').toDate(),
  };

  constructor() {
    // Angular 21 effect - react to input changes (must be in injection context)
    effect(() => {
      // initForm() reads all three inputs, which is what registers them as dependencies here
      this.initForm();
      this.checkAuthorization();
      this.initializeCommentComponent();
    });

    // Propagate dirty state to the message board component so it can update the pill indicator
    effect(() => {
      this.sidebarCommentsService.notifyMessageBoardDirtyChanged(this.formDirty());
    });
  }

  ngOnInit(): void {
    // Primes the session-scoped MsgBoardRecipients dictionary; the recipient typeahead
    // returns nothing until this has run for the current session.
    this.messageBoardService
      .setupMessageBoardRecipientDLU()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  private initForm(): void {
    this.formResetSubject.next();
    this.formDirty.set(false);
    this.pendingDictOids.set([]);
    this.dictOidByRecipientOid.set(new Map());

    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0, 0);
    const endDefault = new Date(now.getTime() + 24 * 60 * 60 * 1000); // +24 hours
    const currentMessageData = this.messageData();
    const currentRecipients = this.recipients();
    const createMode = this.isCreateMode();

    const groupValidators = [
      this.customValidators.startDateTimeNotAfterEndDateTimeValidator(
        'startDate',
        'startTime',
        'endDate',
        'endTime',
        'End date/time cannot be before start date/time.',
        true
      ),
    ];

    if (createMode) {
      this.entryForm.set(new FormGroup(
        {
          subject: new FormControl('', [Validators.required, this.customValidators.noInvalidCacheCharacters()]),
          message: new FormControl(''),
          startDate: new FormControl(this.formatDateValue(now), [Validators.required]),
          startTime: new FormControl(this.formatTimeValue(now), [Validators.required, this.customValidators.validateTime()]),
          endDate: new FormControl(this.formatDateValue(now), [Validators.required]),
          endTime: new FormControl(this.formatTimeValue(endOfToday), [Validators.required, this.customValidators.validateTime()]),
          sendToAll: new FormControl(false),
        },
        { validators: groupValidators }
      ));
      this.recipientList.set([]);
      this.sendToAll.set(false);
    } else {
      // Edit mode: pre-populate from messageData
      this.entryForm.set(new FormGroup(
        {
          subject: new FormControl(currentMessageData?.Subject ?? '', [
            Validators.required,
            this.customValidators.noInvalidCacheCharacters(),
          ]),
          message: new FormControl(currentMessageData?.Message ?? ''),
          startDate: new FormControl(
            currentMessageData?.StartDate ? this.formatDateValue(new Date(currentMessageData.StartDate)) : this.formatDateValue(now),
            [Validators.required]
          ),
          startTime: new FormControl(
            currentMessageData?.StartTime ?? this.formatTimeValue(now),
            [Validators.required, this.customValidators.validateTime()]
          ),
          endDate: new FormControl(
            currentMessageData?.EndDate ? this.formatDateValue(new Date(currentMessageData.EndDate)) : this.formatDateValue(endDefault),
            [Validators.required]
          ),
          endTime: new FormControl(
            currentMessageData?.EndTime ?? this.formatTimeValue(endDefault),
            [Validators.required, this.customValidators.validateTime()]
          ),
          sendToAll: new FormControl(currentMessageData?.SendToAll ?? false),
        },
        { validators: groupValidators }
      ));
      this.recipientList.set(currentRecipients ? [...currentRecipients] : []);
      this.sendToAll.set(currentMessageData?.SendToAll ?? false);
    }

    this.submittedInvalid.set(false);

    // Restore in-progress edits when returning to this pill after navigating away.
    const snapshot = this.sidebarCommentsService.getMessageBoardFormSnapshot();
    if (snapshot && this.snapshotMatchesCurrentMode(snapshot)) {
      this.applyFormSnapshot(snapshot);
      this.formDirty.set(true);
    }

    // Capture current form state immediately so even an untouched-but-open panel is restored.
    this.pushSnapshot();

    // Delay subscription to skip initialization-time emissions (form.enable() in
    // checkAuthorization() and writeValue() calls from Angular binding). Any valueChanges
    // after this tick is a real user edit. Mirrors the setTimeout(10) pattern used in
    // encounter.component.ts and support-services-entry.component.ts.
    let initialized = false;
    setTimeout(() => { initialized = true; }, 0);

    this.entryForm().valueChanges
      .pipe(takeUntil(this.formResetSubject), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (initialized) {
          this.formDirty.set(true);
        }
        this.pushSnapshot();
      });
  }

  private snapshotMatchesCurrentMode(snapshot: MessageBoardFormSnapshot): boolean {
    if (snapshot.isCreateMode !== this.isCreateMode()) {
      return false;
    }
    if (!snapshot.isCreateMode) {
      return snapshot.messageOID === (this.messageData()?.ReferenceID ?? null);
    }
    return true;
  }

  private applyFormSnapshot(snapshot: MessageBoardFormSnapshot): void {
    // emitEvent: false so valueChanges doesn't fire — formDirty is set explicitly by the caller.
    this.entryForm().patchValue(
      {
        subject: snapshot.subject,
        message: snapshot.messageText,
        startDate: snapshot.startDate ? this.formatDateValue(new Date(snapshot.startDate)) : null,
        startTime: snapshot.startTime,
        endDate: snapshot.endDate ? this.formatDateValue(new Date(snapshot.endDate)) : null,
        endTime: snapshot.endTime,
        sendToAll: snapshot.sendToAll,
      },
      { emitEvent: false }
    );
    this.recipientList.set(snapshot.recipients ? [...snapshot.recipients] : []);
    this.dictOidByRecipientOid.set(new Map(snapshot.recipientDictOids ?? []));
    this.sendToAll.set(snapshot.sendToAll);

    if (snapshot.submittedInvalid) {
      this.submittedInvalid.set(true);
      this.entryForm().markAllAsTouched();
    }
  }

  private pushSnapshot(): void {
    const form = this.entryForm();
    if (!form) {
      return;
    }
    const values = form.getRawValue();
    this.sidebarCommentsService.setMessageBoardFormSnapshot({
      isCreateMode: this.isCreateMode(),
      messageOID: this.messageData()?.ReferenceID ?? null,
      originalMessage: this.messageData() ?? null,
      subject: values.subject ?? '',
      messageText: values.message ?? '',
      startDate: values.startDate ? new Date(values.startDate).toISOString() : null,
      startTime: values.startTime ?? null,
      endDate: values.endDate ? new Date(values.endDate).toISOString() : null,
      endTime: values.endTime ?? null,
      sendToAll: values.sendToAll ?? false,
      recipients: [...this.recipientList()],
      recipientDictOids: [...this.dictOidByRecipientOid().entries()],
      submittedInvalid: this.submittedInvalid(),
    });
  }

  // Mirrors the legacy chkAllRecipients_CheckedChanged behavior (MsgBoardEntry.vb) - checking
  // Send To All clears the recipients grid, so a stale selection can never ride along with a
  // SendToAll:true save.
  onSendToAllChange(value: boolean): void {
    this.entryForm()?.get('sendToAll')?.setValue(value);
    this.sendToAll.set(value);
    if (value) {
      this.recipientList.set([]);
      this.dictOidByRecipientOid.set(new Map());
    }
    this.formDirty.set(true);
    this.pushSnapshot();
  }

  formatName(name?: string): string {
    return Utilities.formatLastFirst(name);
  }

  // cm-time (and CMValidators.validateTime()) work off a "h:mm A" string, not a Date -
  // MsgBoardMessageDefinition.StartTime/EndTime are already strings when present.
  private formatTimeValue(date: Date): string {
    return moment(date).format('h:mm A');
  }

  private formatDateValue(date: Date): string {
    return moment(date).format('MM/DD/YYYY');
  }

  private checkAuthorization(): void {
    const currentMessageData = this.messageData();
    const createMode = this.isCreateMode();
    const form = this.entryForm();

    if (!createMode && currentMessageData) {
      const currentUserOID = this.authenticationService.getUser()?.OID;
      const isAuthor = currentMessageData?.From?.OID === currentUserOID;
      // Auth-functions-only MBALL check, matching legacy HasFunctionSecurity("MBALL")
      // (AuthorizedFunctions.ContainsKey) — not the worklist-unioned overload. See
      // message-board.component.ts for the full rationale.
      const hasMBALL = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        'MBALL' as MidasFunctions,
        true,
        false,
        false,
        false
      );
      // viewOnly (e.g. "Sent to you" filter) forces read-only regardless of author/MBALL.
      this.isReadOnly.set(this.viewOnly() || (!isAuthor && !hasMBALL));

      if (this.isReadOnly()) {
        form?.disable();
      } else {
        form?.enable();
      }
    } else {
      this.isReadOnly.set(false);
      if (form) {
        form.enable();
      }
    }
  }

  private initializeCommentComponent(): void {
    // Deliver the sidebar template params synchronously. templateParams is a BehaviorSubject
    // and cm-comment subscribes in its own ngOnInit, so setting it here (rather than behind a
    // setTimeout as before) hands the comment its `inSidebar` layout config in time for the
    // first change-detection pass. Deferring it meant the message field re-laid-out a macrotask
    // after the plain inputs, so it visibly "appeared late" - and because that raced Angular's
    // own CD it was intermittent.
    this.uiControlService?.setTemplateParams({
      id: 'messageBoardMessage',
      inSidebar: true,
      showTemplateSelection: false,
      showNewCommentLabel: false,
    });

    // Spell-check init needs the textarea in the DOM; render it, then refresh Keyoti on the
    // next macrotask once the element exists.
    setTimeout(() => {
      this.cdr.detectChanges();
      Utilities.refreshKeyotiControls();
    }, 0);
  }

  onSave(): void {
    this.submitEntry();
  }

  // Deferred a tick because submittedInvalid() is what makes the invalid classes appear - they are
  // not in the DOM yet when the save is rejected. No detectChanges() to bring them forward: the
  // signal write already marks the view dirty and that pass runs before this macrotask.
  private revealFirstInvalid(): void {
    setTimeout(() => this.focusFirstInvalidField(), 0);
  }

  // Every cm-text/cm-date/cm-time/cm-dictionary in this panel puts its invalid class on its own
  // inner input, so one document-order query lands on the topmost offending field.
  private focusFirstInvalidField(): void {
    const field = (this.elementRef.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.form-icon-field-invalid'
    );
    if (!field) {
      return;
    }
    // preventScroll so focus() does not pre-empt the centering below with a jump of its own.
    field.focus({ preventScroll: true });
    (field.closest('.date-field, .time-field, .mb-3') ?? field).scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }

  // Implicit submission from a single-line input sends the message, so Enter pressed to commit a
  // typed date was firing a real save. The message body and the Send button keep their native Enter.
  protected onEnterKeydown(event: Event): void {
    if ((event.target as HTMLElement)?.tagName === 'INPUT') {
      event.preventDefault();
    }
  }

  // Returns false when validation kept the panel open.
  private submitEntry(): boolean {
    if (this.isSaving()) {
      return;
    }

    this.submittedInvalid.set(false);
    const form = this.entryForm();

    if (form.invalid) {
      this.submittedInvalid.set(true);
      form.markAllAsTouched();
      // A rejected save changes no value, so valueChanges won't re-push for us.
      this.pushSnapshot();
      this.revealFirstInvalid();
      return false;
    }

    // Validate recipients when sendToAll is unchecked
    if (!this.sendToAll() && this.recipientList().length === 0) {
      this.submittedInvalid.set(true);
      this.pushSnapshot();
      this.revealFirstInvalid();
      return false;
    }

    const formValue = form.getRawValue();
    const currentMessageData = this.messageData();
    const payload = {
      ...currentMessageData,
      Subject: formValue.subject,
      Message: formValue.message,
      StartDate: formValue.startDate,
      StartTime: formValue.startTime,
      EndDate: formValue.endDate,
      EndTime: formValue.endTime,
      SendToAll: formValue.sendToAll,
      Recipients: this.recipientList(),
    };

    this.isSaving.set(true);

    this.messageBoardService
      .saveMessageBoardMessage(payload, new Date())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.sidebarCommentsService.clearMessageBoardFormSnapshot();
          this.toastService.genericToast('Message Sent Successfully', '', 'success');
          this.logSendAccess(currentMessageData);
          this.saved.emit();
        },
        error: () => {
          this.closeDeclined.emit();
          this.isSaving.set(false);
          this.toastService.ErrorToast();
        },
      });

    return true;
  }

  /**
   * Audits every successful send - Create for a brand-new message, Modify when editing an
   * existing one (OID carries the message being changed, closing the loop the same way
   * MoveEncounterTabComponent.logModify does for its own record). Fire-and-forget: the save has
   * already succeeded and the toast has already shown, so a failed audit POST must not undo any
   * of that or block `saved.emit()`.
   */
  private logSendAccess(currentMessageData: MsgBoardMessageDefinition | null): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const action = this.isCreateMode() ? AccessLogAction.Create : AccessLogAction.Modify;
    const accessLog = this.accessLogService.setAccessLogAction(action, 0, GetDefaultAccessLog());

    accessLog.FunctionCode = MidasFunctions.MBALL;
    accessLog.GenericID = MidasFunctions.MBALL;
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = false;
    accessLog.OID = this.isCreateMode() ? 0 : currentMessageData?.ReferenceID ?? 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  onCancel(): void {
    const form = this.entryForm();
    const isDirty = form.dirty || this.formDirty();

    if (isDirty) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Would you like to save your changes before closing this page?',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
            { text: 'Discard Changes', value: 'Discard', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      );
      modalOptions.ignoreBackdropClick = true;

      const modalRef = this.modalService.show(MessageComponent, modalOptions);
      this.modalService.onHidden
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          const result = modalRef.content?.value;
          if (result === 'Save') {
            if (!this.submitEntry()) {
              this.closeDeclined.emit();
            }
          } else if (result === 'Discard') {
            this.sidebarCommentsService.clearMessageBoardFormSnapshot();
            this.cancelled.emit();
          } else {
            // 'Cancel' or Escape => stay in panel
            this.closeDeclined.emit();
          }
        });
    } else {
      this.sidebarCommentsService.clearMessageBoardFormSnapshot();
      this.cancelled.emit();
    }
  }

  removeRecipient(index: number): void {
    const removedOid = Number(this.recipientList()[index]?.Recipient?.OID);
    this.recipientList.update((current) => current.filter((_, i) => i !== index));
    this.dictOidByRecipientOid.update((current) => {
      const next = new Map(current);
      next.delete(removedOid);
      return next;
    });
    this.formDirty.set(true);
    this.pushSnapshot();
  }

  // MsgBoardRecipientGet answers with either a wrapped { Recipient, IsGroup } or a bare DictTerm.
  // Null when it carries no OID - there is no safe fallback, since the dictionary OID of the pick
  // would persist as a different recipient. Number() because message-board.component.ts matches
  // Recipient.OID against getUser().OID with ===.
  private toRecipient(resolved: MsgBoardMessageRecipient): MsgBoardMessageRecipient | null {
    const bare = resolved as MsgBoardMessageRecipient & DictTerm;
    const term: DictTerm = resolved?.Recipient ?? (bare?.OID != null ? bare : null);
    const oid = Number(term?.OID);

    if (!oid) {
      return null;
    }

    return {
      Recipient: { ...term, OID: oid },
      IsGroup: resolved?.IsGroup ?? false,
    };
  }

  onRecipientSelected(term: DictTerm): void {
    if (!term?.OID) {
      return;
    }

    const dictOid = Number(term.OID);
    if (this.selectedIds().includes(dictOid)) {
      this.recipientSearch.setValue(null, { emitEvent: false });
      return;
    }

    this.recipientSearch.setValue(null, { emitEvent: false });
    this.pendingDictOids.update((current) => [...current, dictOid]);

    // Resolves the dictionary pick to the real user/group, as the legacy WinForms client does
    // before adding one to its grid (MsgBoardEntry.vb grdRecipients_AfterColUpdate). Saving the raw
    // typeahead value puts a dictionary OID where a recipient OID belongs, and it reads back as a
    // different person.
    this.messageBoardService
      .getMessageBoardRecipient(dictOid)
      .pipe(take(1), takeUntil(this.formResetSubject), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resolved) => {
          this.pendingDictOids.update((current) => current.filter((id) => id !== dictOid));

          const recipient = this.toRecipient(resolved);
          if (!recipient) {
            this.toastService.ErrorToast();
            return;
          }

          const recipientOid = Number(recipient.Recipient.OID);
          this.dictOidByRecipientOid.update((current) => new Map(current).set(recipientOid, dictOid));

          // Reachable for a recipient loaded from a saved message, whose dictionary OID is unknown
          // until picked once; the claim above keeps it out of the typeahead from here on.
          if (this.recipientList().some((r) => Number(r?.Recipient?.OID) === recipientOid)) {
            this.pushSnapshot();
            return;
          }

          this.recipientList.update((current) => [...current, recipient]);
          this.formDirty.set(true);
          this.pushSnapshot();
        },
        error: () => {
          this.pendingDictOids.update((current) => current.filter((id) => id !== dictOid));
          this.toastService.ErrorToast();
        },
      });
  }
}
