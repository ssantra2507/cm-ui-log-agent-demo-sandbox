import {
  Component,
  OnInit,
  Output,
  OnDestroy,
  EventEmitter,
  HostListener,
  AfterViewInit,
  DoCheck,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ActivatedRoute, Router, RouterEvent, NavigationEnd, Event } from '@angular/router';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MidasUser, ReminderNote } from 'src/cm-model/public-api';
import { ModalResponseButton, Utilities } from 'src/cm-core/classes/utilities';
import {
  HomeService,
  OpenitemsService,
  AuthenticationService,
  PatientService,
  closePillEventData,
} from 'src/cm-services/public-api';
import { filter } from 'rxjs/operators';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { PillEntity } from 'src/cm-model/public-api';

export interface ReminderStorageEntity extends PillEntity {
  Note: ReminderNote;
  Title: string;
  InitialSubject: string;
  InitialMessage: string;
  LocalMessage: string;
  LocalSubject: string;
  Unique: string;
}

/** Declaration for Add Reminder Component */
@Component({
  standalone: false,
  // tslint:disable-next-line: component-selector
  selector: 'cm-addreminder',
  templateUrl: './addreminder.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./addreminder.component.scss'],
})

/** Export Class for Add Reminder Component */
export class AddReminderComponent
  extends OpenComponent<ReminderStorageEntity>
  implements OnInit, AfterViewInit, OnDestroy, DoCheck
{
  /** Page CleanUp flag */
  pageCleanup = false;

  /** Event to trigger updating list of reminder notes */
  @Output() reFetchReminders = new EventEmitter<boolean>();

  /** Title for the window */
  title: string;

  /** Flag that indicates whether the Save button should be enabled
   *  This button is initially disabled and is enabled once some text
   *  is entered in the subject field.
   *  If that text gets cleared out, the button must remain enabled.
   */
  enableSaveButton: boolean;

  /** Flag that indicates whether the current window can be closed.
   *  I.e.: there is no unsaved data
   */
  canClose: boolean;

  /** handle for message modal panel */
  messageRef: BsModalRef;

  /** Object to contain currently credentialled midasUser */
  midasUser: MidasUser;

  /** Note currently being edited */
  note: ReminderNote;

  /** Unique identifier for current Reminder Note
   * OID for existing Note
   * 'N' + unique sequence number for newly added ones
   */
  unique: string;

  /** Initial subject */
  initialSubject: string;

  /** Initial message */
  initialMessage: string;

  /** Local copy of subject */
  localSubject: string;

  /** Local copy of message */
  localMessage: string;

  /** local copy of Note's OID */
  noteOID: number;

  /** Local copy oc creation time */
  noteCreationDateTime: string;

  /** Flag indicating that Subject Length error should be shown */
  showSubjectLengthError: boolean;

  /** Function Code for Reminder Notes */
  functionCode = 'RN';

  /** handler to store data on refresh */
  @HostListener('window:pagehide') pagehideHandler() {
    this.saveDataToSessionStorage();
  }

  /** Construct current instance
   * @param modalService is the service handling modal pop-ups
   * @param homeService is the service that handles HTTP calls for the home page
   * @param router is the Router
   * @param route is the activated route
   * @param authenticationService is the service that maintains user-related information
   * @param reminderNoteService is the service for Reminder Notes
   * @param openItemsService is the Open Items service
   * @param patientService is the patient service
   */
  constructor(
    protected modalService: BsModalService,
    private homeService: HomeService,
    protected router: Router,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    private reminderNoteService: RemindernoteService,
    protected patientService: PatientService,
    protected openItemsService: OpenitemsService
  ) {
    super(openItemsService, modalService, router);
  }

  /** Check for dirty form */
  ngDoCheck(): void {
    if (this.note) {
      let isDirty = this.initialSubject !== this.localSubject || this.initialMessage !== this.localMessage;
      this.openItemsService.setItemIsDirty(this.footerItemIndex, isDirty);
    }
  }

  /** Initialize current instance */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();

    // clear patient
    this.patientService.clearPatient();

    // Set up to properly call initializePageTracking
    const action = this.route.snapshot.paramMap.get('action');
    const noteIndex = this.route.snapshot.paramMap.get('NoteIndex');

    this.enableSaveButton = false;
    this.showSubjectLengthError = false;
    this.canClose = true;
    this.initialSubject = '';
    this.initialMessage = '';
    this.localSubject = '';
    this.localMessage = '';
    this.noteOID = 0;
    this.noteCreationDateTime = '';

    this.initializePageTracking({ Action: action, NoteIndex: noteIndex });

    if (this.note) {
      // Set note properties
      this.setNoteProps(this.note);
    }
    // Handle same page navigation (through pill click of risk events)
    this.subSink.sink = this.router.events
      .pipe(filter((event: Event | RouterEvent) => event instanceof NavigationEnd))
      .subscribe(() => {
        this.initializePageTracking({
          Action: this.route.snapshot.paramMap.get('action'),
          NoteIndex: this.route.snapshot.paramMap.get('NoteIndex'),
        });

        if (this.note) {
          // Set note properties
          this.setNoteProps(this.note);
        }
      });
  }

  /** AfterViewInit - Potentially cancel the existing form */
  ngAfterViewInit() {
    if (this.openItemsService.pendingCancelPillIndex === this.footerItemIndex) {
      this.openItemsService.pendingCancelPillIndex = null;
      this.cancelButton();
    }
  }
  /** Destroy current instance */
  ngOnDestroy() {
    if (!this.pageCleanup && this.authenticationService.isUserLoggedIn()) {
      this.saveDataToSessionStorage();
    }

    super.ngOnDestroy();
  }

  /** Set note properties */
  setNoteProps(note: ReminderNote) {
    this.noteOID = note.OID;
    this.noteCreationDateTime = note.CreationDate + ' ' + note.CreationTime;
  }

  /** Determine whether error message for subject >80 characters is to be displayed
   * Cannot just look at the length of the string: when the 81st is typed,
   * we truncate to 80, which means that the message would just flash for
   * a fraction of a second...
   */
  HideErrorMessageForSubject() {
    let hide = !this.showSubjectLengthError;
    if (this.localSubject.length < 80) {
      hide = true;
    }
    this.showSubjectLengthError = !hide;
    return hide;
  }

  /** Determine whether Save button should be disabled */
  SaveButtonDisabled() {
    let state = true;
    if (this.localSubject.length > 0) {
      this.enableSaveButton = true;
    }
    if (this.enableSaveButton) {
      state = false;
    }
    return state;
  }

  /** Check Subject Length */
  CheckSubjectLength() {
    this.showSubjectLengthError = false;
    if (this.localSubject.length > 80) {
      this.showSubjectLengthError = true;
      this.localSubject = this.localSubject.substr(0, 80);
    }
  }

  /** Save button action */
  saveButton() {
    let tError = '';
    let newNote: ReminderNote = this.reminderNoteService.emptyNote();
    if (this.note && this.midasUser) {
      newNote = {
        CreationDate: '',
        CreationTime: '',
        CreationDateTime: '',
        OID: this.note.OID,
        UserOID: this.midasUser.OID,
        Subject: this.localSubject,
        Message: this.localMessage,
        Select: true,
        OpenItemIndex: this.note.OpenItemIndex,
      };
      if (this.localSubject === '') {
        tError += '<br/>Subject not specified';
      }
    }
    // Note: Message text is allowed to be empty...
    if (tError !== '') {
      this.openMessage('Cannot save Reminder Note', 'Missing data:' + tError, MessageIcon.error, [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ]);
    } else {
      this.midasUser = this.authenticationService.getUser();
      this.saveReminderNote(newNote);
      this.goback();
    }
  }

  /** Delete the Reminder Note currently shown in an edit window */
  DeleteReminderButton() {
    if (this.note) {
      this.openMessage(
        'Confirm Delete',
        'Do you want to delete: <br />"' + this.note.Subject + '"',
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'Delete', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ]
      );
    }
  }

  /** Cancel from side panel */
  cancelRemote() {
    this.cancelButton();
  }

  /** Cancel button action */
  cancelButton() {
    this.canClose = false;
    if (this.localSubject === this.initialSubject && this.localMessage === this.initialMessage) {
      this.canClose = true;
    }
    if (this.canClose || this.reminderNoteService?.isChangePassVar) {
      this.goback();
    } else {
      this.openMessage(
        'Unsaved Changes',
        'Do you want to save your changes before closing this page?',
        MessageIcon.warning,
        [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          {
            text: 'No, Discard Changes',
            value: 'Discard',
            buttonType: MessageButtonType.secondary,
            action: MessageAction.save,
          },
          {
            text: 'Yes, Save Changes',
            value: 'Save',
            buttonType: MessageButtonType.primary,
            action: MessageAction.save,
          },
        ]
      );
    }
  }

  /** close window, and go back to whatever was previously in the main panel */
  goback() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /** Open message box with info about status of latest activity
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the JSON object for the buttons on the message form.
   */
  openMessage(titleText: string, messageText: string, iconType: MessageIcon, buttons: ModalResponseButton[]) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.formsaved) {
          this.handleMessageAction(this.messageRef.content.value, this.note.OID);
        }
      }
    });
  }

  /** Handle the message action */
  handleMessageAction(value: string, OID: number) {
    if (value === 'Save') {
      this.saveButton();
    }
    if (value === 'Discard') {
      this.goback();
    }
    if (value === 'Delete') {
      this.subSink.sink = this.homeService.deleteReminderNote(OID).subscribe(
        (response) => {
          if (response) {
            // Remove item from list in side panel
            this.reminderNoteService.removeReminderNote(OID);
            this.goback();
          }
        },
        (err) => console.log(err)
      );
    }
  }

  /** Save Reminder Notes */
  public saveReminderNote(note: ReminderNote): void {
    this.reminderNoteService.saveReminderNote(note, this);
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    if (this.note) {
      this.saveDataToSessionStorage();
    }

    let desc = '';
    this.unique = '';
    if (parameters.NoteIndex) {
      if (parameters.NoteIndex < 0) {
        this.note = this.reminderNoteService.emptyNote();
        this.title = 'Add Reminder Note';
        this.unique = this.reminderNoteService.nextNewNote();
      } else {
        this.note = this.reminderNoteService.getReminderNote(parameters.NoteIndex);
        this.title = 'Edit Reminder Note';
        if (this.note) {
          this.unique = '' + this.note.OID;
        }
      }
    }

    const componentKey = parameters.Action + '|' + parameters.NoteIndex;
    const route = '/remindernote/' + componentKey.split('|').join('/');
    const pillParams = { Name: 'Reminder Note', Description: '', Route: route, componentKey };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.note = storedData.Note;
        this.title = storedData.Title;
        this.initialMessage = storedData.InitialMessage;
        this.initialSubject = storedData.InitialSubject;
        this.localMessage = storedData.LocalMessage;
        this.localSubject = storedData.LocalSubject;
        this.unique = storedData.Unique;
      } else {
        if (this.note) {
          this.initialMessage = this.note.Message;
          this.initialSubject = this.note.Subject;
          this.localMessage = this.note.Message;
          this.localSubject = this.note.Subject;
        }
      }
    } else {
      if (this.note) {
        this.initialMessage = this.note.Message;
        this.initialSubject = this.note.Subject;
        this.localMessage = this.note.Message;
        this.localSubject = this.note.Subject;
      }
    }
    desc = '';
    if (this.note) {
      desc = this.note.Subject;
    }
    if (desc === '') {
      desc = 'New Reminder Note';
    }
    if (desc.length > 35) {
      desc = desc.substr(0, 30) + '...';
    }
    this.updateMyFooter({
      description: desc,
      componentKey: this.functionCode + '|' + this.unique,
    });
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelButton();
      }
    });
  }

  protected getDataToStore() {
    return {
      Note: this.note,
      Title: this.title,
      InitialSubject: this.initialSubject,
      InitialMessage: this.initialMessage,
      LocalMessage: this.localMessage,
      LocalSubject: this.localSubject,
      Unique: this.unique,
      isDirty: this.initialSubject !== this.localSubject || this.initialMessage !== this.localMessage,
    };
  }
}
