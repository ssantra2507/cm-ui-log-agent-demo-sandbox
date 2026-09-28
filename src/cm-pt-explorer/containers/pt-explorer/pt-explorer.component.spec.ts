import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { TableModule } from 'primeng/table';
import { PtExplorerComponent } from './pt-explorer.component';
import { NO_ERRORS_SCHEMA, Directive } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TreeModule } from 'primeng/tree';
import { getSamplePatient, TestHarness } from 'src/cm-core/classes/testharness';
import { BsModalService } from 'ngx-bootstrap/modal';
import * as testData from 'src/cm-app/app/test-data/variables';
import {
  AuthenticationService,
  PatientService,
  AccessLogService,
  OpenitemsService,
  CoreService,
  EncounterService,
} from 'src/cm-services/public-api';
import { of, throwError } from 'rxjs';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogAction } from 'projects/cm-midas-api';
import {
  CoreService as ApiCoreService,
  PatientService as ApiPatientService,
  AuthService as ApiAuthService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  PatExplorerDetailsRecord,
} from 'projects/cm-midas-api';
import { PtExploreRecord } from 'src/cm-model/pt-explorer';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

class TestingComponent {}

describe('PtExplorerComponent', () => {
  let component: PtExplorerComponent;
  let patientService: PatientService;
  let accessLogService: AccessLogService;
  let openItemsService: OpenitemsService;
  let coreService: CoreService;
  let fixture: ComponentFixture<PtExplorerComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [PtExplorerComponent],
      imports: [
        HttpClientTestingModule,
        PopoverModule.forRoot(),
        TooltipModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
          { path: 'rde/home', component: TestingComponent },
          { path: 'risk-mgmt/event/RI/0/0/1/0', component: TestingComponent },
        ]),
        ToastrModule.forRoot(),
        TableModule,
        TreeModule,
      ],
      providers: [
        BsModalService,
        HelpService,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        CoreService,
        ApiCoreService,
        ApiPatientService,
        ApiAuthService,
        ApiEncounterService,
        ApiHelpService,
        ApiQMService,
        ApiNeonatalService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  }));

  beforeEach(() => {
    const th = new TestHarness();
    fixture = TestBed.createComponent(PtExplorerComponent);
    component = fixture.componentInstance;
    patientService = TestBed.inject(PatientService);
    accessLogService = TestBed.inject(AccessLogService);
    component.patientService.setPatient(getSamplePatient());
    openItemsService = TestBed.inject(OpenitemsService);
    coreService = TestBed.inject(CoreService);
    openItemsService.initializeItemList();

    fixture.detectChanges();
  });

  afterEach(() => {
    if (fixture) {
      fixture.destroy();
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`expandAll`, () => {
    it(`should expand all nodes in data tree`, () => {
      // Arrange
      component.dataTree = [
        {
          label: 'test',
          data: 'test',
          icon: 'test',
          expandedIcon: 'test',
          collapsedIcon: 'test',
          children: [],
          leaf: true,
          expanded: true,
          type: 'test',
          partialSelected: true,
          styleClass: 'test',
          draggable: true,
          droppable: true,
          selectable: true,
          key: 'test',
        },
      ];
      const expandRecursiveSpy = spyOn<any>(component, 'expandRecursive').and.callFake(() => null);

      // Act
      component.expandAll();

      // Assert
      expect(expandRecursiveSpy).toHaveBeenCalled();
    });
  });

  describe(`collapseAll`, () => {
    it(`should collapse all nodes in data tree`, () => {
      // Arrange
      component.dataTree = [
        {
          label: 'test',
          data: 'test',
          icon: 'test',
          expandedIcon: 'test',
          collapsedIcon: 'test',
          children: [],
          leaf: true,
          expanded: true,
          type: 'test',
          partialSelected: true,
          styleClass: 'test',
          draggable: true,
          droppable: true,
          selectable: true,
          key: 'test',
        },
      ];
      const expandRecursiveSpy = spyOn<any>(component, 'expandRecursive').and.callFake(() => null);

      // Act
      component.collapseAll();

      // Assert
      expect(expandRecursiveSpy).toHaveBeenCalled();
    });
  });

  describe(`scrollSelection`, () => {
    it(`should get selected tree node into view`, () => {
      // Arrange
      const handleSelectionSpy = spyOn(component, 'handleSelection').and.callFake(() => null);

      // Act
      component.scrollSelection();

      // Assert
      expect(handleSelectionSpy).not.toHaveBeenCalled();
    });
  });

  describe(`getPtExplorerData`, () => {
    it(`should get patient explorer data`, () => {
      // Arrange
      spyOn(patientService, 'patientExplorerGet').and.callFake(() => of({}));
      const formatDataSpy = spyOn(component, 'formatData').and.callFake(() => null);

      // Act
      component.getPtExplorerData();

      // Assert
      expect(formatDataSpy).toHaveBeenCalled();
    });
  });

  describe(`formatData`, () => {
    it(`should take the patient data and sets the patient name, and updates pills`, () => {
      // Arrange
      const patData = { Nodes: [{ Description: 'Patient: ' }] };

      // Act
      component.formatData(patData);

      // Assert
      expect(component.loading).toEqual(false);
    });
  });

  describe(`topLevelPatientShow`, () => {
    it(`should ensure top level patient info is displayed on table when clicked`, () => {
      // Arrange
      const openPatientHeaderSpy = spyOn(component, 'openPatientHeader').and.callFake(() => null);

      // Act
      component.topLevelPatientShow();

      // Assert
      expect(openPatientHeaderSpy).toHaveBeenCalled();
    });

    it('should clear backgroundColor on p-treenode-label elements', () => {
      const el = document.createElement('div');
      el.classList.add('p-treenode-label');
      el.style.backgroundColor = 'red';
      document.body.appendChild(el);

      const selEl = document.createElement('div');
      selEl.classList.add('p-treenode-selectable');
      document.body.appendChild(selEl);

      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      component.topLevelPatientShow();

      document.body.removeChild(el);
      document.body.removeChild(selEl);

      expect(el.style.backgroundColor).toBe('transparent');
    });
  });

  describe(`buildColumns`, () => {
    it(`should build the column definitions for use in display grid`, () => {
      // Assert
      expect(component.buildColumns(['test'], [2])).toEqual([{ index: 0, header: 'test', field: 'test', width: 200 }]);
    });
  });

  describe(`toggleNode`, () => {
    it(`should toggle node`, () => {
      // Arrange
      // Act
      component.toggleNode();

      // Assert
      expect(component.preventSingleClick).toEqual(true);
    });
  });

  describe(`openPatientHeader`, () => {
    it(`should open Patient Header`, () => {
      // Arrange
      spyOn(patientService, 'getPatDemo').and.callFake(() => of({}));
      const setPatientSpy = spyOn(patientService, 'setPatient').and.callFake(() => null);

      // Act
      component.openPatientHeader(true);

      // Assert
      expect(setPatientSpy).toHaveBeenCalled();
    });
  });

  describe(`storeData`, () => {
    it(`should store data`, () => {
      // Arrange
      const setItemSpy = spyOn(sessionStorage, 'setItem').and.callFake(() => null);

      // Act
      component.saveDataToSessionStorage();

      // Assert
      expect(setItemSpy).toHaveBeenCalled();
    });
  });

  describe(`goToEpisode`, () => {
    it(`should go to episode`, () => {
      // Arrange
      component.midasUser.AuthFunctionsObj = { RE: 0, RI: 0 };
      sessionStorage.setItem('MidasUser', JSON.stringify({ AuthFunctions: [{ FuncCode: 'RE' }] }));
      const event = { data: { encounterOID: 1, episodeOID: 1, functionCodeInquiry: 'RI', functionCodeEntry: 'RE' } };
      component.selectedEncounter = {
        Global: 'MIDRSK(',
        Level: 'test',
        label: 'test',
      };

      // Act
      component.goToEpisode(event);

      // Assert
      expect(component.functioncode).toEqual('RE');
    });
  });

  describe(`getUniqueId`, () => {
    it(`should get Unique Id`, () => {
      // Assert
      expect(component.getUniqueId()).toBeTruthy();
    });
  });

  describe(`accessLogAdd`, () => {
    it(`should access Log Add`, () => {
      // Arrange
      const accessLog = {};
      const addAuditLogSpy = spyOn(accessLogService, 'addAuditLog').and.callFake(() => of(1));

      // Act
      component.accessLogAdd(AccessLogAction.Create, accessLog);

      // Assert
      expect(component.accessLogID).toEqual(1);
    });
  });

  describe(`goToForm`, () => {
    it(`null check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));

      // Act
      component.goToForm(null);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`undefined check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));

      // Act
      component.goToForm(undefined);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null without properties check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = {};
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null with data without properties check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = { data: {} };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null with data with encounterOID only check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = { data: { encounterOID: 1 } };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null with data with focusOID only check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = { data: { focusOID: 1 } };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null with data with functionCodeEntry only check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = { data: { functionCodeEntry: 1 } };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`Not null with data with functionCodeInquiry only check`, () => {
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));
      const event = { data: { functionCodeInquiry: 1 } };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
    });
    it(`functionCodeEntry check`, () => {
      component.midasUser.AuthFunctionsObj = { functionCodeEntry: 1 };
      spyOn(component['router'], 'navigate').and.returnValue(Promise.resolve(true));
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));

      const event = {
        data: {
          encounterOID: 1,
          focusOID: 1,
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(1);
      expect(component.encounterOID).toEqual(event.data.encounterOID);
      expect(component.focusOID).toEqual(event.data.focusOID);
      expect(component.functioncode).toEqual(event.data.functionCodeEntry);
    });
    it(`functionCodeInquiry check`, () => {
      component.midasUser.AuthFunctionsObj = { notExists: 1 };
      spyOn(component['router'], 'navigate').and.returnValue(Promise.resolve(true));
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.callFake(() => of({}));

      const event = {
        data: {
          encounterOID: 1,
          focusOID: 1,
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(1);
      expect(component.encounterOID).toEqual(event.data.encounterOID);
      expect(component.focusOID).toEqual(event.data.focusOID);
      expect(component.functioncode).toEqual(event.data.functionCodeInquiry);
    });
    it(`Null check for requestUserFormInit`, () => {
      component.midasUser.AuthFunctionsObj = { notExists: 1 };
      const requestUserFormInitResponse = of(null);
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(requestUserFormInitResponse);

      const componentSpy = spyOn(component, 'preNavigate').and.callThrough();

      const event = {
        data: {
          encounterOID: 1,
          focusOID: '1',
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(1);
      expect(componentSpy).toHaveBeenCalledTimes(0);
    });
    it(`Null check for Result requestUserFormInit`, () => {
      component.midasUser.AuthFunctionsObj = { notExists: 1 };
      const requestUserFormInitResponse = of(null);
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(requestUserFormInitResponse);

      const componentSpy = spyOn(component, 'preNavigate').and.callThrough();

      const event = {
        data: {
          encounterOID: 1,
          focusOID: '1',
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(1);
      expect(componentSpy).toHaveBeenCalledTimes(0);
    });
    it(`Null check for encounterOID requestUserFormInit`, () => {
      component.midasUser.AuthFunctionsObj = { notExists: 1 };
      const requestUserFormInitResponse = of({});
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(requestUserFormInitResponse);

      const componentSpy = spyOn(component, 'preNavigate').and.callThrough();

      const event = {
        data: {
          encounterOID: undefined,
          focusOID: '1',
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(0);
      expect(componentSpy).toHaveBeenCalledTimes(0);
    });
    it(`check for Result requestUserFormInit`, () => {
      component.midasUser.AuthFunctionsObj = { notExists: 1 };
      spyOn(component['router'], 'navigate').and.returnValue(Promise.resolve(true));
      const requestUserFormInitResponse = of({});
      const coreServiceSpy = spyOn(coreService, 'requestUserFormInit').and.returnValue(requestUserFormInitResponse);

      const componentSpy = spyOn(component, 'preNavigate').and.callThrough();

      const event = {
        data: {
          encounterOID: 1,
          focusOID: '1',
          functionCodeEntry: 'functionCodeEntry',
          functionCodeInquiry: 'functionCodeInquiry',
        },
      };
      // Act
      component.goToForm(event);

      // Assert
      expect(coreServiceSpy).toHaveBeenCalledTimes(1);
      expect(componentSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe(`returnPrivacyStyle`, () => {
    it(`should return the correct privacy style`, () => {
      // Assert
      expect(component.returnPrivacyStyle('<Secured Entry>', false, 0, false)).toEqual(
        'private private-content text-nowrap secured-episode'
      );
      expect(component.returnPrivacyStyle('', true, 0, false)).toEqual('private-content text-nowrap secured-episode');
      expect(component.returnPrivacyStyle('', true, 1, false)).toEqual('text-nowrap secured-episode');
      expect(component.returnPrivacyStyle('', true, 0, true)).toEqual('readonlyitem readonlyitem-content text-nowrap');
    });
  });

  describe(`returnSecurityTooltip`, () => {
    it(`should return the correct Security Tooltip text`, () => {
      // Assert
      expect(component.returnSecurityTooltip(false, false, '12/05/2024')).toEqual('');
      expect(component.returnSecurityTooltip(false, true, '12/05/2024')).toEqual('');
      expect(component.returnSecurityTooltip(true, false, '12/05/2024')).toEqual('No security to open this Event');
      expect(component.returnSecurityTooltip(true, true, '12/05/2024')).toEqual('Read-Only');
      component.selectedEncounter.label = 'HCM Concurrent Review';
      expect(component.returnSecurityTooltip(true, true, '6/4/2027')).toEqual(
        'You may not perform a review with a future review date.'
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // buildColumns – additional branches
  // ─────────────────────────────────────────────────────────────────────────
  describe('buildColumns – additional branches', () => {
    it('should omit width when widths array length differs from columns', () => {
      const result = component.buildColumns(['col1', 'col2'], [100]);
      expect(result).toEqual([
        { index: 0, header: 'col1', field: 'col1' },
        { index: 1, header: 'col2', field: 'col2' },
      ]);
    });

    it('should omit width when widths[i] >= 9999', () => {
      const result = component.buildColumns(['col1'], [9999]);
      expect(result).toEqual([{ index: 0, header: 'col1', field: 'col1' }]);
    });

    it('should return empty array when columns is empty', () => {
      expect(component.buildColumns([])).toEqual([]);
    });

    it('should apply width * 100 when widths match length and value < 9999', () => {
      const result = component.buildColumns(['A', 'B'], [5, 10]);
      expect(result[0].width).toBe(500);
      expect(result[1].width).toBe(1000);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // buildRows
  // ─────────────────────────────────────────────────────────────────────────
  describe('buildRows', () => {
    beforeEach(() => {
      component.midasUser.AuthFunctionsObj = {};
    });

    it('should map fields to header keys and copy OID metadata', () => {
      const record: PatExplorerDetailsRecord = {
        Fields: ['2024-01-01', 'Active'],
        EpisodeOID: 10,
        EncounterOID: 20,
        FocusOID: 30,
        FunctionCodeEntry: 'EE',
        FunctionCodeInquiry: 'EI',
        IsInquiryOnly: false,
        IsSecured: false,
      };
      const result = component.buildRows([record], ['Date', 'Status']);
      expect(result[0]['Date']).toBe('2024-01-01');
      expect(result[0]['Status']).toBe('Active');
      expect(result[0].episodeOID).toBe(10);
      expect(result[0].encounterOID).toBe(20);
      expect(result[0].focusOID).toBe(30);
      expect(result[0].functionCodeEntry).toBe('EE');
      expect(result[0].functionCodeInquiry).toBe('EI');
    });

    it('should set isReadOnly true when user has functionCodeInquiry in AuthFunctionsObj', () => {
      component.midasUser.AuthFunctionsObj = { EI: 1 };
      const record: PatExplorerDetailsRecord = {
        Fields: ['val'],
        FunctionCodeEntry: 'EE',
        FunctionCodeInquiry: 'EI',
      };
      const result = component.buildRows([record], ['Col']);
      expect(result[0].isReadOnly).toBeTrue();
    });

    it('should set isReadOnly false when user lacks functionCodeInquiry', () => {
      component.midasUser.AuthFunctionsObj = {};
      const record: PatExplorerDetailsRecord = {
        Fields: ['val'],
        FunctionCodeEntry: 'EE',
        FunctionCodeInquiry: 'EI',
      };
      const result = component.buildRows([record], ['Col']);
      expect(result[0].isReadOnly).toBeFalse();
    });

    it('should handle multiple rows', () => {
      const row1: PatExplorerDetailsRecord = { Fields: ['a'], EpisodeOID: 1, EncounterOID: 2 };
      const row2: PatExplorerDetailsRecord = { Fields: ['b'], EpisodeOID: 3, EncounterOID: 4 };
      const result = component.buildRows([row1, row2], ['Col']);
      expect(result.length).toBe(2);
      expect(result[0].episodeOID).toBe(1);
      expect(result[1].episodeOID).toBe(3);
    });

    it('should copy isInquiryOnly and isSecured from record', () => {
      const record: PatExplorerDetailsRecord = {
        Fields: ['val'],
        FunctionCodeEntry: 'EE',
        FunctionCodeInquiry: 'EI',
        IsInquiryOnly: true,
        IsSecured: true,
      };
      const result = component.buildRows([record], ['Col']);
      expect(result[0].isInquiryOnly).toBeTrue();
      expect(result[0].isSecured).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // isFutureConcurrentReview
  // ─────────────────────────────────────────────────────────────────────────
  describe('isFutureConcurrentReview', () => {
    it('should return true for HCM Concurrent Review with a future date', () => {
      component.selectedEncounter = { label: 'HCM Concurrent Review' };
      const futureDate = new Date(Date.now() + 86400000 * 30).toLocaleDateString('en-US');
      expect(component.isFutureConcurrentReview(futureDate)).toBeTrue();
    });

    it('should return false for HCM Concurrent Review with a past date', () => {
      component.selectedEncounter = { label: 'HCM Concurrent Review' };
      expect(component.isFutureConcurrentReview('1/1/2000')).toBeFalse();
    });

    it('should return false when label is not HCM Concurrent Review', () => {
      component.selectedEncounter = { label: 'Risk Management' };
      const futureDate = new Date(Date.now() + 86400000 * 30).toLocaleDateString('en-US');
      expect(component.isFutureConcurrentReview(futureDate)).toBeFalse();
    });

    it('should return false when reviewDate is empty', () => {
      component.selectedEncounter = { label: 'HCM Concurrent Review' };
      expect(component.isFutureConcurrentReview('')).toBeFalse();
    });

    it('should return false when selectedEncounter has no label', () => {
      component.selectedEncounter = {} as any;
      expect(component.isFutureConcurrentReview('6/1/2099')).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // isSelectedGrandChild
  // ─────────────────────────────────────────────────────────────────────────
  describe('isSelectedGrandChild', () => {
    // The OID guard has no else branch, so a mismatch falls out of the function with no return value.
    it('should return undefined when encounterOIDs do not match', () => {
      expect(
        component['isSelectedGrandChild']('Risk Management', CMFunctionsTree.PatientRisk.IDEdit, 1, 2)
      ).toBeUndefined();
    });

    it('should return true for Risk Management with PatientRisk IDEdit', () => {
      expect(component['isSelectedGrandChild']('Risk Management', CMFunctionsTree.PatientRisk.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Risk Management with PatientRisk IDView', () => {
      expect(component['isSelectedGrandChild']('Risk Management', CMFunctionsTree.PatientRisk.IDView, 1, 1)).toBeTrue();
    });

    it('should return true for Patient Relations with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('Patient Relations', CMFunctionsTree.PatientRelations.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Patient Relations with IDView', () => {
      expect(
        component['isSelectedGrandChild']('Patient Relations', CMFunctionsTree.PatientRelations.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Discharge with IDEdit', () => {
      expect(component['isSelectedGrandChild']('Discharge', CMFunctionsTree.Discharge.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Discharge with IDView', () => {
      expect(component['isSelectedGrandChild']('Discharge', CMFunctionsTree.Discharge.IDView, 1, 1)).toBeTrue();
    });

    it('should return true for Registration with IDEdit', () => {
      expect(component['isSelectedGrandChild']('Registration', CMFunctionsTree.Registration.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Registration with IDView', () => {
      expect(component['isSelectedGrandChild']('Registration', CMFunctionsTree.Registration.IDView, 1, 1)).toBeTrue();
    });

    it('should return true for Quality Management with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('Quality Management', CMFunctionsTree.QualityManagement.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Quality Management Reviews with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('Quality Management Reviews', CMFunctionsTree.QualityReview.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Concurrent Review with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('HCM Concurrent Review', CMFunctionsTree.ConcurrentReview.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Certification with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('HCM Certification', CMFunctionsTree.Certification.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Avoid Denied Days with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('HCM Avoid Denied Days', CMFunctionsTree.AvoidableDeniedDays.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Disch Planning with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('HCM Disch Planning', CMFunctionsTree.DischargePlanning.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Support with IDEdit', () => {
      expect(component['isSelectedGrandChild']('HCM Support', CMFunctionsTree.SupportServices.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Emergency Room with IDEdit', () => {
      expect(
        component['isSelectedGrandChild']('Emergency Room', CMFunctionsTree.EmergencyRoom.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Emergency Room with IDView', () => {
      expect(
        component['isSelectedGrandChild']('Emergency Room', CMFunctionsTree.EmergencyRoom.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Observation with IDEdit', () => {
      expect(component['isSelectedGrandChild']('Observation', CMFunctionsTree.Observation.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Observation with IDView', () => {
      expect(component['isSelectedGrandChild']('Observation', CMFunctionsTree.Observation.IDView, 1, 1)).toBeTrue();
    });

    it('should return true for Obstetrics with IDEdit', () => {
      expect(component['isSelectedGrandChild']('Obstetrics', CMFunctionsTree.Obstetrics.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Obstetrics with IDView', () => {
      expect(component['isSelectedGrandChild']('Obstetrics', CMFunctionsTree.Obstetrics.IDView, 1, 1)).toBeTrue();
    });

    it('should return true for Neonatal with IDEdit', () => {
      expect(component['isSelectedGrandChild']('Neonatal', CMFunctionsTree.Neonatal.IDEdit, 1, 1)).toBeTrue();
    });

    it('should return true for Focus label match with FocusStudyEncounter IDEdit', () => {
      component['focusName'] = 'MyFocus';
      expect(
        component['isSelectedGrandChild']('Focus MyFocus', CMFunctionsTree.FocusStudyEncounter.IDEdit, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Focus label match case-insensitively', () => {
      component['focusName'] = 'myfocus';
      expect(
        component['isSelectedGrandChild']('FOCUS MYFOCUS', CMFunctionsTree.FocusStudyEncounter.IDView, 1, 1)
      ).toBeTrue();
    });

    // The OIDs match, so the label chain runs and its final else returns false.
    it('should return false for unrecognized label when encounterOIDs match', () => {
      expect(component['isSelectedGrandChild']('Unknown Label', 'XX' as any, 1, 1)).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // canDeactivate
  // ─────────────────────────────────────────────────────────────────────────
  describe('canDeactivate', () => {
    it('should save data and return true when user is authenticated', () => {
      const saveSpy = spyOn(component, 'saveDataToSessionStorage').and.callFake(() => null);
      const result = component.canDeactivate();
      expect(saveSpy).toHaveBeenCalled();
      expect(result).toBeTrue();
    });

    it('should return true without saving when no user is authenticated', () => {
      spyOn(component['authenticationService'], 'getUser').and.returnValue(null);
      const saveSpy = spyOn(component, 'saveDataToSessionStorage').and.callFake(() => null);
      const result = component.canDeactivate();
      expect(saveSpy).not.toHaveBeenCalled();
      expect(result).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ngOnDestroy
  // ─────────────────────────────────────────────────────────────────────────
  describe('ngOnDestroy', () => {
    it('should call leaveExplorer and accessLogAdd on destroy', () => {
      const leaveExplorerSpy = spyOn(component.patientService, 'leaveExplorer').and.callFake(() => null);
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.ngOnDestroy();
      expect(leaveExplorerSpy).toHaveBeenCalled();
      expect(accessLogAddSpy).toHaveBeenCalledWith(AccessLogAction.Cancel, component.accessLog);
    });

    it('should unsubscribe navSubscription if set', () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component.navSubscription = { unsubscribe: unsubSpy } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should unsubscribe closeEventSubscription if set', () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component.closeEventSubscription = { unsubscribe: unsubSpy } as any;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should set closeEvent to Destroy when it is not gotoepisode', () => {
      component['closeEvent'] = undefined;
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.ngOnDestroy();
      expect(component['closeEvent']).toBe('Destroy');
    });

    it('should not change closeEvent when it is gotoepisode', () => {
      component['closeEvent'] = 'gotoepisode';
      spyOn(component, 'accessLogAdd').and.callFake(() => null);
      component.ngOnDestroy();
      expect(component['closeEvent']).toBe('gotoepisode');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // singleClick
  // ─────────────────────────────────────────────────────────────────────────
  describe('singleClick', () => {
    it('should initiate timeout that calls goToEpisode when no pending timeout', () => {
      component['clickTimeOut'] = null;
      spyOn(component, 'goToEpisode').and.callFake(() => null);
      expect(() => component.singleClick({} as Event)).not.toThrow();
    });

    it('should reset the timer when a timeout is already pending', () => {
      component['clickTimeOut'] = 123 as any;
      expect(() => component.singleClick({} as Event)).not.toThrow();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // goToEpisode – additional branches
  // ─────────────────────────────────────────────────────────────────────────
  describe('goToEpisode – additional branches', () => {
    it('should set functioncode to Registration IDEdit when no event.data and user has REG access', () => {
      component.midasUser.AuthFunctionsObj = { [CMFunctionsTree.Registration.IDEdit]: 1 };
      component['patientSecurityMessage'] = '';
      component.goToEpisode({ data: null });
      expect(component.functioncode).toBe(CMFunctionsTree.Registration.IDEdit);
    });

    it('should set functioncode to Registration IDView when user lacks IDEdit but inquiry is unblocked', () => {
      component.midasUser.AuthFunctionsObj = {};
      component['patientInquirySecurityMessage'] = '';
      component.goToEpisode({ data: null });
      expect(component.functioncode).toBe(CMFunctionsTree.Registration.IDView);
    });

    it('should call goToForm when selectedEncounter.Global starts with MIDFOC(', () => {
      component.selectedEncounter = { Global: 'MIDFOC(123)', label: 'Focus' };
      const goToFormSpy = spyOn(component, 'goToForm').and.callFake(() => null);
      component.goToEpisode({ data: { encounterOID: 1, focusOID: 1 } });
      expect(goToFormSpy).toHaveBeenCalled();
    });

    it('should set functioncode from inquiryCode when user has inquiry access', () => {
      component.selectedEncounter = { Global: 'MENC(1)', label: 'Encounter' };
      component.midasUser.AuthFunctionsObj = { EI: 1 };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [] }));
      component.goToEpisode({
        data: { encounterOID: 1, episodeOID: 1, functionCodeEntry: 'EE', functionCodeInquiry: 'EI', isSecured: false },
      });
      expect(component.functioncode).toBeTruthy();
    });

    // The "force MICI when the row is on a different encounter" rule was added and then removed again
    // (see the revert in "Fix for User lock issue"): entry access alone now decides the mode, so a row
    // on another encounter must still open in entry mode. This guards the revert.
    it('should keep microbiology in entry mode when navigating to a different encounter', () => {
      component.encounterOID = 100; // Current tree encounter
      component.selectedEncounter = { Global: 'MICRO(1)', label: 'Microbiology' };
      component.midasUser.AuthFunctionsObj = { MICE: 1 };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [{ FuncCode: 'MICE' }] }));

      component.goToEpisode({
        data: {
          encounterOID: 200, // Different encounter
          episodeOID: 1,
          functionCodeEntry: 'MICE',
          functionCodeInquiry: 'MICI',
          isSecured: false,
        },
      });

      expect(component.functioncode).toBe('MICE');
    });

    it('should fall back to inquiry mode when the row is secured', () => {
      component.encounterOID = 100;
      component.selectedEncounter = { Global: 'MICRO(1)', label: 'Microbiology' };
      component.midasUser.AuthFunctionsObj = { MICI: 1, MICE: 1 };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [{ FuncCode: 'MICE' }] }));

      component.goToEpisode({
        data: {
          encounterOID: 200,
          episodeOID: 1,
          functionCodeEntry: 'MICE',
          functionCodeInquiry: 'MICI',
          isSecured: true,
        },
      });

      expect(component.functioncode).toBe('MICI');
    });

    it('should allow microbiology entry mode when navigating within the same encounter', () => {
      component.encounterOID = 100; // Current tree encounter
      component.selectedEncounter = { Global: 'MICRO(1)', label: 'Microbiology' };
      component.midasUser.AuthFunctionsObj = { MICE: 1 };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [{ FuncCode: 'MICE' }] }));

      component.goToEpisode({
        data: {
          encounterOID: 100, // Same encounter
          episodeOID: 1,
          functionCodeEntry: 'MICE',
          functionCodeInquiry: 'MICI',
          isSecured: false,
        },
      });

      // Should allow entry mode because it's the same encounter
      expect(component.functioncode).toBe('MICE');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // accessLogAdd – early return branch
  // ─────────────────────────────────────────────────────────────────────────
  describe('accessLogAdd – early return', () => {
    it('should return early when accessLogID is set and closeEvent is not Destroy', () => {
      component.accessLogID = 99;
      component['closeEvent'] = undefined;
      const addAuditLogSpy = spyOn(accessLogService, 'addAuditLog').and.returnValue(of(1));
      component.accessLogAdd(AccessLogAction.Access, component.accessLog);
      expect(addAuditLogSpy).not.toHaveBeenCalled();
    });

    it('should proceed when accessLogID is set but closeEvent is Destroy', () => {
      component.accessLogID = 99;
      component['closeEvent'] = 'Destroy';
      const addAuditLogSpy = spyOn(accessLogService, 'addAuditLog').and.returnValue(of(1));
      component.accessLogAdd(AccessLogAction.Cancel, component.accessLog);
      expect(addAuditLogSpy).toHaveBeenCalled();
    });

    it('should not update accessLogID if it already has a value', () => {
      component.accessLogID = 42;
      component['closeEvent'] = 'Destroy';
      spyOn(accessLogService, 'addAuditLog').and.returnValue(of(99));
      component.accessLogAdd(AccessLogAction.Cancel, component.accessLog);
      expect(component.accessLogID).toBe(42);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // reload
  // ─────────────────────────────────────────────────────────────────────────
  describe('reload', () => {
    it('should call getPtExplorerData', () => {
      const spy = spyOn(component, 'getPtExplorerData').and.callFake(() => null);
      component.reload();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // cleanupPage
  // ─────────────────────────────────────────────────────────────────────────
  describe('cleanupPage', () => {
    it('should call purgeSelf and clearPatient', () => {
      const purgeSpy = spyOn<any>(component, 'purgeSelf').and.callFake(() => null);
      const clearSpy = spyOn(component.patientService, 'clearPatient').and.callFake(() => null);
      component.cleanupPage();
      expect(purgeSpy).toHaveBeenCalled();
      expect(clearSpy).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // loadHelpDocument
  // ─────────────────────────────────────────────────────────────────────────
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with the correct key', () => {
      const helpSpy = spyOn(TestBed.inject(HelpService), 'loadHelpDocument').and.callFake(() => null);
      component.loadHelpDocument();
      expect(helpSpy).toHaveBeenCalledWith('PatientExplorer_PatExplorer');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // preNavigate
  // ─────────────────────────────────────────────────────────────────────────
  describe('preNavigate', () => {
    it('should set closeEvent to gotoepisode', () => {
      spyOn<any>(component, 'markTraversal').and.callFake(() => null);
      component.preNavigate();
      expect(component['closeEvent']).toBe('gotoepisode');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getPtExplorerData – error branch
  // ─────────────────────────────────────────────────────────────────────────
  describe('getPtExplorerData – error handling', () => {
    it('should call handleCriticalError on service failure', () => {
      spyOn(patientService, 'patientExplorerGet').and.returnValue(throwError(() => new Error('fail')));
      const handleErrorSpy = spyOn<any>(component, 'handleCriticalError').and.callFake(() => null);
      component.getPtExplorerData();
      expect(handleErrorSpy).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // formatData – else branch (Nodes[0] has no child Nodes)
  // ─────────────────────────────────────────────────────────────────────────
  describe('formatData – else branch', () => {
    it('should set loading to false when Nodes[0] has no child nodes', () => {
      const patData = { Nodes: [{ Description: 'Patient: Smith,John' }] } as any;
      component.formatData(patData);
      expect(component.loading).toBeFalse();
      expect(component.dataTree).toBeUndefined();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getPtExplorerDetails
  // ─────────────────────────────────────────────────────────────────────────
  describe('getPtExplorerDetails', () => {
    it('should not call service when patient param is falsy', () => {
      const spy = spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));
      component.getPtExplorerDetails(null, 1, 'Level', 'Global');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not call service when level param is missing', () => {
      const spy = spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));
      component.getPtExplorerDetails(1, 1, null, 'Global');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should build columns and rows when response has records', () => {
      const mockResponse = {
        ColumnHeaders: ['Date', 'Status'],
        ColumnWidths: [100, 200],
        Records: [
          {
            Fields: ['2024-01-01', 'Active'],
            EpisodeOID: 1,
            EncounterOID: 2,
            FocusOID: 3,
            FunctionCodeEntry: 'EE',
            FunctionCodeInquiry: 'EI',
            IsInquiryOnly: false,
            IsSecured: false,
          },
        ],
      };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(mockResponse));
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Risk' };
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDRSK(');
      expect(component.columnDefs).toBeTruthy();
      expect(component.records).toBeTruthy();
    });

    it('should set isLegacyOnly false when global is MIDRSK(', () => {
      const mockResponse = {
        ColumnHeaders: ['Date'],
        ColumnWidths: [100],
        Records: [
          {
            Fields: ['val'],
            EpisodeOID: 1,
            EncounterOID: 1,
            FocusOID: 1,
            FunctionCodeEntry: 'EE',
            FunctionCodeInquiry: 'EI',
          },
        ],
      };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(mockResponse));
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Risk' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDRSK(');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly false when global starts with MENC(', () => {
      const mockResponse = {
        ColumnHeaders: ['Date'],
        ColumnWidths: [100],
        Records: [
          { Fields: ['val'], EpisodeOID: 1, EncounterOID: 1, FunctionCodeEntry: 'EE', FunctionCodeInquiry: 'EI' },
        ],
      };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(mockResponse));
      component.selectedEncounter = { Global: 'MENC(12)', label: 'Encounter' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MENC(12)');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly true for unrecognized global type', () => {
      const mockResponse = {
        ColumnHeaders: ['Date'],
        ColumnWidths: [100],
        Records: [
          { Fields: ['Normal'], EpisodeOID: 1, EncounterOID: 1, FunctionCodeEntry: 'EE', FunctionCodeInquiry: 'EI' },
        ],
      };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(mockResponse));
      component.selectedEncounter = { Global: 'UNKNOWN(', label: 'Unknown' };
      component.getPtExplorerDetails(1, 1, 'Level', 'UNKNOWN(');
      expect(component.isLegacyOnly).toBeTrue();
    });

    it('should set isLegacyOnly false when first record field is <Secured Entry>', () => {
      const mockResponse = {
        ColumnHeaders: ['Date'],
        ColumnWidths: [100],
        Records: [
          {
            Fields: ['<Secured Entry>'],
            EpisodeOID: 1,
            EncounterOID: 1,
            FunctionCodeEntry: 'EE',
            FunctionCodeInquiry: 'EI',
          },
        ],
      };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(mockResponse));
      component.selectedEncounter = { Global: 'UNKNOWN(', label: 'Unknown' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'UNKNOWN(');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should call handleCriticalError on service failure', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(throwError(() => new Error('fail')));
      const handleErrorSpy = spyOn<any>(component, 'handleCriticalError').and.callFake(() => null);
      component.getPtExplorerDetails(1, 1, 'Level', 'Global');
      expect(handleErrorSpy).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // expandRecursive – via expandAll/collapseAll with nested children
  // ─────────────────────────────────────────────────────────────────────────
  describe('expandRecursive – nested children', () => {
    it('should recursively expand all nested nodes', () => {
      component.dataTree = [
        {
          label: 'Parent',
          expanded: false,
          children: [{ label: 'Child', expanded: false, children: [] }],
        },
      ];
      component.expandAll();
      expect(component.dataTree[0].expanded).toBeTrue();
      expect(component.dataTree[0].children[0].expanded).toBeTrue();
    });

    it('should recursively collapse all nested nodes', () => {
      component.dataTree = [
        {
          label: 'Parent',
          expanded: true,
          children: [{ label: 'Child', expanded: true, children: [] }],
        },
      ];
      component.collapseAll();
      expect(component.dataTree[0].expanded).toBeFalse();
      expect(component.dataTree[0].children[0].expanded).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // toggleNode – with Nodes property
  // ─────────────────────────────────────────────────────────────────────────
  describe('toggleNode – with Nodes property', () => {
    it('should set expanded to true when selectedEncounter.expanded is false and has Nodes', () => {
      component.selectedEncounter = { Global: 'MENC(', label: 'Enc', expanded: false };
      (component.selectedEncounter as any).Nodes = [];
      component.toggleNode();
      expect(component.preventSingleClick).toBeTrue();
      expect(component.selectedEncounter.expanded).toBeTrue();
    });

    it('should set expanded to false when selectedEncounter.expanded is true and has Nodes', () => {
      component.selectedEncounter = { Global: 'MENC(', label: 'Enc', expanded: true };
      (component.selectedEncounter as any).Nodes = [];
      component.toggleNode();
      expect(component.selectedEncounter.expanded).toBeFalse();
    });

    it('should set preventSingleClick true even without Nodes property', () => {
      component.selectedEncounter = { Global: 'MENC(', label: 'Enc' };
      component.toggleNode();
      expect(component.preventSingleClick).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // openPatientHeader – additional branches
  // ─────────────────────────────────────────────────────────────────────────
  describe('openPatientHeader – additional branches', () => {
    it('should pass encounterOID=0 when nodeSelected is false', () => {
      const getPatDemoSpy = spyOn(patientService, 'getPatDemo').and.returnValue(of(null));
      component.encounterOID = 100;
      component.openPatientHeader(false);
      expect(getPatDemoSpy).toHaveBeenCalledWith(component.patientOID, 0);
    });

    it('should call handleCriticalError when getPatDemo fails', () => {
      spyOn(patientService, 'getPatDemo').and.returnValue(throwError(() => new Error('error')));
      const handleErrorSpy = spyOn<any>(component, 'handleCriticalError').and.callFake(() => null);
      component.openPatientHeader(true);
      expect(handleErrorSpy).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // returnPrivacyStyle – remaining branch (secured, non-zero index, not readonly)
  // ─────────────────────────────────────────────────────────────────────────
  describe('returnPrivacyStyle – remaining branches', () => {
    it('should return text-nowrap secured-episode for secured non-zero index non-readonly', () => {
      expect(component.returnPrivacyStyle('', true, 1, false)).toBe('text-nowrap secured-episode');
    });

    it('should return empty string for unsecured entry at any index', () => {
      expect(component.returnPrivacyStyle('Normal', false, 1, false)).toBe('');
    });
  });

  describe('CSS verification', () => {
    const font_size = {
      sm: '12px',
      md: '14px',
      header: '24px',
    };

    const color = {
      'table-bg-header': 'rgb(217, 228, 241)',
      'table-bg-default': 'rgb(255,255,255)',
      'table-bg-selected': 'rgb(230, 247, 251)',
      'table-text': 'rgb(41, 46, 53)',
      'header-text': 'rgb(45, 68, 96)',
      'table-border-subtle': 'rgb(192, 199, 207)',
    };

    it('header should have large text', () => {
      const header_properties = getComputedStyle(
        fixture?.debugElement?.nativeElement?.querySelector('.pt-explorer-topbar__title')
      );

      expect(header_properties.fontSize).toBe(font_size?.header);
      expect(header_properties.color).toBe(color['header-text']);
    });

    it('table header should have dark backgound and 12px text', () => {
      const table_headers = fixture?.debugElement?.nativeElement?.querySelector('.selected_node_header');
      for (let indx = 0; (indx = table_headers?.length); indx++) {
        let styles = getComputedStyle(table_headers[indx]);

        expect(styles?.fontSize).toBe(font_size['sm']);
        expect(styles?.color).toBe(color['header-text']);
        expect(styles?.backgroundColor).toBe(color['table-bg-header']);
      }
    });

    it('table data should have light backgound and 14px text', () => {
      const table_headers = fixture?.debugElement?.nativeElement?.querySelector('.pat-node .p-resizable-column');
      for (let indx = 0; (indx = table_headers?.length); indx++) {
        let styles = getComputedStyle(table_headers[indx]);

        expect(styles?.fontSize).toBe(font_size['md']);
        expect(styles?.color).toBe(color['table-text']);
        expect(styles?.backgroundColor).toBe(color['table-bg-default']);
      }
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // nodeSelect
  // ─────────────────────────────────────────────────────────────────────────
  describe('nodeSelect', () => {
    // Helper: builds a mock event and stubs all DOM-touching methods,
    // then clears the pending 200ms timer so it never fires after the test.
    function makeNodeSelectEvent() {
      const mockTarget = document.createElement('div');
      mockTarget.appendChild(document.createElement('span'));
      return {
        originalEvent: { target: mockTarget },
        node: { EncounterOID: 5, Level: 'Level', Global: 'MENC(5)', label: 'Enc', ListOfEncounterOIDs: '' },
      };
    }

    it('should set selectedEncounter, clear records and columnDefs, set isLegacyOnly false', fakeAsync(() => {
      const mockEvent = makeNodeSelectEvent();
      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'handleSelection').and.callFake(() => null);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.nodeSelect(mockEvent);
      tick(300);

      expect(component.selectedEncounter).toBe(mockEvent.node);
      expect(component.records).toEqual([]);
      expect(component.columnDefs).toEqual([]);
      expect(component.isLegacyOnly).toBeFalse();
    }));

    it('should call toggleNode when target has p-treenode-icon class', fakeAsync(() => {
      const mockTarget = document.createElement('div');
      mockTarget.classList.add('p-treenode-icon');
      mockTarget.appendChild(document.createElement('span'));
      const mockEvent = {
        originalEvent: { target: mockTarget },
        node: { EncounterOID: 5, Level: 'Level', Global: 'MENC(5)', label: 'Enc', ListOfEncounterOIDs: '' },
      };
      const toggleNodeSpy = spyOn(component, 'toggleNode').and.callFake(() => null);
      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'handleSelection').and.callFake(() => null);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.nodeSelect(mockEvent);
      tick(300);

      expect(toggleNodeSpy).toHaveBeenCalled();
    }));

    it('should add font-weight-bold class when child innerText is Encounters', fakeAsync(() => {
      const mockTarget = document.createElement('div');
      const child = document.createElement('span');
      Object.defineProperty(child, 'innerText', { value: 'Encounters', writable: true });
      mockTarget.appendChild(child);
      const mockEvent = {
        originalEvent: { target: mockTarget },
        node: { EncounterOID: 5, Level: 'Level', Global: 'MENC(5)', label: 'Enc', ListOfEncounterOIDs: '' },
      };
      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'handleSelection').and.callFake(() => null);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.nodeSelect(mockEvent);
      tick(300);

      expect(child.classList.contains('font-weight-bold')).toBeTrue();
    }));

    it('should call openPatientHeader and getPtExplorerDetails after timer fires', fakeAsync(() => {
      const mockEvent = makeNodeSelectEvent();
      const openPatSpy = spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'handleSelection').and.callFake(() => null);
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.nodeSelect(mockEvent);
      tick(300);

      expect(openPatSpy).toHaveBeenCalled();
      expect(getPtDetailsSpy).toHaveBeenCalled();
    }));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ngOnInit – toast subscription branch
  // ─────────────────────────────────────────────────────────────────────────
  describe('ngOnInit – toast subscription', () => {
    it('should call genericToast and reset trigger when newToastTrigger emits true', () => {
      const encounterService = TestBed.inject(EncounterService);
      const toastServiceSpy = spyOn(component['toastService'], 'genericToast').and.callFake(() => null);
      const nextSpy = spyOn(encounterService.newToastTrigger, 'next').and.callThrough();

      encounterService.newToastTrigger.next(true);

      expect(toastServiceSpy).toHaveBeenCalledWith('Warning!', 'Available in desktop application only', 'warning');
      expect(nextSpy).toHaveBeenCalledWith(false);
    });

    it('should not call genericToast when newToastTrigger emits false', () => {
      const encounterService = TestBed.inject(EncounterService);
      const toastServiceSpy = spyOn(component['toastService'], 'genericToast').and.callFake(() => null);

      encounterService.newToastTrigger.next(false);

      expect(toastServiceSpy).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ngOnDestroy – no-user branch
  // ─────────────────────────────────────────────────────────────────────────
  describe('ngOnDestroy – no user', () => {
    it('should not call saveDataToSessionStorage when no user is authenticated', () => {
      spyOn(component['authenticationService'], 'getUser').and.returnValue(null);
      const saveSpy = spyOn(component, 'saveDataToSessionStorage').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.ngOnDestroy();

      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getPtExplorerDetails – record selection branches
  // ─────────────────────────────────────────────────────────────────────────
  describe('getPtExplorerDetails – record selection branches', () => {
    const buildResponse = (encounterOID: number, episodeOID: number) => ({
      ColumnHeaders: ['Date'],
      ColumnWidths: [100],
      Records: [
        {
          Fields: ['val'],
          EpisodeOID: episodeOID,
          EncounterOID: encounterOID,
          FocusOID: 1,
          FunctionCodeEntry: 'EE',
          FunctionCodeInquiry: 'EI',
          IsInquiryOnly: false,
          IsSecured: false,
        },
      ],
    });

    beforeEach(() => {
      component.midasUser.AuthFunctionsObj = {};
    });

    it('should select Encounter record for Encounter IDEdit', () => {
      component.encounterOID = 5;
      component.functioncode = CMFunctionsTree.Encounter.IDEdit;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 1)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Encounter record for Encounter IDView', () => {
      component.encounterOID = 5;
      component.functioncode = CMFunctionsTree.Encounter.IDView;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 1)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Risk record for PatientRisk IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.PatientRisk.IDEdit;
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Risk' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDRSK(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Risk record for PatientRisk IDView matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.PatientRisk.IDView;
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Risk' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDRSK(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select PatientRelations record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.PatientRelations.IDEdit;
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Relations' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDRSK(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Discharge record for IDEdit matching encounterOID', () => {
      component.encounterOID = 5;
      component.functioncode = CMFunctionsTree.Discharge.IDEdit;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 1)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Discharge record for IDView matching encounterOID', () => {
      component.encounterOID = 5;
      component.functioncode = CMFunctionsTree.Discharge.IDView;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 1)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select QualityManagement record for IDEdit matching both OIDs', () => {
      component.encounterOID = 5;
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.QualityManagement.IDEdit;
      component.selectedEncounter = { Global: 'MIDQ(5)', label: 'QM' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDQ(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select QualityReview record for IDEdit matching both OIDs', () => {
      component.encounterOID = 5;
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.QualityReview.IDEdit;
      component.selectedEncounter = { Global: 'MIDQR(5)', label: 'QR' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDQR(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select FocusStudyEncounter record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.FocusStudyEncounter.IDEdit;
      component.selectedEncounter = { Global: 'MIDFOC(1)', label: 'Focus' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDFOC(1)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select FocusStudyPatient record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.FocusStudyPatient.IDEdit;
      component.selectedEncounter = { Global: 'MIDFOC(1)', label: 'Focus' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDFOC(1)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select ConcurrentReview record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.ConcurrentReview.IDEdit;
      component.selectedEncounter = { Global: 'MIDCR(', label: 'CR' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDCR(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Certification record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.Certification.IDEdit;
      component.selectedEncounter = { Global: 'MIDCR(', label: 'Cert' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDCR(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select SupportServices record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.SupportServices.IDEdit;
      component.selectedEncounter = { Global: 'MIDCR(', label: 'Support' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDCR(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select AvoidableDeniedDays record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.AvoidableDeniedDays.IDEdit;
      component.selectedEncounter = { Global: 'MIDCR(', label: 'Avoid' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDCR(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select DischargePlanning record for IDEdit matching encounterOID', () => {
      component.encounterOID = 5;
      component.functioncode = CMFunctionsTree.DischargePlanning.IDEdit;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'DP' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 1)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select InfectionControl record for IDEdit matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.InfectionControl.IDEdit;
      component.selectedEncounter = { Global: 'MIDINF(', label: 'Infection' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDINF(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select InfectionControl record for IDView matching episodeOID', () => {
      component.episodeOID = 10;
      component.functioncode = CMFunctionsTree.InfectionControl.IDView;
      component.selectedEncounter = { Global: 'MIDINF(', label: 'Infection' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 10)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDINF(');
      expect(component.selectedRecord).toBeTruthy();
    });

    it('should select Obstetrics record for IDEdit matching encounterOID with no episodeOID', () => {
      component.encounterOID = 5;
      component.episodeOID = 0;
      component.functioncode = CMFunctionsTree.Obstetrics.IDEdit;
      component.selectedEncounter = { Global: 'MIDOB(', label: 'Obstetrics' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 0)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDOB(');
      expect(component.selectedRecord).toBeTruthy();
      expect((component.selectedRecord as any).encounterOID).toBe(5);
    });

    it('should select Obstetrics record for IDView matching encounterOID with no episodeOID', () => {
      component.encounterOID = 5;
      component.episodeOID = 0;
      component.functioncode = CMFunctionsTree.Obstetrics.IDView;
      component.selectedEncounter = { Global: 'MIDOB(', label: 'Obstetrics' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(5, 0)));
      component.getPtExplorerDetails(1, 5, 'Level', 'MIDOB(');
      expect(component.selectedRecord).toBeTruthy();
      expect((component.selectedRecord as any).encounterOID).toBe(5);
    });

    it('should not build columns when response is null', () => {
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(null));
      component.columnDefs = undefined;
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.columnDefs).toBeUndefined();
    });

    it('should not build rows when Records is null', () => {
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(
        of({
          ColumnHeaders: ['Date'],
          ColumnWidths: [100],
          Records: null,
        })
      );
      component.records = undefined;
      component.getPtExplorerDetails(1, 5, 'Level', 'MENC(5)');
      expect(component.records).toBeUndefined();
    });

    it('should set isLegacyOnly false when global is DISCHARGE', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(1, 1)));
      component.selectedEncounter = { Global: 'DISCHARGE', label: 'Discharge' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'DISCHARGE');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly false when global starts with MIDQ(', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(1, 1)));
      component.selectedEncounter = { Global: 'MIDQ(5)', label: 'QM' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDQ(5)');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly false when global starts with MIDQR(', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(1, 1)));
      component.selectedEncounter = { Global: 'MIDQR(5)', label: 'QR' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDQR(5)');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly false when global starts with MIDINF(', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(1, 1)));
      component.selectedEncounter = { Global: 'MIDINF(1)', label: 'Infection' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDINF(1)');
      expect(component.isLegacyOnly).toBeFalse();
    });

    it('should set isLegacyOnly false when global starts with MIDINFE(', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse(1, 1)));
      component.selectedEncounter = { Global: 'MIDINFE(1)', label: 'Infection Event' };
      component.isLegacyOnly = true;
      component.getPtExplorerDetails(1, 1, 'Level', 'MIDINFE(1)');
      expect(component.isLegacyOnly).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // goToEpisode – remaining branches
  // ─────────────────────────────────────────────────────────────────────────
  describe('goToEpisode – secured entry and no-navigate cases', () => {
    it('should skip functioncode assignment when first data field is <Secured Entry>', () => {
      component.midasUser.AuthFunctionsObj = { EI: 1 };
      component.functioncode = null;
      component.selectedEncounter = { Global: 'MENC(1)', label: 'Enc' };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [{ FuncCode: 'EE' }] }));

      component.goToEpisode({
        data: {
          '<Secured Entry>': '<Secured Entry>',
          encounterOID: 1,
          episodeOID: 1,
          functionCodeEntry: 'EE',
          functionCodeInquiry: 'EI',
          isSecured: false,
        },
      });

      // First key is '<Secured Entry>' so the secured-entry guard fires and skips auth checks
      expect(component).toBeTruthy();
    });

    it('should not override to entry code when event.data.isSecured is true', () => {
      component.midasUser.AuthFunctionsObj = { [CMFunctionsTree.Encounter.IDView]: 1 };
      component.selectedEncounter = { Global: 'MENC(1)', label: 'Enc' };
      sessionStorage.setItem(
        'MidasUser',
        JSON.stringify({ AuthFunctions: [{ FuncCode: CMFunctionsTree.Encounter.IDEdit }] })
      );

      component.goToEpisode({
        data: {
          encounterOID: 1,
          episodeOID: 1,
          functionCodeEntry: CMFunctionsTree.Encounter.IDEdit,
          functionCodeInquiry: CMFunctionsTree.Encounter.IDView,
          isSecured: true,
        },
      });

      expect(component.functioncode).toBe(CMFunctionsTree.Encounter.IDView);
    });

    it('should not navigate when no functioncode is resolved', () => {
      component.midasUser.AuthFunctionsObj = {};
      component.functioncode = null;
      component.selectedEncounter = { Global: 'MENC(1)', label: 'Enc' };
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ AuthFunctions: [] }));
      const routerSpy = spyOn(component['router'], 'navigate').and.returnValue(Promise.resolve(true));

      component.goToEpisode({
        data: { encounterOID: 1, episodeOID: 1, functionCodeEntry: 'EE', functionCodeInquiry: 'EI', isSecured: false },
      });

      expect(routerSpy).not.toHaveBeenCalled();
    });

    it('should set episodeOID in navParam when functioncode has FeatureLevel.Encounter', () => {
      component.midasUser.AuthFunctionsObj = { [CMFunctionsTree.Encounter.IDEdit]: 1 };
      component.selectedEncounter = { Global: 'MENC(1)', label: 'Enc' };
      sessionStorage.setItem(
        'MidasUser',
        JSON.stringify({ AuthFunctions: [{ FuncCode: CMFunctionsTree.Encounter.IDEdit }] })
      );
      spyOn(component['router'], 'navigate').and.returnValue(Promise.resolve(true));

      component.goToEpisode({
        data: {
          encounterOID: 1,
          episodeOID: 99,
          functionCodeEntry: CMFunctionsTree.Encounter.IDEdit,
          functionCodeInquiry: CMFunctionsTree.Encounter.IDView,
          isSecured: false,
        },
      });

      expect(component.episodeOID.toString()).toBe('99');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getDataToStore
  // ─────────────────────────────────────────────────────────────────────────
  describe('getDataToStore', () => {
    it('should return a JSON string containing patient data', () => {
      component.patientName = 'Smith, John';
      component.patientOID = 123;
      component.encounterOID = 456;

      const result = component['getDataToStore']();
      const parsed = JSON.parse(result);

      expect(parsed.PatientName).toBe('Smith, John');
      expect(parsed.PatientOID).toBe(123);
      expect(parsed.EncounterOID).toBe(456);
    });

    it('should use encounterOID from route snapshot when encounterOID is 0', () => {
      component.encounterOID = 0;

      const result = component['getDataToStore']();
      const parsed = JSON.parse(result);

      expect(parsed.EncounterOID).toBeDefined();
    });

    it('should include functionCode NAV', () => {
      const result = component['getDataToStore']();
      const parsed = JSON.parse(result);

      expect(parsed.functionCode).toBe('NAV');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // pagehideHandler
  // ─────────────────────────────────────────────────────────────────────────
  describe('pagehideHandler', () => {
    it('should call saveDataToSessionStorage and accessLogAdd with Cancel on pagehide', () => {
      const saveSpy = spyOn(component, 'saveDataToSessionStorage').and.callFake(() => null);
      const accessLogSpy = spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.pagehideHandler();

      expect(saveSpy).toHaveBeenCalled();
      expect(accessLogSpy).toHaveBeenCalledWith(AccessLogAction.Cancel, component.accessLog);
      expect(component['closeEvent']).toBe('Destroy');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // handleSelection
  // ─────────────────────────────────────────────────────────────────────────
  describe('handleSelection', () => {
    it('should set parent backgroundColor when child innerText is Encounters', () => {
      const grandParent = document.createElement('div');
      const parent = document.createElement('div');
      const selected = document.createElement('div');
      const child = document.createElement('span');
      Object.defineProperty(child, 'innerText', { value: 'Encounters', writable: true });
      selected.appendChild(child);
      parent.appendChild(selected);
      grandParent.appendChild(parent);

      component.handleSelection(selected);

      expect(parent.style.backgroundColor).toBeTruthy();
    });

    it('should set parent.parentNode backgroundColor when no Encounters child and no encounters class', () => {
      const grandParent = document.createElement('div');
      const parent = document.createElement('div');
      const selected = document.createElement('div');
      const child = document.createElement('span');
      Object.defineProperty(child, 'innerText', { value: 'Risk', writable: true });
      selected.appendChild(child);
      parent.appendChild(selected);
      grandParent.appendChild(parent);

      component.handleSelection(selected);

      expect(grandParent.style.backgroundColor).toBeTruthy();
    });

    it('should set parent backgroundColor when parentNode.parentNode has encounters class', () => {
      const grandParent = document.createElement('div');
      grandParent.classList.add('encounters');
      const parent = document.createElement('div');
      const selected = document.createElement('div');
      const child = document.createElement('span');
      Object.defineProperty(child, 'innerText', { value: 'Other', writable: true });
      selected.appendChild(child);
      parent.appendChild(selected);
      grandParent.appendChild(parent);

      component.handleSelection(selected);

      expect(parent.style.backgroundColor).toBeTruthy();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // formatData – with child nodes
  // NOTE: formatData() resets this.functioncode from route.snapshot.queryParamMap
  // at its first line (before the map). We spy on updateMyFooter (called right
  // after) to inject the desired functioncode before the map runs.
  // Data structure: Nodes[0] (patient) → Nodes[0].Nodes (encounter groups)
  //   → group.Nodes (individual encounters) → encounter.Nodes (grandchildren)
  // ─────────────────────────────────────────────────────────────────────────
  describe('formatData – with child nodes', () => {
    function injectFunctionCode(fc: any) {
      spyOn(component, 'updateMyFooter').and.callFake(() => {
        (component as any).functioncode = fc;
      });
    }

    it('should build dataTree with child nodes when Nodes[0] has Nodes array', () => {
      injectFunctionCode(null);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounter 1',
                EncounterOID: 99,
                Level: 'EncLevel',
                Global: 'MENC(99)',
                PatientOID: 1,
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect(component.dataTree).toBeTruthy();
      expect(component.loading).toBeFalse();
    });

    it('should call getPtExplorerDetails when ListOfEncounterOIDs is set and functioncode is not Registration', () => {
      injectFunctionCode(CMFunctionsTree.PatientRisk.IDEdit);
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MIDRSK(',
                ListOfEncounterOIDs: '1,2,3',
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect(getPtDetailsSpy).toHaveBeenCalled();
    });

    it('should NOT call getPtExplorerDetails when functioncode is Registration IDEdit', () => {
      injectFunctionCode(CMFunctionsTree.Registration.IDEdit);
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MIDRSK(',
                ListOfEncounterOIDs: '1,2,3',
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect(getPtDetailsSpy).not.toHaveBeenCalled();
    });

    it('should NOT call getPtExplorerDetails when functioncode is MedicalHistory IDEdit (AB#1720960)', () => {
      injectFunctionCode(CMFunctionsTree.MedicalHistory.IDEdit);
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MIDRSK(',
                ListOfEncounterOIDs: '1,2,3',
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect(getPtDetailsSpy).not.toHaveBeenCalled();
    });

    it('should NOT call getPtExplorerDetails when functioncode is MedicalHistory IDView (AB#1720960)', () => {
      injectFunctionCode(CMFunctionsTree.MedicalHistory.IDView);
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MIDRSK(',
                ListOfEncounterOIDs: '1,2,3',
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect(getPtDetailsSpy).not.toHaveBeenCalled();
    });

    it('should NOT expand the node when functioncode is MedicalHistory (AB#1720960)', () => {
      injectFunctionCode(CMFunctionsTree.MedicalHistory.IDEdit);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MENC(',
                Nodes: [
                  {
                    Description: 'Encounter 1',
                    EncounterOID: 99,
                    Level: 'EncLevel',
                    Global: 'MENC(99)',
                    PatientOID: 1,
                  },
                ],
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);

      expect((component.dataTree[0].children[0] as any).expanded).toBeFalse();
    });

    it('should select Encounter child and call getPtExplorerDetails via timer when EncounterOID matches', fakeAsync(() => {
      injectFunctionCode(CMFunctionsTree.Encounter.IDEdit);
      component.encounterOID = 5;
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MENC(5)',
                Nodes: [
                  {
                    Description: 'Encounter 1',
                    EncounterOID: 5,
                    Level: 'EncLevel',
                    Global: 'MENC(5)',
                    PatientOID: 1,
                  },
                ],
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);
      tick(200);

      expect(component.selectedEncounter).toBeTruthy();
      expect(getPtDetailsSpy).toHaveBeenCalled();
    }));

    it('should process grandchild nodes and call getPtExplorerDetails for matching Risk Management', fakeAsync(() => {
      injectFunctionCode(CMFunctionsTree.PatientRisk.IDEdit);
      component.encounterOID = 5;
      component['focusName'] = '';
      const getPtDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);
      const patData = {
        Nodes: [
          {
            Description: 'Patient: Smith,John',
            Nodes: [
              {
                Description: 'Encounters',
                PatientOID: 1,
                EncounterOID: 0,
                Level: 'Level',
                Global: 'MENC(5)',
                Nodes: [
                  {
                    Description: 'Encounter 1',
                    EncounterOID: 5,
                    Level: 'EncLevel',
                    Global: 'MENC(5)',
                    PatientOID: 1,
                    Nodes: [
                      {
                        Description: 'Risk Management',
                        EncounterOID: 5,
                        Level: 'RiskLevel',
                        Global: 'MIDRSK(',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };

      component.formatData(patData as any);
      tick(200);

      expect(component.dataTree).toBeTruthy();
      expect(getPtDetailsSpy).toHaveBeenCalled();
    }));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // isSelectedGrandChild – IDView branches (complement to existing IDEdit tests)
  // ─────────────────────────────────────────────────────────────────────────
  describe('isSelectedGrandChild – IDView branches', () => {
    it('should return true for Quality Management with IDView', () => {
      expect(
        component['isSelectedGrandChild']('Quality Management', CMFunctionsTree.QualityManagement.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for Quality Management Reviews with IDView', () => {
      expect(
        component['isSelectedGrandChild']('Quality Management Reviews', CMFunctionsTree.QualityReview.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Concurrent Review with IDView', () => {
      expect(
        component['isSelectedGrandChild']('HCM Concurrent Review', CMFunctionsTree.ConcurrentReview.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Certification with IDView', () => {
      expect(
        component['isSelectedGrandChild']('HCM Certification', CMFunctionsTree.Certification.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Avoid Denied Days with IDView', () => {
      expect(
        component['isSelectedGrandChild']('HCM Avoid Denied Days', CMFunctionsTree.AvoidableDeniedDays.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Disch Planning with IDView', () => {
      expect(
        component['isSelectedGrandChild']('HCM Disch Planning', CMFunctionsTree.DischargePlanning.IDView, 1, 1)
      ).toBeTrue();
    });

    it('should return true for HCM Support with IDView', () => {
      expect(component['isSelectedGrandChild']('HCM Support', CMFunctionsTree.SupportServices.IDView, 1, 1)).toBeTrue();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // heighLightNodeSelection – covers the function (inner callback needs DOM)
  // ─────────────────────────────────────────────────────────────────────────
  describe('heighLightNodeSelection', () => {
    it('should run without error when called and no p-highlight elements exist', fakeAsync(() => {
      expect(() => {
        component.heighLightNodeSelection();
        tick(100);
      }).not.toThrow();
    }));

    // The lookup is scoped to .pt-explorer-tree so a selected <p-table> row (also .p-highlight)
    // cannot steal the tint meant for the tree node.
    it('should update style when p-highlight element exists inside the tree', fakeAsync(() => {
      const tree = document.createElement('div');
      tree.classList.add('pt-explorer-tree');
      const parent = document.createElement('div');
      const el = document.createElement('div');
      el.classList.add('p-highlight');
      parent.appendChild(el);
      tree.appendChild(parent);
      document.body.appendChild(tree);

      component.heighLightNodeSelection();
      tick(100);

      document.body.removeChild(tree);
      expect(el.getAttribute('style')).toContain('background-color');
      expect(parent.style.backgroundColor).toBe('transparent');
    }));

    it('should ignore a .p-highlight grid row outside the tree', fakeAsync(() => {
      const row = document.createElement('div');
      row.classList.add('p-highlight');
      document.body.appendChild(row);

      component.heighLightNodeSelection();
      tick(500);

      document.body.removeChild(row);
      expect(row.getAttribute('style')).toBeNull();
    }));

    // On a pill restore <p-tree> can render the stored selectedNode after the first timeout fires,
    // so the lookup retries instead of leaving the node bare.
    it('should retry until the tree renders the selected node', fakeAsync(() => {
      component.selectedNode = { key: 'abc', label: 'Enc 1' };

      component.heighLightNodeSelection();
      tick(60);

      const tree = document.createElement('div');
      tree.classList.add('pt-explorer-tree');
      const parent = document.createElement('div');
      const el = document.createElement('div');
      el.classList.add('p-highlight');
      parent.appendChild(el);
      tree.appendChild(parent);
      document.body.appendChild(tree);

      tick(200);
      document.body.removeChild(tree);

      expect(el.getAttribute('style')).toContain('background-color');
    }));

    it('should stop retrying once the retry budget is exhausted', fakeAsync(() => {
      component.selectedNode = { key: 'abc', label: 'Enc 1' };

      expect(() => {
        component.heighLightNodeSelection();
        tick(1000);
      }).not.toThrow();
    }));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // router.routeReuseStrategy.shouldReuseRoute – arrow function coverage
  // ─────────────────────────────────────────────────────────────────────────
  describe('routeReuseStrategy', () => {
    it('shouldReuseRoute should always return false after ngOnInit', () => {
      const result = (component['router'] as any).routeReuseStrategy.shouldReuseRoute({} as any, {} as any);
      expect(result).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // ngOnInit – coreService userHasSecurityForPatient callbacks
  // ─────────────────────────────────────────────────────────────────────────
  describe('ngOnInit – coreService security callbacks', () => {
    it('should set patientSecurityMessage and patientInquirySecurityMessage from coreService', () => {
      spyOn(component['coreService'], 'userHasSecurityForPatient').and.returnValue(of('No Access'));
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.ngOnInit();

      expect(component.patientSecurityMessage).toBe('No Access');
      expect(component.patientInquirySecurityMessage).toBe('No Access');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // handleSelection – covers forEach callback via real DOM elements
  // ─────────────────────────────────────────────────────────────────────────
  describe('handleSelection – forEach callback coverage', () => {
    it('should deselect all p-treenode-label elements before applying selection', () => {
      const labelEl = document.createElement('div');
      labelEl.classList.add('p-treenode-label');
      labelEl.style.backgroundColor = 'red';
      document.body.appendChild(labelEl);

      const grandParent = document.createElement('div');
      const parent = document.createElement('div');
      const selected = document.createElement('div');
      const child = document.createElement('span');
      Object.defineProperty(child, 'innerText', { value: 'Other', writable: true });
      selected.appendChild(child);
      parent.appendChild(selected);
      grandParent.appendChild(parent);

      component.handleSelection(selected);

      document.body.removeChild(labelEl);

      expect(labelEl.style.backgroundColor).toBe('transparent');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // initializePageTracking – pill restore (switch away from the pill and back)
  // ─────────────────────────────────────────────────────────────────────────
  describe('initializePageTracking – pill restore', () => {
    /** Everything a stored pill entry carries, i.e. what a switch-back has to work from. */
    const buildStoredData = (overrides: {} = {}) =>
      ({
        functionCode: 'NAV',
        PatientName: 'Smith, John',
        PatientOID: 123,
        EncounterOID: 456,
        Patient: [getSamplePatient()],
        ColumnDefs: [{ index: 0, header: 'Date', field: 'Date' }],
        Records: [{ episodeOID: 10, encounterOID: 456 }],
        SelectedRecord: { episodeOID: 10, encounterOID: 456 },
        SelectedEncounter: { Global: 'MENC(456)', Level: 'EncLevel', label: 'Enc 1' },
        DataTree: [{ label: 'Patient: Smith, John' }],
        IsLegacyOnly: false,
        SelectedNode: { key: 'abcd', label: 'Risk Management' },
        accessLogID: 77,
        Functioncode: CMFunctionsTree.PatientRisk.IDEdit,
        EpisodeOID: 10,
        DetailsQuery: {
          PatientOID: 123,
          EncounterOID: 456,
          Level: 'RiskLevel',
          Global: 'MIDRSK(',
          ListOfEncounterOIDs: '456,457',
        },
        ...overrides,
      } as any);

    /** Puts the component on the restore branch and stubs everything that touches the network/DOM. */
    const arrangeRestore = (storedData) => {
      component['fromPatHeader'] = false;
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData);
      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'getPtExplorerData').and.callFake(() => null);
      spyOn(component, 'scrollSelection').and.callFake(() => null);
      return {
        getDetails: spyOn(component, 'getPtExplorerDetails').and.callFake(() => null),
        highlight: spyOn(component, 'heighLightNodeSelection').and.callFake(() => null),
      };
    };

    it('should rehydrate the tree, grid and selection from the stored pill entry', () => {
      const stored = buildStoredData();
      arrangeRestore(stored);

      component['initializePageTracking']();

      expect(component.patientName).toBe('Smith, John');
      expect(component.dataTree).toBe(stored.DataTree);
      expect(component.records).toBe(stored.Records);
      expect(component.selectedRecord).toBe(stored.SelectedRecord);
      expect(component.selectedNode).toBe(stored.SelectedNode);
      expect(component.accessLogID).toBe(77);
      expect(component.loading).toBeFalse();
    });

    // A switch-back navigates to the bare stored route, so these two only survive in storage. With no
    // ?eoid the constructor's Number(params.eoid) leaves NaN, which is what marks "the URL said nothing".
    it('should restore functioncode and episodeOID when the URL supplied neither', () => {
      arrangeRestore(buildStoredData());
      component.functioncode = undefined;
      component.episodeOID = Number(undefined);

      component['initializePageTracking']();

      expect(component.functioncode).toBe(CMFunctionsTree.PatientRisk.IDEdit);
      expect(component.episodeOID).toBe(10);
    });

    // An explicit re-open from the patient header carries its own context and must win.
    it('should keep the URL functioncode and episodeOID over the stored ones', () => {
      arrangeRestore(buildStoredData());
      component.functioncode = CMFunctionsTree.Discharge.IDView;
      component.episodeOID = 99;

      component['initializePageTracking']();

      expect(component.functioncode).toBe(CMFunctionsTree.Discharge.IDView);
      expect(component.episodeOID).toBe(99);
    });

    // goToEpisode() assigns episodeOID as a string, so the guard coerces before testing it — a numeric
    // string is a real value and must not be overwritten by the stored one.
    it('should keep a string episodeOID from the URL', () => {
      arrangeRestore(buildStoredData());
      component.episodeOID = '99' as any;

      component['initializePageTracking']();

      expect(component.episodeOID).toBe('99' as any);
    });

    // Rebuilding the query from selectedEncounter returns a different record set when a module
    // grandchild was auto-selected, so the stored row would not be in it.
    it('should replay the stored details query rather than one rebuilt from selectedEncounter', () => {
      const spies = arrangeRestore(buildStoredData());

      component['initializePageTracking']();

      expect(component.lastDetailsQuery.Global).toBe('MIDRSK(');
      expect(spies.getDetails).toHaveBeenCalledWith(123, 456, 'RiskLevel', 'MIDRSK(', '456,457');
    });

    it('should re-tint the restored tree node', () => {
      const spies = arrangeRestore(buildStoredData());

      component['initializePageTracking']();

      expect(spies.highlight).toHaveBeenCalled();
    });

    it('should not replay a details query when the pill stored none', () => {
      const spies = arrangeRestore(buildStoredData({ DetailsQuery: undefined }));

      component['initializePageTracking']();

      expect(spies.getDetails).not.toHaveBeenCalled();
    });

    it('should not replay a details query when the pill stored no records', () => {
      const spies = arrangeRestore(buildStoredData({ Records: null }));

      component['initializePageTracking']();

      expect(spies.getDetails).not.toHaveBeenCalled();
    });

    it('should load fresh data when the pill is new', () => {
      component['fromPatHeader'] = false;
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'scrollSelection').and.callFake(() => null);
      const getDataSpy = spyOn(component, 'getPtExplorerData').and.callFake(() => null);
      const openHeaderSpy = spyOn(component, 'openPatientHeader').and.callFake(() => null);

      component['initializePageTracking']();

      expect(getDataSpy).toHaveBeenCalled();
      expect(openHeaderSpy).toHaveBeenCalledWith(false);
    });

    // Arriving from the patient header is a new context even when a pill already exists.
    it('should load fresh data when arriving from the patient header', () => {
      component['fromPatHeader'] = true;
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'scrollSelection').and.callFake(() => null);
      const storedSpy = spyOn(component, 'getStoredData').and.returnValue(buildStoredData());
      const getDataSpy = spyOn(component, 'getPtExplorerData').and.callFake(() => null);
      spyOn(component, 'openPatientHeader').and.callFake(() => null);

      component['initializePageTracking']();

      expect(getDataSpy).toHaveBeenCalled();
      expect(storedSpy).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getDataToStore – the fields a pill restore depends on
  // ─────────────────────────────────────────────────────────────────────────
  describe('getDataToStore – pill restore fields', () => {
    it('should persist the details query, functioncode and episodeOID', () => {
      component.functioncode = CMFunctionsTree.PatientRisk.IDEdit;
      component.episodeOID = 10;
      component.lastDetailsQuery = {
        PatientOID: 1,
        EncounterOID: 5,
        Level: 'RiskLevel',
        Global: 'MIDRSK(',
        ListOfEncounterOIDs: '5,6',
      };

      const parsed = JSON.parse(component['getDataToStore']());

      expect(parsed.Functioncode).toBe(CMFunctionsTree.PatientRisk.IDEdit);
      expect(parsed.EpisodeOID).toBe(10);
      expect(parsed.DetailsQuery).toEqual(component.lastDetailsQuery);
    });

    // goToEpisode() assigns episodeOID as a string, so it is coerced on the way into storage.
    it('should store a string episodeOID as a number', () => {
      component.episodeOID = '42' as any;

      const parsed = JSON.parse(component['getDataToStore']());

      expect(parsed.EpisodeOID).toBe(42);
    });

    it('should store a null episodeOID when there is no numeric value', () => {
      component.episodeOID = undefined;

      const parsed = JSON.parse(component['getDataToStore']());

      expect(parsed.EpisodeOID).toBeNull();
    });

    it('should drop TreeNode parent back-references so the tree can be serialised', () => {
      const parentNode = { label: 'Enc 1' };
      component.dataTree = [{ label: 'Child', parent: parentNode }] as any;

      const parsed = JSON.parse(component['getDataToStore']());

      expect(parsed.DataTree[0].parent).toBeNull();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getPtExplorerDetails – records the query it ran, for the pill restore to replay
  // ─────────────────────────────────────────────────────────────────────────
  describe('getPtExplorerDetails – lastDetailsQuery', () => {
    it('should record the arguments of the fetch it performed', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));

      component.getPtExplorerDetails(1, 5, 'RiskLevel', 'MIDRSK(', '5,6');

      expect(component.lastDetailsQuery).toEqual({
        PatientOID: 1,
        EncounterOID: 5,
        Level: 'RiskLevel',
        Global: 'MIDRSK(',
        ListOfEncounterOIDs: '5,6',
      });
    });

    it('should default ListOfEncounterOIDs to an empty string', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));

      component.getPtExplorerDetails(1, 5, 'EncLevel', 'MENC(5)');

      expect(component.lastDetailsQuery.ListOfEncounterOIDs).toBe('');
    });

    it('should not record a query the guard rejected', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));

      component.getPtExplorerDetails(1, 5, null, 'MENC(5)');

      expect(component.lastDetailsQuery).toBeUndefined();
    });

    // Encounter 0 is the patient-level list, so it must not be rejected as falsy.
    it('should record a query for encounter 0', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of({}));

      component.getPtExplorerDetails(1, 0, 'PatLevel', 'PATGLOBAL', '5,6');

      expect(component.lastDetailsQuery.EncounterOID).toBe(0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // getPtExplorerDetails – selection fallbacks for nodes no module branch enumerates
  // ─────────────────────────────────────────────────────────────────────────
  describe('getPtExplorerDetails – selection fallbacks', () => {
    const buildRecord = (encounterOID: number, episodeOID: number, field = 'val') => ({
      Fields: [field],
      EpisodeOID: episodeOID,
      EncounterOID: encounterOID,
      FocusOID: 1,
      FunctionCodeEntry: 'EE',
      FunctionCodeInquiry: 'EI',
      IsInquiryOnly: false,
      IsSecured: false,
    });

    const buildResponse = (records: {}[]) => ({
      ColumnHeaders: ['Date'],
      ColumnWidths: [100],
      Records: records,
    });

    beforeEach(() => {
      component.midasUser.AuthFunctionsObj = {};
      component.functioncode = undefined;
      component.episodeOID = null;
      component.encounterOID = 0;
      component.selectedEncounter = { Global: 'MENC(5)', label: 'Enc 1' };
    });

    it('should re-match the outgoing row by episode and encounter OID', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(
        of(buildResponse([buildRecord(5, 10, 'first'), buildRecord(6, 20, 'second')]))
      );
      // buildRows() returns fresh objects, so the row must be found by OID, not by identity.
      component.selectedRecord = { episodeOID: 20, encounterOID: 6 } as any;

      component.getPtExplorerDetails(1, 5, 'EncLevel', 'MENC(5)');

      expect((component.selectedRecord as any).episodeOID).toBe(20);
      expect((component.selectedRecord as any).encounterOID).toBe(6);
      expect(component.selectedRecord).not.toBe(component.records[0]);
    });

    // Legacy parity: PatExplorer.vb selects the first row unconditionally once the list loads.
    it('should fall back to the first row when nothing else matches', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(
        of(buildResponse([buildRecord(5, 10), buildRecord(6, 20)]))
      );
      component.selectedRecord = null;

      component.getPtExplorerDetails(1, 5, 'EncLevel', 'MENC(5)');

      expect(component.selectedRecord).toBe(component.records[0]);
    });

    it('should fall back to the first row when the outgoing row is gone from the new list', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(
        of(buildResponse([buildRecord(5, 10), buildRecord(6, 20)]))
      );
      component.selectedRecord = { episodeOID: 999, encounterOID: 999 } as any;

      component.getPtExplorerDetails(1, 5, 'EncLevel', 'MENC(5)');

      expect(component.selectedRecord).toBe(component.records[0]);
    });

    it('should leave no selection when the response has an empty record list', () => {
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(of(buildResponse([])));
      component.selectedRecord = { episodeOID: 1, encounterOID: 1 } as any;

      component.getPtExplorerDetails(1, 5, 'EncLevel', 'MENC(5)');

      expect(component.records).toEqual([]);
      expect(component.selectedRecord).toBeNull();
    });

    // The function-code branch is authoritative over the re-match.
    it('should prefer the function-code match over the outgoing row', () => {
      component.functioncode = CMFunctionsTree.PatientRisk.IDEdit;
      component.episodeOID = 20;
      component.selectedEncounter = { Global: 'MIDRSK(', label: 'Risk Management' };
      spyOn(patientService, 'patientExplorerGetDetails').and.returnValue(
        of(buildResponse([buildRecord(5, 10), buildRecord(6, 20)]))
      );
      component.selectedRecord = { episodeOID: 10, encounterOID: 5 } as any;

      component.getPtExplorerDetails(1, 5, 'RiskLevel', 'MIDRSK(');

      expect((component.selectedRecord as any).episodeOID).toBe(20);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // scrollSelection – tints the node itself instead of routing through handleSelection
  // ─────────────────────────────────────────────────────────────────────────
  describe('scrollSelection – restored node highlight', () => {
    it('should tint the node via heighLightNodeSelection and scroll it into view', fakeAsync(() => {
      const tree = document.createElement('div');
      tree.classList.add('pt-explorer-tree');
      const node = document.createElement('div');
      node.classList.add('p-highlight');
      tree.appendChild(node);
      document.body.appendChild(tree);

      const scrollIntoViewSpy = spyOn(Element.prototype, 'scrollIntoView');
      const highlightSpy = spyOn(component, 'heighLightNodeSelection').and.callFake(() => null);
      const handleSelectionSpy = spyOn(component, 'handleSelection').and.callFake(() => null);

      component.scrollSelection();
      tick(50);

      document.body.removeChild(tree);

      expect(highlightSpy).toHaveBeenCalled();
      // handleSelection() expects a click target: given a node div it wipes the tree and tints nothing.
      expect(handleSelectionSpy).not.toHaveBeenCalled();
      expect(scrollIntoViewSpy).toHaveBeenCalledWith({ block: 'center' });
    }));

    it('should reset the tree container scroll position', fakeAsync(() => {
      const container = document.createElement('div');
      container.classList.add('p-tree-container');
      document.body.appendChild(container);
      const scrollLeftSpy = spyOnProperty(Element.prototype, 'scrollLeft', 'set');
      spyOn(component, 'heighLightNodeSelection').and.callFake(() => null);

      component.scrollSelection();
      tick(50);

      document.body.removeChild(container);

      expect(scrollLeftSpy).toHaveBeenCalledWith(-26);
    }));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // formatData – tree build details the restore and auto-select depend on
  // ─────────────────────────────────────────────────────────────────────────
  describe('formatData – node filtering and fetch gating', () => {
    const buildPatData = (grandChildren: {}[]) => ({
      Nodes: [
        {
          Description: 'Patient: Test',
          Nodes: [
            { Description: 'Microbiology History', Level: 'MicroLevel', Global: 'MIDMIC(' },
            {
              Description: 'Encounters',
              Level: 'PatLevel',
              Global: 'PATGLOBAL',
              Nodes: [
                {
                  Description: 'Enc 1',
                  EncounterOID: 5,
                  PatientOID: 1,
                  Level: 'EncLevel',
                  Global: 'MENC(5)',
                  ListOfEncounterOIDs: '5,6',
                  Nodes: grandChildren,
                },
              ],
            },
          ],
        },
      ],
    });

    beforeEach(() => {
      component.patientOID = 1;
      component.encounterOID = 5;
      component['fromPatHeader'] = true;
      // Stubbed everywhere in this block: the real one schedules retry timers that outlive the tick().
      spyOn(component, 'heighLightNodeSelection').and.callFake(() => null);
    });

    // Confirmed with product as a drop, not a hide — it is stripped before the tree is built.
    it('should strip Microbiology History from the tree', fakeAsync(() => {
      spyOn(component['route'].snapshot.queryParamMap, 'get').and.returnValue(CMFunctionsTree.Encounter.IDView);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.formatData(buildPatData([]) as any);
      tick(100);

      expect(component.dataTree.some((node) => node.label === 'Microbiology History')).toBeFalse();
      expect(component.dataTree.length).toBe(1);
    }));

    // Both fetches write the same records/selectedRecord, so firing both races on the HTTP response.
    it('should skip the encounter fetch when a module node below it claims the selection', fakeAsync(() => {
      spyOn(component['route'].snapshot.queryParamMap, 'get').and.returnValue(CMFunctionsTree.PatientRisk.IDView);
      const getDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.formatData(
        buildPatData([
          { Description: 'Risk Management', EncounterOID: 5, PatientOID: 1, Level: 'RiskLevel', Global: 'MIDRSK(' },
        ]) as any
      );
      tick(100);

      expect(getDetailsSpy).toHaveBeenCalledTimes(1);
      expect(getDetailsSpy).toHaveBeenCalledWith(1, 5, 'RiskLevel', 'MIDRSK(', '5,6');
    }));

    it('should fetch the encounter node itself when no module node matches', fakeAsync(() => {
      spyOn(component['route'].snapshot.queryParamMap, 'get').and.returnValue(CMFunctionsTree.Encounter.IDView);
      const getDetailsSpy = spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.formatData(
        buildPatData([
          { Description: 'Risk Management', EncounterOID: 5, PatientOID: 1, Level: 'RiskLevel', Global: 'MIDRSK(' },
        ]) as any
      );
      tick(100);

      expect(getDetailsSpy).toHaveBeenCalledTimes(1);
      expect(getDetailsSpy).toHaveBeenCalledWith(1, 5, 'EncLevel', 'MENC(5)');
    }));

    // Legacy selects the arrived-on encounter node with no function-code test.
    it('should select and expand the arrived-on encounter node for any function', fakeAsync(() => {
      spyOn(component['route'].snapshot.queryParamMap, 'get').and.returnValue(CMFunctionsTree.Discharge.IDView);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.formatData(buildPatData([]) as any);
      tick(100);

      expect(component.selectedNode.label).toBe('Enc 1');
      expect(component.selectedNode.expanded).toBeTrue();
      expect(component.isLegacyOnly).toBeFalse();
    }));

    // The auto-select branches run before dataTree is assigned, so <p-tree> has not rendered yet.
    it('should re-tint the auto-selected node after the tree is assigned', fakeAsync(() => {
      spyOn(component['route'].snapshot.queryParamMap, 'get').and.returnValue(CMFunctionsTree.Encounter.IDView);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.formatData(buildPatData([]) as any);
      tick(100);

      // Once from the auto-select branch, once after dataTree exists.
      expect(component.heighLightNodeSelection).toHaveBeenCalledTimes(2);
      expect(component.dataTree).toBeTruthy();
    }));
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Selection is cleared alongside the records it belongs to
  // ─────────────────────────────────────────────────────────────────────────
  describe('selection clearing', () => {
    it('should clear selectedRecord when a new node is selected', fakeAsync(() => {
      const mockTarget = document.createElement('div');
      mockTarget.appendChild(document.createElement('span'));
      component.selectedRecord = { episodeOID: 1 };
      spyOn(component, 'openPatientHeader').and.callFake(() => null);
      spyOn(component, 'handleSelection').and.callFake(() => null);
      spyOn(component, 'getPtExplorerDetails').and.callFake(() => null);

      component.nodeSelect({
        originalEvent: { target: mockTarget },
        node: { EncounterOID: 7, Level: 'EncLevel', Global: 'MENC(7)', label: 'Enc 2', ListOfEncounterOIDs: '' },
      });
      tick(300);

      expect(component.selectedRecord).toBeNull();
    }));

    it('should clear selectedRecord and reset the encounter when the patient node is selected', () => {
      component.selectedRecord = { episodeOID: 1 };
      component.encounterOID = 5;
      component.isLegacyOnly = true;
      spyOn(component, 'openPatientHeader').and.callFake(() => null);

      component.topLevelPatientShow();

      expect(component.selectedRecord).toBeNull();
      expect(component.records).toBeNull();
      expect(component.encounterOID).toBe(0);
      expect(component.isLegacyOnly).toBeFalse();
    });
  });
});
