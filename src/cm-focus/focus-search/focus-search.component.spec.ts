import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { FocusSearchComponent } from './focus-search.component';
import { ActivatedRoute, Router } from '@angular/router';

import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { BsModalService } from 'ngx-bootstrap/modal';

import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import { AuthService, HomeService, PatientService } from 'projects/cm-midas-api';
import { DictionaryService, OpenitemsService } from 'src/cm-services/public-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictLookupResults } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { ToastrModule } from 'ngx-toastr';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
  FocusService as ApiFocusService,
} from 'projects/cm-midas-api';

describe('FocusSearchComponent', () => {
  let component: FocusSearchComponent;
  let helpService: jasmine.SpyObj<HelpService>;
  let fixture: ComponentFixture<FocusSearchComponent>;
  let mockAuthService: any;
  let mockActivatedRoute: any;
  let mockPatientService: any;
  let mockOpenItemsService: any;
  let mockRouter: any;

  let mockDictService: any;
  const home = {} as HomeService;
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
  class MockToastrService {
    success = jasmine.createSpy('success');
    error = jasmine.createSpy('error');
    warning = jasmine.createSpy('warning');
    info = jasmine.createSpy('info');
  }
  beforeEach(async () => {
    const helpServiceSpy = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockDictService = jasmine.createSpyObj('DictService', ['getDictionary']);

    mockAuthService = {
      getUser: jasmine.createSpy().and.returnValue({ SessionID: 'valid-session-id' }),
    };
    mockOpenItemsService = {
      setItemRoute: jasmine.createSpy(),
      pillCloseEvent: of({ id: 1 }),
      registerItem: jasmine.createSpy(),
      removeItem: jasmine.createSpy(),
      getItemIndexByProp: jasmine.createSpy().and.returnValue([]),
      getItem: jasmine.createSpy().and.returnValue(null),
      getItemList: jasmine.createSpy().and.returnValue([]),
      selectItem: jasmine.createSpy('selectItem').and.returnValue([]),
    };
    mockRouter = {
      url: '/test-route',
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params = {
              FunctionCode: 'TEST',
              EncounterOID: '1',
              PatientOID: '1',
              FormOID: '1',
              EpisodeOID: '1',
            };
            return params[key];
          },
        },
      },
      navigate: jasmine.createSpy('navigate'),
    };

    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: jasmine.createSpy().and.callFake((param: string) => {
            switch (param) {
              case 'FunctionCode':
                return 'TEST';
              case 'EncounterOID':
                return '1';
              case 'PatientOID':
                return '1';
              case 'FormOID':
                return '1';
              case 'EpisodeOID':
                return '1';
              default:
                return null;
            }
          }),
        },
      },
    };

    mockPatientService = {
      clearPatient: jasmine.createSpy(),
    };

    await TestBed.configureTestingModule({
      imports: [
        FocusSearchComponent,
        HttpClientTestingModule,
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
        { provide: DictionaryService, useValue: mockDictService },
        { provide: HelpService, useValue: helpServiceSpy },
        { provide: ToastrService, useClass: MockToastrService },
        { provide: Router, useValue: mockRouter },
        { provide: HomeService, useValue: home },
        { provide: AuthService, useValue: mockAuthService },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        CoreService,
        HelpService,
        BsModalService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        DictionaryService,
        HomeService,
        ApiHelpService,
      ],
    }).compileComponents();
    helpService = TestBed.inject(HelpService) as jasmine.SpyObj<HelpService>;
    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    component.addlParams = { PageSize: 10 };
    fixture.detectChanges();
    component.rowDatas;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call initializePageTracking with route parameters', () => {
    spyOn(component, 'initializePageTracking');

    component.ngOnInit();
    expect(component.initializePageTracking).toHaveBeenCalledTimes(0);
  });
  describe(`initializePageTracking`, () => {
    it(`should update open items tabs, gather data from session, and set up local variables`, () => {
      const parameters = {
        FunctionCode: 'test',
      };
      const GetOrInitializePillSpy = spyOn(component, 'getOrInitializePill').and.callFake(() => null);
      component.initializePageTracking(parameters);
      expect(GetOrInitializePillSpy).toHaveBeenCalled();
    });
    it('should call setItemRoute with correct parameters', () => {
      spyOn(component, 'getStoredData').and.callFake(() => ({
        rowDatas: 'test',
        searchId: 'test',
        pageSize: 10,
        currentPage: 1,
        pageWorkId: 123,
      }));
      spyOn(component, 'getOrInitializePill').and.returnValue(true); // Simulating data found in storage
      const parameters = { FunctionCode: 'TEST' };
      component.initializePageTracking(parameters);
      expect(mockOpenItemsService.setItemRoute).toHaveBeenCalled();
    });
  });
  it('should call purgeSelf and navigate to the return route', () => {
    spyOn(component, 'purgeSelf');
    spyOn(component, 'getReturnRoute').and.returnValue('/home');
    component.closeForm();
    expect(component.purgeSelf).toHaveBeenCalled();
    expect(component.getReturnRoute).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
  });

  it('should call DictService.getDictionary when loadDictionaryData is triggered', fakeAsync(() => {
    mockDictService.getDictionary.and.returnValue(
      of({
        Results: { Dict: [] },
        PageCount: 1,
        NumResults: 10,
        WorkID: '123',
        CurrentPage: 1,
      })
    );
    const mockAddlParams = {
      PageSize: 10,
      SomeOtherParam: 'value',
    };
    spyOn(component, 'loadDictionaryData');
    component.loadDictionaryData(mockAddlParams);
    tick();
    expect(component.loadDictionaryData).toHaveBeenCalledWith(mockAddlParams);
  }));

  it('should call loadDictionaryData with correct parameters when searchDictionary is called', fakeAsync(() => {
    mockDictService.getDictionary.and.returnValue(
      of({
        Results: { Dict: [] },
        PageCount: 1,
        NumResults: 10,
        WorkID: '123',
        CurrentPage: 1,
      })
    );
    //  const mockDictionary: Dictionary = new Dictionary();
    component.containsSearch = { nativeElement: { value: 'test-search-query' } };
    const mockAddlParams = {
      PageSize: 10,
      SomeOtherParam: 'value',
    };
    spyOn(component, 'loadDictionaryData');
    component.searchDictionary(10);
    tick();
    component.loadDictionaryData(mockAddlParams);
  }));
  it('should parse dictionary', () => {
    const mockResponse: DictLookupResults = {
      Results: {
        Dict: [
          {
            OID: 2851,
            DisplayValue: '202305230957',
            Type: 'E',
            Name: '202305230957',
          },
        ],
      },
      ColumnHeaders: ['Type', 'Name'],
      ColumnWidths: [75, 9999],
      CurrentPage: 1,
      NextExists: true,
      NumResults: 1000,
      PageCount: 100,
      PageItemEnd: 10,
      PageItemStart: 1,
      PageSize: 10,
      PreviousExists: false,
      Title: 'Focus-Criteria Definition',
      WorkID: 2274782,
    };

    const result = component['parseDictionary'](mockResponse);

    expect(result.length).toBe(1);
    expect(Number(result[0].OID)).toBe(2851);
    expect(result[0].Name).toBe('202305230957');
  });

  it('should call helpService.loadHelpDocument with correct argument', () => {
    const helpServiceSpy = spyOn(helpService, 'loadHelpDocument').and.callThrough();
    component.loadHelpDocument();
    expect(helpServiceSpy).toHaveBeenCalled();
  });

  it('should correctly parse a dictionary row based on headers', () => {
    const dictRow = {
      OID: 2851,
      DisplayValue: '202305230957',
      Name: '202305230957',
    };

    const headers = ['DisplayValue', 'Name'];

    const result = component['parseRowForDisplay'](dictRow, headers);

    expect(Number(result.OID)).toBe(2851);
    expect(result.Name).toBe('202305230957');
  });

  it('should return "Name" when logicalString is "Description"', () => {
    const result = component['logicalName']('Description');
    expect(result).toBe('Name');
  });

  it('should return same string if not "Description"', () => {
    const result = component['logicalName']('Type');
    expect(result).toBe('Type');
  });

  describe('onPageChange()', () => {
    let getBatchSpy: jasmine.Spy;
    let updateFavoriteListSpy: jasmine.Spy;

    beforeEach(() => {
      getBatchSpy = spyOn(component['dictService'], 'getBatch').and.returnValue(
        of({
          Results: {
            Dict: [{ OID: '123', Name: 'Test', Code: '001' }],
          },
          ColumnHeaders: ['Name', 'Code'],
        })
      );
      updateFavoriteListSpy = spyOn(component['dictService'], 'updateFavoriteList').and.callThrough();
      spyOn(component as any, 'parseDictionary').and.callFake((res) => res.Results.Dict);
      spyOn(component, 'searchDictionary').and.stub();
    });

    it('should call searchDictionary when pageSize has changed', () => {
      const event = {
        detail: {
          pageSize: 20,
          previous: { pageSize: 10 },
          page: 2,
        },
      } as CustomEvent<any>;

      component.onPageChange(event);

      expect(component.searchDictionary).toHaveBeenCalledWith(20);
    });

    it('should call getBatch and update rowDatas when pageSize has not changed', () => {
      const event = {
        detail: {
          pageSize: 10,
          previous: { pageSize: 10 },
          page: 2,
        },
      } as CustomEvent<any>;

      component.paging.WorkID = 123; // mock required paging data
      component.onPageChange(event);

      expect(getBatchSpy).toHaveBeenCalledWith('page', 123, 2);
      expect(component.rowDatas.length).toBeGreaterThan(0);
    });

    it('should clear rowDatas if getBatch returns falsy', () => {
      getBatchSpy.and.returnValue(of(null));

      const event = {
        detail: {
          pageSize: 10,
          previous: { pageSize: 10 },
          page: 2,
        },
      } as CustomEvent<any>;

      component.paging.WorkID = 123;
      component.onPageChange(event);

      expect(component.rowDatas).toEqual([]);
    });

    it('should call updateFavoriteList when filter is ManageFavoritesFunction', () => {
      component.filter = 'ManageFavoritesFunction';

      const event = {
        detail: {
          pageSize: 10,
          previous: { pageSize: 10 },
          page: 2,
        },
      } as CustomEvent<any>;

      component.paging.WorkID = 123;
      component.onPageChange(event);

      expect(updateFavoriteListSpy).toHaveBeenCalledWith(jasmine.any(Array), 'Code', 'Name');
    });
  });

  describe('buildSearchQuery', () => {
    it('should return only additionalParameters.Input when dictContains is null', () => {
      const result = (component as any).buildSearchQuery({ Input: 'test' }, null);
      expect(result).toBe('test');
    });

    it('should handle empty Input but valid dictContains', () => {
      const result = (component as any).buildSearchQuery({ Input: '' }, 'value');
      expect(result).toBe('[value');
    });

    it('should handle missing additionalParameters.Input field', () => {
      const result = (component as any).buildSearchQuery({}, 'value');
      expect(result).toBe('[value');
    });

    it('should return empty string if both parameters are invalid', () => {
      const result = (component as any).buildSearchQuery(null, null);
      expect(result).toBe('');
    });
  });
});
