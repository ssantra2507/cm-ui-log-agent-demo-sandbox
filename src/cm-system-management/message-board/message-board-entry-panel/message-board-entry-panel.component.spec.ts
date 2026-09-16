import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { of } from 'rxjs';
import { MessageBoardEntryPanelComponent } from './message-board-entry-panel.component';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CoreService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';

describe('MessageBoardEntryPanelComponent', () => {
  let component: MessageBoardEntryPanelComponent;
  let fixture: ComponentFixture<MessageBoardEntryPanelComponent>;
  let mockMessageBoardService: jasmine.SpyObj<MessageBoardService>;
  let mockAuthService: any;
  let mockModalService: any;

  const mockMessageData = {
    ReferenceID: 1,
    Subject: 'Test Subject',
    Message: 'Test message body',
    StartDate: '2026-09-01',
    StartTime: '08:00',
    EndDate: '2026-12-31',
    EndTime: '17:00',
    SendToAll: false,
    From: { OID: 100, DisplayValue: 'Admin' },
  };

  const mockRecipients = [
    { Recipient: { OID: 1, DisplayValue: 'Smith, J' }, IsGroup: false },
  ];

  beforeEach(async () => {
    mockMessageBoardService = jasmine.createSpyObj('MessageBoardService', [
      'saveMessageBoardMessage',
    ]);
    mockAuthService = {
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 100 }),
      hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
    };
    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue({ content: { value: 'No' } }),
      onHidden: new EventEmitter<any>(),
    };

    mockMessageBoardService.saveMessageBoardMessage.and.returnValue(of(true));

    const mockCoreService: any = {
      userHasSecurityForPatient: jasmine.createSpy('userHasSecurityForPatient'),
      userHasSecurityForEncounter: jasmine.createSpy('userHasSecurityForEncounter'),
    };
    const mockCommonPropertiesService: any = {
      getInvalidCacheChars: jasmine.createSpy('getInvalidCacheChars').and.returnValue(''),
      getShowFavorites: jasmine.createSpy('getShowFavorites').and.returnValue(false),
      getShowReminderNotes: jasmine.createSpy('getShowReminderNotes').and.returnValue(false),
    };
    const mockEnvironmentService: any = {
      Config: { ApiUrl: '' },
    };

    await TestBed.configureTestingModule({
      imports: [MessageBoardEntryPanelComponent, ReactiveFormsModule],
      providers: [
        { provide: MessageBoardService, useValue: mockMessageBoardService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: EnvironmentService, useValue: mockEnvironmentService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MessageBoardEntryPanelComponent);
    component = fixture.componentInstance;
  });

  describe('CREATE MODE', () => {
    beforeEach(() => {
      component.isCreateMode = true;
      component.messageData = null;
      component.recipients = [];
      fixture.detectChanges();
    });

    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should initialize form with empty subject', () => {
      expect(component.entryForm.get('subject')?.value).toBe('');
    });

    it('should initialize form with empty message', () => {
      expect(component.entryForm.get('message')?.value).toBe('');
    });

    it('should set default startDate to current date', () => {
      const startDate = component.entryForm.get('startDate')?.value;
      expect(startDate).toBeTruthy();
      expect(startDate instanceof Date).toBeTrue();
    });

    it('should set default endDate to startDate + 24 hours', () => {
      const startDate = component.entryForm.get('startDate')?.value as Date;
      const endDate = component.entryForm.get('endDate')?.value as Date;
      const diff = endDate.getTime() - startDate.getTime();
      const hours = diff / (1000 * 60 * 60);
      expect(hours).toBeCloseTo(24, 0);
    });

    it('should initialize sendToAll as false', () => {
      expect(component.entryForm.get('sendToAll')?.value).toBeFalse();
    });

    it('should initialize recipientList as empty', () => {
      expect(component.recipientList).toEqual([]);
    });

    it('should not be read-only in create mode', () => {
      expect(component.isReadOnly).toBeFalse();
    });
  });

  describe('EDIT MODE', () => {
    beforeEach(() => {
      component.isCreateMode = false;
      component.messageData = mockMessageData;
      component.recipients = mockRecipients;
      fixture.detectChanges();
    });

    it('should pre-populate subject from messageData', () => {
      expect(component.entryForm.get('subject')?.value).toBe('Test Subject');
    });

    it('should pre-populate message from messageData', () => {
      expect(component.entryForm.get('message')?.value).toBe('Test message body');
    });

    it('should pre-populate sendToAll from messageData', () => {
      expect(component.entryForm.get('sendToAll')?.value).toBeFalse();
    });

    it('should pre-populate recipientList from recipients input', () => {
      expect(component.recipientList.length).toBe(1);
    });

    it('should not be read-only when user is author', () => {
      expect(component.isReadOnly).toBeFalse();
    });
  });

  describe('AUTHORIZATION (Scenarios 27-28)', () => {
    it('should set read-only when user is not author and has no MBALL', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 }); // different user
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.isCreateMode = false;
      component.messageData = mockMessageData; // From.OID = 100
      component.recipients = [];
      fixture.detectChanges();

      expect(component.isReadOnly).toBeTrue();
    });

    it('should disable form controls when read-only', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.isCreateMode = false;
      component.messageData = mockMessageData;
      component.recipients = [];
      fixture.detectChanges();

      expect(component.entryForm.disabled).toBeTrue();
    });

    it('should allow editing when user is not author but has MBALL', () => {
      mockAuthService.getUser.and.returnValue({ OID: 999 });
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component.isCreateMode = false;
      component.messageData = mockMessageData;
      component.recipients = [];
      fixture.detectChanges();

      expect(component.isReadOnly).toBeFalse();
    });
  });

  describe('VALIDATION', () => {
    beforeEach(() => {
      component.isCreateMode = true;
      component.messageData = null;
      component.recipients = [];
      fixture.detectChanges();
    });

    it('should require subject field', () => {
      component.entryForm.get('subject')?.setValue('');
      expect(component.entryForm.get('subject')?.hasError('required')).toBeTrue();
    });

    it('should require startDate', () => {
      component.entryForm.get('startDate')?.setValue(null);
      expect(component.entryForm.get('startDate')?.hasError('required')).toBeTrue();
    });

    it('should require endDate', () => {
      component.entryForm.get('endDate')?.setValue(null);
      expect(component.entryForm.get('endDate')?.hasError('required')).toBeTrue();
    });

    it('should not save when form is invalid', () => {
      component.entryForm.get('subject')?.setValue('');
      component.onSave();
      expect(component.submittedInvalid).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should not save when sendToAll is false and no recipients', () => {
      component.entryForm.get('subject')?.setValue('Valid Subject');
      component.entryForm.get('sendToAll')?.setValue(false);
      component.recipientList = [];
      component.onSave();
      expect(component.submittedInvalid).toBeTrue();
      expect(mockMessageBoardService.saveMessageBoardMessage).not.toHaveBeenCalled();
    });

    it('should allow save when sendToAll is true and no recipients', () => {
      component.entryForm.get('subject')?.setValue('Valid Subject');
      component.entryForm.get('sendToAll')?.setValue(true);
      component.recipientList = [];
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });
  });

  describe('SAVE FLOW', () => {
    beforeEach(() => {
      component.isCreateMode = true;
      component.messageData = null;
      component.recipients = [];
      fixture.detectChanges();
    });

    it('should call saveMessageBoardMessage on valid save', () => {
      component.entryForm.get('subject')?.setValue('New Message');
      component.entryForm.get('sendToAll')?.setValue(true);
      component.onSave();
      expect(mockMessageBoardService.saveMessageBoardMessage).toHaveBeenCalled();
    });

    it('should emit saved event on successful save', () => {
      spyOn(component.saved, 'emit');
      component.entryForm.get('subject')?.setValue('New Message');
      component.entryForm.get('sendToAll')?.setValue(true);
      component.onSave();
      expect(component.saved.emit).toHaveBeenCalled();
    });
  });

  describe('CANCEL FLOW (Scenarios 11-12)', () => {
    beforeEach(() => {
      component.isCreateMode = true;
      component.messageData = null;
      component.recipients = [];
      fixture.detectChanges();
    });

    it('should emit cancelled immediately when form is not dirty', () => {
      spyOn(component.cancelled, 'emit');
      component.onCancel();
      expect(component.cancelled.emit).toHaveBeenCalled();
    });

    it('should show confirmation modal when form is dirty', () => {
      component.entryForm.get('subject')?.setValue('Changed');
      component.entryForm.markAsDirty();
      component.onCancel();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  describe('RECIPIENTS', () => {
    beforeEach(() => {
      component.isCreateMode = false;
      component.messageData = mockMessageData;
      component.recipients = mockRecipients;
      fixture.detectChanges();
    });

    it('should remove recipient at index', () => {
      expect(component.recipientList.length).toBe(1);
      component.removeRecipient(0);
      expect(component.recipientList.length).toBe(0);
    });

    it('should show recipients section when sendToAll is false', () => {
      expect(component.sendToAll).toBeFalse();
    });

    it('should hide recipients section when sendToAll is true', () => {
      component.entryForm.get('sendToAll')?.setValue(true);
      expect(component.sendToAll).toBeTrue();
    });
  });
});
