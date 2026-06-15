import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectfocusComponent } from './selectfocus.component';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/cm-services/core/focus.service';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { WorklistService, AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import * as testData from 'src/cm-app/app/test-data/variables';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { MessageComponent } from '../message/message.component';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { HelpService } from 'src/cm-help/service/help.service';
import { of, throwError } from 'rxjs';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  FocusService as ApiFocusService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';
import { TableModule } from 'primeng/table';

class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }

  getSessionId() {
    return 1;
  }
}

class MockCoreService extends CoreService {
  requestUserFormInit() {
    return of({
      PatientOID: 19231,
      EncounterOID: 250301,
      EpisodeOID: 3,
      ProviderOID: 0,
      OrganizationOID: 0,
      FocusIDNumber: '20-173',
      OID: 861,
      Name: 'AAAAAAA',
      SessionID: 100379,
      WorkID: 6,
      DateOfFocus: '3200725',
      HelpText: 'qualifying criteria text exists',
      LockID: 20849,
      FocusOID: 861,
    });
  }

  getSessionId() {
    return 1;
  }
}

describe('SelectfocusComponent', () => {
  let component: SelectfocusComponent;
  let modalRef: BsModalRef;
  let focusService: FocusService;
  let worklistService: WorklistService;
  let helpService: HelpService;
  let authService: AuthenticationService;
  let coreService: CoreService;
  let fixture: ComponentFixture<SelectfocusComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [SelectfocusComponent],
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
        TableModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        {
          provide: CoreService,
          useClass: MockCoreService,
        },
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiFocusService,
        ApiWorklistService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SelectfocusComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
    focusService = TestBed.inject(FocusService);
    worklistService = TestBed.inject(WorklistService);
    authService = TestBed.inject(AuthenticationService);
    authService.setUser(testData.midasUser);
    coreService = TestBed.inject(CoreService);
    helpService = TestBed.inject(HelpService);
    component.selectedPatient = {
      BirthDate: '03/20/1922',
      Encounters: [{ StartDate: '01/02/1970' }],
      IDNumber1: '059-10-6151',
      IDNumber2: '553755',
      Name: 'Urrea,David',
      OID: 6677,
    };
    component.selectedEncounter = {
      AdmittingPhys: 'Taffee,James',
      AttendingPhys: 'Edwards,Robert Charles',
      EncounterType: 'E',
      EndDate: '04/19/2010 12:40 AM',
      FacilityName: 'Midas Medical Center',
      OID: 229241,
      StartDate: '04/18/2010 09:26 AM',
    };
    component.focusDefn = { OID: 905, Name: 'AED_JMG_PROCESS_TEST', Code: '' };
    component.selectedFocus = { OID: 2, FocusOID: 336, Fields: [], IsSecured: false };
    spyOn(component, 'getTableHeight').and.returnValue('250px');
    component.focusResults = {
      FunctionCode: 'FEE',
      PatientOID: 19231,
      EncounterOID: 250301,
      Caption: 'Select Focus or Add',
      ColumnHeaders: ['ID', 'Date', 'Type', 'Focus', 'Comp'],
      ColumnWidths: [0.57, 0.83, 0.44, 2.15, 0.48],
      Episodes: [
        {
          OID: 3,
          FocusOID: 861,
          Fields: ['20-173', '07/25/2020', 'E', 'AAAAAAA', 'N'],
          IsSecured: false,
        },
      ],
      TitleText: ' - Aaardvaark,Aaaron 6/13/2020 4:11 PM',
    };
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set patientOID', () => {
      component.ngOnInit();
      expect(component.patientOID.toString()).toEqual('6677');
    });

    it('should call encounterStartDate when there is an encounter', () => {
      component.selectedEncounter = { OID: 8675309, StartDate: '01/01/1970' };
      const encounterStartDateSpy = spyOn(component, 'setEncounterStartDate').and.callThrough();
      component.ngOnInit();
      expect(encounterStartDateSpy).toHaveBeenCalled();
    });

    it('should not set encounterStartDate when there is not an encounter', () => {
      component.selectedPatient = { Encounters: [{ StartDate: '01/02/1970' }] };
      component.selectedEncounter = null;
      const encounterStartDateSpy = spyOn(component, 'setEncounterStartDate').and.callThrough();
      component.ngOnInit();
      expect(encounterStartDateSpy).not.toHaveBeenCalled();
    });

    it('should handle Blocked encounter start date', () => {
      component.selectedEncounter = { OID: 123, StartDate: '<Blocked>' };
      component.ngOnInit();
      expect(component.encounterStartDate).toBe('');
    });

    it('should find current focus entries', () => {
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      const selectFirstFocusSpy = spyOn(component, 'selectFirstFocus').and.callFake(() => null);
      const updateColumnWidthsToPercentageSpy = spyOn(component, 'updateColumnWidthsToPercentage').and.callFake(() => null);
      component.ngOnInit();
      expect(component.hasCurrentFocuses).toEqual(true);
      expect(addFocusSpy).not.toHaveBeenCalled();
      expect(selectFirstFocusSpy).toHaveBeenCalled();
      expect(updateColumnWidthsToPercentageSpy).toHaveBeenCalled();
    });

    it('should auto add focus when no current focus entries', () => {
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      const selectFirstFocusSpy = spyOn(component, 'selectFirstFocus').and.callFake(() => null);
      const updateColumnWidthsToPercentageSpy = spyOn(component, 'updateColumnWidthsToPercentage').and.callFake(() => null);
      component.focusResults = null;
      component.ngOnInit();
      expect(component.hasCurrentFocuses).toEqual(false);
      expect(addFocusSpy).toHaveBeenCalled();
      expect(selectFirstFocusSpy).not.toHaveBeenCalled();
    });

    it('should auto add focus when episodes are null', () => {
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      component.focusResults.Episodes = null;
      component.ngOnInit();
      expect(component.hasCurrentFocuses).toEqual(false);
      expect(addFocusSpy).toHaveBeenCalled();
    });

    it('should reflect read only titles (FCI)', () => {
      component.modalTitle = 'Select Focus';
      component.selectTitle = 'Open an existing Focus';
      component.functioncode = 'FCI';
      component.ngOnInit();
      expect(component.modalTitle).toEqual('Select Focus');
      expect(component.selectTitle).toEqual('Open an existing Focus');
    });

    it('should reflect read/write titles (FEE)', () => {
      component.modalTitle = 'Select Focus';
      component.selectTitle = 'Open an existing Focus';
      component.functioncode = 'FEE';
      component.ngOnInit();
      expect(component.modalTitle).toEqual('Select Focus or Add');
      expect(component.selectTitle).toEqual('Open an existing Focus or add a new Focus');
    });

    it('should set allowLookup when hasCurrentFocuses', () => {
      spyOn(authService, 'allowLookupForSecuredEntry').and.returnValue(true);
      component.ngOnInit();
      expect(component.allowLookup).toBeTrue();
    });
  });

  describe('close', () => {
    it('should close modal', () => {
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('addFocus', () => {
    it('should add focus', () => {
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();
      component.addFocus();
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('openFocus', () => {
    it('should open focus with initResponse', () => {
      const focusInitSpy = spyOn(coreService, 'requestUserFormInit').and.callThrough();
      component.openFocus();
      expect(focusInitSpy).toHaveBeenCalled();
    });

    it('should use provided episodeOID when passed', () => {
      const focusInitSpy = spyOn(coreService, 'requestUserFormInit').and.callThrough();
      component.openFocus(42);
      expect(component.episodeOID as any).toBe(42);
    });

    it('should use selectedFocus OID when no episodeOID provided', () => {
      component.selectedFocus = { OID: 10, FocusOID: 999, Fields: [], IsSecured: false };
      const focusInitSpy = spyOn(coreService, 'requestUserFormInit').and.callThrough();
      component.openFocus();
      expect(component.episodeOID as any).toBe(10);
    });

    it('should handle zero episodeOID', () => {
      spyOn(coreService, 'requestUserFormInit').and.callThrough();
      component.openFocus(0);
      expect(component.episodeOID as any).toBe(0);
    });

    it('should handle locked response (LockID === 0 and EpisodeOID === 0)', () => {
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({
        LockID: 0,
        EpisodeOID: 0,
        LockMessage: 'Locked by user',
      }));
      component.openFocus(0);
      expect(component.formResult).toBe('locked');
    });

    it('should set formResult on successful init', () => {
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({
        LockID: 1,
        EpisodeOID: 5,
      }));
      const closeSpy = spyOn(component, 'close');
      component.openFocus(0);
      expect(component.formResult).toBeTruthy();
      expect((component.formResult as any).initResponse).toBeTruthy();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should handle error from requestUserFormInit', () => {
      spyOn(coreService, 'requestUserFormInit').and.returnValue(throwError('error'));
      const closeSpy = spyOn(component, 'close');
      component.openFocus(0);
      expect(component.formResult).toBeNull();
      expect(component.openingFocus).toBeFalse();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should check for sub-level security redirection', () => {
      component.selectedFocus = { OID: 10, FocusOID: 999, Fields: [], IsSecured: true };
      component.allowLookup = true;
      component.focusResults.FunctionCode = 'FEE';
      spyOn(authService.cmFunctions, 'getViewFromEdit').and.returnValue('FCI');
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({
        LockID: 1,
        EpisodeOID: 5,
      }));
      spyOn(component, 'close');

      component.openFocus();

      expect(component.isInquiryMode).toBeTrue();
    });
  });

  describe('setEncounterStartDate', () => {
    it('should set encounterStartDate from encounter', () => {
      const selectedPatient = { Encounters: [{ StartDate: '01/02/1970' }] };
      const selectedEncounter = { StartDate: '01/01/1970' };
      expect(component.setEncounterStartDate(selectedPatient, selectedEncounter)).toEqual('01/01/1970');
    });

    it('should fall back to patient encounters when encounter is null', () => {
      const selectedPatient = { Encounters: [{ StartDate: '01/02/1970' }] };
      expect(component.setEncounterStartDate(selectedPatient, null)).toEqual('01/02/1970');
    });
  });

  describe('setCurrentFocus', () => {
    it('should set the current focus', () => {
      component.selectedFocus.FocusOID = 123;
      component.setCurrentFocus();
      expect(component.episodeOID).toEqual('123');
    });
  });

  describe('deSelectFocus', () => {
    it('should deselect the current focus', () => {
      component.deSelectFocus();
      expect(component.episodeOID).toEqual(null);
    });
  });

  describe('updateColumnWidthsToPercentage', () => {
    it('should calculate column width percentages correctly', () => {
      component.updateColumnWidthsToPercentage();
      expect(component.columnWidthPercentages[0]).toEqual('12.75%');
      expect(component.columnWidthPercentages[1]).toEqual('18.57%');
      expect(component.columnWidthPercentages[2]).toEqual('9.843%');
      expect(component.columnWidthPercentages[3]).toEqual('48.10%');
      expect(component.columnWidthPercentages[4]).toEqual('10.74%');
    });

    it('should handle null ColumnWidths', () => {
      component.columnWidthPercentages = undefined;
      component.focusResults.ColumnWidths = null;
      component.updateColumnWidthsToPercentage();
      expect(component.columnWidthPercentages).toBeUndefined();
    });

    it('should handle undefined focusResults', () => {
      component.columnWidthPercentages = undefined;
      component.focusResults = null;
      component.updateColumnWidthsToPercentage();
      expect(component.columnWidthPercentages).toBeUndefined();
    });
  });

  describe('selectFirstFocus', () => {
    it('should set selectedFocus and episodeOID', () => {
      component.selectFirstFocus();
      expect(component.selectedFocus).toEqual({
        OID: 3,
        FocusOID: 861,
        Fields: ['20-173', '07/25/2020', 'E', 'AAAAAAA', 'N'],
        IsSecured: false,
      });
      expect(component.episodeOID).toEqual('861');
    });

    it('should set padEpisodeNo when both secured and non-secured episodes exist', () => {
      component.focusResults.Episodes = [
        { OID: 1, FocusOID: 100, Fields: [], IsSecured: false },
        { OID: 2, FocusOID: 200, Fields: [], IsSecured: true },
      ];
      component.selectFirstFocus();
      expect(component.padEpisodeNo).toBeTrue();
    });

    it('should fallback to first episode when all secured and allowLookup is true', () => {
      component.allowLookup = true;
      component.focusResults.Episodes = [
        { OID: 1, FocusOID: 100, Fields: [], IsSecured: true },
        { OID: 2, FocusOID: 200, Fields: [], IsSecured: true },
      ];
      component.selectFirstFocus();
      expect(component.selectedFocus.OID).toBe(1);
    });

    it('should not select if all secured and allowLookup is false', () => {
      component.allowLookup = false;
      component.focusResults.Episodes = [
        { OID: 1, FocusOID: 100, Fields: [], IsSecured: true },
      ];
      component.selectFirstFocus();
      expect(component.selectedFocus).toBeUndefined();
    });
  });

  describe('returnPrivacyStyle', () => {
    it('should set proper styling with allowLookup true', () => {
      component.allowLookup = true;
      expect(component.returnPrivacyStyle(0, true)).toEqual('readonlyitem text-nowrap');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
      expect(component.returnPrivacyStyle(1, true)).toEqual('');
      expect(component.returnPrivacyStyle(1, false)).toEqual('');
    });

    it('should pad non-secured episodes when padEpisodeNo is true', () => {
      component.allowLookup = true;
      component.padEpisodeNo = true;
      expect(component.returnPrivacyStyle(0, false)).toEqual('readonlyitem-content text-nowrap');
    });

    it('should set no styling with allowLookup false', () => {
      component.allowLookup = false;
      expect(component.returnPrivacyStyle(0, true)).toEqual('');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
    });
  });

  describe('returnEpisodeStyle', () => {
    it('should return base style', () => {
      expect(component.returnEpisodeStyle(false, 10)).toEqual('episode-table-data');
    });

    it('should include secured-episode when secured and no lookup', () => {
      component.allowLookup = false;
      expect(component.returnEpisodeStyle(true, 10)).toContain('secured-episode');
    });

    it('should not include secured-episode when allowLookup is true', () => {
      component.allowLookup = true;
      expect(component.returnEpisodeStyle(true, 10)).not.toContain('secured-episode');
    });

    it('should include one-episode when only 1 episode', () => {
      expect(component.returnEpisodeStyle(false, 1)).toContain('one-episode');
    });

    it('should include both secured-episode and one-episode', () => {
      component.allowLookup = false;
      const result = component.returnEpisodeStyle(true, 1);
      expect(result).toContain('secured-episode');
      expect(result).toContain('one-episode');
    });
  });

  describe('getTableHeight', () => {
    it('should return calculated height string based on parent clientHeight (line 324)', () => {
      // Remove the spy so we call the real method
      (component.getTableHeight as jasmine.Spy).and.callThrough();

      // Mock the focusesTableWrapper with parentElement having a clientHeight
      component.focusesTableWrapper = {
        el: { nativeElement: { parentElement: { clientHeight: 300 } } }
      } as any;

      const result = component.getTableHeight();
      expect(result).toEqual('280px'); // (300 - 20) + 'px'
    });

    it('should use default 270 when focusesTableWrapper is null (line 324)', () => {
      (component.getTableHeight as jasmine.Spy).and.callThrough();

      component.focusesTableWrapper = null;

      const result = component.getTableHeight();
      expect(result).toEqual('250px'); // (270 - 20) + 'px'
    });
  });

  describe('returnPlacement', () => {
    it('should return right for index 0', () => {
      expect(component.returnPlacement(0)).toBe('right');
    });

    it('should return right for index 1', () => {
      expect(component.returnPlacement(1)).toBe('right');
    });

    it('should return top for index 2', () => {
      expect(component.returnPlacement(2)).toBe('top');
    });

    it('should return top for index greater than 1', () => {
      expect(component.returnPlacement(5)).toBe('top');
    });
  });

  describe('openFocus - fallback to 0 when selectedFocus OID is undefined', () => {
    it('should fall back to 0 when no episodeOID provided and selectedFocus OID is undefined', () => {
      component.selectedFocus = { OID: undefined, FocusOID: 336, Fields: [], IsSecured: false };
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({
        LockID: 1,
        EpisodeOID: 5,
      }));
      spyOn(component, 'close');
      component.openFocus();
      expect(component.episodeOID as any).toBe(0);
    });

    it('should fall back to 0 when no episodeOID provided and selectedFocus is null', () => {
      component.selectedFocus = null;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of({
        LockID: 1,
        EpisodeOID: 5,
      }));
      spyOn(component, 'close');
      component.openFocus();
      expect(component.episodeOID as any).toBe(0);
    });
  });

  describe('returnEpisodeStyle - default parameter coverage', () => {
    it('should use default isSecured=false when called with no isSecured argument', () => {
      const result = component.returnEpisodeStyle(undefined, 10);
      expect(result).toEqual('episode-table-data');
    });

    it('should use default isSecured=false and handle single episode', () => {
      const result = component.returnEpisodeStyle(undefined, 1);
      expect(result).toEqual('episode-table-data one-episode');
    });
  });
});
