import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddReminderComponent } from './addreminder.component';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router, NavigationEnd, convertToParamMap } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import {
  AuthenticationService,
  HomeService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import * as testData from '../test-data/variables';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { ReminderNote } from 'src/cm-model/public-api';

describe('AddReminderComponent', () => {
  let component: AddReminderComponent;
  let fixture: ComponentFixture<AddReminderComponent>;
  let routerEventsSubject: Subject<any>;
  let pillCloseSubject: Subject<any>;
  let onHiddenSubject: Subject<any>;

  const emptyNote: ReminderNote = {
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

  const existingNote: ReminderNote = {
    Subject: 'test test test test test test test test test test test test test test test test test test test test',
    Message: 'test message',
    CreationDateTime: '2024-01-01 10:00',
    CreationTime: '10:00',
    CreationDate: '2024-01-01',
    OID: 5,
    Select: false,
    UserOID: 1,
    OpenItemIndex: 1,
  };

  const mockAuthService = {
    getUser: jasmine.createSpy('getUser').and.returnValue(testData.midasUser),
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
  };

  const mockPatientService = {
    clearPatient: jasmine.createSpy('clearPatient'),
  };

  const mockReminderNoteService = {
    emptyNote: jasmine.createSpy('emptyNote').and.returnValue({ ...emptyNote }),
    getReminderNote: jasmine.createSpy('getReminderNote').and.returnValue({ ...existingNote }),
    nextNewNote: jasmine.createSpy('nextNewNote').and.returnValue('N1'),
    removeReminderNote: jasmine.createSpy('removeReminderNote'),
    saveReminderNote: jasmine.createSpy('saveReminderNote'),
    isChangePassVar: false,
  };

  const mockHomeService = {
    deleteReminderNote: jasmine.createSpy('deleteReminderNote').and.returnValue(of(true)),
  };

  let mockOpenItemsService: any;
  let mockModalService: any;
  let mockRouter: any;
  let mockRoute: any;

  beforeEach(async () => {
    routerEventsSubject = new Subject();
    pillCloseSubject = new Subject();
    onHiddenSubject = new Subject();

    mockOpenItemsService = {
      getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
      pillCloseEvent: pillCloseSubject.asObservable(),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      pendingCancelPillIndex: null,
      getItem: jasmine.createSpy('getItem').and.returnValue(null),
      removeItem: jasmine.createSpy('removeItem'),
      updateItem: jasmine.createSpy('updateItem'),
      getActiveItemRoute: jasmine.createSpy('getActiveItemRoute').and.returnValue('/home'),
      getLastAccessedRoute: jasmine.createSpy('getLastAccessedRoute').and.returnValue('/home'),
      initializeItemList: jasmine.createSpy('initializeItemList'),
    };

    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Save' },
      }),
      onHidden: onHiddenSubject.asObservable(),
    };

    mockRouter = {
      navigate: jasmine.createSpy('navigate'),
      events: routerEventsSubject.asObservable(),
    };

    mockRoute = {
      snapshot: {
        paramMap: convertToParamMap({ action: 'E', NoteIndex: '1' }),
      },
    };

    await TestBed.configureTestingModule({
      declarations: [AddReminderComponent],
      imports: [FormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: HomeService, useValue: mockHomeService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: RemindernoteService, useValue: mockReminderNoteService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AddReminderComponent);
    component = fixture.componentInstance;

    // Reset spies before each test
    mockAuthService.getUser.calls.reset();
    mockAuthService.isUserLoggedIn.calls.reset();
    mockPatientService.clearPatient.calls.reset();
    mockReminderNoteService.emptyNote.calls.reset();
    mockReminderNoteService.getReminderNote.calls.reset();
    mockReminderNoteService.getReminderNote.and.returnValue({ ...existingNote });
    mockReminderNoteService.nextNewNote.calls.reset();
    mockReminderNoteService.removeReminderNote.calls.reset();
    mockReminderNoteService.saveReminderNote.calls.reset();
    mockReminderNoteService.isChangePassVar = false;
    mockHomeService.deleteReminderNote.calls.reset();
    mockHomeService.deleteReminderNote.and.returnValue(of(true));
    mockOpenItemsService.getOrInitializePill.calls.reset();
    mockOpenItemsService.getOrInitializePill.and.returnValue(false);
    mockOpenItemsService.setItemIsDirty.calls.reset();
    mockOpenItemsService.pendingCancelPillIndex = null;
    mockModalService.show.calls.reset();
    mockRouter.navigate.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.pageCleanup).toBeFalse();
      expect(component.functionCode).toBe('RN');
    });

    it('should have reFetchReminders as an EventEmitter', () => {
      expect(component.reFetchReminders).toBeTruthy();
    });
  });

  describe('pagehideHandler', () => {
    it('should call saveDataToSessionStorage', () => {
      const spy = spyOn(component, 'saveDataToSessionStorage');
      component.pagehideHandler();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('ngDoCheck', () => {
    it('should set isDirty to true when subject differs from initial', () => {
      component.note = { ...testData.note };
      component['footerItemIndex'] = 1;
      component.initialSubject = 'original';
      component.localSubject = 'changed';
      component.initialMessage = 'msg';
      component.localMessage = 'msg';

      component.ngDoCheck();

      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });

    it('should set isDirty to true when message differs from initial', () => {
      component.note = { ...testData.note };
      component['footerItemIndex'] = 1;
      component.initialSubject = 'same';
      component.localSubject = 'same';
      component.initialMessage = 'original';
      component.localMessage = 'changed';

      component.ngDoCheck();

      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });

    it('should set isDirty to false when nothing changed', () => {
      component.note = { ...testData.note };
      component['footerItemIndex'] = 1;
      component.initialSubject = 'same';
      component.localSubject = 'same';
      component.initialMessage = 'same';
      component.localMessage = 'same';

      component.ngDoCheck();

      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(1, false);
    });

    it('should not call setItemIsDirty when note is null', () => {
      component.note = null;
      component.ngDoCheck();
      expect(mockOpenItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });
  });

  describe('ngOnInit', () => {
    it('should get the user and clear patient', () => {
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();

      expect(mockAuthService.getUser).toHaveBeenCalled();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(component.midasUser).toEqual(testData.midasUser);
    });

    it('should initialize default values', () => {
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();

      expect(component.enableSaveButton).toBeFalse();
      expect(component.showSubjectLengthError).toBeFalse();
      expect(component.canClose).toBeTrue();
      expect(component.initialSubject).toBe('');
      expect(component.initialMessage).toBe('');
      expect(component.localSubject).toBe('');
      expect(component.localMessage).toBe('');
      expect(component.noteOID).toBe(0);
      expect(component.noteCreationDateTime).toBe('');
    });

    it('should call initializePageTracking with route params', () => {
      const spy = spyOn(component, 'initializePageTracking');
      component.ngOnInit();
      expect(spy).toHaveBeenCalledWith({ Action: 'E', NoteIndex: '1' });
    });

    it('should call setNoteProps when note exists after initializePageTracking', () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => {
        component.note = { ...testData.note };
      });
      const setNotePropsSpy = spyOn(component, 'setNoteProps');
      component.ngOnInit();
      expect(setNotePropsSpy).toHaveBeenCalledWith(component.note);
    });

    it('should NOT call setNoteProps when note is null', () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => {
        component.note = null;
      });
      const setNotePropsSpy = spyOn(component, 'setNoteProps');
      component.ngOnInit();
      expect(setNotePropsSpy).not.toHaveBeenCalled();
    });

    it('should subscribe to router NavigationEnd events', () => {
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();

      // Emit a NavigationEnd event
      const setNotePropsSpy = spyOn(component, 'setNoteProps');
      component.note = { ...testData.note };
      routerEventsSubject.next(new NavigationEnd(1, '/test', '/test'));

      expect(component['initializePageTracking']).toHaveBeenCalledTimes(2);
      expect(setNotePropsSpy).toHaveBeenCalled();
    });

    it('should not call setNoteProps on NavigationEnd when note is null', () => {
      spyOn(component, 'initializePageTracking').and.callFake(() => {
        component.note = null;
      });
      component.ngOnInit();

      const setNotePropsSpy = spyOn(component, 'setNoteProps');
      routerEventsSubject.next(new NavigationEnd(1, '/test', '/test'));
      expect(setNotePropsSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call cancelButton when pendingCancelPillIndex matches footerItemIndex', () => {
      component['footerItemIndex'] = 1;
      mockOpenItemsService.pendingCancelPillIndex = 1;
      const cancelSpy = spyOn(component, 'cancelButton');
      component.ngAfterViewInit();
      expect(cancelSpy).toHaveBeenCalled();
      expect(mockOpenItemsService.pendingCancelPillIndex).toBeNull();
    });

    it('should NOT call cancelButton when pendingCancelPillIndex does not match footerItemIndex', () => {
      component['footerItemIndex'] = 1;
      mockOpenItemsService.pendingCancelPillIndex = 2;
      const cancelSpy = spyOn(component, 'cancelButton');
      component.ngAfterViewInit();
      expect(cancelSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy', () => {
    it('should save to session storage when not pageCleanup and user is logged in', () => {
      component.pageCleanup = false;
      mockAuthService.isUserLoggedIn.and.returnValue(true);
      const saveSpy = spyOn(component, 'saveDataToSessionStorage');

      component.ngOnDestroy();

      expect(saveSpy).toHaveBeenCalled();
    });

    it('should NOT save to session storage when pageCleanup is true', () => {
      component.pageCleanup = true;
      const saveSpy = spyOn(component, 'saveDataToSessionStorage');

      component.ngOnDestroy();

      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should NOT save to session storage when user is not logged in', () => {
      component.pageCleanup = false;
      mockAuthService.isUserLoggedIn.and.returnValue(false);
      const saveSpy = spyOn(component, 'saveDataToSessionStorage');

      component.ngOnDestroy();

      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  describe('setNoteProps', () => {
    it('should set noteOID and noteCreationDateTime from note', () => {
      const note: ReminderNote = {
        ...emptyNote,
        OID: 42,
        CreationDate: '2024-03-15',
        CreationTime: '14:30',
      };
      component.setNoteProps(note);

      expect(component.noteOID).toBe(42);
      expect(component.noteCreationDateTime).toBe('2024-03-15 14:30');
    });
  });

  describe('HideErrorMessageForSubject', () => {
    it('should return true (hide) when showSubjectLengthError is false and subject < 80', () => {
      component.showSubjectLengthError = false;
      component.localSubject = 'short subject';

      const result = component.HideErrorMessageForSubject();

      expect(result).toBeTrue();
      expect(component.showSubjectLengthError).toBeFalse();
    });

    it('should return true (hide) when showSubjectLengthError is true but subject < 80', () => {
      component.showSubjectLengthError = true;
      component.localSubject = 'short subject';

      const result = component.HideErrorMessageForSubject();

      expect(result).toBeTrue();
      expect(component.showSubjectLengthError).toBeFalse();
    });

    it('should return false (show error) when showSubjectLengthError is true and subject >= 80', () => {
      component.showSubjectLengthError = true;
      component.localSubject = 'a'.repeat(80);

      const result = component.HideErrorMessageForSubject();

      expect(result).toBeFalse();
      expect(component.showSubjectLengthError).toBeTrue();
    });

    it('should return true (hide) when showSubjectLengthError is false and subject is exactly 80', () => {
      component.showSubjectLengthError = false;
      component.localSubject = 'a'.repeat(80);

      const result = component.HideErrorMessageForSubject();

      expect(result).toBeTrue();
      expect(component.showSubjectLengthError).toBeFalse();
    });
  });

  describe('SaveButtonDisabled', () => {
    it('should return true when localSubject is empty and enableSaveButton is false', () => {
      component.localSubject = '';
      component.enableSaveButton = false;
      expect(component.SaveButtonDisabled()).toBeTrue();
    });

    it('should return false when localSubject has text', () => {
      component.localSubject = 'abc';
      component.enableSaveButton = false;
      expect(component.SaveButtonDisabled()).toBeFalse();
    });

    it('should return false when enableSaveButton is already true (even if subject empty)', () => {
      component.localSubject = '';
      component.enableSaveButton = true;
      expect(component.SaveButtonDisabled()).toBeFalse();
    });

    it('should set enableSaveButton to true once subject has text', () => {
      component.localSubject = 'text';
      component.enableSaveButton = false;
      component.SaveButtonDisabled();
      expect(component.enableSaveButton).toBeTrue();
    });
  });

  describe('CheckSubjectLength', () => {
    it('should not show error when subject is <= 80 chars', () => {
      component.localSubject = 'abc';
      component.CheckSubjectLength();
      expect(component.showSubjectLengthError).toBeFalse();
    });

    it('should show error and truncate when subject > 80 chars', () => {
      const twenty = '_123456789_123456789';
      component.localSubject = twenty + twenty + twenty + twenty + twenty; // 100 chars
      component.CheckSubjectLength();
      expect(component.showSubjectLengthError).toBeTrue();
      expect(component.localSubject.length).toBe(80);
      expect(component.localSubject).toBe(twenty + twenty + twenty + twenty);
    });

    it('should reset showSubjectLengthError to false before checking', () => {
      component.showSubjectLengthError = true;
      component.localSubject = 'short';
      component.CheckSubjectLength();
      expect(component.showSubjectLengthError).toBeFalse();
    });
  });

  describe('saveButton', () => {
    beforeEach(() => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
    });

    it('should save and go back when note, user, and subject exist', () => {
      component.note = { ...testData.note };
      component.midasUser = testData.midasUser;
      component.localSubject = 'My Subject';
      component.localMessage = 'My Message';

      component.saveButton();

      expect(mockReminderNoteService.saveReminderNote).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should open error message when subject is empty', () => {
      component.note = { ...testData.note };
      component.midasUser = testData.midasUser;
      component.localSubject = '';
      const openMessageSpy = spyOn(component, 'openMessage');

      component.saveButton();

      expect(openMessageSpy).toHaveBeenCalledWith(
        'Cannot save Reminder Note',
        jasmine.stringContaining('Subject not specified'),
        MessageIcon.error,
        jasmine.any(Array)
      );
      expect(mockReminderNoteService.saveReminderNote).not.toHaveBeenCalled();
    });

    it('should not build newNote when note is null', () => {
      component.note = null;
      component.midasUser = testData.midasUser;
      component.localSubject = 'subject';

      component.saveButton();

      // tError is empty, so it goes to else branch and calls goback
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should not build newNote when midasUser is null', () => {
      component.note = { ...testData.note };
      component.midasUser = null;
      component.localSubject = 'subject';

      component.saveButton();

      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should refresh midasUser before saving', () => {
      component.note = { ...testData.note };
      component.midasUser = testData.midasUser;
      component.localSubject = 'subject';
      mockAuthService.getUser.calls.reset();

      component.saveButton();

      expect(mockAuthService.getUser).toHaveBeenCalled();
    });
  });

  describe('DeleteReminderButton', () => {
    it('should open confirmation message when note exists', () => {
      component.note = { ...testData.note };
      const openMessageSpy = spyOn(component, 'openMessage');

      component.DeleteReminderButton();

      expect(openMessageSpy).toHaveBeenCalledWith(
        'Confirm Delete',
        jasmine.stringContaining(testData.note.Subject),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should NOT open message when note is null', () => {
      component.note = null;
      const openMessageSpy = spyOn(component, 'openMessage');

      component.DeleteReminderButton();

      expect(openMessageSpy).not.toHaveBeenCalled();
    });
  });

  describe('cancelRemote', () => {
    it('should call cancelButton', () => {
      const spy = spyOn(component, 'cancelButton');
      component.cancelRemote();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('cancelButton', () => {
    beforeEach(() => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
    });

    it('should go back when no changes were made', () => {
      component.localSubject = 'same';
      component.initialSubject = 'same';
      component.localMessage = 'same';
      component.initialMessage = 'same';

      component.cancelButton();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should go back when isChangePassVar is true even with unsaved changes', () => {
      component.localSubject = 'changed';
      component.initialSubject = 'original';
      component.localMessage = 'changed';
      component.initialMessage = 'original';
      mockReminderNoteService.isChangePassVar = true;

      component.cancelButton();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should open unsaved changes message when changes exist and isChangePassVar is false', () => {
      component.localSubject = 'changed';
      component.initialSubject = 'original';
      component.localMessage = 'same';
      component.initialMessage = 'same';
      mockReminderNoteService.isChangePassVar = false;
      const openMessageSpy = spyOn(component, 'openMessage');

      component.cancelButton();

      expect(openMessageSpy).toHaveBeenCalledWith(
        'Unsaved Changes',
        'Do you want to save your changes before closing this page?',
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should set canClose to false initially', () => {
      component.localSubject = 'changed';
      component.initialSubject = 'original';
      mockReminderNoteService.isChangePassVar = false;
      spyOn(component, 'openMessage');

      component.cancelButton();

      expect(component.canClose).toBeFalse();
    });

    it('should open message when only message differs', () => {
      component.localSubject = 'same';
      component.initialSubject = 'same';
      component.localMessage = 'changed';
      component.initialMessage = 'original';
      mockReminderNoteService.isChangePassVar = false;
      const openMessageSpy = spyOn(component, 'openMessage');

      component.cancelButton();

      expect(openMessageSpy).toHaveBeenCalled();
    });
  });

  describe('goback', () => {
    it('should purge self and navigate to return route', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/dashboard');

      component.goback();

      expect(component.purgeSelf).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  describe('openMessage', () => {
    it('should show modal with correct options', () => {
      const buttons = [
        { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ];

      component.openMessage('Title', 'Message', MessageIcon.info, buttons);

      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.messageRef).toBeTruthy();
    });

    it('should handle formsaved action in onHidden callback', () => {
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: true, value: 'Save' },
      });
      const handleSpy = spyOn(component, 'handleMessageAction');
      component.note = { ...testData.note };

      component.openMessage('Title', 'Msg', MessageIcon.info, []);
      onHiddenSubject.next({});

      expect(handleSpy).toHaveBeenCalledWith('Save', testData.note.OID);
    });

    it('should not call handleMessageAction when formclosed is false', () => {
      mockModalService.show.and.returnValue({
        content: { formclosed: false, formsaved: false, value: '' },
      });
      const handleSpy = spyOn(component, 'handleMessageAction');
      component.note = { ...testData.note };

      component.openMessage('Title', 'Msg', MessageIcon.info, []);
      onHiddenSubject.next({});

      expect(handleSpy).not.toHaveBeenCalled();
    });

    it('should not call handleMessageAction when formsaved is false', () => {
      mockModalService.show.and.returnValue({
        content: { formclosed: true, formsaved: false, value: '' },
      });
      const handleSpy = spyOn(component, 'handleMessageAction');
      component.note = { ...testData.note };

      component.openMessage('Title', 'Msg', MessageIcon.info, []);
      onHiddenSubject.next({});

      expect(handleSpy).not.toHaveBeenCalled();
    });
  });

  describe('handleMessageAction', () => {
    beforeEach(() => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
    });

    it('should call saveButton when value is "Save"', () => {
      component.note = { ...testData.note };
      component.midasUser = testData.midasUser;
      component.localSubject = 'subject';
      const saveSpy = spyOn(component, 'saveButton').and.callThrough();

      component.handleMessageAction('Save', 1);

      expect(saveSpy).toHaveBeenCalled();
    });

    it('should call goback when value is "Discard"', () => {
      component.handleMessageAction('Discard', 1);

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should delete note and goback when value is "Delete" and response is truthy', () => {
      component.handleMessageAction('Delete', 5);

      expect(mockHomeService.deleteReminderNote).toHaveBeenCalledWith(5);
      expect(mockReminderNoteService.removeReminderNote).toHaveBeenCalledWith(5);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should not goback when delete response is falsy', () => {
      mockHomeService.deleteReminderNote.and.returnValue(of(false));

      component.handleMessageAction('Delete', 5);

      expect(mockHomeService.deleteReminderNote).toHaveBeenCalledWith(5);
      expect(mockReminderNoteService.removeReminderNote).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should log error when delete fails', () => {
      mockHomeService.deleteReminderNote.and.returnValue(throwError('error'));
      const consoleSpy = spyOn(console, 'log');

      component.handleMessageAction('Delete', 5);

      expect(consoleSpy).toHaveBeenCalledWith('error');
    });

    it('should do nothing for unknown action value', () => {
      const saveSpy = spyOn(component, 'saveButton');

      component.handleMessageAction('Unknown', 1);

      expect(saveSpy).not.toHaveBeenCalled();
      expect(mockHomeService.deleteReminderNote).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('saveReminderNote', () => {
    it('should call reminderNoteService.saveReminderNote with note and self', () => {
      const note = { ...emptyNote };
      component.saveReminderNote(note);
      expect(mockReminderNoteService.saveReminderNote).toHaveBeenCalledWith(note, component);
    });
  });

  describe('initializePageTracking', () => {
    beforeEach(() => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'saveDataToSessionStorage');
    });

    it('should save data first when note already exists', () => {
      component.note = { ...testData.note };
      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });
      expect(component.saveDataToSessionStorage).toHaveBeenCalled();
    });

    it('should not save data when note is null', () => {
      component.note = null;
      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });
      expect(component.saveDataToSessionStorage).not.toHaveBeenCalled();
    });

    it('should create empty note when NoteIndex < 0 (Add mode)', () => {
      component.note = null;
      component.initializePageTracking({ Action: 'A', NoteIndex: '-1' });

      expect(mockReminderNoteService.emptyNote).toHaveBeenCalled();
      expect(component.title).toBe('Add Reminder Note');
      expect(mockReminderNoteService.nextNewNote).toHaveBeenCalled();
    });

    it('should get existing note when NoteIndex >= 0 (Edit mode)', () => {
      component.note = null;
      component.initializePageTracking({ Action: 'E', NoteIndex: '2' });

      expect(mockReminderNoteService.getReminderNote).toHaveBeenCalledWith('2');
      expect(component.title).toBe('Edit Reminder Note');
    });

    it('should set unique to note OID string when editing existing note', () => {
      component.note = null;
      mockReminderNoteService.getReminderNote.and.returnValue({ ...existingNote, OID: 42 });

      component.initializePageTracking({ Action: 'E', NoteIndex: '2' });

      expect(component.unique).toBe('42');
    });

    it('should handle null note from getReminderNote', () => {
      component.note = null;
      mockReminderNoteService.getReminderNote.and.returnValue(null);

      component.initializePageTracking({ Action: 'E', NoteIndex: '2' });

      expect(component.unique).toBe('');
    });

    it('should not set note when NoteIndex is falsy', () => {
      component.note = null;
      component.initializePageTracking({ Action: 'E', NoteIndex: null });

      expect(mockReminderNoteService.emptyNote).not.toHaveBeenCalled();
      expect(mockReminderNoteService.getReminderNote).not.toHaveBeenCalled();
    });

    it('should restore data from storage when fromStorage is true and storedData exists', () => {
      const storedData = {
        Note: { ...testData.note },
        Title: 'Stored Title',
        InitialSubject: 'stored initial subject',
        InitialMessage: 'stored initial message',
        LocalMessage: 'stored local message',
        LocalSubject: 'stored local subject',
        Unique: 'U1',
      };
      (component as any).getOrInitializePill.and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData);
      component.note = null;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.note).toEqual(storedData.Note);
      expect(component.title).toBe('Stored Title');
      expect(component.initialSubject).toBe('stored initial subject');
      expect(component.initialMessage).toBe('stored initial message');
      expect(component.localMessage).toBe('stored local message');
      expect(component.localSubject).toBe('stored local subject');
      expect(component.unique).toBe('U1');
    });

    it('should set props from note when fromStorage is true but storedData is null', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(null);
      component.note = null;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      // note was set by getReminderNote
      expect(component.initialMessage).toBe(existingNote.Message);
      expect(component.localSubject).toBe(existingNote.Subject);
    });

    it('should set props from note when fromStorage is false and note exists', () => {
      (component as any).getOrInitializePill.and.returnValue(false);
      component.note = null;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.initialMessage).toBe(existingNote.Message);
      expect(component.initialSubject).toBe(existingNote.Subject);
      expect(component.localMessage).toBe(existingNote.Message);
      expect(component.localSubject).toBe(existingNote.Subject);
    });

    it('should not set subject/message when fromStorage is false and note is null', () => {
      (component as any).getOrInitializePill.and.returnValue(false);
      mockReminderNoteService.getReminderNote.and.returnValue(null);
      component.note = null;
      component.initialSubject = '';
      component.localSubject = '';

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.initialSubject).toBe('');
      expect(component.localSubject).toBe('');
    });

    it('should set description to "New Reminder Note" when note subject is empty', () => {
      mockReminderNoteService.emptyNote.and.returnValue({ ...emptyNote, Subject: '' });
      component.note = null;

      component.initializePageTracking({ Action: 'A', NoteIndex: '-1' });

      expect(component.updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: 'New Reminder Note' })
      );
    });

    it('should truncate description to 30 chars + "..." when subject > 35 chars', () => {
      const longSubject = 'a'.repeat(40);
      mockReminderNoteService.getReminderNote.and.returnValue({ ...existingNote, Subject: longSubject });
      component.note = null;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: 'a'.repeat(30) + '...' })
      );
    });

    it('should use full subject as description when subject <= 35 chars', () => {
      const shortSubject = 'Short Note';
      mockReminderNoteService.getReminderNote.and.returnValue({ ...existingNote, Subject: shortSubject });
      component.note = null;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: shortSubject })
      );
    });

    it('should update footer with componentKey using functionCode and unique', () => {
      component.note = null;
      mockReminderNoteService.getReminderNote.and.returnValue({ ...existingNote, OID: 99 });

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      expect(component.updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ componentKey: 'RN|99' })
      );
    });

    it('should subscribe to pillCloseEvent and call cancelButton on matching id', () => {
      const cancelSpy = spyOn(component, 'cancelButton');
      component.note = null;
      component['footerItemIndex'] = 3;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      pillCloseSubject.next({ id: 3 });

      expect(cancelSpy).toHaveBeenCalled();
    });

    it('should NOT call cancelButton when pillCloseEvent id does not match', () => {
      const cancelSpy = spyOn(component, 'cancelButton');
      component.note = null;
      component['footerItemIndex'] = 3;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });

      pillCloseSubject.next({ id: 999 });

      expect(cancelSpy).not.toHaveBeenCalled();
    });

    it('should NOT call cancelButton when pillCloseEvent is null', () => {
      const cancelSpy = spyOn(component, 'cancelButton');
      component.note = null;
      component['footerItemIndex'] = 3;

      component.initializePageTracking({ Action: 'E', NoteIndex: '1' });
      cancelSpy.calls.reset();

      pillCloseSubject.next(null);

      expect(cancelSpy).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    it('should return correct storage entity', () => {
      component.note = { ...testData.note };
      component.title = 'My Title';
      component.initialSubject = 'init sub';
      component.initialMessage = 'init msg';
      component.localMessage = 'local msg';
      component.localSubject = 'local sub';
      component.unique = 'U5';

      const result = component['getDataToStore']();

      expect(result).toEqual(jasmine.objectContaining({
        Note: component.note,
        Title: 'My Title',
        InitialSubject: 'init sub',
        InitialMessage: 'init msg',
        LocalMessage: 'local msg',
        LocalSubject: 'local sub',
        Unique: 'U5',
        isDirty: true,
      }));
    });

    it('should set isDirty to false when subject and message match initial', () => {
      component.note = { ...testData.note };
      component.title = 'Title';
      component.initialSubject = 'same';
      component.initialMessage = 'same';
      component.localSubject = 'same';
      component.localMessage = 'same';
      component.unique = 'U1';

      const result = component['getDataToStore']();

      expect(result.isDirty).toBeFalse();
    });

    it('should set isDirty to true when only message differs', () => {
      component.note = { ...testData.note };
      component.title = 'Title';
      component.initialSubject = 'same';
      component.initialMessage = 'original';
      component.localSubject = 'same';
      component.localMessage = 'changed';
      component.unique = 'U1';

      const result = component['getDataToStore']();

      expect(result.isDirty).toBeTrue();
    });
  });
});
