import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { from } from 'linq-to-typescript';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AddReminderComponent } from 'src/cm-app/app/addreminder/addreminder.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ReminderNoteUserNotes } from 'projects/cm-midas-api';
import { ReminderNote } from 'src/cm-model/user';
import { AuthenticationService, HomeService, OpenitemsService } from 'src/cm-services/public-api';

/** Injectable declaration for Reminder Service */
@Injectable({
  providedIn: 'root',
})

/** Export class for Reminder Service */
export class RemindernoteService {
  /** Object containing user's reminder notes */
  reminderNotes: ReminderNoteUserNotes;
  /** handle for modal panel */
  messageRef: BsModalRef;
  /** Keep track of edit mode */
  reminderEditMode: boolean;
  /** Keep track of newly created notes */
  Unique: number;

  /** Constructor got the ReminderNote Service
   * @param modalService is the service for modal pop-ups
   * @param homeService is the service for Home Page related HTTP calls
   * @param authenticationService is the authentication service
   * @param openItemsService is the service that handles Open Items (tabs at the bottom of the screen)
   */
  constructor(
    private modalService: BsModalService,
    private homeService: HomeService,
    private authenticationService: AuthenticationService,
    private openItemsService: OpenitemsService,
    private router: Router
  ) {
    this.Unique = 0;
    this.reminderEditMode = false;
  }

  /** Provide a unique identifier for Newly Added Reminder Notes */
  nextNewNote() {
    this.Unique++;
    return 'N' + this.Unique;
  }

  /** Get one Reminder Note */
  public getReminderNote(index: number): ReminderNote {
    return this.reminderNotes?.Notes[index] as ReminderNote;
  }

  /** Update subject for one Reminder Note */
  public setSubject(oid: number, text: string): void {
    for (let note of from(this.reminderNotes.Notes).where((n) => oid === n.OID)) {
      note.Subject = text;
    }
  }

  /** Fetch all Reminder Notes from Database */
  public getAllReminderNotes() {
    this.reminderNotes = null;
    return this.homeService.getReminderNotes().subscribe(
      (response) => {
        this.reminderNotes = response;
        if (this.reminderNotes.Notes) {
          if (typeof this.reminderEditMode === 'undefined') {
            this.reminderEditMode = false;
          }
        }
      },
      (err) => console.log(err)
    );
  }

  /** Determine if there currently are any reminder notes */
  areThereReminderNotes(): number {
    let count = 0;
    if (this.reminderNotes) {
      if (this.reminderNotes.Notes) {
        count = this.reminderNotes.Notes.length;
      }
    }
    return count;
  }

  /** Delete Reminder Note(s) */
  deleteReminder() {
    let message = 'Do you want to delete:';
    if (this.reminderNotes) {
      for (let selectedNote of from(this.reminderNotes.Notes).where((note) => (note as ReminderNote).Select)) {
        message += `<br/>"${selectedNote.Subject}"`;
      }
    }
    this.openMessage(
      'Confirm Delete',
      message,
      MessageIcon.warning,
      'Cancel',
      [{ text: 'Delete', value: 'Delete' }],
      'btn-light'
    );
  }

  /** Determine whether the Delete Reminder Note button should be disabled */
  deleteNoteDisabled() {
    let state = 'disabled';
    if (this.reminderNotes?.Notes && from(this.reminderNotes.Notes).any((note) => (note as ReminderNote).Select)) {
      state = '';
    }
    return state;
  }

  /** Action for click on reminder selection box */
  reminderClick(ii: number, event: MouseEvent) {
    const currentState = this.getReminderNote(ii).Select;
    if (event.shiftKey) {
      for (let note of this.reminderNotes.Notes) {
        (note as ReminderNote).Select = !currentState;
      }
    } else {
      this.getReminderNote(ii).Select = !currentState;
    }
  }

  /** Create new Empty Note */
  emptyNote(): ReminderNote {
    return {
      Subject: '',
      Message: '',
      CreationDateTime: '',
      CreationTime: '',
      CreationDate: '',
      OID: 0,
      Select: false,
      UserOID: 0,
      OpenItemIndex: -1,
    };
  }

  /** Delete one Reminder Note from Database and Side Bar
   * @Param NoteOID is the OID number of the current reminder note
   */
  deleteReminderNote(NoteOID: number) {
    return this.homeService.deleteReminderNote(NoteOID).subscribe(
      (response) => {
        if (response) {
          for (let ii = 0; ii < this.reminderNotes.Notes.length; ii++) {
            if (this.reminderNotes.Notes[ii].OID === NoteOID) {
              this.reminderNotes.Notes.splice(ii, 1);
              const pillsObject = this.openItemsService.getItemList();
              if (pillsObject) {
                for (let i2 = 0; i2 < pillsObject.length; i2++) {
                  if (pillsObject[i2].componentKey === 'RN|' + NoteOID) {
                    this.openItemsService.removeItem(i2);
                    this.router.navigate([
                      this.openItemsService.getItemProp(
                        this.openItemsService.getPreviousAvailablePill(i2),
                        'route'
                      ) as string,
                    ]);
                  }
                }
              } else {
                this.router.navigate(['/home']);
              }
              break;
            }
          }
        }
      },
      (err) => console.log(err)
    );
  }

  /** Removes a Reminder Note from the Notes Service */
  removeReminderNote(NoteOID: number) {
    for (let ii = 0; ii < this.reminderNotes.Notes.length; ii++) {
      if (this.reminderNotes.Notes[ii].OID === NoteOID) {
        this.reminderNotes.Notes.splice(ii, 1);
        break;
      }
    }
  }

  /** Open message box with info about editing status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param cancelText is the text for the cancel button
   * @param buttons is the array of texts and values for the other buttons, if any
   * @param cancelStyle is the display style for the cancel button (default is btn-light)
   */
  openMessage(
    titleText: string,
    messageText: string,
    iconType: MessageIcon,
    cancelText: string,
    // eslint-disable-next-line
    buttons: [{ text: string; value: string }],
    cancelStyle: string
  ) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        cancelbuttontext: cancelText,
        cancelstyle: cancelStyle,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.formsaved) {
          if (this.messageRef.content.value === 'Delete') {
            for (let ii = this.reminderNotes.Notes.length; ii > 0; ii--) {
              if ((this.reminderNotes.Notes[ii - 1] as ReminderNote).Select) {
                this.deleteReminderNote(this.reminderNotes.Notes[ii - 1].OID);
              }
            }
          }
        }
      }
    });
  }

  /** Save Reminder Notes */
  public saveReminderNote(Note: ReminderNote, pill: AddReminderComponent): void {
    this.homeService.saveReminderNote(Note).subscribe(() => {
      this.getAllReminderNotes();
      if (pill) {
        pill.updateMyFooter({ isHidden: true });
      }
    });
  }

  /** Set Pill Index for Reminder Note */
  public setPillIndex(noteIndex: number, pillIndex: number): void {
    this.getReminderNote(noteIndex).OpenItemIndex = pillIndex;
  }
}
