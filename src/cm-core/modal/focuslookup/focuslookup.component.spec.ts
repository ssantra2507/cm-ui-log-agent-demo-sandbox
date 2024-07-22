import { async, ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { FocuslookupComponent } from './focuslookup.component';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrService, ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { FocusService } from 'src/cm-services/core/focus.service';
import { of } from 'rxjs';
import { CoreService } from 'src/cm-services/public-api';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  FocusService as ApiFocusService,
  EncounterService as ApiEncounterService,
  PatientService as ApiPatientService,
  FocusDefnType,
} from 'projects/cm-midas-api';
import { Utilities } from '../../classes/utilities';
import { By } from '@angular/platform-browser';

class FocuslookupComponentExtended extends FocuslookupComponent {
  // Wrapping the protected property in a public accessor
  modalServiceHide() {
    for (let i = 0; i < this.modalService.getModalsCount(); i++) {
      this.modalService.hide(i);
    }
  }
}

describe('FocuslookupComponent', () => {
  let component: FocuslookupComponentExtended;
  let modalRef: BsModalRef;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let focusService: FocusService;
  let coreService: CoreService;
  let fixture: ComponentFixture<FocuslookupComponentExtended>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DictionaryComponent, FocuslookupComponentExtended],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiFocusService,
        ApiEncounterService,
        ApiPatientService,
        Utilities,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocuslookupComponentExtended);
    component = fixture.componentInstance;
    component.authservice.setUser(testData.midasUser);
    component.focus = null;
    component.focusId = '';
    modalRef = TestBed.inject(BsModalRef);
    toastr = TestBed.inject(ToastrService);
    modalService = TestBed.inject(BsModalService);
    focusService = TestBed.inject(FocusService);
    coreService = TestBed.inject(CoreService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  fit('should call OnTextBoxEnter', () => {
    const spy = spyOn(component, 'findFocusForm');
    component.OnTextBoxEnter();
    expect(component.findFocusForm).toHaveBeenCalled();
  });

  xdescribe(`close`, () => {
    it(`should close modal`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`goNext`, () => {
    const event = {};
    it(`should go next`, fakeAsync(() => {
      // Arrange
      component.dbFunctionCode = 'FEE';
      spyOn(component, 'getFunctionCode').and.callFake(() => 'FEE');
      component.lookupRef = null;
      component.selectedPatient = {};
      component.selectedEncounter = null;
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const showSpy = spyOn(modalService, 'show').and.callFake(() => null);
      spyOn(coreService, 'requestUserFormGet').and.callFake(() =>
        of({
          OID: 905,
        })
      );

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(hideSpy).toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled();

      flush();
    }));

    it(`should open focus form (edit/inquiry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = {};
      // component.cmFunction.LookupOptions={};
      const openFocusFormSpy = spyOn(component, 'openFocusForm').and.callFake(() => null);
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));
      spyOn(component, 'getFunctionCode').and.callFake(() => 'FEE');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(openFocusFormSpy).toHaveBeenCalled();
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(component.dbFunctionCode).toEqual('FEE');

      flush();
    }));

    it(`should call process lookup form (entry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;
      const modalOptions = {
        initialState: {
          functioncode: 'FPRE',
          focusDefn: component.focus,
          focusType: 'PR',
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'patient-lookup-modal',
      };

      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));

      spyOn(component, 'getFunctionCode').and.callFake(() => 'FPRE');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(hideSpy).toHaveBeenCalled();
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
      // expect(lookupSpy).toHaveBeenCalledWith(ProcesslookupComponent, modalOptions);
      expect(component.dbFunctionCode).toEqual('FPRE');

      flush();
    }));

    it(`should call process lookup form (inquiry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFI';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;
      const modalOptions = {
        initialState: {
          functioncode: 'FPRI',
          focusDefn: component.focus,
          focusType: 'PR',
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'patient-lookup-modal',
      };

      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));

      spyOn(component, 'getFunctionCode').and.callFake(() => 'FPRI');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(hideSpy).toHaveBeenCalled();
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
      // expect(lookupSpy).toHaveBeenCalledWith(ProcesslookupComponent, modalOptions);
      expect(component.dbFunctionCode).toEqual('FPRI');

      flush();
    }));

    it(`should open patient lookup (focus encounter entry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;
      const modalOptions = {
        initialState: {
          functioncode: 'FPRI',
          focusDefn: component.focus,
          focusType: 'E',
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'patient-lookup-modal',
      };

      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));

      spyOn(component, 'getFunctionCode').and.callFake(() => 'FEE');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
      // expect(lookupSpy).toHaveBeenCalledWith(PatientlookupComponent, modalOptions);
      expect(component.dbFunctionCode).toEqual('FEE');
      expect(modalOptions.class).toEqual('patient-lookup-modal');

      flush();
    }));

    it(`should open encounter lookup (focus encounter entry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;

      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);
      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));

      spyOn(component, 'getFunctionCode').and.callFake(() => 'FEE');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(hideSpy).toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
      // expect(lookupSpy).toHaveBeenCalledWith(PatientlookupComponent, modalOptions);
      expect(component.dbFunctionCode).toEqual('FEE');

      flush();
    }));

    it(`should call patient lookup form (focus patient entry)`, fakeAsync(() => {
      // Arrange
      component.focus = { OID: 905, Name: 'TEST_FOCUS_FORM', Code: '' };
      component.uiFunctionCode = 'ANGFE';
      component.selectedPatient = { OID: 1 };
      component.selectedEncounter = null;
      const modalOptions = {
        initialState: {
          functioncode: 'FPE',
          focusDefn: component.focus,
          focusType: 'Patient',
        },
        animated: true,
        keyboard: false,
        backdrop: 'static' as 'static',
        ignoreBackdropClick: true,
        class: 'patient-lookup-modal',
      };

      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);

      const userFormGetSpy = spyOn(coreService, 'requestUserFormGet').and.callFake(() => of({}));

      spyOn(component, 'getFunctionCode').and.callFake(() => 'FEE');

      // Act
      component.goNext(event);
      tick(2000);

      // Assert
      expect(hideSpy).toHaveBeenCalled();
      expect(userFormGetSpy).toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
      // expect(lookupSpy).toHaveBeenCalledWith(PatientlookupComponent, modalOptions);
      expect(modalOptions.class).toEqual('patient-lookup-modal');

      flush();
    }));
  });

  xdescribe(`openFocusForm`, () => {
    xit(`Should find episodes and open focus select`, fakeAsync(() => {
      // Arrange
      const lookupSpy = spyOn(modalService, 'show').and.callFake(() => null);

      component.episodeSelectRef = null;
      component.selectedPatient = { OID: 19196, Name: 'ron,r' };
      component.selectedEncounter = { OID: 247165, StartDate: '08/01/2019 12:00' };

      spyOn(coreService, 'getEpisodes').and.callFake(() => of({ Episodes: [{}] }));

      // Act
      component.openFocusForm(
        { functioncode: 'FEE', focusDefn: { Code: '', Name: 'AB_ENCOUNTER', OID: '2204' }, focusType: 'None' },
        { OID: 19196, Name: 'ron,r' },
        { OID: 247165, StartDate: '08/01/2019 12:00' }
      );
      tick(1250);
      fixture.detectChanges();

      // Assert
      expect(lookupSpy).toHaveBeenCalled();

      flush();
    }));

    xit(`Should navigate to new focus, no unsecured episodes available from lookup`, fakeAsync(() => {
      // Arrange
      const goToFormSpy = spyOn(component, 'goToForm').and.callThrough();

      component.episodeSelectRef = null;
      component.selectedPatient = { OID: 19196, Name: 'ron,r' };
      component.selectedEncounter = { OID: 247165, StartDate: '08/01/2019 12:00' };

      spyOn(coreService, 'getEpisodes').and.callFake(() => of({}));

      // Act
      component.openFocusForm(
        { functioncode: 'FEE', focusDefn: { Code: '', Name: 'AB_ENCOUNTER', OID: '2204' }, focusType: 'None' },
        { OID: 19196, Name: 'ron,r' },
        { OID: 247165, StartDate: '08/01/2019 12:00' }
      );

      fixture.detectChanges();

      // Assert
      expect(goToFormSpy).toHaveBeenCalled();

      flush();
    }));

    xit(`Should navigate to new focus, no available focus forms on query`, fakeAsync(() => {
      // Arrange
      const goToFormSpy = spyOn(component, 'goToForm').and.callThrough();

      component.episodeSelectRef = null;
      component.selectedPatient = { OID: 19196, Name: 'ron,r' };
      component.selectedEncounter = { OID: 247165, StartDate: '08/01/2019 12:00' };

      spyOn(coreService, 'getEpisodes').and.callFake(() => of({}));

      // Act
      component.openFocusForm(
        { functioncode: 'FEE', focusDefn: { Code: '', Name: 'AB_ENCOUNTER', OID: '2204' }, focusType: 'None' },
        { OID: 19196, Name: 'ron,r' },
        { OID: 247165, StartDate: '08/01/2019 12:00' }
      );

      fixture.detectChanges();

      // Assert
      expect(goToFormSpy).toHaveBeenCalled();

      flush();
    }));

    xit(`Should create warning, no available focus forms and in lookup mode`, fakeAsync(() => {
      // Arrange
      const toastSpy = spyOn(toastr, 'warning').and.callThrough();

      component.episodeSelectRef = null;
      component.selectedPatient = { OID: 19196, Name: 'ron,r' };
      component.selectedEncounter = { OID: 247165, StartDate: '08/01/2019 12:00' };

      spyOn(coreService, 'getEpisodes').and.callFake(() => of({}));

      // Act
      component.openFocusForm(
        { functioncode: 'FCI', focusDefn: { Code: '', Name: 'AB_ENCOUNTER', OID: '2204' }, focusType: 'None' },
        { OID: 19196, Name: 'ron,r' },
        { OID: 247165, StartDate: '08/01/2019 12:00' }
      );

      fixture.detectChanges();

      // Assert
      expect(toastSpy).toHaveBeenCalledWith(
        'No focuses for the Patient found for AB_ENCOUNTER',
        'No Items to Display',
        {
          positionClass: 'toast-top-center',
          disableTimeOut: true,
          tapToDismiss: false,
          closeButton: true,
        }
      );

      flush();
    }));
  });

  xdescribe(`goToForm`, () => {
    it(`Should Navigate to form`, fakeAsync(() => {
      // Arrange
      const navSpy = spyOn(component.nv, 'navigate').and.callFake(() => null);

      const focusParams = {
        functioncode: 'FEE',
        focusDefn: { Code: '', Name: 'AB_ENCOUNTER', OID: '2204' },
        focusType: '',
      };
      const selectedPatient = { OID: 19196, Name: 'ron,r' };
      const selectedEncounter = { OID: 247165, StartDate: '08/01/2019 12:00' };

      spyOn(component.authservice, 'getSessionId').and.callFake(() => 12345);
      spyOn(coreService, 'requestUserFormInit').and.callFake(() =>
        of({
          AppVars: [{}],
          Completed: false,
          CompletedAppVarOID: 36697,
          DateOfFocus: '3201101',
          DateOfFocusAppVarOID: 36699,
          EpisodeOID: 4,
          FocusIDNumber: '20-364',
          FocusIDNumberAppVarOID: 2829,
          FocusOID: 2219,
          HelpText: 'qualifying criteria text exists',
          LockID: 507122,
          Name: 'STV_PROCESS',
          OID: 2219,
          OrganizationOID: 0,
          ProviderOID: 0,
          SessionID: 102613,
          WorkID: 1,
        })
      );

      // Act
      const initParams = {
        PatientOID: selectedPatient.OID,
        EncounterOID: selectedEncounter.OID,
        FormOID: +focusParams.focusDefn.OID,
        EpisodeOID: 0,
      };
      component.goToForm('FEE', initParams);

      // Assert
      expect(navSpy).toHaveBeenCalled();

      flush();
    }));
  });

  xdescribe(`getFunctionCode`, () => {
    it(`should return the function code`, () => {
      // Arrange

      // Act

      // Assert
      expect(component.getFunctionCode(FocusDefnType.Encounter, 'ANGFE')).toEqual('FEE');
      expect(component.getFunctionCode(FocusDefnType.Patient, 'ANGFE')).toEqual('FPE');
    });
  });
  xdescribe('shown plus icon add button where functiond id === FD', () => {
    it('rendering add button condtionally', () => {
      expect(fixture.debugElement.query(By.css('.add-focus_definition-btn')).nativeElement).toBeFalsy();
      let cmFuntionVal = {} as any;
      cmFuntionVal.FunctionCode = 'FD';
      cmFuntionVal.DisplayName = 'Focus Definition';
      fixture.detectChanges();
      fixture.whenStable().then(() => {
        expect(component.cmFunction.FunctionCode).toBe(cmFuntionVal.FunctionCode);
        expect(fixture.debugElement.query(By.css('.add-focus_definition-btn')).nativeElement).toBeTruthy();
      });
    });
  });
});
