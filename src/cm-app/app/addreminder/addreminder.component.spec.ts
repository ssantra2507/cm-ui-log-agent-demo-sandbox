import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { AddReminderComponent } from './addreminder.component';
import { FormsModule } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import * as testData from '../test-data/variables';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { AuthenticationService, HomeService, OpenitemsService } from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Directive } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
/*
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
*/
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

class MockRemindernoteService extends RemindernoteService {
  emptyNote() {
    return {
      Subject: '',
      Message: '',
      CreationDateTime: '',
      CreationTime: '',
      CreationDate: '',
      NoteOID: 0,
      OID: 0,
      Select: false,
      UserOID: 0,
      OpenItemIndex: -1,
    };
  }

  getReminderNote() {
    return {
      Subject: 'test test test test test test test test test test test test test test test test test test test test',
      Message: '',
      CreationDateTime: '',
      CreationTime: '',
      CreationDate: '',
      NoteOID: 0,
      OID: 0,
      Select: false,
      UserOID: 0,
      OpenItemIndex: -1,
    };
  }

  removeReminderNote(OID: number) {
    return {};
  }
}

class MockHomeService extends HomeService {
  deleteReminderNote(OID: number) {
    return of(true);
  }
}

/*describe('AddReminderComponent', () => {
  let modalService: BsModalService;
  let homeService: HomeService;
  let reminderNoteService: RemindernoteService;
  let openItemsService: OpenitemsService;
  let component: AddReminderComponent;
  let fixture: ComponentFixture<AddReminderComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [AddReminderComponent],
      imports: [
        FormsModule,
        CmCoreModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: RemindernoteService,
          useClass: MockRemindernoteService,
        },
        {
          provide: HomeService,
          useClass: MockHomeService,
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ OpenItemsIndex: 1, NoteIndex: 1 }),
            },
          },
        },
        ApiHomeService,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(AddReminderComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    homeService = TestBed.inject(HomeService);
    reminderNoteService = TestBed.inject(RemindernoteService);
    openItemsService = TestBed.inject(OpenitemsService);

    openItemsService.initializeItemList();

    fixture.detectChanges();
  });

  it('Check Subject Length', () => {
    component.showSubjectLengthError = true;
    component.localSubject = 'abc';
    component.CheckSubjectLength();
    expect(component.showSubjectLengthError).toBeFalsy();
    const twenty = '_123456789_123456789';
    component.localSubject = twenty + twenty + twenty + twenty + twenty;
    component.CheckSubjectLength();
    expect(component.showSubjectLengthError).toBeTruthy();
    expect(component.localSubject).toEqual(twenty + twenty + twenty + twenty);
  });

  it('Save should not be enabled', () => {
    component.localSubject = '';
    component.enableSaveButton = false;
    expect(component.SaveButtonDisabled()).toBeTruthy();
  });

  it('Save should be enabled 1', () => {
    component.localSubject = 'abc';
    component.enableSaveButton = false;
    expect(!component.SaveButtonDisabled()).toBeTruthy();
  });

  it('Save should be enabled 2', () => {
    component.localSubject = '';
    component.enableSaveButton = true;
    expect(!component.SaveButtonDisabled()).toBeTruthy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`unloadHandler`, () => {
    it(`should store data`, () => {
      // Arrange
      const storeDataSpy = spyOn(component, 'saveDataToSessionStorage').and.callThrough();

      // Act
      component.pagehideHandler();

      // Assert
      expect(storeDataSpy).toHaveBeenCalled();
    });
  });

  describe(`ngOnInit`, () => {
    it(`should call setNoteProps()`, () => {
      // Arrange
      component.note = testData.note;
      const initializePageTrackingSpy = spyOn(component, 'initializePageTracking').and.callThrough();

      // Act
      component.ngOnInit();

      // Assert
      expect(initializePageTrackingSpy).toHaveBeenCalled();
    });
  });

  describe(`setNoteProps`, () => {
    it(`should set note properties`, () => {
      // Arrange
      const note = testData.note;
      component.initialMessage = note.Message;
      component.initialSubject = note.Subject;
      component.localMessage = note.Message;
      component.localSubject = note.Subject;
      component.noteOID = note.OID;
      component.noteCreationDateTime = note.CreationDateTime;

      // Act
      component.setNoteProps(note);

      // Assert
      expect(component.initialMessage).toEqual(note.Message);
    });
  });

  describe(`saveButton`, () => {
    it(`should save`, () => {
      // Arrange
      component.note = testData.note;
      component.midasUser = testData.midasUser;
      component.localSubject = 'test';
      const gobackSpy = spyOn(component, 'goback').and.callThrough();

      // Act
      component.saveButton();

      // Assert
      expect(gobackSpy).toHaveBeenCalled();
    });

    it(`should handle error`, () => {
      // Arrange
      component.note = testData.note;
      component.midasUser = testData.midasUser;
      component.localSubject = '';
      const gobackSpy = spyOn(component, 'goback').and.callThrough();
      const openMessageSpy = spyOn(component, 'openMessage').and.callThrough();

      // Act
      component.saveButton();

      // Assert
      expect(openMessageSpy).toHaveBeenCalled();
    });
  });

  describe(`DeleteReminderButton`, () => {
    it(`should delete the Reminder Note currently shown in an edit window`, () => {
      // Arrange
      component.note = testData.note;
      const openMessageSpy = spyOn(component, 'openMessage').and.callThrough();

      // Act
      component.DeleteReminderButton();

      // Assert
      expect(openMessageSpy).toHaveBeenCalled();
    });
  });

  describe(`openMessage`, () => {
    it(`should open message`, () => {
      // Arrange
      // Act
      component.openMessage('test', 'test', MessageIcon.info, [
        { text: 'test', value: 'test', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]);
      // Assert
      expect(component.messageRef).toBeTruthy();
    });
  });

  describe(`initializePageTracking`, () => {
    it(`should initialize page tracking`, () => {
      // Arrange
      const updateMyFooterSpy = spyOn(component, 'updateMyFooter').and.callThrough();

      // Act
      component.initializePageTracking({ OpenItemsIndex: 1, NoteIndex: -1 });

      // Assert
      expect(updateMyFooterSpy).toHaveBeenCalled();
    });
  });

  describe(`handleMessageAction`, () => {
    it(`should handle save`, () => {
      // Arrange
      const saveButtonSpy = spyOn(component, 'saveButton').and.callThrough();

      // Act
      component.handleMessageAction('Save', 1);

      // Assert
      expect(saveButtonSpy).toHaveBeenCalled();
    });

    it(`should handle discard`, () => {
      // Arrange
      const gobackSpy = spyOn(component, 'goback').and.callThrough();

      // Act
      component.handleMessageAction('Discard', 1);

      // Assert
      expect(gobackSpy).toHaveBeenCalled();
    });

    it(`should handle delete`, () => {
      // Arrange
      const gobackSpy = spyOn(component, 'goback').and.callThrough();
      const removeReminderNoteSpy = spyOn(reminderNoteService, 'removeReminderNote').and.callThrough();

      // Act
      component.handleMessageAction('Delete', 1);

      // Assert
      expect(removeReminderNoteSpy).toHaveBeenCalled();
      expect(gobackSpy).toHaveBeenCalled();
    });

    it(`should handle error`, () => {
      // Arrange
      spyOn(homeService, 'deleteReminderNote').and.returnValue(throwError('error'));
      const consoleLogSpy = spyOn(console, 'log').and.callThrough();

      // Act
      component.handleMessageAction('Delete', 1);

      // Assert
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe(`cancelRemote`, () => {
    it(`should call cancelButton()`, () => {
      // Arrange
      const cancelButtonSpy = spyOn(component, 'cancelButton').and.callThrough();

      // Act
      component.cancelRemote();

      // Assert
      expect(cancelButtonSpy).toHaveBeenCalled();
    });
  });

  describe(`cancelButton`, () => {
    it(`should check if there are unsaved changes and show message`, () => {
      // Arrange
      component.localSubject = 'test';
      component.initialSubject = 'test2';
      component.localMessage = 'test';
      component.initialMessage = 'test2';
      const openMessageSpy = spyOn(component, 'openMessage').and.callThrough();

      // Act
      component.cancelButton();

      // Assert
      expect(openMessageSpy).toHaveBeenCalled();
    });
  });
});
*/