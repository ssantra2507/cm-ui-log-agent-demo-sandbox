import { async, ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { SidebarComponent } from './sidebar.component';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { FormsModule } from '@angular/forms';
import { RemindernoteService } from 'src/cm-services/app/remindernote.service';
import { CareManagementFunctions, CMFunction } from 'src/cm-model/classes/care-management-functions';
import * as testData from '../../test-data/variables';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Directive } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { HttpClientModule } from '@angular/common/http';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HomeService as ApiHomeService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { RemoteDataentryLookupComponent } from 'src/cm-core/modal/openremotedataentry/openremotedataentry.component';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

describe('SidebarComponent', () => {
  let reminderNoteService: RemindernoteService;
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;
  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [SidebarComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
        FormsModule,
        HttpClientModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiCoreService,
        ApiAuthService,
        ApiHomeService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    reminderNoteService = TestBed.get(RemindernoteService);
    fixture.detectChanges();
  });

  it('Item Text', () => {
    expect(component.getItemText({ ButtonText: '' })).toEqual('');
    expect(component.getItemText({ ButtonText: 'Abc~Def' })).toEqual('Abc');
    expect(component.getItemText({ ButtonText: 'AbcDef' })).toEqual('AbcDef');
  });

  it('Favorites Enabled', () => {
    const oldFavorites = localStorage.getItem('ShowFavorites');
    localStorage.setItem('ShowFavorites', 'Y');
    expect(component.FavoritesEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', '');
    expect(component.FavoritesEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', oldFavorites);
  });

  it('Reminders Enabled', () => {
    const oldReminders = localStorage.getItem('ShowReminderNotes');
    localStorage.setItem('ShowReminderNotes', 'Y');
    expect(component.RemindersEnabled()).toBeTruthy();
    localStorage.setItem('ShowReminderNotes', '');
    expect(component.RemindersEnabled()).toBeTruthy();
    localStorage.setItem('ShowReminderNotes', oldReminders);
  });

  it('Has SubFields', () => {
    expect(component.functionItemHasSubFields({ FunctionCode: 'REG' })).toBeFalsy();
    expect(component.functionItemHasSubFields({ FunctionCode: 'SR' })).toBeTruthy();
    expect(component.functionItemHasSubFields({ FunctionCode: 'FPRE' })).toBeFalsy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`isFunctionSupported`, () => {
    it(`should determine whether function is supported`, () => {
      // Arrange
      component.cmFunctions = new CareManagementFunctions();

      // Assert
      expect(component.isFunctionSupported({ FunctionCode: 'REG' })).toEqual(false);
    });
  });

  describe(`getUserFavoriteObject`, () => {
    it(`should return object`, () => {
      // Arrange
      const midasItem = {
        ButtonText: 'test',
        FunctionCode: MidasFunctions.REG,
      };
      //Act
      const obj = component.getUserFavoriteObject(midasItem);
      // Assert
      expect(obj).toBeDefined();
    });
  });

  describe(`deleteReminderNote`, () => {
    it(`should delete Reminder Note`, () => {
      // Arrange
      const deleteReminderNoteSpy = spyOn(reminderNoteService, 'deleteReminderNote').and.callThrough();

      // Act
      component.deleteReminderNote(1);

      // Assert
      expect(deleteReminderNoteSpy).toHaveBeenCalled();
    });
  });

  describe(`getItemText`, () => {
    it(`should get item text`, () => {
      // Assert
      expect(component.getItemText({ ButtonText: 'Abc~Def' })).toEqual('Abc');
    });

    it(`should return empty string`, () => {
      // Assert
      expect(component.getItemText(null)).toEqual('');
    });
  });

  describe(`getFunctionItemSubFields`, () => {
    it(`should get function item sub fields`, () => {
      // Arrange
      const functionItem = {
        Focus: {
          OID: 1,
          Name: 'test~test',
        },
      };

      // Act

      // Assert
      expect(component.getFunctionItemSubFields(functionItem)).toEqual(['test']);
    });
  });

  describe(`getRNState`, () => {
    let modalService: BsModalService;
    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    it(`should get RN state`, () => {
      // Arrange
      spyOn(component, 'getReminderNotes').and.returnValue({
        Notes: [
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
          {
            CreationDateTime: 'test',
            CreationDate: 'test',
            CreationTime: 'test',
            Message: 'test',
            Subject: 'test',
            OID: 1,
            UserOID: 1,
          },
        ],
      });

      // Assert
      expect(component.getRNState()).toEqual(false);
    });

    xit('call openProcessRemoteDataEntryLookup method', fakeAsync(() => {
      spyOn(component, 'openProcessRemoteDataEntryLookup').and.callThrough();
      let event = jasmine.createSpyObj('e', ['preventDefault']);
      var args: CMFunction = {
        FunctionCode: MidasFunctions.RDEEHE,
      };
      const showSpy = spyOn(modalService, 'show').and.returnValue(null);
      const modalOptions = {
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
      //component.bsModalRef = modalService.show(RemoteDataentryLookupComponent, modalOptions);
      // Act
      component.openProcessRemoteDataEntryLookup(args, event, null);
      // Assert
      expect(component.openProcessRemoteDataEntryLookup).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();
    }));
  });
});
