import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import moment from 'moment';
import { MessageBoardEntryPanelComponent } from './message-board-entry-panel.component';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MessageBoardFormSnapshot } from 'src/cm-model/sidebarComments';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CoreService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import {
  AccessLogAction,
  CoreService as ApiCoreService,
  HomeService as ApiHomeService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';

describe('MessageBoardEntryPanelComponent', () => {
  let component: MessageBoardEntryPanelComponent;
  let fixture: ComponentFixture<MessageBoardEntryPanelComponent>;
  let mockMessageBoardService: jasmine.SpyObj<MessageBoardService>;
  let mockAuthService: any;
  let mockModalService: any;
  let mockAccessLogService: any;

  const mockMessageData = {
    ReferenceID: 1,
    Subject: 'Test Subject',
    Message: 'Test message body',
    StartDate: '2099-01-01',
    StartTime: '8:00 AM',
    EndDate: '2099-12-31',
    EndTime: '5:00 PM',
    SendToAll: false,
    From: { OID: 100, DisplayValue: 'Admin' },
  };

  const mockRecipients = [
    { Recipient: { OID: 1, DisplayValue: 'Smith, J' }, IsGroup: false },
  ];

  const setInputs = (
    isCreateMode: boolean,
    messageData: any = null,
    recipients: any[] = [],
    viewOnly = false
  ) => {
    fixture.componentRef.setInput('isCreateMode', isCreateMode);
    fixture.componentRef.setInput('messageData', messageData);
    fixture.componentRef.setInput('recipients', recipients);
    fixture.componentRef.setInput('viewOnly', viewOnly);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    mockMessageBoardService = jasmine.createSpyObj('MessageBoardService', [
      'saveMessageBoardMessage',
      'setupMessageBoardRecipientDLU',
      'getMessageBoardRecipient',
    ]);
    mockAuthService = {
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 100 }),
      hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
      loggedIn: true,
    };
    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue({ content: { value: 'No' } }),
      onHidden: new EventEmitter<any>(),
    };
    mockAccessLogService = {
      setAccessLogAction: jasmine
        .createSpy('setAccessLogAction')
        .and.callFake((action: AccessLogAction) => ({ Action: action } as any)),
      addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
    };

    mockMessageBoardService.saveMessageBoardMessage.and.returnValue(of(true));
    mockMessageBoardService.setupMessageBoardRecipientDLU.and.returnValue(of(null));
    mockMessageBoardService.getMessageBoardRecipient.and.callFake((oid: number) =>
      of({ Recipient: { OID: oid, DisplayValue: 'Resolved' }, IsGroup: false } as any)
    );

    const mockCoreService: any = {
      userHasSecurityForPatient: jasmine.createSpy('userHasSecurityForPatient'),
      userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter'),
    };
    const mockCommonPropertiesService: any = {
      commentTextArea: new Subject<any>(),
      getInvalidCacheChars: jasmine.createSpy('getInvalidCacheChars').and.returnValue(''),
      getShowFavorites: jasmine.createSpy('getShowFavorites').and.returnValue(false),
      getShowReminderNotes: jasmine.createSpy('getShowReminderNotes').and.returnValue(false),
    };
    const mockEnvironmentService: any = {
      Config: { ApiUrl: '' },
    };
    const mockApiCoreService: any = {
      dictionaryLookup: jasmine.createSpy('dictionaryLookup').and.returnValue(of(null)),
      dictionariesLookup: jasmine.createSpy('dictionariesLookup').and.returnValue(of(null)),
      getDictionaryDefinition: jasmine.createSpy('getDictionaryDefinition').and.returnValue(of(null)),
    };

    await TestBed.configureTestingModule({
      imports: [MessageBoardEntryPanelComponent, ReactiveFormsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MessageBoardService, useValue: mockMessageBoardService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: ApiCoreService, useValue: mockApiCoreService },
        { provide: ApiHomeService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) }, params: of({}) },
        },
        {
          provide: Router,
          useValue: jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']),
        },
        {
          provide: DictionaryService,
          useValue: {
            updateFavoriteList: jasmine
              .createSpy('updateFavoriteList')
              .and.callFake((items: unknown) => items),
          },
        },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: EnvironmentService, useValue: mockEnvironmentService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // CmCoreModule's ModalModule.forRoot() shadows the BsModalService provider above.
      .overrideProvider(BsModalService, { useValue: mockModalService })
      .compileComponents();

    fixture = TestBed.createComponent(MessageBoardEntryPanelComponent);
    component = fixture.componentInstance;
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // CREATE MODE
  // ─────────────────────────────────────────────────────────────────────────────
  describe('CREATE MODE', () => {
    beforeEach(() => setInputs(true));

    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize form with empty subject', () => {
      expect(component.entryForm().get('subject')?.value).toBe('');
    });

    it('should initialize form with empty message', () => {
      expect(component.entryForm().get('message')?.value).toBe('');
    });

    it('should default startDate to today', () => {
      expect(component.entryForm().get('startDate')?.value).toBe(moment().format('MM/DD/YYYY'));
    });

    it('should initialize sendToAll as false', () => {
      expect(component.entryForm().get('sendToAll')?.value).toBeFalse();
    });

    it('should initialize recipientList as empty', () => {
      expect(component.recipientList()).toEqual([]);
    });

    it('should not be read-only in create mode', () => {
      expect(component.isReadOnly()).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // EDIT MODE
  // ─────────────────────────────────────────────────────────────────────────────
  describe('EDIT MODE', () => {
    beforeEach(() => setInputs(false, mockMessageData, mockRecipients));

    it('should pre-populate subject from messageData', () => {
      expect(component.entryForm().get('subject')?.value).toBe('Test Subject');
    });

    it('should pre-populate message from messageData', () => {
      expect(component.entryForm().get('message')?.value).toBe('Test message body');
    });

    it('should pre-populate sendToAll from messageData', () => {
      expect(component.entryForm().get('sendToAll')?.value).toBeFalse();
    });

    it('should pre-populate recipientList from recipients input', () => {
      expect(component.recipientList().length).toBe(1);
    });

    it('should not be read-only when user is author', () => {
      expect(component.isReadOnly()).toBeFalse();
    });

    it('should flag start date when it is before today', () => {
      component.entryForm().get('startDate')?.setValue('01/01/2020');
      expect(component.entryForm().hasError('startDatePast')).toBeTrue();
    });

    it('should flag end date when it is before today', () => {
      component.entryForm().get('endDate')?.setValue('01/01/2020');
      expect(component.entryForm().hasError('endDatePast')).toBeTrue();
    });

    it('should not save when the start date is in the past', () => {
      component.entryForm().get('startDate')?.setValue('01/01/2020');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should not save when the end date is in the past', () => {
      component.entryForm().get('endDate')?.setValue('01/01/2020');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should not flag either date when both are today', () => {
      const today = moment().format('MM/DD/YYYY');
      const form = component.entryForm();
      form.get('startDate')?.setValue(today);
      form.get('startTime')?.setValue('12:00 AM');
      form.get('endDate')?.setValue(today);
      // 11:59 PM so the end-time-in-the-past check can't fire whatever time of day the suite runs at
      form.get('endTime')?.setValue('11:59 PM');
      expect(form.hasError('startDatePast')).toBeFalse();
      expect(form.hasError('endDatePast')).toBeFalse();
    });

    it('should allow saving when both dates are today or later', () => {
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeFalse();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });

    it('should block past dates in the date picker', () => {
      expect(component['noPastDatesDpConfig'].minDate).toEqual(moment().startOf('day').toDate());
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // WHEN PAST-DATE ERRORS SURFACE
  // ─────────────────────────────────────────────────────────────────────────────
  describe('WHEN PAST-DATE ERRORS SURFACE', () => {
    const expiredMessage = {
      ...mockMessageData,
      StartDate: '2020-01-01',
      StartTime: '8:00 AM',
      EndDate: '2020-01-02',
      EndTime: '5:00 PM',
    };
    const pastStartMessage = {
      ...mockMessageData,
      StartDate: '2020-01-01',
      StartTime: '8:00 AM',
      EndDate: '2099-12-31',
      EndTime: '5:00 PM',
    };

    it('should show the past start date error immediately in create mode', () => {
      setInputs(true);
      component.entryForm().get('startDate')?.setValue('01/01/2020');
      expect(component.submittedInvalid()).toBeFalse();
      expect(component['startDatePastError']()).toContain('Date cannot be before');
    });

    it('should show the past end date error immediately in create mode', () => {
      setInputs(true);
      component.entryForm().get('endDate')?.setValue('01/01/2020');
      expect(component.submittedInvalid()).toBeFalse();
      expect(component['endDatePastError']()).toContain('Date cannot be before');
    });

    it('should not show past date errors when an expired message is opened for edit', () => {
      setInputs(false, expiredMessage, mockRecipients);
      expect(component['startDatePastError']()).toBe('');
      expect(component['endDatePastError']()).toBe('');
    });

    it('should still hold an expired message invalid even while the errors are hidden', () => {
      setInputs(false, expiredMessage, mockRecipients);
      expect(component.entryForm().hasError('startDatePast')).toBeTrue();
      expect(component.entryForm().hasError('endDatePast')).toBeTrue();
      expect(component.entryForm().invalid).toBeTrue();
    });

    it('should show past date errors for an expired message once save is attempted', () => {
      setInputs(false, expiredMessage, mockRecipients);
      component.onSendToAllChange(true);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
      expect(component['startDatePastError']()).toContain('Date cannot be before');
      expect(component['endDatePastError']()).toContain('Date cannot be before');
    });

    it('should not show the past start date error when a message with a past start is opened for edit', () => {
      setInputs(false, pastStartMessage, mockRecipients);
      expect(component['startDatePastError']()).toBe('');
    });

    it('should show the past start date error for that message once save is attempted', () => {
      setInputs(false, pastStartMessage, mockRecipients);
      component.onSendToAllChange(true);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
      expect(component['startDatePastError']()).toContain('Date cannot be before');
    });

    it('should not flag every required field when a past date is typed in create mode', () => {
      setInputs(true);
      component.entryForm().get('startDate')?.setValue('01/01/2020');
      expect(component['startDatePastError']()).toContain('Date cannot be before');
      // submittedInvalid is what unlocks the "Required" messages - typing must not trip it.
      // hasError is the gate the template puts on each field's error slot.
      expect(component.submittedInvalid()).toBeFalse();
      expect(component['hasError'](component.entryForm().get('subject'), component.submittedInvalid())).toBeFalsy();
      expect(component['hasError'](component.entryForm().get('endTime'), component.submittedInvalid())).toBeFalsy();
    });

    it('should keep showing the range error immediately in edit mode', () => {
      // dateRangeInvalid stays eager - it can only come from an edit the user just made
      setInputs(false, mockMessageData, mockRecipients);
      const form = component.entryForm();
      form.get('startDate')?.setValue('06/01/2099');
      form.get('endDate')?.setValue('01/01/2099');
      expect(component.submittedInvalid()).toBeFalse();
      expect(component['dateRangeError']()).toBe('End date/time cannot be before start date/time.');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // ENTER KEY
  // ─────────────────────────────────────────────────────────────────────────────
  describe('ENTER KEY', () => {
    beforeEach(() => setInputs(true));

    const enterFrom = (tagName: string) => {
      const event = {
        target: document.createElement(tagName),
        preventDefault: jasmine.createSpy('preventDefault'),
      };
      component['onEnterKeydown'](event as unknown as Event);
      return event.preventDefault;
    };

    it('should block Enter from submitting the form when pressed in a text input', () => {
      expect(enterFrom('input')).toHaveBeenCalled();
    });

    it('should let Enter through in the message body so newlines still work', () => {
      expect(enterFrom('textarea')).not.toHaveBeenCalled();
    });

    it('should let Enter through on the Send button so it stays keyboard-operable', () => {
      expect(enterFrom('sympl-primary-button')).not.toHaveBeenCalled();
    });

    it('should not attempt a save when Enter is pressed in a text input', () => {
      component.entryForm().get('startDate')?.setValue('01/01/2020');
      enterFrom('input');
      expect(component.submittedInvalid()).toBeFalse();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // PAST END TIME
  // ─────────────────────────────────────────────────────────────────────────────
  describe('PAST END TIME', () => {
    // Clock is pinned so "already passed" is the same fact whatever time of day the suite runs at.
    const TODAY = '06/15/2099';
    const TOMORROW = '06/16/2099';

    beforeEach(() => {
      jasmine.clock().install();
      jasmine.clock().mockDate(new Date(2099, 5, 15, 15, 0, 0));
    });

    afterEach(() => jasmine.clock().uninstall());

    const setRange = (endDate: string, endTime: string) => {
      const form = component.entryForm();
      form.get('subject')?.setValue('Valid Subject');
      form.get('startDate')?.setValue(TODAY);
      form.get('startTime')?.setValue('7:00 AM');
      form.get('endDate')?.setValue(endDate);
      form.get('endTime')?.setValue(endTime);
      return form;
    };

    it('should flag an end time that has already passed today', () => {
      setInputs(true);
      expect(setRange(TODAY, '8:00 AM').getError('endTimePast')).toBe('Time cannot be before 3:00 PM');
    });

    it('should not flag an end time equal to the current minute', () => {
      setInputs(true);
      expect(setRange(TODAY, '3:00 PM').hasError('endTimePast')).toBeFalse();
    });

    it('should not flag an end time still to come today', () => {
      setInputs(true);
      expect(setRange(TODAY, '11:59 PM').hasError('endTimePast')).toBeFalse();
    });

    it('should not flag an early end time on a later end date', () => {
      setInputs(true);
      expect(setRange(TOMORROW, '8:00 AM').hasError('endTimePast')).toBeFalse();
    });

    it('should not flag a past end time while the end time is still empty', () => {
      setInputs(true);
      expect(setRange(TODAY, '').hasError('endTimePast')).toBeFalse();
    });

    it('should report the past end time against the End time field', () => {
      setInputs(true);
      setRange(TODAY, '8:00 AM');
      expect(component['endTimePastError']()).toBe('Time cannot be before 3:00 PM');
      expect(component['endDatePastError']()).toBe('');
    });

    it('should not save when the end time has already passed today', () => {
      setInputs(true);
      setRange(TODAY, '8:00 AM');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should flag an end time that has already passed today in edit mode', () => {
      setInputs(false, mockMessageData, mockRecipients);
      expect(setRange(TODAY, '8:00 AM').getError('endTimePast')).toBe('Time cannot be before 3:00 PM');
    });

    it('should not save when the end time has already passed today in edit mode', () => {
      setInputs(false, mockMessageData, mockRecipients);
      setRange(TODAY, '8:00 AM');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should withhold the past end time error until save is attempted in edit mode', () => {
      setInputs(false, mockMessageData, mockRecipients);
      setRange(TODAY, '8:00 AM');
      expect(component['endTimePastError']()).toBe('');

      component.onSendToAllChange(true);
      component.onSave();
      expect(component['endTimePastError']()).toBe('Time cannot be before 3:00 PM');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // AUTHORIZATION
  // ─────────────────────────────────────────────────────────────────────────────
  describe('AUTHORIZATION', () => {
    it('should set read-only when user is not author and has no MBALL', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      setInputs(false, mockMessageData);

      expect(component.isReadOnly()).toBeTrue();
    });

    it('should disable form controls when read-only', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      setInputs(false, mockMessageData);

      expect(component.entryForm().disabled).toBeTrue();
    });

    it('should allow editing when user is not author but has MBALL', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      setInputs(false, mockMessageData);

      expect(component.isReadOnly()).toBeFalse();
    });

    it('should always be editable in create mode regardless of auth', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      setInputs(true, null);

      expect(component.isReadOnly()).toBeFalse();
    });

    it('should be read-only when viewOnly is set even if the user is the author', () => {
      // viewOnly (e.g. opened from the "Sent to you" filter) forces read-only regardless of author/MBALL
      mockAuthService.getUser.and.returnValue({ OID: 100 }); // author OID matches mockMessageData.From.OID
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      setInputs(false, mockMessageData, [], true);

      expect(component.isReadOnly()).toBeTrue();
      expect(component.entryForm().disabled).toBeTrue();
    });

    it('should not force read-only in create mode even when viewOnly is set', () => {
      setInputs(true, null, [], true);

      expect(component.isReadOnly()).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // VALIDATION
  // ─────────────────────────────────────────────────────────────────────────────
  describe('VALIDATION', () => {
    beforeEach(() => setInputs(true));

    it('should require subject field', () => {
      component.entryForm().get('subject')?.setValue('');
      expect(component.entryForm().get('subject')?.hasError('required')).toBeTrue();
    });

    it('should require startDate', () => {
      component.entryForm().get('startDate')?.setValue(null);
      expect(component.entryForm().get('startDate')?.hasError('required')).toBeTrue();
    });

    it('should require endDate', () => {
      component.entryForm().get('endDate')?.setValue(null);
      expect(component.entryForm().get('endDate')?.hasError('required')).toBeTrue();
    });

    it('should flag start date when it is before today', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      component.entryForm().get('startDate')?.setValue(yesterday);
      expect(component.entryForm().hasError('startDatePast')).toBeTrue();
    });

    it('should not flag start date when it is today', () => {
      const today = new Date();
      const formatted = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
      component.entryForm().get('startDate')?.setValue(formatted);
      expect(component.entryForm().hasError('startDatePast')).toBeFalse();
    });

    it('should not flag start date when it is in the future', () => {
      component.entryForm().get('startDate')?.setValue(new Date('2099-01-01'));
      expect(component.entryForm().hasError('startDatePast')).toBeFalse();
    });

    it('should not save when start date is before today', () => {
      fillValidEntry();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      component.entryForm().get('startDate')?.setValue(yesterday);
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should flag end date when it is before today', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      component.entryForm().get('endDate')?.setValue(yesterday);
      expect(component.entryForm().hasError('endDatePast')).toBeTrue();
    });

    it('should not flag end date when it is today', () => {
      const today = new Date();
      const formatted = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
      component.entryForm().get('endDate')?.setValue(formatted);
      expect(component.entryForm().hasError('endDatePast')).toBeFalse();
    });

    it('should not save when end date is before today', () => {
      fillValidEntry();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      component.entryForm().get('endDate')?.setValue(yesterday);
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should flag the range when end date is before start date', () => {
      fillValidEntry();
      component.entryForm().get('startDate')?.setValue(new Date('2099-06-01'));
      component.entryForm().get('endDate')?.setValue(new Date('2099-01-01'));
      expect(component.entryForm().hasError('dateRangeInvalid')).toBeTrue();
    });

    it('should flag the range when end time is before start time on the same date', () => {
      fillValidEntry();
      const form = component.entryForm();
      form.get('startDate')?.setValue(new Date('2099-06-01'));
      form.get('startTime')?.setValue('8:00 AM');
      form.get('endDate')?.setValue(new Date('2099-06-01'));
      form.get('endTime')?.setValue('7:00 AM');
      expect(form.getError('dateRangeInvalid')).toBe(
        'End date/time cannot be before start date/time.'
      );
    });

    it('should not flag the range when end time is after start time on the same date', () => {
      fillValidEntry();
      const form = component.entryForm();
      form.get('startDate')?.setValue(new Date('2099-06-01'));
      form.get('startTime')?.setValue('8:00 AM');
      form.get('endDate')?.setValue(new Date('2099-06-01'));
      form.get('endTime')?.setValue('9:00 AM');
      expect(form.hasError('dateRangeInvalid')).toBeFalse();
    });

    it('should expose the range error for the End Date slot and clear it once valid', () => {
      fillValidEntry();
      const form = component.entryForm();
      form.get('startDate')?.setValue(new Date('2099-06-01'));
      form.get('startTime')?.setValue('8:00 AM');
      form.get('endDate')?.setValue(new Date('2099-06-01'));
      form.get('endTime')?.setValue('7:00 AM');
      expect(component['dateRangeError']()).toBe('End date/time cannot be before start date/time.');

      form.get('endTime')?.setValue('9:00 AM');
      expect(component['dateRangeError']()).toBe('');
    });

    it('should not save when end time is before start time on the same date', () => {
      fillValidEntry();
      const form = component.entryForm();
      form.get('startDate')?.setValue(new Date('2099-06-01'));
      form.get('startTime')?.setValue('8:00 AM');
      form.get('endDate')?.setValue(new Date('2099-06-01'));
      form.get('endTime')?.setValue('7:00 AM');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should flag both dates when both start and end dates are before today', () => {
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 7);
      const lastMonth = new Date();
      lastMonth.setDate(lastMonth.getDate() - 30);
      component.entryForm().get('startDate')?.setValue(lastMonth);
      component.entryForm().get('endDate')?.setValue(lastWeek);
      expect(component.entryForm().hasError('startDatePast')).toBeTrue();
      expect(component.entryForm().hasError('endDatePast')).toBeTrue();
    });

    it('should flag startDatePast and dateRangeInvalid when start is past and after end', () => {
      const twoDaysAgo = new Date();
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      component.entryForm().get('startDate')?.setValue(new Date('2099-06-01'));
      component.entryForm().get('endDate')?.setValue(twoDaysAgo);
      expect(component.entryForm().hasError('endDatePast')).toBeTrue();
      expect(component.entryForm().hasError('dateRangeInvalid')).toBeTrue();
    });

    it('should allow save when both dates are today with valid time range', () => {
      const today = new Date();
      const formatted = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
      fillValidEntry();
      component.entryForm().get('startDate')?.setValue(formatted);
      component.entryForm().get('startTime')?.setValue('12:00 AM');
      component.entryForm().get('endDate')?.setValue(formatted);
      // 11:59 PM so the end-time-in-the-past check can't fire whatever time of day the suite runs at
      component.entryForm().get('endTime')?.setValue('11:59 PM');
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.submittedInvalid()).toBeFalse();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });

    it('should display the past date error message with formatted date', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      component.entryForm().get('startDate')?.setValue(yesterday);
      const today = new Date();
      const expected = `Date cannot be before ${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
      expect(component['startDatePastError']()).toBe(expected);
    });

    it('should not save when form is invalid', () => {
      component.entryForm().get('subject')?.setValue('');
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should not save when sendToAll is false and no recipients', () => {
      fillValidEntry();
      component.onSendToAllChange(false);
      component.recipientList.set([]);
      component.onSave();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should allow save when sendToAll is true and no recipients', () => {
      fillValidEntry();
      component.onSendToAllChange(true);
      component.recipientList.set([]);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SAVE FLOW
  // ─────────────────────────────────────────────────────────────────────────────
  describe('SAVE FLOW', () => {
    beforeEach(() => setInputs(true));

    it('should call saveMessageBoardMessage on valid save', () => {
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });

    it('should emit saved event on successful save', () => {
      spyOn(component.saved, 'emit');
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.saved.emit).toHaveBeenCalled();
    });

    it('should reset isSaving to false on successful save', () => {
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.isSaving()).toBeFalse();
    });

    it('should show a Message Sent Successfully toast on successful save', () => {
      const toastService = TestBed.inject(ToastNotificationService);
      const genericToast = spyOn(toastService, 'genericToast');
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(genericToast).toHaveBeenCalledWith('Message Sent Successfully', '', 'success');
    });

    it('should not call service when isSaving is already true (guard against double-submit)', () => {
      fillValidEntry();
      component.onSendToAllChange(true);
      component.isSaving.set(true);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should emit closeDeclined and reset isSaving on save error', () => {
      spyOn(component.closeDeclined, 'emit');
      mockMessageBoardService.saveMessageBoardMessage.and.returnValue(
        throwError(() => new Error('save failed'))
      );
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(component.closeDeclined.emit).toHaveBeenCalled();
      expect(component.isSaving()).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // sendToAll toggle
  // ─────────────────────────────────────────────────────────────────────────────
  describe('onSendToAllChange', () => {
    beforeEach(() => setInputs(true));

    it('should set sendToAll signal to true', () => {
      component.onSendToAllChange(true);
      expect(component.sendToAll()).toBeTrue();
    });

    it('should sync the form control value with the signal', () => {
      component.onSendToAllChange(true);
      expect(component.entryForm().get('sendToAll')?.value).toBeTrue();
    });

    it('should mark formDirty when toggled', () => {
      component.onSendToAllChange(true);
      expect(component.formDirty()).toBeTrue();
    });

    it('should set sendToAll back to false', () => {
      component.onSendToAllChange(true);
      component.onSendToAllChange(false);
      expect(component.sendToAll()).toBeFalse();
      expect(component.entryForm().get('sendToAll')?.value).toBeFalse();
    });
  });

  describe('SEND ACCESS LOG', () => {
    it('should log a Create audit entry on successful save in create mode', () => {
      setInputs(true);
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();

      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Create,
        0,
        jasmine.anything()
      );
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe(MidasFunctions.MBALL);
      expect(logged.OID).toBe(0);
    });

    it('should log a Modify audit entry keyed to the message OID on successful save in edit mode', () => {
      setInputs(false, mockMessageData, mockRecipients);
      component.onSendToAllChange(true);
      component.onSave();

      expect(mockAccessLogService.setAccessLogAction).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        0,
        jasmine.anything()
      );
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe(MidasFunctions.MBALL);
      expect(logged.OID).toBe(mockMessageData.ReferenceID);
    });

    it('should not log an audit entry when the save fails', () => {
      setInputs(true);
      mockMessageBoardService.saveMessageBoardMessage.and.returnValue(
        throwError(() => new Error('save failed'))
      );
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log an audit entry when the user is not logged in', () => {
      setInputs(true);
      mockAuthService.isUserLoggedIn.and.returnValue(false);
      mockAuthService.loggedIn = false;
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log an audit entry when accessLog.Action is null', () => {
      setInputs(true);
      mockAccessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('CANCEL FLOW', () => {
    beforeEach(() => setInputs(true));

    it('should emit cancelled immediately when form is not dirty', () => {
      spyOn(component.cancelled, 'emit');
      component.onCancel();
      expect(component.cancelled.emit).toHaveBeenCalled();
    });

    it('should show confirmation modal when form is dirty', () => {
      component.entryForm().get('subject')?.setValue('Changed');
      component.entryForm().markAsDirty();
      component.onCancel();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should emit cancelled when the user chooses Discard', () => {
      spyOn(component.cancelled, 'emit');
      mockModalService.show.and.returnValue({ content: { value: 'Discard' } });
      component.entryForm().markAsDirty();
      component.onCancel();
      mockModalService.onHidden.emit();
      expect(component.cancelled.emit).toHaveBeenCalled();
    });

    it('should emit closeDeclined when the user backs out of the prompt (Cancel button)', () => {
      spyOn(component.closeDeclined, 'emit');
      spyOn(component.cancelled, 'emit');
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' } });
      component.entryForm().markAsDirty();
      component.onCancel();
      mockModalService.onHidden.emit();
      expect(component.closeDeclined.emit).toHaveBeenCalled();
      expect(component.cancelled.emit).not.toHaveBeenCalled();
    });

    it('should emit closeDeclined when saving on close fails validation', () => {
      spyOn(component.closeDeclined, 'emit');
      mockModalService.show.and.returnValue({ content: { value: 'Save' } });
      component.entryForm().get('subject')?.setValue('');
      component.entryForm().markAsDirty();
      component.onCancel();
      mockModalService.onHidden.emit();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
      expect(component.closeDeclined.emit).toHaveBeenCalled();
    });

    it('should emit saved when saving on close succeeds', () => {
      spyOn(component.saved, 'emit');
      spyOn(component.closeDeclined, 'emit');
      mockModalService.show.and.returnValue({ content: { value: 'Save' } });
      fillValidEntry();
      component.onSendToAllChange(true);
      component.entryForm().markAsDirty();
      component.onCancel();
      mockModalService.onHidden.emit();
      expect(component.saved.emit).toHaveBeenCalled();
      expect(component.closeDeclined.emit).not.toHaveBeenCalled();
    });

    it('should emit closeDeclined when the save request errors', () => {
      spyOn(component.closeDeclined, 'emit');
      mockMessageBoardService.saveMessageBoardMessage.and.returnValue(
        throwError(() => new Error('save failed'))
      );
      mockModalService.show.and.returnValue({ content: { value: 'Save' } });
      fillValidEntry();
      component.onSendToAllChange(true);
      component.entryForm().markAsDirty();
      component.onCancel();
      mockModalService.onHidden.emit();
      expect(component.closeDeclined.emit).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // RECIPIENTS
  // ─────────────────────────────────────────────────────────────────────────────
  describe('RECIPIENTS', () => {
    beforeEach(() => setInputs(false, mockMessageData, mockRecipients));

    it('should remove recipient at index', () => {
      expect(component.recipientList().length).toBe(1);
      component.removeRecipient(0);
      expect(component.recipientList().length).toBe(0);
    });

    it('should mark formDirty after removing a recipient', () => {
      component.formDirty.set(false);
      component.removeRecipient(0);
      expect(component.formDirty()).toBeTrue();
    });

    it('should show recipients section when sendToAll is false', () => {
      expect(component.sendToAll()).toBeFalse();
    });

    it('should hide recipients section when sendToAll is true', () => {
      component.onSendToAllChange(true);
      expect(component.sendToAll()).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // selectedIds (computed)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('selectedIds', () => {
    it('should return empty array when nothing has been picked', () => {
      setInputs(true);
      expect(component.selectedIds()).toEqual([]);
    });

    it('should return the dictionary OID of a pick, not the resolved recipient OID', () => {
      setInputs(true);
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );

      component.onRecipientSelected({ OID: 99, Name: 'Picked' } as any);

      expect(component.selectedIds()).toEqual([99]);
    });

    it('should not claim a dictionary OID for recipients loaded from a saved message', () => {
      // A saved recipient carries only its resolved OID; the dictionary OID that maps to it is
      // unknowable until it is picked once, so it cannot be filtered out of the typeahead upfront.
      setInputs(false, mockMessageData, mockRecipients);
      expect(component.selectedIds()).toEqual([]);
    });

    it('should drop the dictionary OID when its recipient is removed', () => {
      setInputs(true);
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Picked' } as any);

      component.removeRecipient(0);

      expect(component.selectedIds()).toEqual([]);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // onRecipientSelected
  // ─────────────────────────────────────────────────────────────────────────────
  describe('onRecipientSelected', () => {
    beforeEach(() => setInputs(false, mockMessageData, []));

    it('should do nothing when term is null', () => {
      component.onRecipientSelected(null as any);
      expect(component.recipientList().length).toBe(0);
    });

    it('should do nothing when term.OID is falsy', () => {
      component.onRecipientSelected({ OID: null, DisplayValue: 'Ghost' } as any);
      expect(component.recipientList().length).toBe(0);
    });

    it('should not add a second entry when the resolved recipient is already in the list', () => {
      component.recipientList.set([{ Recipient: { OID: 42 }, IsGroup: false }] as any);
      component.onRecipientSelected({ OID: 42, DisplayValue: 'Jones' } as any);
      expect(component.recipientList().length).toBe(1);
    });

    it('should add a new recipient and reset the search control', () => {
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.recipientList().length).toBe(1);
      expect(component.recipientList()[0].Recipient?.OID).toBe(99);
      expect(component.recipientSearch.value).toBeNull();
    });

    it('should call getMessageBoardRecipient to re-resolve the typeahead pick', () => {
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);
      expect(mockMessageBoardService.getMessageBoardRecipient).toHaveBeenCalledWith(99);
    });

    it('should use the resolved recipient, not the raw typeahead value', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 99, Name: 'Resolved, Correct' }, IsGroup: true } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);
      expect(component.recipientList()[0].Recipient?.Name).toBe('Resolved, Correct');
      expect(component.recipientList()[0].IsGroup).toBeTrue();
    });

    it('should not add a recipient and should show an error toast when the resolve fails', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(throwError(() => new Error('fail')));
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.recipientList().length).toBe(0);
    });

    it('should mark formDirty after adding a recipient', () => {
      component.formDirty.set(false);
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.formDirty()).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // OID identity - the dictionary OID drives the typeahead filter and the modal grey-out, while
  // the resolved OID is the one persisted; they are different OID spaces.
  // ─────────────────────────────────────────────────────────────────────────────
  describe('recipient OID identity', () => {
    beforeEach(() => setInputs(false, mockMessageData, []));

    it('should store the resolved recipient OID, not the dictionary OID of the pick', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);

      expect(component.recipientList()[0].Recipient?.OID).toBe(4321);
      expect(component.recipientList()[0].Recipient?.Name).toBe('Resolved, Correct');
    });

    it('should send the resolved OID in the saved payload so the message reads back as the same person', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);
      component.onSave();

      const payload = mockMessageBoardService.saveMessageBoardMessage.calls.mostRecent().args[0];
      expect(payload.Recipients[0].Recipient?.OID).toBe(4321);
    });

    it('should normalize a string resolved OID to a number so downstream === matching works', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: '4321', Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: '99', Name: 'Stale, Name' } as any);

      expect(component.recipientList()[0].Recipient?.OID).toBe(4321);
    });

    it('should accept a bare DictTerm response', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ OID: 4321, Name: 'Resolved, Correct' } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);

      expect(component.recipientList()[0].Recipient?.OID).toBe(4321);
      expect(component.recipientList()[0].Recipient?.Name).toBe('Resolved, Correct');
    });

    it('should not add a recipient when the resolve answers with nothing usable', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(of(null as any));
      component.onRecipientSelected({ OID: 99, Name: 'Picked, Name' } as any);

      expect(component.recipientList().length).toBe(0);
    });

    it('should not add a recipient when the resolved payload carries no OID', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { Name: 'No, Oid' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Picked, Name' } as any);

      expect(component.recipientList().length).toBe(0);
    });

    it('should block a re-pick of the same dictionary entry', () => {
      component.onRecipientSelected({ OID: 99, Name: 'New User' } as any);
      mockMessageBoardService.getMessageBoardRecipient.calls.reset();

      component.onRecipientSelected({ OID: 99, Name: 'New User' } as any);

      expect(mockMessageBoardService.getMessageBoardRecipient).not.toHaveBeenCalled();
      expect(component.recipientList().length).toBe(1);
    });

    it('should claim the dictionary OID without duplicating a recipient already loaded from a saved message', () => {
      component.recipientList.set([...mockRecipients] as any);
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 1, DisplayValue: 'Smith, J' }, IsGroup: false } as any)
      );

      component.onRecipientSelected({ OID: 77, Name: 'Smith, J' } as any);

      expect(component.recipientList().length).toBe(1);
      expect(component.selectedIds()).toEqual([77]);
    });

    it('should persist the dictionary OID mapping in the form snapshot', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);

      const snapshot = TestBed.inject(SidebarCommentsService).getMessageBoardFormSnapshot();
      expect(snapshot?.recipientDictOids).toEqual([[4321, 99]]);
    });

    it('should restore the dictionary OID mapping from the form snapshot', () => {
      const sidebarService = TestBed.inject(SidebarCommentsService);
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(
        of({ Recipient: { OID: 4321, Name: 'Resolved, Correct' }, IsGroup: false } as any)
      );
      component.onRecipientSelected({ OID: 99, Name: 'Stale, Name' } as any);
      const snapshot = sidebarService.getMessageBoardFormSnapshot();

      sidebarService.clearMessageBoardFormSnapshot();
      component['initForm']();
      expect(component.selectedIds()).toEqual([]);

      sidebarService.setMessageBoardFormSnapshot(snapshot);
      component['initForm']();

      expect(component.selectedIds()).toEqual([99]);
      expect(component.recipientList()[0].Recipient?.OID).toBe(4321);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // pendingDictOids (race-condition guard around getMessageBoardRecipient)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('pendingDictOids', () => {
    beforeEach(() => setInputs(false, mockMessageData, []));

    it('should include an in-flight OID in selectedIds before the resolve call returns', () => {
      const resolve$ = new Subject<any>();
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(resolve$.asObservable());

      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);

      expect(component.selectedIds()).toContain(99);
      expect(component.recipientList().length).toBe(0);

      resolve$.next({ Recipient: { OID: 99, DisplayValue: 'New User' }, IsGroup: false } as any);
      resolve$.complete();
    });

    it('should ignore a second pick of the same OID while the first is still resolving', () => {
      const resolve$ = new Subject<any>();
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(resolve$.asObservable());

      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);

      expect(mockMessageBoardService.getMessageBoardRecipient).toHaveBeenCalledTimes(1);

      resolve$.next({ Recipient: { OID: 99, DisplayValue: 'New User' }, IsGroup: false } as any);
      resolve$.complete();

      expect(component.recipientList().length).toBe(1);
    });

    it('should drop the OID from pendingDictOids once resolved, so selectedIds has no duplicate entry', () => {
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.selectedIds().filter((id) => id === 99).length).toBe(1);
    });

    it('should drop the OID from pendingDictOids when the resolve call errors', () => {
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(throwError(() => new Error('fail')));
      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.selectedIds()).not.toContain(99);
    });

    it('should discard a stale in-flight resolve once the panel form is reset for another message', () => {
      const resolve$ = new Subject<any>();
      mockMessageBoardService.getMessageBoardRecipient.and.returnValue(resolve$.asObservable());

      component.onRecipientSelected({ OID: 99, DisplayValue: 'New User' } as any);
      expect(component.selectedIds()).toContain(99);

      component['initForm'](); // panel instance is reused for a different message before the pick resolves

      expect(component.selectedIds()).not.toContain(99);

      resolve$.next({ Recipient: { OID: 99, DisplayValue: 'New User' }, IsGroup: false } as any);
      resolve$.complete();

      expect(component.recipientList().length).toBe(0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SNAPSHOT RESTORE (return-to-pill / page-refresh)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('SNAPSHOT RESTORE', () => {
    const seedSnapshot = (overrides: Partial<MessageBoardFormSnapshot>): void => {
      const snapshot: MessageBoardFormSnapshot = {
        isCreateMode: true,
        messageOID: null,
        originalMessage: null,
        subject: 'Draft subject',
        messageText: 'Draft body',
        startDate: new Date('2099-03-01').toISOString(),
        startTime: '9:00 AM',
        endDate: new Date('2099-03-02').toISOString(),
        endTime: '10:00 AM',
        sendToAll: false,
        recipients: [],
        ...overrides,
      };
      TestBed.inject(SidebarCommentsService).setMessageBoardFormSnapshot(snapshot);
    };

    // Verifies a create-mode in-progress snapshot is re-applied over the freshly built form when the
    // panel re-initializes (snapshotMatchesCurrentMode true for create), and formDirty is restored.
    it('should restore an in-progress create-mode snapshot onto the form', () => {
      seedSnapshot({ isCreateMode: true, subject: 'Draft subject', messageText: 'Draft body', sendToAll: true });
      setInputs(true);

      expect(component.entryForm().get('subject')?.value).toBe('Draft subject');
      expect(component.entryForm().get('message')?.value).toBe('Draft body');
      expect(component.sendToAll()).toBeTrue();
      expect(component.formDirty()).toBeTrue();
    });

    // Verifies restored recipients seed the recipientList when the snapshot targets a non-sendToAll draft.
    it('should restore snapshot recipients into the recipientList', () => {
      seedSnapshot({
        isCreateMode: true,
        sendToAll: false,
        recipients: [{ Recipient: { OID: 7, DisplayValue: 'Ng, A' }, IsGroup: false } as any],
      });
      setInputs(true);

      expect(component.recipientList().length).toBe(1);
      expect(component.recipientList()[0].Recipient?.OID).toBe(7);
    });

    // Verifies an edit-mode snapshot whose messageOID matches the edited message is re-applied
    // (snapshotMatchesCurrentMode true for edit).
    it('should restore an edit-mode snapshot whose messageOID matches the edited message', () => {
      seedSnapshot({ isCreateMode: false, messageOID: 1, subject: 'Edited draft' });
      setInputs(false, mockMessageData, mockRecipients);

      expect(component.entryForm().get('subject')?.value).toBe('Edited draft');
      expect(component.formDirty()).toBeTrue();
    });

    // Verifies an edit-mode snapshot for a DIFFERENT message OID is ignored, so a stale draft never
    // bleeds onto the message actually being edited.
    it('should ignore an edit-mode snapshot whose messageOID does not match', () => {
      seedSnapshot({ isCreateMode: false, messageOID: 999, subject: 'Wrong draft' });
      setInputs(false, mockMessageData, mockRecipients);

      expect(component.entryForm().get('subject')?.value).toBe('Test Subject');
      expect(component.formDirty()).toBeFalse();
    });

    // Verifies a snapshot from the opposite mode (create snapshot while opening in edit) is ignored.
    it('should ignore a snapshot whose mode differs from the current mode', () => {
      seedSnapshot({ isCreateMode: true, subject: 'Create draft' });
      setInputs(false, mockMessageData, mockRecipients);

      expect(component.entryForm().get('subject')?.value).toBe('Test Subject');
      expect(component.formDirty()).toBeFalse();
    });

    it('should record submittedInvalid in the snapshot when a save is rejected', () => {
      setInputs(true);
      fillValidEntry();
      component.onSendToAllChange(false);
      component.recipientList.set([]);
      component.onSave();

      expect(TestBed.inject(SidebarCommentsService).getMessageBoardFormSnapshot()?.submittedInvalid).toBeTrue();
    });

    it('should leave submittedInvalid false in the snapshot while no save has been attempted', () => {
      setInputs(true);
      expect(TestBed.inject(SidebarCommentsService).getMessageBoardFormSnapshot()?.submittedInvalid).toBeFalse();
    });

    it('should restore the recipients error after returning to the pill', () => {
      seedSnapshot({ isCreateMode: true, sendToAll: false, recipients: [], submittedInvalid: true });
      setInputs(true);

      expect(component.submittedInvalid()).toBeTrue();
      expect(component.recipientList().length).toBe(0);
      expect(component.sendToAll()).toBeFalse();
    });

    it('should mark the controls touched when restoring a rejected save', () => {
      seedSnapshot({ isCreateMode: true, subject: '', submittedInvalid: true });
      setInputs(true);

      expect(component.entryForm().get('subject')?.touched).toBeTrue();
      expect(component['hasError'](component.entryForm().get('subject'), component.submittedInvalid())).toBeTrue();
    });

    it('should not surface errors on return when the save was never attempted', () => {
      seedSnapshot({ isCreateMode: true, subject: '' });
      setInputs(true);

      expect(component.submittedInvalid()).toBeFalse();
      expect(component['hasError'](component.entryForm().get('subject'), component.submittedInvalid())).toBeFalsy();
    });

    it('should ignore a rejected-save flag from a snapshot belonging to another message', () => {
      seedSnapshot({ isCreateMode: false, messageOID: 999, submittedInvalid: true });
      setInputs(false, mockMessageData, mockRecipients);

      expect(component.submittedInvalid()).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SCROLL TO FIRST INVALID
  // ─────────────────────────────────────────────────────────────────────────────
  describe('SCROLL TO FIRST INVALID', () => {
    beforeEach(() => setInputs(true));

    function stubInvalidField(wrapperClass = 'mb-3'): HTMLInputElement {
      const wrapper = document.createElement('div');
      wrapper.className = wrapperClass;
      const field = document.createElement('input');
      field.className = 'form-control form-icon-field form-icon-field-invalid';
      wrapper.appendChild(field);
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(field);
      spyOn(field, 'focus');
      spyOn(wrapper, 'scrollIntoView');
      spyOn(field, 'scrollIntoView');
      return field;
    }

    it('should focus the first invalid field without letting focus do the scrolling', () => {
      const field = stubInvalidField();
      component['focusFirstInvalidField']();
      expect(field.focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('should center the field wrapper rather than the bare input', () => {
      const field = stubInvalidField();
      component['focusFirstInvalidField']();
      expect(field.parentElement.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(field.scrollIntoView).not.toHaveBeenCalled();
    });

    it('should center the half-width column for a date or time field', () => {
      const field = stubInvalidField('date-field');
      component['focusFirstInvalidField']();
      expect(field.parentElement.scrollIntoView).toHaveBeenCalled();
    });

    it('should do nothing when no field carries the invalid class', () => {
      spyOn(component['elementRef'].nativeElement, 'querySelector').and.returnValue(null);
      expect(() => component['focusFirstInvalidField']()).not.toThrow();
    });

    it('should reveal the first invalid field when a required field blocks the save', () => {
      const reveal = spyOn<any>(component, 'revealFirstInvalid');
      component.entryForm().get('subject')?.setValue('');
      component.onSendToAllChange(true);
      component.onSave();
      expect(reveal).toHaveBeenCalled();
    });

    it('should reveal the first invalid field when recipients are missing', () => {
      const reveal = spyOn<any>(component, 'revealFirstInvalid');
      fillValidEntry();
      component.onSendToAllChange(false);
      component.recipientList.set([]);
      component.onSave();
      expect(reveal).toHaveBeenCalled();
    });

    it('should not reveal anything when the save succeeds', () => {
      const reveal = spyOn<any>(component, 'revealFirstInvalid');
      fillValidEntry();
      component.onSendToAllChange(true);
      component.onSave();
      expect(reveal).not.toHaveBeenCalled();
    });

    it('should reveal the first invalid field when a save-on-close is blocked', () => {
      const reveal = spyOn<any>(component, 'revealFirstInvalid');
      component.entryForm().get('subject')?.setValue('');
      component.onSendToAllChange(true);
      expect(component['submitEntry']()).toBeFalse();
      expect(reveal).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // helpers
  // ─────────────────────────────────────────────────────────────────────────────
  function fillValidEntry(): void {
    const form = component.entryForm();
    const today = new Date();
    const todayFormatted = `${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}/${today.getFullYear()}`;
    form.get('subject')?.setValue('Valid Subject');
    form.get('startDate')?.setValue(todayFormatted);
    form.get('startTime')?.setValue('8:00 AM');
    form.get('endDate')?.setValue(new Date('2099-12-31'));
    form.get('endTime')?.setValue('5:00 PM');
  }
});
