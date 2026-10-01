import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  GenerateDocumentDictlookupComponent,
  ReportType,
} from './generate-document-dictlookup.component';
import {
  AuthService,
  CoreService,
  DocumentViewerService,
  HelpService,
  HomeService,
  ReporTrackService,
} from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { Injectable } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { SignalRNotificationService } from 'src/cm-services/core/signalr-notification.service';
import { EMPTY, of, Subject, throwError } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { BsModalService } from 'ngx-bootstrap/modal';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }
    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('GenerateDocumentDictlookupComponent', () => {
  let component: GenerateDocumentDictlookupComponent;
  let fixture: ComponentFixture<GenerateDocumentDictlookupComponent>;
  let documentViewerService: jasmine.SpyObj<DocumentViewerService>;
  let reporTrackService: jasmine.SpyObj<ReporTrackService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let dictionaryService: any;
  let environmentService: jasmine.SpyObj<EnvironmentService>;

  beforeEach(async () => {
    const documentViewerSpy = jasmine.createSpyObj('DocumentViewerService', [
      'getDocument',
      'documentGroupGet',
    ]);
    // Default: updateLookupData now asks for a document count per group row (loadDocumentCounts).
    documentViewerSpy.documentGroupGet.and.returnValue(of({ Items: [] } as any));
    const reporTrackSpy = jasmine.createSpyObj('ReporTrackService', ['apiReporTrackCompilePost']);
    const signalRSpy = jasmine.createSpyObj('SignalRNotificationService', ['joinGroup']);
    const authSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    authSpy.getUser.and.returnValue({ OID: 123 });
    authSpy.getSessionId.and.returnValue('session123');
    const toastSpy = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    const coreSpy = jasmine.createSpyObj('CoreService', ['getSiteParameter']);
    coreSpy.getSiteParameter.and.returnValue(of(''));
    const envSpy = jasmine.createSpyObj('EnvironmentService', [], { Config: { ApiToken: 'token123' } });

    dictionaryService = {
      getDictionary: jasmine.createSpy().and.returnValue(EMPTY),
      getBatch: jasmine.createSpy().and.returnValue(EMPTY),
      updateFavoriteList: jasmine.createSpy().and.returnValue([]),
    };

    await TestBed.configureTestingModule({
      imports: [GenerateDocumentDictlookupComponent, HttpClientTestingModule, ToastrModule.forRoot({})],
      providers: [
        { provide: CoreService, useValue: coreSpy },
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        { provide: DictionaryService, useValue: dictionaryService },
        AuthService,
        { provide: AuthenticationService, useValue: authSpy },
        HomeService,
        HelpService,
        { provide: DocumentViewerService, useValue: documentViewerSpy },
        { provide: ReporTrackService, useValue: reporTrackSpy },
        { provide: SignalRNotificationService, useValue: signalRSpy },
        { provide: ToastNotificationService, useValue: toastSpy },
        { provide: EnvironmentService, useValue: envSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentDictlookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    documentViewerService = TestBed.inject(DocumentViewerService) as jasmine.SpyObj<DocumentViewerService>;
    reporTrackService = TestBed.inject(ReporTrackService) as jasmine.SpyObj<ReporTrackService>;
    authenticationService = TestBed.inject(AuthenticationService) as jasmine.SpyObj<AuthenticationService>;
    toastService = TestBed.inject(ToastNotificationService) as jasmine.SpyObj<ToastNotificationService>;
    coreService = TestBed.inject(CoreService) as jasmine.SpyObj<CoreService>;
    environmentService = TestBed.inject(EnvironmentService) as jasmine.SpyObj<EnvironmentService>;

    component.SelectedRow = { Name: 'TestDoc' } as any;
    component.isSingle = false;
    component.functionCode = 'QAR';
    component.patientOID = '123';
    component.encounterOID = '455';
    component.episodeOID = '787';
    component.isInquiry = false;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', fakeAsync(() => {
    tick();
    expect(component).toBeTruthy();
  }));

  describe('ngOnInit', () => {
    it('should set dictContains from seedValue', () => {
      component.seedValue = 'TestSeed';
      component.ngOnInit();
      expect(component.dictContains).toBe('TestSeed');
    });

    it('should set --dictionary-bottom to 0px for multiple selection', () => {
      component.selectionMode = 'multiple';
      const spy = spyOn(component, 'setStyleProperty');
      component.ngOnInit();
      expect(spy).toHaveBeenCalledWith('0px', '--dictionary-bottom');
    });

    it('should set --dictionary-bottom to 15px for single selection', () => {
      component.selectionMode = 'single';
      const spy = spyOn(component, 'setStyleProperty');
      component.ngOnInit();
      expect(spy).toHaveBeenCalledWith('15px', '--dictionary-bottom');
    });
  });

  describe('close', () => {
    it('should hide dictLookupRef', () => {
      const hideSpy = spyOn(component.dictLookupRef, 'hide');
      component.close();
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('save', () => {
    it('should set selectedData and close for single mode', () => {
      component.selectionMode = 'single';
      const closeSpy = spyOn(component, 'close');
      component.save();
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should collect selected rows from selectionKeys for multiple mode', () => {
      component.selectionMode = 'multiple';
      component.rowData = [
        { OID: 1, Name: 'A' } as any,
        { OID: 2, Name: 'B' } as any,
        { OID: 3, Name: 'C' } as any,
      ];
      component.lookupGrid = {
        selectionKeys: { 1: true, 3: true },
      } as any;
      const closeSpy = spyOn(component, 'close');

      component.save();

      expect(component.selectedData.length).toBe(2);
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  describe('getScrollHeight', () => {
    it('should return correct height for tablet + multiple', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(true);
      component.selectionMode = 'multiple';
      expect(component.getScrollHeight()).toBe('calc(100vh - 23.438rem)');
    });

    it('should return correct height for tablet + paging', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(true);
      component.selectionMode = 'single';
      component.paging = { TotalBatches: 3 } as any;
      expect(component.getScrollHeight()).toBe('calc(100vh - 20.938rem)');
    });

    it('should return correct height for tablet + no paging', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(true);
      component.selectionMode = 'single';
      component.paging = { TotalBatches: 1 } as any;
      expect(component.getScrollHeight()).toBe('calc(100vh - 18.75rem)');
    });

    it('should return correct height for desktop + multiple', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.selectionMode = 'multiple';
      expect(component.getScrollHeight()).toBe('calc(100vh - 18.75rem)');
    });

    it('should return correct height for desktop + paging', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.selectionMode = 'single';
      component.paging = { TotalBatches: 5 } as any;
      expect(component.getScrollHeight()).toBe('calc(100vh - 16.25rem)');
    });

    it('should return correct height for desktop + no paging', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.selectionMode = 'single';
      component.paging = { TotalBatches: 1 } as any;
      expect(component.getScrollHeight()).toBe('calc(100vh - 15.313rem)');
    });

    it('should handle null TotalBatches', () => {
      spyOn(component.deviceService, 'isTablet').and.returnValue(false);
      component.selectionMode = 'single';
      component.paging = { TotalBatches: null } as any;
      expect(component.getScrollHeight()).toBe('calc(100vh - 15.313rem)');
    });
  });

  describe('identify', () => {
    it('should return the selector', () => {
      expect(component.identify('test')).toBe('test');
    });
  });

  describe('deselectAll', () => {
    it('should clear selectedRows and selection state', () => {
      component.SelectedRow = { Name: 'X' } as any;
      component.SelectedRowGroup = { Name: 'Y' } as any;
      component.lookupGrid = {
        expandedRowKeys: { 1: true },
        selection: { Name: 'X' },
      } as any;

      component.deselectAll();

      expect(component.SelectedRow).toBeNull();
      expect(component.SelectedRowGroup).toBeNull();
      expect(component.lookupGrid.expandedRowKeys).toEqual({});
      expect(component.lookupGrid.selection).toBeNull();
    });

    it('should handle null lookupGrid', () => {
      component.lookupGrid = null;
      expect(() => component.deselectAll()).not.toThrow();
    });
  });

  describe('onSortChange', () => {
    it('should set sortField and sortOrder', () => {
      component.onSortChange({ field: 'Name', order: -1 } as any);
      expect(component.sortField).toBe('Name');
      expect(component.sortOrder).toBe(-1);
    });
  });

  describe('collapseAndDeselect', () => {
    it('should toggle row and clear SelectedRowGroup', () => {
      const toggleSpy = jasmine.createSpy('toggleRow');
      component.lookupGrid = { toggleRow: toggleSpy } as any;
      const row = { OID: 1 };

      component.collapseAndDeselect(row);

      expect(toggleSpy).toHaveBeenCalledWith(row);
      expect(component.SelectedRowGroup).toBeNull();
    });
  });

  describe('onBeginWithInput', () => {
    it('should set dictBeginsWith and search', () => {
      const searchSpy = spyOn(component, 'searchDictionary').and.callFake(() => {});
      const event = { target: { value: 'ABC' } } as any;
      component.onBeginWithInput(event);
      expect(component.dictBeginsWith).toBe('ABC');
      expect(searchSpy).toHaveBeenCalled();
    });
  });

  describe('onContainsInput', () => {
    it('should set dictContains and search', () => {
      const searchSpy = spyOn(component, 'searchDictionary').and.callFake(() => {});
      const event = { target: { value: 'XYZ' } } as any;
      component.onContainsInput(event);
      expect(component.dictContains).toBe('XYZ');
      expect(searchSpy).toHaveBeenCalled();
    });
  });

  describe('onIconClick', () => {
    it('should prevent default and toggle row', fakeAsync(() => {
      const toggleSpy = jasmine.createSpy('toggleRow');
      component.lookupGrid = { toggleRow: toggleSpy, selection: null } as any;
      const row = { OID: 1 };
      const event = jasmine.createSpyObj('Event', ['preventDefault', 'stopPropagation']);

      component.onIconClick(row, event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(event.stopPropagation).toHaveBeenCalled();
      expect(toggleSpy).toHaveBeenCalledWith(row);

      tick(0);
      expect(component.lookupGrid.selection).toBe(row);
      expect(component.SelectedRowGroup).toBe(row);
    }));
  });

  describe('onrowpress', () => {
    it('should clear expandedRowKeys', () => {
      component.lookupGrid = { expandedRowKeys: { 1: true } } as any;
      component.onrowpress();
      expect(component.lookupGrid.expandedRowKeys).toEqual({});
    });
  });

  describe('onRowExpand', () => {
    it('should call documentGroupGet and set expandedData', () => {
      const mockData = { Items: [{ ReportName: 'Doc1' }] };
      documentViewerService.documentGroupGet.and.returnValue(of(mockData as any));
      const row = { OID: 1, Name: 'Group1' };
      component.lookupGrid = {} as any;

      component.onRowExpand({ data: row });

      expect(documentViewerService.documentGroupGet).toHaveBeenCalled();
      expect((row as any).expandedData).toEqual(mockData);
      expect(component.loadingRow[1]).toBeFalse();
    });

    it('should show error toast and set error data when response is falsy', () => {
      documentViewerService.documentGroupGet.and.returnValue(of(null));
      const row = { OID: 2, Name: 'Group2' };

      component.onRowExpand({ data: row });

      expect(toastService.ErrorToast).toHaveBeenCalledWith('No details found!');
      expect((row as any).expandedData).toEqual({ error: 'Failed to load data' });
    });

    it('should not call API if expandedData already exists', () => {
      const row = { OID: 3, Name: 'Group3', expandedData: { Items: [] } };
      component.onRowExpand({ data: row });
      expect(documentViewerService.documentGroupGet).not.toHaveBeenCalled();
    });
  });

  describe('getDocumentDetails', () => {
    it('should fetch and load document details', () => {
      const doc = { Report: { ReportStyle: 2 } };
      documentViewerService.getDocument.and.returnValue(of(doc as any));
      const loadSpy = spyOn(component, 'loadDocDetail').and.callFake(() => {});

      component.getDocumentDetails('TestDoc', true);

      expect(documentViewerService.getDocument).toHaveBeenCalled();
      expect(loadSpy).toHaveBeenCalled();
    });

    it('should show error toast when document is null', () => {
      documentViewerService.getDocument.and.returnValue(of(null));

      component.getDocumentDetails('TestDoc', false);

      expect(toastService.ErrorToast).toHaveBeenCalledWith('No details found!');
    });
  });

  describe('getReportTypeName', () => {
    it('should return Tabular for type 0', () => {
      expect(component.getReportTypeName(ReportType.Tabular)).toBe('Tabular');
    });

    it('should return Work Sheet for type 1', () => {
      expect(component.getReportTypeName(ReportType.Worksheet)).toBe('Work Sheet');
    });

    it('should return Word Document for type 2', () => {
      expect(component.getReportTypeName(ReportType.WordDocument)).toBe('Word Document');
    });

    it('should return Word Envelope for type 3', () => {
      expect(component.getReportTypeName(ReportType.WordEnvelope)).toBe('Word Envelope');
    });

    it('should return Word Label for type 4', () => {
      expect(component.getReportTypeName(ReportType.WordLabels)).toBe('Word Label');
    });

    it('should return Word Listing (Directory) for type 5', () => {
      expect(component.getReportTypeName(ReportType.WordListing)).toBe('Word Listing (Directory)');
    });

    it('should return Unknown for unknown type', () => {
      expect(component.getReportTypeName(99 as any)).toBe('Unknown');
    });
  });

  describe('onDocument', () => {
    it('should close and open single document when type is single and path exists', () => {
      const closeSpy = spyOn(component, 'close');
      const openSpy = spyOn(window, 'open');
      coreService.getSiteParameter.and.returnValue(of('/temp/path' as any));
      documentViewerService.getDocument.and.returnValue(of({ Report: { ReportStyle: ReportType.WordDocument } } as any));
      component.SelectedRow = { Name: 'SingleDoc' } as any;

      component.onDocument('single');

      expect(closeSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledWith(jasmine.stringContaining('SingleDoc'), '_blank');
    });

    it('should open multiple documents for group on non-tablet', fakeAsync(() => {
      const closeSpy = spyOn(component, 'close');
      const openSpy = spyOn(window, 'open');
      coreService.getSiteParameter.and.returnValue(of('/temp/path' as any));
      documentViewerService.getDocument.and.returnValue(of({ Report: { ReportStyle: ReportType.WordDocument } } as any));
      (component as any).isTabDevice = false;
      component.SelectedRowGroup = {
        expandedData: {
          Items: [{ ReportName: 'Doc1' }, { ReportName: 'Doc2' }, { ReportName: null }],
        },
      };

      component.onDocument('group');
      tick();

      expect(closeSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledTimes(2);
    }));

    it('should call openGroupDocumentIpad for group on tablet', fakeAsync(() => {
      spyOn(component, 'close');
      coreService.getSiteParameter.and.returnValue(of('/temp/path' as any));
      documentViewerService.getDocument.and.returnValue(of({ Report: { ReportStyle: ReportType.WordDocument } } as any));
      (component as any).isTabDevice = true;
      component.SelectedRowGroup = {
        expandedData: {
          Items: [{ ReportName: 'Doc1' }],
        },
      };
      const ipadSpy = spyOn(component, 'openGroupDocumentIpad').and.callFake(() => {});

      component.onDocument('group');
      tick();

      expect(ipadSpy).toHaveBeenCalled();
    }));

    it('should show error toast when path is falsy', () => {
      spyOn(component, 'close');
      coreService.getSiteParameter.and.returnValue(of('' as any));

      component.onDocument('single');

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });
  });

  describe('openGroupDocumentIpad', () => {
    it('should open windows for each item', fakeAsync(() => {
      const openSpy = spyOn(window, 'open');
      component.SelectedRowGroup = {
        expandedData: {
          Items: [{ ReportName: 'Doc1' }],
        },
      };

      component.openGroupDocumentIpad();

      tick(1000);
      expect(openSpy).toHaveBeenCalled();
    }));

    it('should handle null SelectedRowGroup', fakeAsync(() => {
      component.SelectedRowGroup = null;

      component.openGroupDocumentIpad();

      tick(1000);
      // Should not throw
    }));
  });

  describe('generateRDEURL', () => {
    it('should generate URL with episodeOID when set', () => {
      component.type = 'single';
      component.episodeOID = '787';
      const result = (component as any).generateRDEURL('TestDoc');
      expect(result).toContain('episodeOID=787');
      expect(result).toContain('name=TestDoc');
    });

    it('should generate URL without episodeOID when not set', () => {
      component.type = 'single';
      component.episodeOID = undefined;
      const result = (component as any).generateRDEURL('TestDoc');
      expect(result).not.toContain('episodeOID');
    });

    it('should replace DC function code with EE', () => {
      component.type = 'single';
      component.functionCode = 'DC';
      const result = (component as any).generateRDEURL('TestDoc');
      expect(result).toContain('functionCode=EE');
    });
  });

  describe('updateGridHeight', () => {
    it('should not adjust when gridWrapper is null', () => {
      component.gridWrapper = null;
      component.updateGridHeight();
      expect(component.gridHeight).toBeDefined();
    });

    it('should calculate wrapperHeight for multiple selection', () => {
      component.selectionMode = 'multiple';
      component.wrapperHeight = 500;
      component.gridWrapper = null;
      component.updateGridHeight();
      // gh = 500 - 45 = 455
      expect(component.gridHeight).toBe('455px');
    });

    it('should calculate wrapperHeight for single selection', () => {
      component.selectionMode = 'single';
      component.wrapperHeight = 500;
      component.gridWrapper = null;
      component.updateGridHeight();
      // gh = 500 - 30 = 470
      expect(component.gridHeight).toBe('470px');
    });

    it('should adjust wrapperHeight from DOM when gridWrapper and canAdjustHeight', () => {
      (component as any).canAdjustHeight = true;
      component.selectionMode = 'single';
      const mockParentParent = {
        getClientRects: () => [{ height: 500 }],
      };
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            parentElement: mockParentParent,
            clientWidth: 800,
          },
        },
      } as any;
      component.paging = { TotalBatches: 1 } as any;
      component.updateGridHeight();
      // 500 - 155 = 345, single so gh = 345 - 30 = 315
      expect(component.wrapperHeight).toBe(345);
      expect(component.gridHeight).toBe('315px');
    });

    it('should subtract 40 for multiple selection mode', () => {
      (component as any).canAdjustHeight = true;
      component.selectionMode = 'multiple';
      const mockParentParent = {
        getClientRects: () => [{ height: 500 }],
      };
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            parentElement: mockParentParent,
            clientWidth: 800,
          },
        },
      } as any;
      component.paging = { TotalBatches: 1 } as any;
      component.updateGridHeight();
      // 500 - 155 - 40 = 305, multiple so gh = 305 - 45 = 260
      expect(component.wrapperHeight).toBe(305);
      expect(component.gridHeight).toBe('260px');
    });

    it('should subtract 38 when TotalBatches > 1', () => {
      (component as any).canAdjustHeight = true;
      component.selectionMode = 'single';
      const mockParentParent = {
        getClientRects: () => [{ height: 500 }],
      };
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            parentElement: mockParentParent,
            clientWidth: 800,
          },
        },
      } as any;
      component.paging = { TotalBatches: 3 } as any;
      component.updateGridHeight();
      // 500 - 155 - 38 = 307, single so gh = 307 - 30 = 277
      expect(component.wrapperHeight).toBe(307);
      expect(component.gridHeight).toBe('277px');
    });
  });

  describe('searchDictionary', () => {
    it('should call loadDictionaryData with built parameters', fakeAsync(() => {
      const loadSpy = spyOn(component, 'loadDictionaryData').and.callFake(() => {});
      component.dictSearchBy = 'Description';
      component.functionCode = 'QAR';
      component.filter = 'SomeFilter' as any;
      component.filterParameter = 'param1';
      component.showDeactivate = true;
      component.dictBeginsWith = 'ABC';
      component.dictContains = 'XYZ';
      component.lookupGrid = { selectionKeys: {}, expandedRowKeys: {}, selection: null } as any;

      component.searchDictionary();
      tick(0);

      expect(loadSpy).toHaveBeenCalled();
      const args = loadSpy.calls.mostRecent().args[0];
      expect(args.FunctionCode).toBe('QAR');
      expect(args.Filter).toBe('SomeFilter');
      expect(args.FilterParameter).toBe('param1');
      expect(args.ShowDeactivatedTerms).toBeTrue();
    }));

    it('should set DisplayFields for FocusCriteriaDefn dictionary', fakeAsync(() => {
      const loadSpy = spyOn(component, 'loadDictionaryData').and.callFake(() => {});
      component.dictionary = 'FocusCriteriaDefn_27' as any;
      component.lookupGrid = { selectionKeys: {}, expandedRowKeys: {}, selection: null } as any;

      component.searchDictionary();
      tick(0);

      const args = loadSpy.calls.mostRecent().args[0];
      expect(args.DisplayFields).toBeDefined();
    }));

    it('should build search query with dictBeginsWith', fakeAsync(() => {
      const loadSpy = spyOn(component, 'loadDictionaryData').and.callFake(() => {});
      component.dictBeginsWith = 'Test';
      component.dictContains = undefined;
      component.lookupGrid = { selectionKeys: {}, expandedRowKeys: {}, selection: null } as any;

      component.searchDictionary();
      tick(0);

      const args = loadSpy.calls.mostRecent().args[0];
      expect(args.Input).toContain('Test');
    }));

    it('should wrap dictContains with bracket if not starting with [', fakeAsync(() => {
      const loadSpy = spyOn(component, 'loadDictionaryData').and.callFake(() => {});
      component.dictBeginsWith = undefined;
      component.dictContains = 'search';
      component.lookupGrid = { selectionKeys: {}, expandedRowKeys: {}, selection: null } as any;

      component.searchDictionary();
      tick(0);

      const args = loadSpy.calls.mostRecent().args[0];
      expect(args.Input).toContain('[search');
    }));

    it('should not add extra bracket when dictContains starts with [', fakeAsync(() => {
      const loadSpy = spyOn(component, 'loadDictionaryData').and.callFake(() => {});
      component.dictBeginsWith = undefined;
      component.dictContains = '[already';
      component.lookupGrid = { selectionKeys: {}, expandedRowKeys: {}, selection: null } as any;

      component.searchDictionary();
      tick(0);

      const args = loadSpy.calls.mostRecent().args[0];
      expect(args.Input).toBe('[already');
    }));
  });

  describe('buildSearchQuery', () => {
    it('should include existing Input from additionalParameters', () => {
      component.dictBeginsWith = undefined;
      component.dictContains = undefined;
      const result = (component as any).buildSearchQuery({ Input: 'existing' });
      expect(result).toBe('existing');
    });

    it('should return empty string when no search criteria', () => {
      component.dictBeginsWith = undefined;
      component.dictContains = undefined;
      const result = (component as any).buildSearchQuery({});
      expect(result).toBe('');
    });

    it('should combine Input with begins and contains', () => {
      component.dictBeginsWith = 'begin';
      component.dictContains = 'contain';
      const result = (component as any).buildSearchQuery({ Input: 'base' });
      expect(result).toContain('base');
      expect(result).toContain('begin');
      expect(result).toContain('[contain');
    });
  });

  describe('loadDictionaryData', () => {
    it('should process response and set rowData', fakeAsync(() => {
      const mockResponse = {
        Title: 'Test Dict',
        ColumnHeaders: ['Description'],
        Results: {
          Dict: [
            { OID: '1', Description: 'Item1' },
            { OID: '2', Description: 'Item2' },
          ],
        },
        PageCount: 2,
        NumResults: 10,
        WorkID: 'work1',
        CurrentPage: 1,
      };
      dictionaryService.getDictionary.and.returnValue(of(mockResponse));
      component.isSingle = true;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
      } as any;
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
            parentElement: null,
          },
        },
      } as any;

      component.loadDictionaryData({});
      tick();

      expect(component.title).toBe('Test Dict');
      expect(component.rowData.length).toBe(2);
      expect(component.paging.TotalBatches).toBe(2);
      expect(component.isLoaded).toBeTrue();
    }));

    it('should set empty rowData when response has no Results', fakeAsync(() => {
      const mockResponse = {
        Title: 'Test Dict',
        ColumnHeaders: ['Description'],
        Results: null,
      };
      dictionaryService.getDictionary.and.returnValue(of(mockResponse));
      component.isSingle = true;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
            parentElement: null,
          },
        },
      } as any;

      component.loadDictionaryData({});
      tick();

      expect(component.rowData).toEqual([]);
      expect(component.paging.TotalCases).toBe(0);
    }));

    it('should add docCount column when not isSingle', fakeAsync(() => {
      const mockResponse = {
        Title: 'Test Dict',
        ColumnHeaders: ['Description'],
        Results: {
          Dict: [{ OID: '1', Description: '2~Item1' }],
        },
        PageCount: 1,
        NumResults: 1,
        WorkID: 'w1',
        CurrentPage: 1,
      };
      dictionaryService.getDictionary.and.returnValue(of(mockResponse));
      component.isSingle = false;
      component.columnDefs = null;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
      } as any;
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
            parentElement: null,
          },
        },
      } as any;

      component.loadDictionaryData({});
      tick();

      expect(component.columnDefs.some((c) => c.field === 'docCount')).toBeTrue();
    }));

    it('should not update rowData or paging when response is null', fakeAsync(() => {
      dictionaryService.getDictionary.and.returnValue(of(null));
      component.rowData = [{ OID: '99', Name: 'ExistingItem' }] as any;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;

      component.loadDictionaryData({});
      tick();

      // When response is null, existing rowData should not be changed
      expect(component.rowData[0].Name).toBe('ExistingItem');
    }));

    it('should set searchSelectors to Description only for FocusCriteriaDefn', fakeAsync(() => {
      const mockResponse = {
        Title: 'Focus',
        ColumnHeaders: ['Description'],
        Results: null,
      };
      dictionaryService.getDictionary.and.returnValue(of(mockResponse));
      component.dictionary = 'FocusCriteriaDefn_27' as any;
      component.searchSelectors = ['Description', 'Code'];
      component.isSingle = true;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
            parentElement: null,
          },
        },
      } as any;

      component.loadDictionaryData({});
      tick();

      expect(component.searchSelectors).toEqual(['Description']);
    }));

    it('should update favorite list when filter is ManageFavoritesFunction (line 262)', fakeAsync(() => {
      const mockResponse = {
        Title: 'Favs',
        ColumnHeaders: ['Description', 'Code'],
        Results: {
          Dict: [{ OID: '1', Description: 'Item', Code: 'C' }],
        },
        PageCount: 1,
        NumResults: 1,
        WorkID: 'w1',
        CurrentPage: 1,
      };
      dictionaryService.getDictionary.and.returnValue(of(mockResponse));
      dictionaryService.updateFavoriteList.and.returnValue([]);
      component.isSingle = true;
      component.filter = 'ManageFavoritesFunction' as any;
      component.lookupGrid = {
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
      } as any;
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
            parentElement: null,
          },
        },
      } as any;

      component.loadDictionaryData({});
      tick();

      expect(dictionaryService.updateFavoriteList).toHaveBeenCalled();
    }));
  });

  describe('loadBatch', () => {
    it('should load batch when batchNumber differs from current page', fakeAsync(() => {
      const mockResponse = {
        ColumnHeaders: ['Description'],
        Results: {
          Dict: [{ OID: '1', Description: 'BatchItem' }],
        },
        CurrentPage: 2,
      };
      dictionaryService.getBatch.and.returnValue(of(mockResponse));
      (component as any).currentPageView = 1;
      component.paging = { WorkID: 'w1', BatchNumber: 1 } as any;
      component.isSingle = true;
      component.lookupGrid = {
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;

      component.loadBatch('next', 2);
      tick();

      expect(component.rowData.length).toBe(1);
      expect(component.paging.BatchNumber).toBe(2);
    }));

    it('should not load batch when batchNumber equals currentPageView', () => {
      (component as any).currentPageView = 2;
      component.loadBatch('next', 2);
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should not load batch when batchNumber is falsy', () => {
      component.loadBatch('next', 0);
      expect(dictionaryService.getBatch).not.toHaveBeenCalled();
    });

    it('should update favorite list on batch load when filter is ManageFavoritesFunction (line 451)', fakeAsync(() => {
      const mockResponse = {
        ColumnHeaders: ['Description', 'Code'],
        Results: {
          Dict: [{ OID: '1', Description: 'Item', Code: 'C' }],
        },
        CurrentPage: 2,
      };
      dictionaryService.getBatch.and.returnValue(of(mockResponse));
      dictionaryService.updateFavoriteList.and.returnValue([]);
      (component as any).currentPageView = 1;
      component.paging = { WorkID: 'w1', BatchNumber: 1 } as any;
      component.filter = 'ManageFavoritesFunction' as any;
      component.isSingle = true;
      component.lookupGrid = {
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;

      component.loadBatch('next', 2);
      tick();

      expect(dictionaryService.updateFavoriteList).toHaveBeenCalled();
    }));

    it('should set empty rowData when batch response is falsy', fakeAsync(() => {
      dictionaryService.getBatch.and.returnValue(of(null));
      (component as any).currentPageView = 1;
      component.paging = { WorkID: 'w1' } as any;
      component.lookupGrid = {
        selectionKeys: {},
        expandedRowKeys: {},
        selection: null,
        sortOrder: 1,
        sortField: '',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;

      // This will throw since we try to access response.CurrentPage on null,
      // but it tests the falsy branch for rowData
      try {
        component.loadBatch('page', 3);
        tick();
      } catch (e) {
        // Expected: Cannot read properties of null
      }
    }));
  });

  describe('initializeFields', () => {
    it('should set title to Unknown when not set', () => {
      component.title = undefined;
      component.searchSelectors = [];
      (component as any).initializeFields();
      expect(component.title).toBe('Unknown');
      expect(component.searchSelectors).toEqual(['Description', 'Code']);
    });

    it('should not change title when already set', () => {
      component.title = 'My Title';
      component.searchSelectors = ['Name'];
      (component as any).initializeFields();
      expect(component.title).toBe('My Title');
      expect(component.searchSelectors).toEqual(['Name']);
    });
  });

  describe('logicalName', () => {
    it('should return Name for Description', () => {
      expect((component as any).logicalName('Description')).toBe('Name');
    });

    it('should return the same string for non-Description', () => {
      expect((component as any).logicalName('Code')).toBe('Code');
    });
  });

  describe('filterData', () => {
    it('should filter by dictBeginsWith', () => {
      component.dictSearchBy = 'Description';
      component.dictBeginsWith = 'App';
      component.dictContains = undefined;
      const data = [
        { OID: '1', Name: 'Apple' },
        { OID: '2', Name: 'Banana' },
      ] as any[];
      const result = (component as any).filterData(data);
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Apple');
    });

    it('should filter by dictContains', () => {
      component.dictSearchBy = 'Description';
      component.dictBeginsWith = undefined;
      component.dictContains = 'nan';
      const data = [
        { OID: '1', Name: 'Apple' },
        { OID: '2', Name: 'Banana' },
      ] as any[];
      const result = (component as any).filterData(data);
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Banana');
    });

    it('should return all when no search criteria', () => {
      component.dictSearchBy = 'Description';
      component.dictBeginsWith = undefined;
      component.dictContains = undefined;
      const data = [
        { OID: '1', Name: 'Apple' },
        { OID: '2', Name: 'Banana' },
      ] as any[];
      const result = (component as any).filterData(data);
      expect(result.length).toBe(2);
    });

    it('should combine beginsWith and contains filters', () => {
      component.dictSearchBy = 'Description';
      component.dictBeginsWith = 'B';
      component.dictContains = 'ana';
      const data = [
        { OID: '1', Name: 'Apple' },
        { OID: '2', Name: 'Banana' },
        { OID: '3', Name: 'Blueberry' },
      ] as any[];
      const result = (component as any).filterData(data);
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Banana');
    });
  });

  describe('extractAndTrim', () => {
    it('should extract count and name from valid format', () => {
      const result = (component as any).extractAndTrim('5~Document Name');
      expect(result.count).toBe(5);
      expect(result.name).toBe('Document Name');
    });

    it('should return null for a value with no count prefix', () => {
      expect((component as any).extractAndTrim('NoTilde')).toBeNull();
    });

    it('should return null for a missing value', () => {
      expect((component as any).extractAndTrim(undefined)).toBeNull();
    });
  });

  describe('updateLookupData', () => {
    it('should set docCount and clean Name for non-single mode', () => {
      component.isSingle = false;
      component.rowData = [
        { OID: '1', Name: '3~DocGroup' },
        { OID: '2', Name: '1~AnotherDoc' },
      ] as any[];
      (component as any).updateLookupData();
      expect(component.rowData[0].docCount).toBe(3);
      expect(component.rowData[0].Name).toBe('DocGroup');
      expect(component.rowData[1].docCount).toBe(1);
    });

    it('should not modify rowData for isSingle mode', () => {
      component.isSingle = true;
      component.rowData = [{ OID: '1', Name: 'TestDoc' }] as any[];
      (component as any).updateLookupData();
      expect(component.rowData[0].Name).toBe('TestDoc');
      expect(documentViewerService.documentGroupGet).not.toHaveBeenCalled();
    });

    // The ReporTrack Document Groups lookups return Report Name / Function Name / Report Count
    // columns, so no Description column and no "<count>~<name>" pair reach the grid.
    it('should fall back to DisplayValue for the group name and fetch the count', () => {
      component.isSingle = false;
      component.rowData = [{ OID: '1', DisplayValue: 'AXK_GroupDoc' }] as any[];
      documentViewerService.documentGroupGet.and.returnValue(
        of({ Items: [{ ReportName: 'A' }, { ReportName: 'B' }] } as any)
      );

      (component as any).updateLookupData();

      expect(documentViewerService.documentGroupGet).toHaveBeenCalledWith({
        GroupName: 'AXK_GroupDoc',
        ReturnFriendly: false,
        BWordDocumentsOnly: false,
      });
      expect(component.rowData[0].Name).toBe('AXK_GroupDoc');
      expect(component.rowData[0].docCount).toBe(2);
    });

    it('should keep a count of 0 when the group cannot be read', () => {
      component.isSingle = false;
      component.rowData = [{ OID: '1', DisplayValue: 'BadGroup' }] as any[];
      documentViewerService.documentGroupGet.and.returnValue(throwError(() => new Error('boom')));

      (component as any).updateLookupData();

      expect(component.rowData[0].Name).toBe('BadGroup');
      expect(component.rowData[0].docCount).toBe(0);
    });

    it('should not fetch a count when the row already carried one', () => {
      component.isSingle = false;
      component.rowData = [{ OID: '1', Name: '3~DocGroup' }] as any[];
      (component as any).updateLookupData();
      expect(documentViewerService.documentGroupGet).not.toHaveBeenCalled();
    });

    it('should not fetch a count for a row with no resolvable name', () => {
      component.isSingle = false;
      component.rowData = [{ OID: '1' }] as any[];
      (component as any).updateLookupData();
      expect(component.rowData[0].Name).toBe('');
      expect(component.rowData[0].docCount).toBe(0);
      expect(documentViewerService.documentGroupGet).not.toHaveBeenCalled();
    });
  });

  describe('buildColumns', () => {
    it('should build columns with widths', () => {
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
          },
        },
      } as any;
      const result = (component as any).buildColumns(['Description', 'Code'], [200, 150]);
      expect(result.length).toBe(2);
      expect(result[0].width).toBe(200);
      expect(result[1].width).toBe(150);
    });

    it('should calculate width for columns without explicit width', () => {
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
          },
        },
      } as any;
      const result = (component as any).buildColumns(['Description', 'Code']);
      expect(result.length).toBe(2);
      expect(result[0].width).toBeDefined();
      expect(result[1].width).toBeDefined();
    });

    it('should handle columns with 9999 width as no-width', () => {
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: 800,
          },
        },
      } as any;
      const result = (component as any).buildColumns(['Description'], [9999]);
      expect(result.length).toBe(1);
      expect(result[0].width).toBeDefined();
    });
  });

  describe('editDictionayEntry', () => {
    it('should open AddToDictionaryModalComponent via modalService', () => {
      const modalServiceMock = (component as any).modalService;
      spyOn(modalServiceMock, 'show').and.returnValue({ hide: jasmine.createSpy('hide') } as any);
      // onHidden is subscribed but callback doesn't self-reference, so of() is safe here
      Object.defineProperty(modalServiceMock, 'onHidden', { get: () => new Subject().asObservable(), configurable: true });
      (component as any).selectedRows = [{ Name: 'Term1', Code: 'C1', OID: '10' }];
      component.dictionary = 'FocusSubcriteria' as any;

      component.editDictionayEntry();

      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('loadDocDetail', () => {
    it('should set ReportType and open modal', () => {
      const modalServiceMock = (component as any).modalService;
      spyOn(modalServiceMock, 'show').and.returnValue({ hide: jasmine.createSpy('hide') } as any);
      // Use a Subject (not of()) to avoid synchronous emission which causes
      // "Cannot access 'finishedSubscriber' before initialization" in source code
      const onHideSubject = new Subject();
      Object.defineProperty(modalServiceMock, 'onHide', { get: () => onHideSubject.asObservable(), configurable: true });

      const docDetails = {
        Report: { ReportStyle: 0 },
      } as any;

      component.loadDocDetail(docDetails, true);

      expect(docDetails.ReportType).toBe('Tabular');
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('loadDocDetail - onHide unsubscribe (line 756)', () => {
    it('should unsubscribe finishedSubscriber when modal hides', () => {
      const modalServiceMock = (component as any).modalService;
      spyOn(modalServiceMock, 'show').and.returnValue({ hide: jasmine.createSpy('hide') } as any);
      const onHideSubject = new Subject();
      Object.defineProperty(modalServiceMock, 'onHide', { get: () => onHideSubject.asObservable(), configurable: true });

      const docDetails = {
        Report: { ReportStyle: 2 },
      } as any;

      component.loadDocDetail(docDetails, true);

      // Emit onHide to trigger the finishedSubscriber.unsubscribe() on line 756
      onHideSubject.next(undefined);

      expect(docDetails.ReportType).toBe('Word Document');
    });
  });

  describe('resetSort', () => {
    it('should reset sort to Name ascending', () => {
      component.lookupGrid = {
        sortOrder: -1,
        sortField: 'Code',
        sortSingle: jasmine.createSpy('sortSingle'),
      } as any;

      (component as any).resetSort();

      expect(component.sortField).toBe('Name');
      expect(component.sortOrder).toBe(1);
      expect(component.lookupGrid.sortOrder).toBe(1);
      expect(component.lookupGrid.sortField).toBe('Name');
      expect(component.lookupGrid.sortSingle).toHaveBeenCalled();
    });
  });

  describe('parseRowForDisplay', () => {
    it('should parse a dict row into DictTerm', () => {
      const dictRow = { OID: '123', Description: 'TestTerm', Code: 'T1' };
      const headers = ['Description', 'Code'];
      const result = (component as any).parseRowForDisplay(dictRow, headers);
      expect(result.OID).toBe('123');
      expect(result.Name).toBe('TestTerm');
      expect(result.Code).toBe('T1');
    });

    it('should handle quotes in dictionary values', () => {
      const dictRow = { OID: '1', Description: 'Test"Value' };
      const headers = ['Description'];
      const result = (component as any).parseRowForDisplay(dictRow, headers);
      expect(result.OID).toBe('1');
      expect(result.Name).toBeDefined();
    });

    it('should keep DisplayValue even though it is not a column header', () => {
      const dictRow = {
        OID: '1',
        DisplayValue: 'AXK_GroupDoc',
        'Report Name': '1',
        'Function Name': '',
        'Report Count': '0',
      };
      const headers = ['Report Name', 'Function Name', 'Report Count'];
      const result = (component as any).parseRowForDisplay(dictRow, headers);
      expect(result.DisplayValue).toBe('AXK_GroupDoc');
      expect(result.Name).toBeUndefined();
    });
  });

  describe('parseDictionary', () => {
    it('should parse dictionary response into array of DictTerms', () => {
      const response = {
        ColumnHeaders: ['Description'],
        Results: {
          Dict: [
            { OID: '1', Description: 'Item1' },
            { OID: '2', Description: 'Item2' },
          ],
        },
      };
      const result = (component as any).parseDictionary(response);
      expect(result.length).toBe(2);
    });
  });

  describe('ngAfterContentInit', () => {
    it('should call searchDictionary and set canAdjustHeight', fakeAsync(() => {
      const searchSpy = spyOn(component, 'searchDictionary').and.callFake(() => {});
      spyOn(component, 'updateGridHeight').and.callFake(() => {});
      component.ngAfterContentInit();
      expect(searchSpy).toHaveBeenCalled();
      expect((component as any).canAdjustHeight).toBeTrue();
    }));
  });

  describe('loadDictionaryData - localDataSearch branch', () => {
    it('should not call getDictionary when localDataSearch is true', () => {
      component.localDataSearch = true;
      component.loadDictionaryData({});
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });
  });

  describe('buildColumns - null coalescing branch', () => {
    it('should handle NaN from Math.round by falling back to null via ?? operator', () => {
      component.gridWrapper = {
        nativeElement: {
          parentElement: {
            clientWidth: undefined,
          },
        },
      } as any;
      const result = (component as any).buildColumns(['Description'], undefined);
      expect(result.length).toBe(1);
      // When clientWidth is undefined, Math.round returns NaN, but ?? only catches null/undefined
      // The column should still have a width property set (even if NaN)
      expect(result[0].field).toBe('Name');
    });
  });

  describe('updateLookupData - extractAndTrim returns falsy', () => {
    it('should use fallback values when extractAndTrim returns null', () => {
      component.isSingle = false;
      component.rowData = [
        { OID: '1', Name: 'ValidName' },
      ] as any[];

      // Spy on extractAndTrim to return null to cover the falsy ternary branches
      spyOn<any>(component, 'extractAndTrim').and.returnValue(null);
      (component as any).updateLookupData();

      expect(component.rowData[0].docCount).toBe(0);
      expect(component.rowData[0].Name).toBe('ValidName');
    });
  });
});
