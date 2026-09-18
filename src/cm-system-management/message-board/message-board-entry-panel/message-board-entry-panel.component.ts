import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import {
  Dictionary,
  MidasFunctions,
  MsgBoardMessageDefinition,
  MsgBoardMessageRecipient,
} from 'projects/cm-midas-api';
import { take } from 'rxjs/operators';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
} from 'src/cm-core/modal/message/message.component';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';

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
  popOutStatus = input<boolean>(false);

  saved = output<void>();
  cancelled = output<void>();

  // Services with inject()
  private destroyRef = inject(DestroyRef);
  private messageBoardService = inject(MessageBoardService);
  private authenticationService = inject(AuthenticationService);
  private modalService = inject(BsModalService);
  private customValidators = inject(CMValidators);
  private cdr = inject(ChangeDetectorRef);
  private uiControlService = inject(UIControlComponentService);

  // Signal-based component state
  entryForm = signal<FormGroup>(null);
  recipientList = signal<MsgBoardMessageRecipient[]>([]);
  isReadOnly = signal(false);
  submittedInvalid = signal(false);
  private bsModalRef: BsModalRef;

  // Computed signal for sendToAll - replaces getter
  sendToAll = computed(() =>
    (this.entryForm()?.get('sendToAll')?.value as boolean) ?? false
  );

  constructor() {
    // Angular 21 effect - react to input changes (must be in injection context)
    effect(() => {
      // Track input changes
      const data = this.messageData();
      const mode = this.isCreateMode();
      const recipientData = this.recipients();

      // Re-initialize when inputs change
      this.initForm();
      this.checkAuthorization();
      this.initializeCommentComponent();
    });
  }

  ngOnInit(): void {
    // Component initialized
  }

  private initForm(): void {
    const now = new Date();
    const endDefault = new Date(now.getTime() + 24 * 60 * 60 * 1000); // +24 hours
    const currentMessageData = this.messageData();
    const currentRecipients = this.recipients();
    const createMode = this.isCreateMode();

    const groupValidators = [
      this.customValidators.startNotAfterEndValidator('startDate', 'endDate', 'End Date cannot be before Start Date.'),
    ];

    if (createMode) {
      this.entryForm.set(new FormGroup(
        {
          subject: new FormControl('', [Validators.required, this.customValidators.noInvalidCacheCharacters()]),
          message: new FormControl(''),
          startDate: new FormControl(null, [Validators.required]),
          startTime: new FormControl(null, [Validators.required]),
          endDate: new FormControl(null, [Validators.required]),
          endTime: new FormControl(null, [Validators.required]),
          sendToAll: new FormControl(false),
        },
        { validators: groupValidators }
      ));
      this.recipientList.set([]);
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
            currentMessageData?.StartDate ? new Date(currentMessageData.StartDate) : now,
            [Validators.required]
          ),
          startTime: new FormControl(
            currentMessageData?.StartTime ? new Date(currentMessageData.StartTime) : now,
            [Validators.required]
          ),
          endDate: new FormControl(
            currentMessageData?.EndDate ? new Date(currentMessageData.EndDate) : endDefault,
            [Validators.required]
          ),
          endTime: new FormControl(
            currentMessageData?.EndTime ? new Date(currentMessageData.EndTime) : endDefault,
            [Validators.required]
          ),
          sendToAll: new FormControl(currentMessageData?.SendToAll ?? false),
        },
        { validators: groupValidators }
      ));
      this.recipientList.set(currentRecipients ? [...currentRecipients] : []);
    }

    this.submittedInvalid.set(false);
  }

  private checkAuthorization(): void {
    const currentMessageData = this.messageData();
    const createMode = this.isCreateMode();
    const form = this.entryForm();

    if (!createMode && currentMessageData) {
      const currentUserOID = this.authenticationService.getUser()?.OID;
      const isAuthor = currentMessageData?.From?.OID === currentUserOID;
      const hasMBALL = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        'MBALL' as MidasFunctions
      );
      this.isReadOnly.set(!isAuthor && !hasMBALL);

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
    // Initialize cm-comment component with template params
    // This is required for the comment component to render properly in the sidebar
    setTimeout(() => {
      this.uiControlService?.setTemplateParams({
        id: 'messageBoardMessage',
        inSidebar: true,
        showTemplateSelection: false,
        showNewCommentLabel: false,
      });

      // Trigger change detection to ensure component updates
      this.cdr.detectChanges();

      // Refresh spell checking after a delay to ensure textarea is rendered
      setTimeout(() => {
        Utilities.refreshKeyotiControls();
      }, 100);
    }, 0);
  }

  onSave(): void {
    this.submittedInvalid.set(false);
    const form = this.entryForm();

    if (form.invalid) {
      this.submittedInvalid.set(true);
      form.markAllAsTouched();
      return;
    }

    // Validate recipients when sendToAll is unchecked
    if (!this.sendToAll() && this.recipientList().length === 0) {
      this.submittedInvalid.set(true);
      return;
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

    this.messageBoardService
      .saveMessageBoardMessage(payload, new Date())
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saved.emit();
        },
        error: () => {
          // Error handling
        },
      });
  }

  onCancel(): void {
    const form = this.entryForm();
    const isDirty = form.dirty;

    // D-5: Cancel confirmation — "Save changes before closing?"
    if (isDirty) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Unsaved Changes',
          message: 'Save changes before closing?',
          responseButtons: [
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          ],
        },
        'message-modal'
      );

      const modalRef = this.modalService.show(MessageComponent, modalOptions);
      this.modalService.onHidden
        .pipe(take(1), takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          const result = modalRef.content?.value;
          if (result === 'Yes') {
            this.onSave();
          } else if (result === 'No') {
            this.cancelled.emit();
          }
          // 'Cancel' or Escape/backdrop => stay in panel, do nothing
        });
    } else {
      this.cancelled.emit();
    }
  }

  removeRecipient(index: number): void {
    const currentList = this.recipientList();
    currentList.splice(index, 1);
    this.recipientList.set([...currentList]);
  }

  addRecipient(): void {
    // First set up the recipient DLU on the server, then open the lookup modal
    this.messageBoardService
      .setupMessageBoardRecipientDLU()
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.openRecipientLookup();
        },
      });
  }

  private openRecipientLookup(): void {
    const currentRecipients = this.recipientList();
    const ignoreList = currentRecipients.map((r) => r?.Recipient?.OID).filter(Boolean);

    const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
      {
        dictionary: Dictionary.MsgBoardRecipients,
        title: 'Select Recipients',
        fieldLabelText: 'Message Board Recipients',
        selectionMode: 'multiple',
        searchSelectors: ['Code', 'Description'],
        ignoreList,
      },
      'dictionary-lookup-modal',
      false
    );

    this.bsModalRef = this.modalService.show(DictlookupSelectValueComponent, modalOptions);

    this.modalService.onHidden
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.bsModalRef?.content?.selectedData && !this.bsModalRef.content.isClosedByXButton) {
          const selected = this.bsModalRef.content.selectedData;
          const updatedList = [...currentRecipients];

          for (const item of selected) {
            const alreadyExists = updatedList.some(
              (r) => r?.Recipient?.OID === item.OID
            );
            if (!alreadyExists) {
              updatedList.push({ Recipient: item, IsGroup: false });
            }
          }

          this.recipientList.set(updatedList);
        }
      });
  }
}
