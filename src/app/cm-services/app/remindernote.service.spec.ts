import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, EventEmitter, Directive } from '@angular/core';
import { async, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { AuthenticationService, HomeService, OpenitemsService } from 'src/app/cm-services/public-api';
import { of, throwError } from 'rxjs';
import * as testData from 'src/app/cm-app/test-data/variables';
import { RemindernoteService } from './remindernote.service';
import { MessageComponent, MessageIcon } from 'src/app/cm-core/modal/message/message.component';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
} from 'projects/cm-midas-api';
import { ReminderNote } from 'src/app/cm-model/public-api';

const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

class TestingComponent {}

/*describe('RemindernoteService', () => {
  let modalService: BsModalService;
  let service: RemindernoteService;
  let homeService: HomeService;
  let openItemsService: OpenitemsService;
  let router: Router;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MessageComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
        ]),
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiHomeService,
        ApiCoreService,
        ApiAuthService,
      ],
    })
     // .overrideModule(BrowserDynamicTestingModule, { set: { entryComponents: [MessageComponent] } })
      .compileComponents();
  });

  beforeEach(() => {
    service = TestBed.inject(RemindernoteService);
    modalService = TestBed.inject(BsModalService);
    homeService = TestBed.inject(HomeService);
    openItemsService = TestBed.inject(OpenitemsService);
    router = TestBed.inject(Router);
  });

  it('should be created', () => {
    const service: RemindernoteService = TestBed.inject(RemindernoteService);
    expect(service).toBeTruthy();
  });

  describe(`NextNewNote`, () => {
    it(`should provide a unique identifier for Newly Added Reminder Notes`, () => {
      // Arrange
      service.Unique = 1;

      // Act
      const id1 = service.nextNewNote();
      const id2 = service.nextNewNote();

      // Assert
      expect(service.Unique).not.toEqual(1);
      expect(id1).not.toEqual(id2);
    });
  });

  describe(`getReminderNote`, () => {
    it(`should get Reminder Note`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };

      // Assert
      expect(service.getReminderNote(0)).toEqual(service.reminderNotes.Notes[0] as ReminderNote);
    });
  });

  describe(`SetSubject`, () => {
    it(`should Set Subject`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };

      // Act
      service.setSubject(1, 'test2');

      // Assert
      expect(service.reminderNotes.Notes[0].Subject).toEqual('test2');
    });
  });

  describe(`getAllReminderNotes`, () => {
    it(`should handle error`, () => {
      // Arrange
      spyOn(homeService, 'getReminderNotes').and.returnValue(throwError('error'));
      const consoleLogSpy = spyOn(console, 'log').and.callThrough();

      // Act
      service.getAllReminderNotes();

      // Assert
      expect(consoleLogSpy).toHaveBeenCalled();
    });
  });

  describe(`areThereReminderNotes`, () => {
    it(`should return count of reminder notes`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };

      // Assert
      expect(service.areThereReminderNotes()).toEqual(1);
    });
  });

  describe(`DeleteReminder`, () => {
    it(`should open delete reminder message`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };
      (service.reminderNotes.Notes[0] as ReminderNote).Select = true;
      const openMessageSpy = spyOn(service, 'openMessage').and.callThrough();

      // Act
      service.deleteReminder();

      // Assert
      expect(openMessageSpy).toHaveBeenCalled();
    });
  });

  describe(`DeleteNoteDisabled`, () => {
    it(`should Delete Note Disabled`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };
      // Set the note to be not be selected
      (service.reminderNotes.Notes[0] as ReminderNote).Select = false;

      // Assert
      expect(service.deleteNoteDisabled()).toEqual(true);
    });

    it(`should Delete Note Disabled`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };
      // Set the note to be selected
      (service.reminderNotes.Notes[0] as ReminderNote).Select = true;

      // Assert
      expect(service.deleteNoteDisabled()).toEqual(true);
    });
  });

  describe(`ReminderClick`, () => {
    it(`should remember click`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };
      // Set the note to be not be selected
      (service.reminderNotes.Notes[0] as ReminderNote).Select = false;

      // Act
      service.reminderClick(0, new MouseEvent('test'));

      // Assert
      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toEqual(true);
    });

    it(`should remember click`, () => {
      // Arrange
      service.reminderNotes = {
        Notes: [testData.note],
      };
      // Set the note to be not be selected
      (service.reminderNotes.Notes[0] as ReminderNote).Select = false;

      // Act
      service.reminderClick(0, new MouseEvent('test', { shiftKey: true }));

      // Assert
      expect((service.reminderNotes.Notes[0] as ReminderNote).Select).toEqual(true);
    });
  });

  describe(`EmptyNote`, () => {
    it(`should return an Empty Note`, () => {
      // Arrange
      const emptyNote = {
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
      // Assert
      expect(service.emptyNote()).toEqual(emptyNote);
    });
  });

  describe(`openMessage`, () => {
    it(`should open message`, () => {
      // Arrange
      const showSpy = spyOn(modalService, 'show').and.returnValue(null);
      const modalOptions: any = {
        initialState: {
          title: 'test',
          message: 'test',
          icon: 'test',
          cancelbuttontext: 'test',
          cancelstyle: 'test',
          responseButtons: [{ text: 'test', value: 'test' }],
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'message-dialog',
      };
      service.messageRef = modalService.show(MessageComponent, modalOptions);

      // Act
      service.openMessage('test', 'test', MessageIcon.success, [{ text: 'test', value: 'test' }]);

      // Assert
      expect(showSpy).toHaveBeenCalled();
    });
  });
  
});
*/
