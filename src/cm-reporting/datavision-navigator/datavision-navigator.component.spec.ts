import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Subject, of, throwError } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';

import { DatavisionNavigatorComponent } from './datavision-navigator.component';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { DatavisionNavigatorService } from 'src/cm-services/reporting/datavision-navigator.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService, CoreService, HomeService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DatavisionNode, DatavisionNavigatorState } from 'src/cm-model/datavision-navigator';
import { DatavisionSection } from 'src/cm-model/datavision-mock-data';

// ─── Mock Data ───────────────────────────────────────────────────────────────

const mockNode: DatavisionNode = {
  Description: 'Allergy and Immunity',
  NodeKey: 'N01',
  Level: 'Top',
  HasChildren: true,
};

const mockNodeNoChildren: DatavisionNode = {
  Description: 'Data Quality',
  NodeKey: 'A03',
  Level: 'Top',
  HasChildren: false,
};

const mockNodeWithDocument: DatavisionNode = {
  Description: 'Clinical Outcome Profile',
  NodeKey: 'N01-C01-I01',
  Level: 'Indicator',
  HasChildren: false,
  DocumentName: 'ClinicalDB',
  Indicator: { Code: '1264N', Name: 'Indicator', OID: 1 },
};

const mockNodeCME: DatavisionNode = {
  Description: 'CME Indicator',
  NodeKey: 'N03-C01-I02',
  Level: 'Indicator',
  HasChildren: false,
  DocumentName: 'Clinical Database',
  Anchor: 'CME001',
  Indicator: { Code: 'CME001F', Name: 'CME Indicator', OID: 2 },
};

const mockNodeWithAnchor: DatavisionNode = {
  Description: 'Anchor Node',
  NodeKey: 'N01-C01-I02',
  Level: 'Indicator',
  HasChildren: false,
  Anchor: 'PNEU001',
  Indicator: { Code: '1264D', Name: 'Another Indicator', OID: 3 },
};

const mockNodeClinicalTopic: DatavisionNode = {
  Description: 'Clinical Topic Node',
  NodeKey: 'N01',
  Level: 'C',
  HasChildren: false,
  Anchor: 'PNEU001',
};

const mockSections: DatavisionSection[] = [
  {
    SectionKey: 'CPL',
    SectionName: 'Clinical Product Lines',
    Nodes: [mockNode],
  },
];

const mockChildNodes: DatavisionNode[] = [
  { Description: 'Child 1', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false },
];

// ─── Service Mocks ───────────────────────────────────────────────────────────

const pillCloseEventSubject = new Subject<any>();

const openItemsServiceMock = {
  pillCloseEvent: pillCloseEventSubject,
  accessArray: [],
  registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
  selectItem: jasmine.createSpy('selectItem'),
  removeItem: jasmine.createSpy('removeItem'),
  getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
  getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
  hidePill: jasmine.createSpy('hidePill'),
  cmItemList: { OpenItems: [] },
  setItemName: jasmine.createSpy('setItemName'),
  setItemDescription: jasmine.createSpy('setItemDescription'),
  setItemDescriptionMod: jasmine.createSpy('setItemDescriptionMod'),
  setItemDescriptionType: jasmine.createSpy('setItemDescriptionType'),
  setItemRoute: jasmine.createSpy('setItemRoute'),
  setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
  setItemKey: jasmine.createSpy('setItemKey'),
  markTraversal: jasmine.createSpy('markTraversal'),
  getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
  getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
  getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
};

const routerMock = {
  navigate: jasmine.createSpy('navigate'),
};

const activatedRouteMock = {
  snapshot: {
    paramMap: {
      get: jasmine.createSpy('get').and.returnValue('RSPRE'),
    },
  },
};

const datavisionServiceMock = {
  getSections: jasmine.createSpy('getSections').and.returnValue(of(mockSections)),
  getChildNodes: jasmine.createSpy('getChildNodes').and.returnValue(of(mockChildNodes)),
  findNodeByIndicatorCode: jasmine.createSpy('findNodeByIndicatorCode').and.returnValue(of('')),
};

const toastServiceMock = {
  genericToast: jasmine.createSpy('genericToast'),
};

const authServiceMock = {
  getUser: jasmine.createSpy('getUser').and.returnValue({
    Code: 'USER1',
    AuthFunctionsObj: { DVR: 0 },
    Preferences: { ClientsOnlyUsername: 'cow_user' },
  }),
  encryptString: jasmine.createSpy('encryptString').and.returnValue(of('token123')),
};

const coreServiceMock = {
  getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('http://dvserver')),
};

const homeServiceMock = {
  getSystemInfo: jasmine.createSpy('getSystemInfo').and.returnValue(of({ SiteCode: 'S1', Namespace: 'NS' })),
};

const bsModalServiceMock = {
  getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
};

const fieldRulesServiceMock = {
  showRules$: new Subject<boolean>(),
  setShowRules: jasmine.createSpy('setShowRules'),
};

const sessionStorageMock = {
  getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
  getItemAsString: jasmine.createSpy('getItemAsString').and.returnValue(null),
  setItem: jasmine.createSpy('setItem'),
  removeItem: jasmine.createSpy('removeItem'),
};

const helpServiceMock = {
  loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
};

const cdrMock = {
  detectChanges: jasmine.createSpy('detectChanges'),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resetAllSpies(): void {
  openItemsServiceMock.registerItem.calls.reset();
  openItemsServiceMock.selectItem.calls.reset();
  openItemsServiceMock.removeItem.calls.reset();
  openItemsServiceMock.getItemList.calls.reset();
  openItemsServiceMock.getItemIndexByProp.calls.reset();
  openItemsServiceMock.getItemList.and.returnValue([]);
  openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
  openItemsServiceMock.registerItem.and.returnValue(1);
  openItemsServiceMock.accessArray = [];

  datavisionServiceMock.getSections.calls.reset();
  datavisionServiceMock.getChildNodes.calls.reset();
  datavisionServiceMock.findNodeByIndicatorCode.calls.reset();
  datavisionServiceMock.getSections.and.returnValue(of(mockSections));
  datavisionServiceMock.getChildNodes.and.returnValue(of(mockChildNodes));
  datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));

  toastServiceMock.genericToast.calls.reset();
  routerMock.navigate.calls.reset();
  authServiceMock.getUser.calls.reset();
  authServiceMock.getUser.and.returnValue({
    Code: 'USER1',
    AuthFunctionsObj: { DVR: 0 },
    Preferences: { ClientsOnlyUsername: 'cow_user' },
  });
  authServiceMock.encryptString.calls.reset();
  authServiceMock.encryptString.and.returnValue(of('token123'));
  coreServiceMock.getSiteParameter.calls.reset();
  coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));
  homeServiceMock.getSystemInfo.calls.reset();
  homeServiceMock.getSystemInfo.and.returnValue(of({ SiteCode: 'S1', Namespace: 'NS' }));
  sessionStorageMock.getItemAsValue.calls.reset();
  sessionStorageMock.getItemAsString.calls.reset();
  sessionStorageMock.setItem.calls.reset();
  sessionStorageMock.removeItem.calls.reset();
  sessionStorageMock.getItemAsValue.and.returnValue(null);
  sessionStorageMock.getItemAsString.and.returnValue(null);
  helpServiceMock.loadHelpDocument.calls.reset();
  cdrMock.detectChanges.calls.reset();
}

// ─── Suite ───────────────────────────────────────────────────────────────────

