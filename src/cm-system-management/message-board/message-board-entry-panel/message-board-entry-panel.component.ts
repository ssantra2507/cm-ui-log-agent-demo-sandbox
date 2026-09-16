import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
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
import { SubSink } from 'subsink';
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
export class MessageBoardEntryPanelComponent implements OnInit, OnChanges, OnDestroy {
  @Input() messageData: MsgBoardMessageDefinition = null;
  @Input() recipients: MsgBoardMessageRecipient[] = [];
  @Input() isCreateMode: boolean = true;
  @Input() popOutStatus: boolean = false;

  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private subSink = new SubSink();
  private messageBoardService = inject(MessageBoardService);
  private authenticationService = inject(AuthenticationService);
  private modalService = inject(BsModalService);
  private customValidators = inject(CMValidators);
  private cdr = inject(ChangeDetectorRef);

  entryForm: FormGroup;
  recipientList: MsgBoardMessageRecipient[] = [];
  isReadOnly = false;
  submittedInvalid = false;
  private bsModalRef: BsModalRef;

  ngOnInit(): void {
    this.initForm();
    this.checkAuthorization();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.messageData || changes.isCreateMode || changes.recipients) {
      this.initForm();
      this.checkAuthorization();
    }
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  private initForm(): void {
    const now = new Date();
    const endDefault = new Date(now.getTime() + 24 * 60 * 60 * 1000); // +24 hours

    const groupValidators = [
      this.customValidators.startNotAfterEndValidator('startDate', 'endDate', 'End Date cannot be before Start Date.'),
    ];

    if (this.isCreateMode) {
      this.entryForm = new FormGroup(
        {
          subject: new FormControl('', [Validators.required, this.customValidators.noInvalidCacheCharacters()]),
          message: new FormControl(''),
          startDate: new FormControl(now, [Validators.required]),
          startTime: new FormControl(now, [Validators.required]),
          endDate: new FormControl(endDefault, [Validators.required]),
          endTime: new FormControl(endDefault, [Validators.required]),
          sendToAll: new FormControl(false),
        },
        { validators: groupValidators }
      );
      this.recipientList = [];
    } else {
      // Edit mode: pre-populate from messageData
      this.entryForm = new FormGroup(
        {
          subject: new FormControl(this.messageData?.Subject ?? '', [
            Validators.required,
            this.customValidators.noInvalidCacheCharacters(),
          ]),
          message: new FormControl(this.messageData?.Message ?? ''),
          startDate: new FormControl(
            this.messageData?.StartDate ? new Date(this.messageData.StartDate) : now,
            [Validators.required]
          ),
          startTime: new FormControl(
            this.messageData?.StartTime ? new Date(this.messageData.StartTime) : now,
            [Validators.required]
          ),
          endDate: new FormControl(
            this.messageData?.EndDate ? new Date(this.messageData.EndDate) : endDefault,
            [Validators.required]
          ),
          endTime: new FormControl(
            this.messageData?.EndTime ? new Date(this.messageData.EndTime) : endDefault,
            [Validators.required]
          ),
          sendToAll: new FormControl(this.messageData?.SendToAll ?? false),
        },
        { validators: groupValidators }
      );
      this.recipientList = this.recipients ? [...this.recipients] : [];
    }

    this.submittedInvalid = false;
    this.cdr.markForCheck();
  }

  private checkAuthorization(): void {
    if (!this.isCreateMode && this.messageData) {
      const currentUserOID = this.authenticationService.getUser()?.OID;
      const isAuthor = this.messageData?.From?.OID === currentUserOID;
      const hasMBALL = this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
        'MBALL' as MidasFunctions
      );
      this.isReadOnly = !isAuthor && !hasMBALL;

      if (this.isReadOnly) {
        this.entryForm.disable();
      }
    } else {
      this.isReadOnly = false;
    }
    this.cdr.markForCheck();
  }

  get sendToAll(): boolean {
    return (this.entryForm?.get('sendToAll')?.value as boolean) ?? false;
  }

  getMessageLength(): number {
    const messageValue = this.entryForm?.get('message')?.value;
    return messageValue ? String(messageValue).length : 0;
  }

  onSave(): void {
    this.submittedInvalid = false;

    if (this.entryForm.invalid) {
      this.submittedInvalid = true;
      this.entryForm.markAllAsTouched();
      this.cdr.markForCheck();
      return;
    }

    // Validate recipients when sendToAll is unchecked
    if (!this.sendToAll && this.recipientList.length === 0) {
      this.submittedInvalid = true;
      this.cdr.markForCheck();
      return;
    }

    const formValue = this.entryForm.getRawValue();
    const payload = {
      ...this.messageData,
      Subject: formValue.subject,
      Message: formValue.message,
      StartDate: formValue.startDate,
      StartTime: formValue.startTime,
      EndDate: formValue.endDate,
      EndTime: formValue.endTime,
      SendToAll: formValue.sendToAll,
      Recipients: this.recipientList,
    };

    this.subSink.sink = this.messageBoardService
      .saveMessageBoardMessage(payload, new Date())
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.saved.emit();
        },
        error: () => {
          this.cdr.markForCheck();
        },
      });
  }

  onCancel(): void {
    // D-5: Cancel confirmation — "Save changes before closing?"
    if (this.entryForm.dirty) {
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
      this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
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
    this.recipientList.splice(index, 1);
    this.cdr.markForCheck();
  }

  addRecipient(): void {
    // First set up the recipient DLU on the server, then open the lookup modal
    this.subSink.sink = this.messageBoardService
      .setupMessageBoardRecipientDLU()
      .pipe(take(1))
      .subscribe({
        next: () => {
          this.openRecipientLookup();
        },
      });
  }

  private openRecipientLookup(): void {
    const ignoreList = this.recipientList.map((r) => r?.Recipient?.OID).filter(Boolean);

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

    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (this.bsModalRef?.content?.selectedData && !this.bsModalRef.content.isClosedByXButton) {
        const selected = this.bsModalRef.content.selectedData;
        for (const item of selected) {
          const alreadyExists = this.recipientList.some(
            (r) => r?.Recipient?.OID === item.OID
          );
          if (!alreadyExists) {
            this.recipientList.push({ Recipient: item, IsGroup: false });
          }
        }
        this.cdr.markForCheck();
      }
    });
  }
}
