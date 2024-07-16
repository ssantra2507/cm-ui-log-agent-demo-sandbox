import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectfocusComponent } from './selectfocus.component';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { FocusService } from 'src/app/cm-services/core/focus.service';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { WorklistService, AuthenticationService, CoreService } from 'src/app/cm-services/public-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import * as testData from 'src/app/cm-app/test-data/variables';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { MessageComponent } from '../message/message.component';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { of } from 'rxjs';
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

xdescribe('SelectfocusComponent', () => {
  let component: SelectfocusComponent;
  let modalRef: BsModalRef;
  let focusService: FocusService;
  let worklistService: WorklistService;
  let helpService: HelpService;
  let authService: AuthenticationService;
  let coreService: CoreService;
  let fixture: ComponentFixture<SelectfocusComponent>;

  beforeEach(async(() => {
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
    })
      /* .overrideModule(BrowserDynamicTestingModule, {
        set: {
          entryComponents: [MessageComponent],
        },
      })*/
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(SelectfocusComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.get(BsModalRef);
    focusService = TestBed.get(FocusService);
    worklistService = TestBed.get(WorklistService);
    authService = TestBed.get(AuthenticationService);
    authService.setUser(testData.midasUser);
    coreService = TestBed.get(CoreService);
    helpService = TestBed.get(HelpService);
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

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`ngOnInit`, () => {
    it(`should close modal`, () => {
      // Arrange

      // Act
      component.ngOnInit();

      // Assert
      expect(component.patientOID.toString()).toEqual('6677');
    });

    it(`should call encounterStartDate when there is an encounter`, () => {
      // Arrange
      component.selectedEncounter = { OID: 8675309, StartDate: '01/01/1970' };
      const encounterStartDateSpy = spyOn(component, 'setEncounterStartDate').and.callThrough();

      // Act
      component.ngOnInit();

      // Assert
      expect(encounterStartDateSpy).toHaveBeenCalled();
    });

    it(`should not set encounterStartDate when there is not an encounter`, () => {
      // Arrange
      component.selectedPatient = { Encounters: [{ StartDate: '01/02/1970' }] };
      component.selectedEncounter = null;
      const encounterStartDateSpy = spyOn(component, 'setEncounterStartDate').and.callThrough();

      // Act
      component.ngOnInit();
      // Assert
      expect(encounterStartDateSpy).not.toHaveBeenCalled();
    });

    it(`should find current focus entries`, () => {
      // Arrange
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      const selectFirstFocusSpy = spyOn(component, 'selectFirstFocus').and.callFake(() => null);
      const updateColumnWidthsToPercentageSpy = spyOn(component, 'updateColumnWidthsToPercentage').and.callFake(
        () => null
      );

      // Act
      component.ngOnInit();
      // Assert
      expect(component.hasCurrentFocuses).toEqual(true);
      expect(addFocusSpy).not.toHaveBeenCalled();
      expect(selectFirstFocusSpy).toHaveBeenCalled();
      expect(updateColumnWidthsToPercentageSpy).toHaveBeenCalled();
    });

    it(`should not find any current focus entries. Auto add focus`, () => {
      // Arrange
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      const selectFirstFocusSpy = spyOn(component, 'selectFirstFocus').and.callFake(() => null);
      const updateColumnWidthsToPercentageSpy = spyOn(component, 'updateColumnWidthsToPercentage').and.callFake(
        () => null
      );
      component.focusResults = null;

      // Act
      component.ngOnInit();
      // Assert
      expect(component.hasCurrentFocuses).toEqual(false);
      expect(addFocusSpy).toHaveBeenCalled();
      expect(selectFirstFocusSpy).not.toHaveBeenCalled();
      expect(updateColumnWidthsToPercentageSpy).not.toHaveBeenCalled();
    });

    it(`should not find any current focus entries. Auto add focus`, () => {
      // Arrange
      const addFocusSpy = spyOn(component, 'addFocus').and.callFake(() => null);
      const selectFirstFocusSpy = spyOn(component, 'selectFirstFocus').and.callFake(() => null);
      const updateColumnWidthsToPercentageSpy = spyOn(component, 'updateColumnWidthsToPercentage').and.callFake(
        () => null
      );
      // focusResults built in BeforeEach. This just nulls out the episodes.
      component.focusResults.Episodes = null;

      // Act
      component.ngOnInit();
      // Assert
      expect(component.hasCurrentFocuses).toEqual(false);
      expect(addFocusSpy).toHaveBeenCalled();
      expect(selectFirstFocusSpy).not.toHaveBeenCalled();
      expect(updateColumnWidthsToPercentageSpy).not.toHaveBeenCalled();
    });

    it(`should reflect read only titles (FCI).`, () => {
      // Arrange
      component.modalTitle = 'Select Focus';
      component.selectTitle = 'Open an existing Focus';
      component.functioncode = 'FCI';

      // Act
      component.ngOnInit();
      // Assert
      expect(component.modalTitle).toEqual('Select Focus');
      expect(component.selectTitle).toEqual('Open an existing Focus');
    });

    it(`should reflect read/write titles (FEE).`, () => {
      // Arrange
      component.modalTitle = 'Select Focus';
      component.selectTitle = 'Open an existing Focus';
      component.functioncode = 'FEE';

      // Act
      component.ngOnInit();
      // Assert
      expect(component.modalTitle).toEqual('Select Focus or Add');
      expect(component.selectTitle).toEqual('Open an existing Focus or add a new Focus');
    });
  });

  describe(`close`, () => {
    it(`should close modal`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`addFocus`, () => {
    it(`should add focus`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.addFocus();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`openFocus`, () => {
    it(`should open focus`, () => {
      // Arrange
      const focusInitSpy = spyOn(coreService, 'requestUserFormInit').and.callThrough();

      // Act
      component.openFocus();

      // Assert
      expect(focusInitSpy).toHaveBeenCalled();
    });
  });

  describe(`setEncounterStartDate`, () => {
    it(`should set encounterStartDate`, () => {
      // Arrange
      const selectedPatient = { Encounters: [{ StartDate: '01/02/1970' }] };
      const selectedEncounter = { StartDate: '01/01/1970' };

      // Assert
      expect(component.setEncounterStartDate(selectedPatient, selectedEncounter)).toEqual('01/01/1970');
    });
  });

  describe(`setCurrentFocus`, () => {
    it(`should set the current focus`, () => {
      // Arrange
      component.selectedFocus.FocusOID = 123;
      component.episodeOID = '0';

      // Act
      component.setCurrentFocus();

      // Assert
      expect(component.episodeOID).toEqual('123');
    });
  });

  describe(`deSelectFocus`, () => {
    it(`should deselect the current focus`, () => {
      // Arrange
      component.episodeOID = '0';

      // Act
      component.deSelectFocus();

      // Assert
      expect(component.episodeOID).toEqual(null);
    });
  });

  describe(`updateColumnWidthsToPercentage`, () => {
    it(`should calculate column width percentages correctly`, () => {
      // Arrange

      // Act
      component.updateColumnWidthsToPercentage();

      // Assert
      expect(component.columnWidthPercentages[0]).toEqual('12.75%');
      expect(component.columnWidthPercentages[1]).toEqual('18.57%');
      expect(component.columnWidthPercentages[2]).toEqual('9.843%');
      expect(component.columnWidthPercentages[3]).toEqual('48.10%');
      expect(component.columnWidthPercentages[4]).toEqual('10.74%');
    });
  });

  describe(`selectFirstFocus`, () => {
    it(`should set selectedFocus and episodeOID`, () => {
      // Arrange

      // Act
      component.selectFirstFocus();

      // Assert
      expect(component.selectedFocus).toEqual({
        OID: 3,
        FocusOID: 861,
        Fields: ['20-173', '07/25/2020', 'E', 'AAAAAAA', 'N'],
        IsSecured: false,
      });

      expect(component.episodeOID).toEqual('861');
    });
  });

  describe(`loadHelpDocument`, () => {
    it(`should load help doc from help service`, () => {
      // Arrange
      const helpServiceSpy = spyOn(helpService, 'loadHelpDocument').and.callFake(() => null);

      // Act
      component.loadHelpDocument();

      // Assert
      expect(helpServiceSpy).toHaveBeenCalled();
    });
  });

  describe(`returnPrivacyStyle`, () => {
    it(`should set proper styling`, () => {
      // Arrange
      component.allowLookup = true;
      // Assert
      expect(component.returnPrivacyStyle(0, true)).toEqual('readonlyitem text-nowrap');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
      expect(component.returnPrivacyStyle(1, true)).toEqual('');
      expect(component.returnPrivacyStyle(1, false)).toEqual('');
    });

    it(`should set no styling`, () => {
      // Arrange
      component.allowLookup = false;
      // Assert
      expect(component.returnPrivacyStyle(0, true)).toEqual('');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
      expect(component.returnPrivacyStyle(1, true)).toEqual('');
      expect(component.returnPrivacyStyle(1, false)).toEqual('');
    });
  });

  describe(`returnEpisodeStyle`, () => {
    it(`should set proper styling`, () => {
      // Assert
      expect(component.returnEpisodeStyle(false, 10)).toEqual('episode-table-data');
      expect(component.returnEpisodeStyle(true, 10)).toContain('secured-episode');
      expect(component.returnEpisodeStyle(true, 1)).toContain('one-episode');
    });
  });
});
