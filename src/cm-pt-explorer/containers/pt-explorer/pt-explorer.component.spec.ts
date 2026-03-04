import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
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
} from 'projects/cm-midas-api';
import { PtExploreRecord } from 'src/cm-model/pt-explorer';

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
      ],
      schemas: [NO_ERRORS_SCHEMA],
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

  xdescribe(`goToForm`, () => {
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
      expect(component.returnSecurityTooltip(true, true, '6/4/2024')).toEqual(
        'You may not perform a review with a future review date.'
      );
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
});