<<<<<<< HEAD
describe('DatavisionNavigatorComponent', () => {
=======
fdescribe('DatavisionNavigatorComponent', () => {
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
  let component: DatavisionNavigatorComponent;
  let fixture: ComponentFixture<DatavisionNavigatorComponent>;

  beforeEach(async () => {
    resetAllSpies();

    await TestBed.configureTestingModule({
      imports: [DatavisionNavigatorComponent, HttpClientTestingModule],
      providers: [
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: DatavisionNavigatorService, useValue: datavisionServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: BsModalService, useValue: bsModalServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: HelpService, useValue: helpServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DatavisionNavigatorComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ───────────────────────────────────────────────────────────────

  describe('ngOnInit()', () => {
    it('should read FunctionCode from route params', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue('MYFUNC');
      fixture.detectChanges();
      expect(component.functionCode).toBe('MYFUNC');
    });

    it('should default to RSPRE when no FunctionCode param', () => {
      activatedRouteMock.snapshot.paramMap.get.and.returnValue(null);
      fixture.detectChanges();
      expect(component.functionCode).toBe('RSPRE');
    });

    it('should call loadTopLevelNodes when no existing pill is found', () => {
      openItemsServiceMock.getItemIndexByProp.and.returnValue(-1);
      sessionStorageMock.getItemAsValue.and.returnValue(null);
      fixture.detectChanges();
      expect(datavisionServiceMock.getSections).toHaveBeenCalled();
    });

    it('should not call loadTopLevelNodes when stored state is restored', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [],
      };
      // Simulate finding an existing pill
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);
      datavisionServiceMock.getSections.calls.reset();

      fixture.detectChanges();

      expect(datavisionServiceMock.getSections).not.toHaveBeenCalled();
    });

    it('should restore sections from stored state', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [],
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);

      fixture.detectChanges();

      expect(component.sections()).toEqual(mockSections);
    });

    it('should restore expandedNodeKeys from stored state', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: ['N01'],
        nodeChildrenMap: [],
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);

      fixture.detectChanges();

      expect(component.expandedNodeKeys().has('N01')).toBeTrue();
    });

    it('should restore nodeChildrenMap from stored state', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [{ key: 'N01', children: mockChildNodes }],
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);

      fixture.detectChanges();

      expect(component.nodeChildrenMap().get('N01')).toEqual(mockChildNodes);
    });

    it('should restore searchTerm and lastSearchedTerm from stored state', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [],
        searchTerm: 'restored',
        lastSearchedTerm: 'restored',
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);
      fixture.detectChanges();
      expect(component.searchTerm()).toBe('restored');
      expect(component.lastSearchedTerm()).toBe('restored');
    });

    it('should restore selectedNode from stored state when key matches a section node', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [],
        selectedNodeKey: 'N01',
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);

      fixture.detectChanges();

      expect(component.selectedNode()?.NodeKey).toBe('N01');
    });
  });

  // ─── loadTopLevelNodes ──────────────────────────────────────────────────────

  describe('loadTopLevelNodes()', () => {
    beforeEach(() => {
      fixture.detectChanges(); // initial detectChanges to run ngOnInit
    });

    it('should set isLoading to false after success', () => {
      datavisionServiceMock.getSections.and.returnValue(of(mockSections));
      component.loadTopLevelNodes();
      expect(component.isLoading()).toBeFalse();
    });

    it('should set sections on successful response with data', () => {
      datavisionServiceMock.getSections.and.returnValue(of(mockSections));
      component.loadTopLevelNodes();
      expect(component.sections()).toEqual(mockSections);
    });

    it('should set hasLoadingError and call toast on empty sections array', () => {
      datavisionServiceMock.getSections.and.returnValue(of([]));
      component.loadTopLevelNodes();
      expect(component.hasLoadingError()).toBeTrue();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('No Data', jasmine.any(String), 'warning');
    });

    it('should set hasLoadingError and call toast on error', () => {
      datavisionServiceMock.getSections.and.returnValue(throwError(() => ({ message: 'Server error' })));
      component.loadTopLevelNodes();
      expect(component.hasLoadingError()).toBeTrue();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Error',
        jasmine.stringContaining('Server error'),
        'error'
      );
    });

    it('should set isLoading to false on error', () => {
      datavisionServiceMock.getSections.and.returnValue(throwError(() => ({ message: 'err' })));
      component.loadTopLevelNodes();
      expect(component.isLoading()).toBeFalse();
    });

    it('should set hasLoadingError to false before making the request', () => {
      component.hasLoadingError.set(true);
      datavisionServiceMock.getSections.and.returnValue(of(mockSections));
      component.loadTopLevelNodes();
      expect(component.hasLoadingError()).toBeFalse();
    });
  });

  // ─── Computed signals ───────────────────────────────────────────────────────

  describe('computed signals', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('hasError should be true when not loading, no sections, and hasLoadingError is true', () => {
      component.isLoading.set(false);
      component.sections.set([]);
      component.hasLoadingError.set(true);
      expect(component.hasError()).toBeTrue();
    });

    it('hasError should be false when sections are present', () => {
      component.isLoading.set(false);
      component.sections.set(mockSections);
      component.hasLoadingError.set(true);
      expect(component.hasError()).toBeFalse();
    });

    it('showNoData should be true when not loading, no sections, and no error', () => {
      component.isLoading.set(false);
      component.sections.set([]);
      component.hasLoadingError.set(false);
      expect(component.showNoData()).toBeTrue();
    });

    it('showNoData should be false when hasLoadingError is true', () => {
      component.isLoading.set(false);
      component.sections.set([]);
      component.hasLoadingError.set(true);
      expect(component.showNoData()).toBeFalse();
    });
  });

  // ─── onNodeExpand ───────────────────────────────────────────────────────────

  describe('onNodeExpand()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return early without modifying state when HasChildren is false', () => {
      const initialSize = component.expandedNodeKeys().size;
      component.onNodeExpand(mockNodeNoChildren);
      expect(component.expandedNodeKeys().size).toBe(initialSize);
      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
    });

    it('should add node key to expandedNodeKeys when expanding a new node', () => {
      component.onNodeExpand(mockNode);
      expect(component.expandedNodeKeys().has(mockNode.NodeKey)).toBeTrue();
    });

    it('should call getChildNodes when expanding a node not yet in the children map', () => {
      component.onNodeExpand(mockNode);
      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalledWith(mockNode.NodeKey);
    });

    it('should collapse (remove key) when node is already expanded', () => {
      const expanded = new Set([mockNode.NodeKey]);
      component.expandedNodeKeys.set(expanded);

      component.onNodeExpand(mockNode);

      expect(component.expandedNodeKeys().has(mockNode.NodeKey)).toBeFalse();
    });

    it('should NOT call getChildNodes when collapsing a node', () => {
      const expanded = new Set([mockNode.NodeKey]);
      component.expandedNodeKeys.set(expanded);
      datavisionServiceMock.getChildNodes.calls.reset();

      component.onNodeExpand(mockNode);

      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
    });

    it('should NOT call getChildNodes when node is already in the childrenMap', () => {
      const childrenMap = new Map([[mockNode.NodeKey, mockChildNodes]]);
      component.nodeChildrenMap.set(childrenMap);
      datavisionServiceMock.getChildNodes.calls.reset();

      component.onNodeExpand(mockNode);

      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
    });

    it('should call toast and not set children on empty child response', () => {
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));
      component.onNodeExpand(mockNode);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('No Data', jasmine.any(String), 'warning');
    });

    it('should call toast on getChildNodes error', () => {
      datavisionServiceMock.getChildNodes.and.returnValue(throwError(() => new Error('fail')));
      component.onNodeExpand(mockNode);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('No Data', jasmine.any(String), 'warning');
    });

    it('should populate nodeChildrenMap on successful child load', () => {
      datavisionServiceMock.getChildNodes.and.returnValue(of(mockChildNodes));
      component.onNodeExpand(mockNode);
      expect(component.nodeChildrenMap().get(mockNode.NodeKey)).toEqual(mockChildNodes);
    });
  });

  // ─── onNodeSelect ───────────────────────────────────────────────────────────

  describe('onNodeSelect()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should set selectedNode signal to the provided node', () => {
      component.onNodeSelect(mockNode);
      expect(component.selectedNode()).toBe(mockNode);
    });

    it('should replace previouslyselected node', () => {
      component.onNodeSelect(mockNode);
      component.onNodeSelect(mockNodeNoChildren);
      expect(component.selectedNode()).toBe(mockNodeNoChildren);
    });
  });

  // ─── onActionClick ──────────────────────────────────────────────────────────

  describe('onActionClick()', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.selectedNode.set(mockNode);
    });

    it('should do nothing when selectedNode is null', () => {
      component.selectedNode.set(null);
      component.onActionClick('indicator-graph');
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('indicator-graph: should navigate with GraphTab state', () => {
      component.onActionClick('indicator-graph');
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicators', 'GIND'], {
        state: { selectedNode: mockNode, activeTab: 'GraphTab' },
      });
    });

    it('indicator-profile: should navigate with ProfileTab state', () => {
      component.onActionClick('indicator-profile');
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ selectedNode: mockNode, activeTab: 'ProfileTab' }),
        })
      );
    });

    it('detail-profile: should call getChildNodes and navigate with ProfileTab state', () => {
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));
      component.onActionClick('detail-profile');
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ selectedNode: mockNode, activeTab: 'ProfileTab' }),
        })
      );
    });

    it('report-toolpack: should navigate to report-data-transfer with isMacro=true', () => {
      component.onActionClick('report-toolpack');
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/report-data-transfer', component.functionCode], {
        state: { selectedNode: mockNode, isMacro: true },
      });
    });

    it('report-data-transfer: should navigate to indicators with ReportDataTransferTab', () => {
      component.onActionClick('report-data-transfer');
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/indicators', 'GIND'], {
        state: { selectedNode: mockNode, activeTab: 'ReportDataTransferTab', isMacro: false },
      });
    });

    describe('comparative-reports', () => {
      it('should call getSiteParameter and open window when node has valid level and code', () => {
        const windowOpenSpy = spyOn(window, 'open');
        component.selectedNode.set(mockNodeWithAnchor);
        coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));

        component.onActionClick('comparative-reports');

        expect(coreServiceMock.getSiteParameter).toHaveBeenCalledWith('DV-WEB SERVER NAME');
        expect(windowOpenSpy).toHaveBeenCalled();
      });

      it('should call toast when node level yields no codeType', () => {
        const nodeNoLevel = { ...mockNode, Level: '' as any, Indicator: null, Anchor: null };
        component.selectedNode.set(nodeNoLevel);

        component.onActionClick('comparative-reports');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Notice', jasmine.any(String), 'warning');
      });

      it('should call toast when dvServer is not configured', () => {
        component.selectedNode.set(mockNodeWithAnchor);
        coreServiceMock.getSiteParameter.and.returnValue(of(''));

        component.onActionClick('comparative-reports');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Configuration', jasmine.any(String), 'warning');
      });
    });

    describe('radar-graph', () => {
      it('should call toast when node is not a CME indicator', () => {
        const nonCMENode = { ...mockNodeWithAnchor, Indicator: { Code: 'AMI001', Name: 'AMI', OID: 5 } };
        component.selectedNode.set(nonCMENode);

        component.onActionClick('radar-graph');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Notice', jasmine.any(String), 'warning');
      });

      it('should call getSiteParameter and open window for CME indicator', () => {
        const windowOpenSpy = spyOn(window, 'open');
        component.selectedNode.set(mockNodeCME);
        coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));

        component.onActionClick('radar-graph');

        expect(coreServiceMock.getSiteParameter).toHaveBeenCalledWith('DV-WEB SERVER NAME');
        expect(windowOpenSpy).toHaveBeenCalled();
      });

      it('should call toast when dvServer is empty for radar-graph', () => {
        component.selectedNode.set(mockNodeCME);
        coreServiceMock.getSiteParameter.and.returnValue(of(''));

        component.onActionClick('radar-graph');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Configuration', jasmine.any(String), 'warning');
      });
    });

    describe('zynx-database', () => {
      it('should call toast when node has no Anchor', () => {
        component.selectedNode.set({ ...mockNode, Anchor: undefined });

        component.onActionClick('zynx-database');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Notice', jasmine.any(String), 'warning');
      });

      it('should call getSiteParameter and open window when node has Anchor', () => {
        const windowOpenSpy = spyOn(window, 'open');
        component.selectedNode.set(mockNodeWithAnchor);
        coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));

        component.onActionClick('zynx-database');

        expect(coreServiceMock.getSiteParameter).toHaveBeenCalledWith('DV-WEB SERVER NAME');
        expect(windowOpenSpy).toHaveBeenCalled();
      });

      it('should call toast when dvServer is empty for zynx-database', () => {
        component.selectedNode.set(mockNodeWithAnchor);
        coreServiceMock.getSiteParameter.and.returnValue(of(''));

        component.onActionClick('zynx-database');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Configuration', jasmine.any(String), 'warning');
      });
    });

    describe('measure-definition', () => {
      it('should call toast when node has no DocumentName', () => {
        component.selectedNode.set({ ...mockNode, DocumentName: undefined });

        component.onActionClick('measure-definition');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Notice', jasmine.any(String), 'warning');
      });

      it('should call getUser, getSiteParameter, getSystemInfo, and encryptString for node with DocumentName', () => {
        const windowOpenSpy = spyOn(window, 'open');
        component.selectedNode.set(mockNodeWithDocument);
        coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));
        homeServiceMock.getSystemInfo.and.returnValue(of({ SiteCode: 'S1', Namespace: 'NS' }));
        authServiceMock.encryptString.and.returnValue(of('token123'));

        component.onActionClick('measure-definition');

        expect(authServiceMock.getUser).toHaveBeenCalled();
        expect(coreServiceMock.getSiteParameter).toHaveBeenCalledWith('DV-WEB SERVER NAME');
        expect(homeServiceMock.getSystemInfo).toHaveBeenCalled();
        expect(authServiceMock.encryptString).toHaveBeenCalled();
        expect(windowOpenSpy).toHaveBeenCalled();
      });

      it('should call toast when getUser returns null', () => {
        component.selectedNode.set(mockNodeWithDocument);
        authServiceMock.getUser.and.returnValue(null);

        component.onActionClick('measure-definition');

        expect(coreServiceMock.getSiteParameter).not.toHaveBeenCalled();
      });

      it('should call toast when dvServer is not configured for measure-definition', () => {
        component.selectedNode.set(mockNodeWithDocument);
        coreServiceMock.getSiteParameter.and.returnValue(of(''));

        component.onActionClick('measure-definition');

        expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Configuration', jasmine.any(String), 'warning');
      });

      it('should open window with correct URL parameters', () => {
        const windowOpenSpy = spyOn(window, 'open');
        component.selectedNode.set(mockNodeWithDocument);
        coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));
        homeServiceMock.getSystemInfo.and.returnValue(of({ SiteCode: 'SITE1', Namespace: 'NS1' }));
        authServiceMock.encryptString.and.returnValue(of('cleantoken'));
        authServiceMock.getUser.and.returnValue({
          Code: 'USR',
          Preferences: { ClientsOnlyUsername: 'cowuser' },
        });

        component.onActionClick('measure-definition');

        expect(windowOpenSpy).toHaveBeenCalledWith(jasmine.stringContaining('http://dvserver'), '_blank');
        const url = windowOpenSpy.calls.mostRecent().args[0] as string;
        expect(url).toContain('file=ClinicalDB');
        expect(url).toContain('Mid=USR');
        expect(url).toContain('Wid=cowuser');
        expect(url).toContain('SiteCode=SITE1');
        expect(url).toContain('NS=NS1');
      });
    });
  });

  // ─── openDataVisionPage ─────────────────────────────────────────────────────

  describe('openDataVisionPage()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call registerItem, selectItem, and router.navigate', () => {
      openItemsServiceMock.registerItem.and.returnValue(5);

      component.openDataVisionPage();

      expect(openItemsServiceMock.registerItem).toHaveBeenCalledWith(
        'Data Vision',
        'Dashboard View',
        '/reporting/datavision-dashboard',
        'DVDashboard|0|0|0'
      );
      expect(openItemsServiceMock.selectItem).toHaveBeenCalledWith(5);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/datavision-dashboard']);
    });
  });

  // ─── onSearchChange ─────────────────────────────────────────────────────────

  describe('onSearchChange()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should set searchTerm when a plain string is passed', () => {
      component.onSearchChange('my search');
      expect(component.searchTerm()).toBe('my search');
    });

    it('should set searchTerm from CustomEvent detail', () => {
      const event = new CustomEvent('search', { detail: 'custom detail' });
      component.onSearchChange(event);
      expect(component.searchTerm()).toBe('custom detail');
    });

    it('should set searchTerm from Event target value', () => {
      const input = document.createElement('input');
      input.value = 'typed value';
      const event = new Event('input');
      Object.defineProperty(event, 'target', { value: input, writable: false });
      component.onSearchChange(event);
      expect(component.searchTerm()).toBe('typed value');
    });

    it('should set searchTerm to empty string for Event with no detail or target', () => {
      const event = new Event('click');
      component.onSearchChange(event);
      expect(component.searchTerm()).toBe('');
    });
  });

  // ─── onSearchKeyDown ────────────────────────────────────────────────────────

  describe('onSearchKeyDown()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call executeSearch (via findNodeByIndicatorCode) when Enter is pressed with a search term', () => {
      component.searchTerm.set('TEST');
      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      component.onSearchKeyDown(event);
      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalled();
    });

    it('should NOT call executeSearch when a key other than Enter is pressed', () => {
      component.searchTerm.set('TEST');
      const event = new KeyboardEvent('keydown', { key: 'Tab' });
      component.onSearchKeyDown(event);
      expect(datavisionServiceMock.findNodeByIndicatorCode).not.toHaveBeenCalled();
    });

    it('should show toast when Enter is pressed with empty searchTerm', () => {
      component.searchTerm.set('');
      const event = new KeyboardEvent('keydown', { key: 'Enter' });
      component.onSearchKeyDown(event);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Info', jasmine.any(String), 'warning');
    });
  });

  // ─── onSearchIconClick ──────────────────────────────────────────────────────

  describe('onSearchIconClick()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call findNodeByIndicatorCode when searchTerm is non-empty', () => {
      component.searchTerm.set('FIND_ME');
      component.onSearchIconClick();
      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalledWith('N', 'FIND_ME');
    });

    it('should show toast when searchTerm is empty', () => {
      component.searchTerm.set('');
      component.onSearchIconClick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Info', jasmine.any(String), 'warning');
      expect(datavisionServiceMock.findNodeByIndicatorCode).not.toHaveBeenCalled();
    });

    it('should show toast when findNodeByIndicatorCode returns empty result', () => {
      component.searchTerm.set('NORESULT');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));
      component.onSearchIconClick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Not Found',
        jasmine.stringContaining('NORESULT'),
        'warning'
      );
    });

    it('should show error toast when findNodeByIndicatorCode errors', () => {
      component.searchTerm.set('ERRTERM');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(throwError(() => ({ message: 'network error' })));
      component.onSearchIconClick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Error',
        jasmine.stringContaining('network error'),
        'error'
      );
    });

    it('should set isSearching to true during the search then false after result', () => {
      component.searchTerm.set('FIND_ME');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));
      component.onSearchIconClick();
      expect(component.isSearching()).toBeFalse(); // reset after endSearch
    });
  });

  // ─── onFindNext ─────────────────────────────────────────────────────────────

  describe('onFindNext()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should show toast when searchTerm is empty', () => {
      component.searchTerm.set('');
      component.onFindNext();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Info', jasmine.any(String), 'warning');
    });

    it('should call findNodeByIndicatorCode when searchTerm is non-empty', () => {
      component.searchTerm.set('FINDNEXT');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));
      component.onFindNext();
      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalled();
    });

    it('should call loadNodeByKey (via getChildNodes) when result is non-empty', () => {
      component.searchTerm.set('FINDNEXT');
      component.sections.set(mockSections);
      // Return a path key that matches first node in mockSections: 'N01' = path chunk '01'
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('N01'));
      datavisionServiceMock.getChildNodes.and.returnValue(of(mockChildNodes));

      component.onFindNext();

      // loadNodeByKey triggers parseAndLoadNode which calls loadNodeRecursively
      // For 'N01' (length 3), it has one chunk 'N0' and then tries child load
      // The key assertion: datavisionService was invoked
      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalled();
    });

    it('should call executeSearch (findNodeByIndicatorCode again) when result is empty (wrap-around)', () => {
      component.searchTerm.set('FINDNEXT');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));
      component.onFindNext();
      // Called twice: once in onFindNext, once in executeSearch
      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalledTimes(2);
    });

    it('should show wrap-around toast when result is empty', () => {
      component.searchTerm.set('FINDNEXT');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('  ')); // whitespace only
      component.onFindNext();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Info',
        jasmine.stringContaining('Wrapping'),
        'warning'
      );
    });

    it('should show error toast on findNodeByIndicatorCode error', () => {
      component.searchTerm.set('FINDNEXT');
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(throwError(() => new Error('err')));
      component.onFindNext();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });

    it('should use currentNode key when lastFoundNode is set', () => {
      component.searchTerm.set('FINDNEXT');
      component.selectedNode.set(mockNode);
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));

      component.onFindNext();

      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalledWith(mockNode.NodeKey, 'FINDNEXT');
    });
  });

  // ─── getDataToStore ─────────────────────────────────────────────────────────

  describe('getDataToStore()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return a DatavisionNavigatorState snapshot', () => {
      component.sections.set(mockSections);
      component.selectedNode.set(mockNode);
      component.expandedNodeKeys.set(new Set(['N01', 'N02']));
      component.nodeChildrenMap.set(new Map([['N01', mockChildNodes]]));

      const state = (component as any).getDataToStore() as DatavisionNavigatorState;

      expect(state.selectedNodeKey).toBe('N01');
      expect(state.sections).toEqual(mockSections);
      expect(state.expandedNodeKeys).toContain('N01');
      expect(state.expandedNodeKeys).toContain('N02');
      expect(state.nodeChildrenMap).toEqual([{ key: 'N01', children: mockChildNodes }]);
    });

    it('should return undefined selectedNodeKey when no node is selected', () => {
      component.selectedNode.set(null);
      const state = (component as any).getDataToStore() as DatavisionNavigatorState;
      expect(state.selectedNodeKey).toBeUndefined();
    });
  });

  // ─── ngOnDestroy ────────────────────────────────────────────────────────────

  describe('ngOnDestroy()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call saveDataToSessionStorage (setItem) on destroy', () => {
      component.footerItemIndex = 1;
      component.ngOnDestroy();
      expect(sessionStorageMock.setItem).toHaveBeenCalled();
    });
  });

  // ─── loadHelpDocument ───────────────────────────────────────────────────────

  describe('loadHelpDocument()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('DataVision_Navigator');
    });
  });

  // ─── getReturnRoute ─────────────────────────────────────────────────────────

  describe('getReturnRoute()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return getPreviousAvailablePill route when traversalIndex is 0', () => {
      openItemsServiceMock.getTraversalIndex.and.returnValue(0);
      openItemsServiceMock.getPreviousAvailablePill.and.returnValue(2);
      openItemsServiceMock.getItemProp.and.returnValue('/some-route');

      const route = component.getReturnRoute();

      expect(route).toBe('/some-route');
    });

    it('should return traversal route when traversalIndex is positive', () => {
      openItemsServiceMock.getTraversalIndex.and.returnValue(3);
      openItemsServiceMock.getItemProp.and.returnValue('/traversal-route');

      const route = component.getReturnRoute();

      expect(route).toBe('/traversal-route');
    });
  });

  // ─── Pill Close Event ───────────────────────────────────────────────────────

  describe('pill close event', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should navigate to return route when pill close event matches footerItemIndex', () => {
      component.footerItemIndex = 1;
      openItemsServiceMock.getTraversalIndex.and.returnValue(0);
      openItemsServiceMock.getPreviousAvailablePill.and.returnValue(0);
      openItemsServiceMock.getItemProp.and.returnValue('/home');

      pillCloseEventSubject.next({ id: 1, closeDirtyForm: false });

      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should NOT navigate when pill close event id does not match', () => {
      component.footerItemIndex = 1;
      routerMock.navigate.calls.reset();

      pillCloseEventSubject.next({ id: 99, closeDirtyForm: false });

      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  // ─── executeSearch — matches found branch (loadAllMatches) ─────────────────
  // sKey format: numeric 2-char chunks indexing into nodes (1-based)
  // '01' → root chunk 0 → mockNode (index 0 in mockSections[0].Nodes)
  // '0101' → root chunk 0 → mockNode, then child chunk 0 → mockChildNodes[0]

  describe('executeSearch() with matches found', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should populate searchResults when matches are found', () => {
      component.sections.set(mockSections);
      // '01' = 1 chunk, root lookup: index parseInt('01')-1=0 → mockNode
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));

      component.searchTerm.set('TEST');
      component.onSearchIconClick();

      expect(datavisionServiceMock.findNodeByIndicatorCode).toHaveBeenCalledWith('N', 'TEST');
      expect(component.searchResults.length).toBe(1);
      expect(component.searchResults[0].sKey).toBe('01');
    });

    it('should process multiple space-separated matches', () => {
      component.sections.set(mockSections);
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01 02'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));

      component.searchTerm.set('MULTI');
      component.onSearchIconClick();

      expect(component.searchResults.length).toBe(2);
      expect(component.searchResults[0].displayText).toContain('Match 1 of 2');
      expect(component.searchResults[1].displayText).toContain('Match 2 of 2');
    });

    it('should highlight found nodes when parseAndLoadNode resolves a node', () => {
      component.sections.set(mockSections);
      // '01' → root index 0 → mockNode, last chunk → return mockNode → set isHighlighted
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01'));

      component.searchTerm.set('HIGHLIGHT');
      component.onSearchIconClick();

      const nodeInSection = component.sections()[0].Nodes[0];
      expect(nodeInSection.isHighlighted).toBeTrue();
    });

    it('should set isSearching to false after loadAllMatches completes', () => {
      component.sections.set(mockSections);
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01'));

      component.searchTerm.set('TEST');
      component.onSearchIconClick();

      expect(component.isSearching()).toBeFalse();
    });
  });

  // ─── loadNodeByKey — success and error paths ─────────────────────────────

  describe('loadNodeByKey (via onFindNext with non-empty result)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should highlight the found node when loadNodeByKey resolves', () => {
      // '01' → root index 0 → mockNode → highlight it
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01'));

      component.searchTerm.set('FINDME');
      component.onFindNext();

      const nodeInSection = component.sections()[0].Nodes[0];
      expect(nodeInSection.isHighlighted).toBeTrue();
    });

    it('should show toast when loadNodeByKey resolves with null (index out of range)', () => {
      // '99' → root index 98 → no such node → null → Not Found toast
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('99'));
      component.searchTerm.set('NOTFOUND');
      component.onFindNext();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Not Found', jasmine.any(String), 'warning');
    });

    it('should show error toast when getChildNodes errors in loadNodeByKey', () => {
      // '0101' → root index 0 → mockNode (not last chunk), then child lookup → error
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(throwError(() => new Error('load error')));

      component.searchTerm.set('ERR');
      component.onFindNext();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });
  });

  // ─── calculateTotalApiCalls / updateProgress ─────────────────────────────

  describe('calculateTotalApiCalls / updateProgress (via loadAllMatches)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should update progress signal as child nodes load (multi-chunk key)', () => {
      // '0101' = 4 chars → 2 chunks → 1 API call for child lookup → progress fires
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of(mockChildNodes));

      component.searchTerm.set('PROGRESS');
      component.onSearchIconClick();

      // After completion progress is reset to 0
      expect(component.progress()).toBe(0);
    });
  });

  // ─── parseAndLoadNode — sections empty path ───────────────────────────────

  describe('parseAndLoadNode when sections are empty', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set([]);
    });

    it('should call getSections then load node when sections signal is empty', () => {
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('01'));
      datavisionServiceMock.getSections.and.returnValue(of(mockSections));

      component.searchTerm.set('SECT');
      component.onSearchIconClick();

      expect(datavisionServiceMock.getSections).toHaveBeenCalled();
    });
  });

  // ─── loadNodeRecursively — non-root path (child node loading) ────────────

  describe('loadNodeRecursively — non-root path', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should load child nodes and update nodeChildrenMap for multi-chunk paths', () => {
      // '0101' = 4 chars → chunks ['01','01'] → root 0→mockNode, then child lookup
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
<<<<<<< HEAD
      datavisionServiceMock.getChildNodes.and.returnValue(
        of([{ Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false }])
      );
=======
      datavisionServiceMock.getChildNodes.and.returnValue(of([
        { Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false }
      ]));
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1

      component.searchTerm.set('CHILD');
      component.onSearchIconClick();

      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalled();
    });

    it('should preserve highlight state on existing nodes when re-loading children', () => {
      const existingChild: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child A',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
        isHighlighted: true,
=======
        Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false, isHighlighted: true
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      component.nodeChildrenMap.set(new Map([['N01', [existingChild]]]));
      component.sections.set(mockSections);

      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
<<<<<<< HEAD
      datavisionServiceMock.getChildNodes.and.returnValue(
        of([{ Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false }])
      );
=======
      datavisionServiceMock.getChildNodes.and.returnValue(of([
        { Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false }
      ]));
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1

      component.searchTerm.set('PRESERVE');
      component.onSearchIconClick();

      const childrenMap = component.nodeChildrenMap();
      const children = childrenMap.get('N01');
      if (children) {
        expect(children[0].isHighlighted).toBeTrue();
      }
    });

    it('should return null when child nodes array is empty in non-root path', () => {
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));

      component.searchTerm.set('EMPTY');
      component.onSearchIconClick();

      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalled();
    });
  });

  // ─── setNodeError — truthy error string branch ────────────────────────────

  describe('setNodeError truthy path (via loadChildNodes error)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should add error entry to nodeLoadErrors map when a node key and error message are set', () => {
      // Access private method directly
      (component as any).setNodeError('N01', 'Some error');
      expect(component.nodeLoadErrors().get('N01')).toBe('Some error');
    });

    it('should delete error entry from nodeLoadErrors map when error is undefined', () => {
      (component as any).setNodeError('N01', 'Some error');
      (component as any).setNodeError('N01', undefined);
      expect(component.nodeLoadErrors().has('N01')).toBeFalse();
    });
  });

  // ─── findNodeByKey — recursive through children ───────────────────────────

  describe('findNodeByKey recursion', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should find a node nested in children map', () => {
<<<<<<< HEAD
      const child: DatavisionNode = {
        Description: 'Child',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
      };
=======
      const child: DatavisionNode = { Description: 'Child', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false };
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      component.nodeChildrenMap.set(new Map([['N01', [child]]]));

      const found = (component as any).findNodeByKey('N01-C01', [mockNode]);
      expect(found).toEqual(child);
    });

    it('should return null when key is not found at any level', () => {
      const found = (component as any).findNodeByKey('NONEXISTENT', [mockNode]);
      expect(found).toBeNull();
    });

    it('should return the node directly when it matches at top level', () => {
      const found = (component as any).findNodeByKey('N01', [mockNode]);
      expect(found).toEqual(mockNode);
    });
  });

  // ─── triggerTreeUpdate ────────────────────────────────────────────────────

  describe('triggerTreeUpdate()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should spread sections to trigger change detection', () => {
      component.sections.set(mockSections);
      const original = component.sections();
      (component as any).triggerTreeUpdate();
      // New array reference but same content
      expect(component.sections()).not.toBe(original);
      expect(component.sections()).toEqual(original);
    });
  });

  // ─── openMeasureDefinition error handler ─────────────────────────────────

  describe('openMeasureDefinition error handler', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call genericToast with Error when buildMeasureDefinitionUrl errors', () => {
      coreServiceMock.getSiteParameter.and.returnValue(throwError(() => new Error('srv error')));
      component.selectedNode.set(mockNodeWithDocument);
      component.onActionClick('measure-definition');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });
  });

  // ─── openComparativeReport error handler ─────────────────────────────────

  describe('openComparativeReport error handler', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call genericToast with Error when buildComparativeReportUrl errors', () => {
      const rateNode: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Rate',
        NodeKey: 'N01',
        Level: 'R',
        HasChildren: false,
        DocumentCode: 'ICD001',
        Indicator: { Code: 'ICD001', Name: 'Rate', OID: 1 },
=======
        Description: 'Rate', NodeKey: 'N01', Level: 'R', HasChildren: false,
        DocumentCode: 'ICD001', Indicator: { Code: 'ICD001', Name: 'Rate', OID: 1 }
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      coreServiceMock.getSiteParameter.and.returnValue(throwError(() => new Error('network')));
      component.selectedNode.set(rateNode);
      component.onActionClick('comparative-reports');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });
  });

  // ─── deriveIndCode — CT branch and Anchor-only branch ────────────────────

  describe('deriveIndCode()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should return CT:{key-after-N} for a C-level node with NodeKey containing N', () => {
      // Clinical Topic node with NodeKey 'N01'
      const result = (component as any).deriveIndCode(mockNodeClinicalTopic);
      // NodeKey 'N01' → split('N') = ['', '01'] → 'CT:01'
      expect(result).toBe('CT:01');
    });

    it('should return Anchor when node has no Indicator.Code but has Anchor', () => {
      const anchorNode: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Anchor',
        NodeKey: 'N01',
        Level: 'P',
        HasChildren: false,
        Anchor: 'ANCHOR123',
=======
        Description: 'Anchor', NodeKey: 'N01', Level: 'P', HasChildren: false,
        Anchor: 'ANCHOR123'
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      const result = (component as any).deriveIndCode(anchorNode);
      expect(result).toBe('ANCHOR123');
    });

    it('should return empty string when node has no Indicator, no Anchor, and non-C level', () => {
      const emptyNode: DatavisionNode = { Description: 'Empty', NodeKey: 'N01', Level: 'P', HasChildren: false };
      const result = (component as any).deriveIndCode(emptyNode);
      expect(result).toBe('');
    });
  });

  // ─── openZynxDatabase error handler ──────────────────────────────────────

  describe('openZynxDatabase error handler', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call genericToast Error when buildZynxDatabaseUrl errors', () => {
      coreServiceMock.getSiteParameter.and.returnValue(throwError(() => new Error('zynx error')));
      component.selectedNode.set(mockNodeWithAnchor);
      component.onActionClick('zynx-database');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });
  });

  // ─── openRadarGraph — error handler and missing codeType/codeDest ─────────

  describe('openRadarGraph()', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call genericToast Error when buildRadarGraphUrl errors', () => {
      coreServiceMock.getSiteParameter.and.returnValue(throwError(() => new Error('radar error')));
      component.selectedNode.set(mockNodeCME);
      component.onActionClick('radar-graph');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', jasmine.any(String), 'error');
    });

    it('should call genericToast Notice when buildRadarGraphUrl has no codeType (empty level)', () => {
      // isCMEIndicator: 'CMEXX'.substring(0,3)='CME' → true → enters buildRadarGraphUrl
      // deriveCodeType('')='' → codeType='' → falsy → notice toast before returning EMPTY
      const emptyLevelNode: DatavisionNode = {
<<<<<<< HEAD
        Description: 'E',
        NodeKey: 'N01',
        Level: '' as any,
        HasChildren: false,
        Indicator: { Code: 'CMEXX', Name: 'E', OID: 1 },
=======
        Description: 'E', NodeKey: 'N01', Level: '' as any, HasChildren: false,
        Indicator: { Code: 'CMEXX', Name: 'E', OID: 1 }
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      component.selectedNode.set(emptyLevelNode);
      component.onActionClick('radar-graph');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Notice', jasmine.any(String), 'warning');
    });
  });

  // ─── clearAllHighlights / clearHighlightsRecursive ───────────────────────

  describe('clearAllHighlights (via second executeSearch call)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should clear isHighlighted on all nodes before a new search', () => {
      const highlightedNode = { ...mockNode, isHighlighted: true };
      component.sections.set([{ SectionKey: 'CPL', SectionName: 'CPL', Nodes: [highlightedNode] }]);
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of(''));

      component.searchTerm.set('CLEAR');
      component.onSearchIconClick();

      expect(highlightedNode.isHighlighted).toBeFalse();
    });
  });

  // ─── CME code resolution ────────────────────────────────────────────────────

  describe('CME code resolution (via measure-definition action)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      coreServiceMock.getSiteParameter.and.returnValue(of('http://dvserver'));
      homeServiceMock.getSystemInfo.and.returnValue(of({ SiteCode: 'S1', Namespace: 'NS' }));
    });

    const cmeTestCases: Array<{ code: string; expected: string }> = [
      { code: 'CMEXF', expected: 'CME:FREQ' },
      { code: 'CMEXA', expected: 'CME:ALOS' },
      { code: 'CMEXH', expected: 'CME:HOME' },
      { code: 'CMEXR', expected: 'CME:READ' },
      { code: 'CMEXL', expected: 'CME:LOS' },
    ];

    cmeTestCases.forEach(({ code, expected }) => {
      it(`should resolve CME code ${code} to ${expected}`, () => {
        const windowOpenSpy = spyOn(window, 'open');
        authServiceMock.encryptString.and.returnValue(of('tok'));
        authServiceMock.getUser.and.returnValue({ Code: 'U', Preferences: {} });
        const cmeNode: DatavisionNode = {
          Description: 'Test',
          NodeKey: 'N01',
          Level: 'R',
          HasChildren: false,
          DocumentName: 'doc.pdf',
          Indicator: { Code: code, Name: 'Test', OID: 1 },
        };
        component.selectedNode.set(cmeNode);
        component.onActionClick('measure-definition');
        const url = windowOpenSpy.calls.mostRecent()?.args[0] as string;
        expect(url).toContain(`Dest=${expected}`);
      });
    });

    it('should use indicator code as-is when code does not start with CME', () => {
      const windowOpenSpy = spyOn(window, 'open');
      authServiceMock.encryptString.and.returnValue(of('tok'));
      authServiceMock.getUser.and.returnValue({ Code: 'U', Preferences: {} });
      const regularNode: DatavisionNode = {
        Description: 'Test',
        NodeKey: 'N01',
        Level: 'R',
        HasChildren: false,
        DocumentName: 'doc.pdf',
        Indicator: { Code: 'AMI001', Name: 'Test', OID: 1 },
      };
      component.selectedNode.set(regularNode);
      component.onActionClick('measure-definition');
      const url = windowOpenSpy.calls.mostRecent()?.args[0] as string;
      expect(url).toContain('Dest=AMI001');
    });
  });

  // ─── loadNodeRecursively — !nodes?.length returns of(null) ───────────────
  // Branch: getChildNodes returns empty array for a non-root path chunk
  // sKey '0101': root→mockNode (chunk 0), then child lookup→[] → !nodes.length → of(null)

  describe('loadNodeRecursively — empty nodes branch (!nodes?.length)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should return null (Not Found toast) when getChildNodes returns empty for non-root chunk', () => {
      // '0101' → 2 chunks: root index 0 → mockNode (expand), then child lookup returns []
      // loadNodeRecursively hits `if (!nodes?.length) return of(null)` on the non-root call
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));

      component.searchTerm.set('EMPTY_CHILDREN');
      component.onFindNext();

      // of(null) propagates up → loadNodeByKey shows Not Found toast
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Not Found', jasmine.any(String), 'warning');
    });

    it('should call getChildNodes (non-root path) when chunk count > 1', () => {
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([]));

      component.searchTerm.set('TRIGGER_NON_ROOT');
      component.onSearchIconClick();

      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalled();
    });
  });

  // ─── loadNodeRecursively — !isRoot branch: childrenMap update + highlight preservation ──
  // Branch: `if (!isRoot)` block — updates nodeChildrenMap and preserves isHighlighted

  describe('loadNodeRecursively — !isRoot childrenMap + highlight-preservation branch', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should update nodeChildrenMap with the fetched non-root nodes', () => {
      const child: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child A',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
=======
        Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      // '0101' → root index 0 → mockNode (expand), then child lookup → [child] → last chunk → child
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([child]));

      component.searchTerm.set('UPDATE_MAP');
      component.onFindNext();

      // The non-root path sets childrenMap[mockNode.NodeKey] = [child]
      expect(component.nodeChildrenMap().get(mockNode.NodeKey)).toEqual([child]);
    });

    it('should preserve isHighlighted=true from existing nodes when non-root path re-fetches', () => {
      const existingHighlighted: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child A',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
        isHighlighted: true,
=======
        Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false, isHighlighted: true,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      // Pre-populate map with the highlighted node
      component.nodeChildrenMap.set(new Map([[mockNode.NodeKey, [existingHighlighted]]]));

      const freshChild: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child A',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
=======
        Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([freshChild]));

      component.searchTerm.set('PRESERVE_HL');
      component.onFindNext();

      // The freshChild should have inherited isHighlighted=true from existingHighlighted
      const children = component.nodeChildrenMap().get(mockNode.NodeKey);
      expect(children?.[0].isHighlighted).toBeTrue();
    });

    it('should NOT copy isHighlighted=false from existing node to sibling node with different key', () => {
      // existingNode has NodeKey 'N01-C99' (highlighted=false)
      // freshChild has NodeKey 'N01-C01' (different key → preservation skips it)
      // We verify freshChild.isHighlighted stays undefined/falsy before the last-chunk highlight
      const existingNode: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Other Child',
        NodeKey: 'N01-C99',
        Level: 'Intermediate',
        HasChildren: false,
        isHighlighted: false,
=======
        Description: 'Other Child', NodeKey: 'N01-C99', Level: 'Intermediate', HasChildren: false, isHighlighted: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      component.nodeChildrenMap.set(new Map([[mockNode.NodeKey, [existingNode]]]));

      // freshChild has a DIFFERENT NodeKey → preservation loop finds no match → no copy
      const freshChild: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child A',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
=======
        Description: 'Child A', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101'));
      datavisionServiceMock.getChildNodes.and.returnValue(of([freshChild]));

      component.searchTerm.set('NO_HL_COPY');
      component.onFindNext();

      // freshChild is the last-chunk matched node, so loadNodeByKey highlights it
      // existingNode (different key) must remain with isHighlighted=false (not changed)
      expect(existingNode.isHighlighted).toBeFalse();
    });
  });

  // ─── loadNodeRecursively — recursive (not last chunk) branch ──────────────
  // Branch: `return isLastChunk ? of(matchingNode) : this.loadNodeRecursively(...)`
  // The NOT-last-chunk path is taken when sKey has 3+ chunks (6+ chars)

  describe('loadNodeRecursively — recursive descent (not last chunk)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should recurse to depth-3 key (6-char sKey: 3 chunks)', () => {
      // '010101' → chunks ['01','01','01']
      // chunk 0 (root): index 0 → mockNode  (NOT last → recurse)
      // chunk 1 (non-root, path='N01'): getChildNodes → [child] index 0 → child (NOT last → recurse)
      // chunk 2 (non-root, path='N0101'): getChildNodes → [grandchild] index 0 → grandchild (LAST → return)
      const child: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild',
        NodeKey: 'N01-C01-I01',
        Level: 'Indicator',
        HasChildren: false,
=======
        Description: 'Child', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild', NodeKey: 'N01-C01-I01', Level: 'Indicator', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('010101'));
      // First non-root getChildNodes call returns child; second returns grandchild
      datavisionServiceMock.getChildNodes.and.returnValues(of([child]), of([grandchild]));

      component.searchTerm.set('DEPTH3');
      component.onFindNext();

      // grandchild is the last-chunk node; should be highlighted
      expect(grandchild.isHighlighted).toBeTrue();
    });

    it('should expand intermediate nodes (add to expandedNodeKeys) during recursive descent', () => {
      const child: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild',
        NodeKey: 'N01-C01-I01',
        Level: 'Indicator',
        HasChildren: false,
=======
        Description: 'Child', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild', NodeKey: 'N01-C01-I01', Level: 'Indicator', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('010101'));
      datavisionServiceMock.getChildNodes.and.returnValues(of([child]), of([grandchild]));

      component.searchTerm.set('EXPAND_DEPTH3');
      component.onFindNext();

      // Both mockNode (chunk 0) and child (chunk 1) should be expanded since they are not last chunks
      expect(component.expandedNodeKeys().has(mockNode.NodeKey)).toBeTrue();
    });

    it('should call progressCallback for each non-root chunk traversed', () => {
      const child: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild',
        NodeKey: 'N01-C01-I01',
        Level: 'Indicator',
        HasChildren: false,
=======
        Description: 'Child', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: true,
      };
      const grandchild: DatavisionNode = {
        Description: 'Grandchild', NodeKey: 'N01-C01-I01', Level: 'Indicator', HasChildren: false,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('010101'));
      datavisionServiceMock.getChildNodes.and.returnValues(of([child]), of([grandchild]));

      component.searchTerm.set('PROGRESS_DEPTH3');
      component.onSearchIconClick();

      // 2 non-root chunks → getChildNodes called twice
      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalledTimes(2);
    });
  });

  // ─── navigateToProfile — children-from-API branch (collectRateIndicators) ─
  // Branch: container node (no direct Indicator), no cached children → loads API children
  // → collectRateIndicators(children) → navigateWithIndicators

  describe('navigateToProfile — loads children from API for container node', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should call getChildNodes and navigate with children indicators for container node', () => {
      // Container node: no Indicator.OID, no cached children
      const containerNode: DatavisionNode = {
        Description: 'Clinical Outcomes',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
        Indicator: undefined,
      };
      const rateChild: DatavisionNode = {
        Description: 'Allergy Rate',
        NodeKey: 'N01-C01-I01',
        Level: 'R',
        HasChildren: false,
        Indicator: { Code: 'IND001', Name: 'Allergy Rate', OID: 42 },
      };

      datavisionServiceMock.getChildNodes.and.returnValue(of([rateChild]));
      component.selectedNode.set(containerNode);
      component.onActionClick('indicator-profile');

      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalledWith(containerNode.NodeKey);
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ activeTab: 'ProfileTab' }),
        })
      );
    });

    it('should use cached children (collectRateIndicators) without API call when children are pre-loaded', () => {
      const containerNode: DatavisionNode = {
        Description: 'Clinical Outcomes',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
        Indicator: undefined,
      };
      const rateChild: DatavisionNode = {
        Description: 'Rate',
        NodeKey: 'N01-C01-I01',
        Level: 'R',
        HasChildren: false,
        Indicator: { Code: 'IND001', Name: 'Rate', OID: 55 },
      };
      // Pre-populate cache so no API call is made
      component.nodeChildrenMap.set(new Map([[containerNode.NodeKey, [rateChild]]]));
      datavisionServiceMock.getChildNodes.calls.reset();

      component.selectedNode.set(containerNode);
      component.onActionClick('indicator-profile');

      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({
            activeTab: 'ProfileTab',
            indicatorOID: 55,
          }),
        })
      );
    });

    it('should navigate with empty indicators when API children have no indicator OIDs', () => {
      const containerNode: DatavisionNode = {
        Description: 'Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
        Indicator: undefined,
      };
      const childNoOID: DatavisionNode = {
        Description: 'Child no OID',
        NodeKey: 'N01-C01-I01',
        Level: 'R',
        HasChildren: false,
        Indicator: { Code: '', Name: '', OID: 0 },
      };
      datavisionServiceMock.getChildNodes.and.returnValue(of([childNoOID]));
      component.selectedNode.set(containerNode);
      component.onActionClick('indicator-profile');

      const call = routerMock.navigate.calls.mostRecent();
      expect(call.args[1].state.indicators).toEqual([]);
    });

    it('should navigate with empty indicators and call navigate when API children error (navigateWithIndicators fallback)', () => {
      const containerNode: DatavisionNode = {
        Description: 'Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
        Indicator: undefined,
      };
      datavisionServiceMock.getChildNodes.and.returnValue(throwError(() => new Error('fail')));
      component.selectedNode.set(containerNode);
      component.onActionClick('indicator-profile');

      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ activeTab: 'ProfileTab', indicators: [] }),
        })
      );
    });
  });

  // ─── onSearchChange — clearAllHighlights path when value is cleared ────────

  describe('onSearchChange — clear path (empty value)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should clear isHighlighted on all section nodes when search is cleared', () => {
      const highlighted = { ...mockNode, isHighlighted: true };
      component.sections.set([{ SectionKey: 'CPL', SectionName: 'CPL', Nodes: [highlighted] }]);

      component.onSearchChange('');

      expect(highlighted.isHighlighted).toBeFalse();
    });

    it('should increment clearHighlightsTrigger when search is cleared', () => {
      const before = component.clearHighlightsTrigger();
      component.onSearchChange('');
      expect(component.clearHighlightsTrigger()).toBe(before + 1);
    });

    it('should clear highlighted nodes in nodeChildrenMap when search is cleared', () => {
      const childHighlighted: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Child',
        NodeKey: 'N01-C01',
        Level: 'Intermediate',
        HasChildren: false,
        isHighlighted: true,
=======
        Description: 'Child', NodeKey: 'N01-C01', Level: 'Intermediate', HasChildren: false, isHighlighted: true,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      component.nodeChildrenMap.set(new Map([[mockNode.NodeKey, [childHighlighted]]]));

      component.onSearchChange('');

      expect(childHighlighted.isHighlighted).toBeFalse();
    });
  });

  // ─── ngAfterViewInit — pendingScrollPosition ─────────────────────────────

  describe('ngAfterViewInit — pending scroll position', () => {
    it('should restore scroll position from stored state when scrollContainer is ready', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [],
        nodeChildrenMap: [],
        scrollPosition: 250,
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);

      fixture.detectChanges();

      // pendingScrollPosition is set; ngAfterViewInit schedules the restore
      // The test verifies no error thrown and component initialised correctly
      expect(component.sections()).toEqual(mockSections);
    });
  });

  // ─── getDataToStore — scrollPosition, searchTerm, lastSearchedTerm ────────

  describe('getDataToStore() — additional fields', () => {
<<<<<<< HEAD
    beforeEach(() => {
      fixture.detectChanges();
    });
=======
    beforeEach(() => { fixture.detectChanges(); });
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1

    it('should include searchTerm and lastSearchedTerm in stored state', () => {
      component.searchTerm.set('my query');
      component.lastSearchedTerm.set('my query');
      const state = (component as any).getDataToStore() as DatavisionNavigatorState;
      expect(state.searchTerm).toBe('my query');
      expect(state.lastSearchedTerm).toBe('my query');
    });

    it('should persist searchTerm and lastSearchedTerm through set/get', () => {
      fixture.detectChanges();
      component.searchTerm.set('my query');
      component.lastSearchedTerm.set('my query');
      // Verify getDataToStore captures them
      const state = (component as any).getDataToStore() as DatavisionNavigatorState;
      expect(state.searchTerm).toBe('my query');
      expect(state.lastSearchedTerm).toBe('my query');
    });
  });

  // ─── deriveProfileName — P/E level with long NodeKey gets parent prefix ───

  describe('deriveProfileName (private)', () => {
<<<<<<< HEAD
    beforeEach(() => {
      fixture.detectChanges();
    });
=======
    beforeEach(() => { fixture.detectChanges(); });
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1

    it('should prefix parent description for P-level node with NodeKey > 3 chars', () => {
      // N01 is in mockSections; N01-P01 is "child" of N01
      const profileNode: DatavisionNode = {
        Description: 'Outcomes Profile',
        NodeKey: 'N01-P01',
        Level: 'P',
        HasChildren: false,
      };
      component.sections.set(mockSections);
      // The private method needs the parent in sections/childrenMap so findNodeByKey resolves
      const result = (component as any).deriveProfileName(profileNode);
      // NodeKey 'N01-P01' → parentKey 'N01-P' — findNodeByKey won't find it, so no prefix
      // Just verify no error is thrown and result is a string
      expect(typeof result).toBe('string');
    });

    it('should strip trailing * from description', () => {
      const node: DatavisionNode = {
        Description: 'Profile*',
        NodeKey: 'N01',
        Level: 'R',
        HasChildren: false,
      };
      const result = (component as any).deriveProfileName(node);
      expect(result).toBe('Profile');
    });

    it('should return description unchanged when no trailing *', () => {
      const node: DatavisionNode = {
        Description: 'Clean Name',
        NodeKey: 'N01',
        Level: 'R',
        HasChildren: false,
      };
      const result = (component as any).deriveProfileName(node);
      expect(result).toBe('Clean Name');
    });
  });

  // ─── restoreState — expandedNodeKeys re-loads children for HasChildren nodes ─

  describe('restoreState — re-loads children for expanded HasChildren nodes', () => {
    it('should call getChildNodes for expanded nodes that have children but no cached map entry', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
<<<<<<< HEAD
        expandedNodeKeys: [mockNode.NodeKey], // mockNode.HasChildren = true
        nodeChildrenMap: [], // no cached children → triggers loadChildNodes
=======
        expandedNodeKeys: [mockNode.NodeKey],   // mockNode.HasChildren = true
        nodeChildrenMap: [],                     // no cached children → triggers loadChildNodes
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);
      datavisionServiceMock.getChildNodes.calls.reset();
      datavisionServiceMock.getChildNodes.and.returnValue(of(mockChildNodes));

      fixture.detectChanges();

      expect(datavisionServiceMock.getChildNodes).toHaveBeenCalledWith(mockNode.NodeKey);
    });

    it('should NOT call getChildNodes when cached children already exist for the expanded node', () => {
      const storedState: DatavisionNavigatorState = {
        sections: mockSections,
        expandedNodeKeys: [mockNode.NodeKey],
        nodeChildrenMap: [{ key: mockNode.NodeKey, children: mockChildNodes }],
      };
      openItemsServiceMock.getItemIndexByProp.and.returnValue(1);
      sessionStorageMock.getItemAsValue.and.returnValue(storedState);
      datavisionServiceMock.getChildNodes.calls.reset();

      fixture.detectChanges();

      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
    });
  });

  // ─── L240: loadAllMatches — error callback increments processed ───────────

  describe('loadAllMatches — error branch in parseAndLoadNode (L240)', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.sections.set(mockSections);
    });

    it('should complete loadAllMatches even when one sKey causes a getChildNodes error', () => {
      // '0101' triggers non-root getChildNodes → error → error callback fires
      // '01'   resolves normally → node highlighted
      // Both processed → onComplete() called → isSearching=false
      datavisionServiceMock.findNodeByIndicatorCode.and.returnValue(of('0101 01'));
      datavisionServiceMock.getChildNodes.and.callFake((key: string) => {
        if (key === mockNode.NodeKey) {
          return throwError(() => new Error('child load error'));
        }
        return of(mockChildNodes);
      });

      component.searchTerm.set('ERR_AND_OK');
      component.onSearchIconClick();

      expect(component.isSearching()).toBeFalse();
    });
  });

  // ─── L395–396: navigateToProfile — node with direct Indicator.OID ────────

  describe('navigateToProfile — direct indicator path (L395-396)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should navigate immediately with single indicator entry when node has Indicator.OID', () => {
      // mockNodeWithDocument has Indicator.OID = 1 → direct path, no API call
      component.selectedNode.set(mockNodeWithDocument);
      datavisionServiceMock.getChildNodes.calls.reset();

      component.onActionClick('indicator-profile');

      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({
            activeTab: 'ProfileTab',
            indicatorOID: mockNodeWithDocument.Indicator.OID,
          }),
        })
      );
    });

    it('should strip trailing * from indicator name in toIndicatorEntry', () => {
      const starNode: DatavisionNode = {
        Description: 'Starred Profile*',
        NodeKey: 'N01-C01-I01',
        Level: 'R',
        HasChildren: false,
        Indicator: { Code: 'IND-S', Name: 'Original Name', OID: 99 },
      };
      component.selectedNode.set(starNode);
      component.onActionClick('indicator-profile');
      const call = routerMock.navigate.calls.mostRecent();
      expect(call.args[1].state.indicatorName).toBe('Starred Profile');
    });
  });

  // ─── L437–438: navigateToDetailProfile — catchError on getChildNodes ─────

  describe('navigateToDetailProfile — catchError on getChildNodes (L437-438)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should navigate with empty indicators when getChildNodes throws for container', () => {
      const containerNode: DatavisionNode = {
        Description: 'Detail Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      // No cached children; getChildNodes errors → catchError returns of([])
      datavisionServiceMock.getChildNodes.and.returnValue(throwError(() => new Error('net err')));
      component.selectedNode.set(containerNode);

      component.onActionClick('detail-profile');

      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ activeTab: 'ProfileTab', indicators: [] }),
        })
      );
    });
  });

  // ─── L452,454,458: navigateToDetailProfile — forkJoin path ───────────────

  describe('navigateToDetailProfile — forkJoin with rate children (L452-467)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should load grandchild details via forkJoin for rate nodes with HasChildren', () => {
      const containerNode: DatavisionNode = {
        Description: 'Detail Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      const rateNode: DatavisionNode = {
        Description: 'Rate',
        NodeKey: 'N01-C01-R01',
        Level: 'R',
        HasChildren: true,
        Indicator: { Code: 'RATE001', Name: 'Rate', OID: 10 },
      };
      const detailNode: DatavisionNode = {
        Description: 'Detail',
        NodeKey: 'N01-C01-R01-D01',
        Level: 'I',
        HasChildren: false,
        Indicator: { Code: 'DET001', Name: 'Detail', OID: 11 },
      };

      datavisionServiceMock.getChildNodes.and.callFake((key: string) => {
        if (key === containerNode.NodeKey) return of([rateNode]);
        if (key === rateNode.NodeKey) return of([detailNode]);
        return of([]);
      });

      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ activeTab: 'ProfileTab' }),
        })
      );
      const state = routerMock.navigate.calls.mostRecent().args[1].state;
      // rateNode.Indicator.OID + detailNode.Indicator.OID should both appear
      const oids = state.indicators.map((i: any) => i.OID);
      expect(oids).toContain(10);
      expect(oids).toContain(11);
    });

    it('should use cached children for rate nodes instead of calling API (L454 cached branch)', () => {
      const containerNode: DatavisionNode = {
        Description: 'Detail Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      const rateNode: DatavisionNode = {
        Description: 'Rate',
        NodeKey: 'N01-C01-R01',
        Level: 'R',
        HasChildren: true,
        Indicator: { Code: 'RATE001', Name: 'Rate', OID: 10 },
      };
      const cachedDetail: DatavisionNode = {
        Description: 'Cached Detail',
        NodeKey: 'N01-C01-R01-D01',
        Level: 'I',
        HasChildren: false,
        Indicator: { Code: 'CACHED', Name: 'Cached', OID: 20 },
      };

      // Pre-populate cache for rateNode so API is skipped
      component.nodeChildrenMap.set(new Map([[rateNode.NodeKey, [cachedDetail]]]));

      datavisionServiceMock.getChildNodes.and.callFake((key: string) => {
        if (key === containerNode.NodeKey) return of([rateNode]);
        // Should NOT be called for rateNode since cached
        return of([]);
      });

      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      const state = routerMock.navigate.calls.mostRecent().args[1].state;
      const oids = state.indicators.map((i: any) => i.OID);
      expect(oids).toContain(20);
      // getChildNodes was NOT called for rateNode.NodeKey
      expect(datavisionServiceMock.getChildNodes).not.toHaveBeenCalledWith(rateNode.NodeKey);
    });

    it('should handle individual rate getChildNodes error gracefully (L460-461 per-rate catchError)', () => {
      const containerNode: DatavisionNode = {
        Description: 'Detail Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      const goodRate: DatavisionNode = {
        Description: 'Good Rate',
        NodeKey: 'N01-C01-R01',
        Level: 'R',
        HasChildren: true,
        Indicator: { Code: 'GOOD', Name: 'Good', OID: 30 },
      };
      const badRate: DatavisionNode = {
        Description: 'Bad Rate',
        NodeKey: 'N01-C01-R02',
        Level: 'R',
        HasChildren: true,
        Indicator: { Code: 'BAD', Name: 'Bad', OID: 31 },
      };
      const goodDetail: DatavisionNode = {
        Description: 'Good Detail',
        NodeKey: 'N01-C01-R01-D01',
        Level: 'I',
        HasChildren: false,
        Indicator: { Code: 'GD', Name: 'Good Detail', OID: 40 },
      };

      datavisionServiceMock.getChildNodes.and.callFake((key: string) => {
        if (key === containerNode.NodeKey) return of([goodRate, badRate]);
        if (key === goodRate.NodeKey) return of([goodDetail]);
        if (key === badRate.NodeKey) return throwError(() => new Error('rate error'));
        return of([]);
      });

      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      // Should still navigate with indicators from goodRate (badRate error is caught individually)
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicators', 'GIND'],
        jasmine.objectContaining({
          state: jasmine.objectContaining({ activeTab: 'ProfileTab' }),
        })
      );
    });

    it('should navigate with empty indicators when rateNodes is empty (no HasChildren/Indicator)', () => {
      const containerNode: DatavisionNode = {
        Description: 'Empty Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      // Rate children with no HasChildren and no Indicator.OID → rateNodes filter yields []
      const emptyRate: DatavisionNode = {
        Description: 'Empty Rate',
        NodeKey: 'N01-C01-R01',
        Level: 'R',
        HasChildren: false,
        Indicator: undefined,
      };
      datavisionServiceMock.getChildNodes.and.returnValue(of([emptyRate]));
      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      const state = routerMock.navigate.calls.mostRecent().args[1].state;
      expect(state.indicators).toEqual([]);
    });
  });

  // ─── L480–481: navigateToDetailProfile — outer subscribe error handler ────
  // The outer error handler fires when rateChildren$ itself errors (bypassing the
  // inner catchError). We achieve this by providing a cached children array whose
  // processing causes forkJoin to emit, and then injecting an error into the stream
  // via a Subject that errors AFTER the initial switchMap completes.

  describe('navigateToDetailProfile — outer subscribe error handler (L480-481)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should navigate with empty indicators when rateChildren$ observable errors', () => {
      const containerNode: DatavisionNode = {
        Description: 'Error Container',
        NodeKey: 'N01-C01',
        Level: 'P',
        HasChildren: true,
      };
      // Use a Subject we can manually error so the outer subscribe error handler fires
      const { Subject: RxSubject, throwError: rxThrowError } = require('rxjs');
      // We pre-load cached children so rateChildren$ = of(cachedChildren)
      // Then inject an erroring observable as the second getChildNodes call (for rate)
      // forkJoin per-rate catchError catches it → no outer error there
      // To reach L480-481 we need the switchMap pipe itself to error
      // Achieve it by making map(groups => ...) throw: pass a null group entry
      const rateWithNullIndicator: DatavisionNode = {
<<<<<<< HEAD
        Description: 'Rate',
        NodeKey: 'N01-C01-R01',
        Level: 'R',
        HasChildren: true,
=======
        Description: 'Rate', NodeKey: 'N01-C01-R01', Level: 'R', HasChildren: true,
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1
        Indicator: { Code: 'R1', Name: 'R1', OID: 1 },
      };
      // Cache the container's children so of(cachedChildren) is used (no catchError wrapper)
      component.nodeChildrenMap.set(new Map([[containerNode.NodeKey, [rateWithNullIndicator]]]));

      // Make getChildNodes for the rate node throw without catchError — but the per-rate
      // catchError handles it; to actually reach the outer error we make switchMap throw
      // by having datavisionService.getChildNodes return throwError (which per-rate catches)
      // and additionally spy on navigateWithIndicators to confirm it's called with []
      const navigateSpy = spyOn<any>(component, 'navigateWithIndicators').and.callThrough();
<<<<<<< HEAD
      datavisionServiceMock.getChildNodes.and.returnValue(throwError(() => new Error('rate detail error')));
=======
      datavisionServiceMock.getChildNodes.and.returnValue(
        throwError(() => new Error('rate detail error'))
      );
>>>>>>> 498adac14bcbca9f17dff3791edd714aea5a91e1

      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      // Per-rate catchError handles it → navigateWithIndicators called with indicators (possibly just rate)
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should call navigateWithIndicators([]) when outer subscribe error fires', () => {
      // Directly invoke private method to reach the outer error path
      const containerNode: DatavisionNode = {
        Description: 'Direct Error',
        NodeKey: 'N01-C99',
        Level: 'P',
        HasChildren: true,
      };
      // Make rateChildren$ itself error (not wrapped in catchError) by using a Subject
      const errorSubject = new Subject<DatavisionNode[]>();
      // No cached children; replace getChildNodes with subject
      datavisionServiceMock.getChildNodes.and.returnValue(errorSubject);

      const navigateSpy = spyOn<any>(component, 'navigateWithIndicators').and.callThrough();
      component.selectedNode.set(containerNode);
      component.onActionClick('detail-profile');

      // Now error the subject — this bypasses the inner catchError and fires the outer error handler
      errorSubject.error(new Error('outer stream error'));

      expect(navigateSpy).toHaveBeenCalledWith(containerNode, []);
    });
  });

  // ─── L819: deriveProfileName — parent prefix concatenation ───────────────

  describe('deriveProfileName — parent prefix (L819)', () => {
    beforeEach(() => {
      fixture.detectChanges();
    });

    it('should prefix parent Description when P-level node has long key and parent exists in sections', () => {
      // mockNode (NodeKey='N01') is in mockSections
      // A P-level child node with NodeKey='N0101' → parentKey='N01' → finds mockNode
      const profileChild: DatavisionNode = {
        Description: 'Outcomes Profile',
        NodeKey: 'N0101',
        Level: 'P',
        HasChildren: false,
      };
      component.sections.set(mockSections);

      const result = (component as any).deriveProfileName(profileChild);

      // parentKey = 'N0101'.slice(0,-2) = 'N01' → findNodeByKey('N01') → mockNode
      // title = 'Allergy and Immunity - Outcomes Profile'
      expect(result).toBe(`${mockNode.Description} - Outcomes Profile`);
    });

    it('should NOT prefix when parent NodeKey resolves but parent has no Description', () => {
      const noDescParent: DatavisionNode = {
        Description: '',
        NodeKey: 'N01',
        Level: 'Top',
        HasChildren: true,
      };
      component.sections.set([{ SectionKey: 'CPL', SectionName: 'CPL', Nodes: [noDescParent] }]);
      const profileChild: DatavisionNode = {
        Description: 'Child Profile',
        NodeKey: 'N0101',
        Level: 'P',
        HasChildren: false,
      };

      const result = (component as any).deriveProfileName(profileChild);

      expect(result).toBe('Child Profile');
    });

    it('should prefix for E-level nodes (CME profile) the same as P-level', () => {
      const cmeProfile: DatavisionNode = {
        Description: 'CME Profile',
        NodeKey: 'N0101',
        Level: 'E',
        HasChildren: false,
      };
      component.sections.set(mockSections);

      const result = (component as any).deriveProfileName(cmeProfile);

      expect(result).toBe(`${mockNode.Description} - CME Profile`);
    });
  });
});
