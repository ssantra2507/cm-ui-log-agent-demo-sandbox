import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusSearchComponent } from './focus-search.component';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';

import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { HelpService } from 'projects/cm-midas-api/api/help.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrService } from 'ngx-toastr';
import { AuthService, HomeService } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/public-api';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DictLookupResults } from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { ToastrModule } from 'ngx-toastr';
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
    let helpService: HelpService;
  let fixture: ComponentFixture<FocusSearchComponent>;
  const paramMapSpy = jasmine.createSpyObj('ParamMap', ['get']);
  let service: HttpClient;
  paramMapSpy.get.and.returnValue('123');

  const mockDictService = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(
      of({
        Results: {
          Dict: [{ id: 1, name: 'Sample Entry' }],
        },
      })
    ),
  };
  const Help = {} as HelpService;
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
  let routerSpy: jasmine.SpyObj<Router>;

  class MockToastrService {
    success = jasmine.createSpy('success');
    error = jasmine.createSpy('error');
    warning = jasmine.createSpy('warning');
    info = jasmine.createSpy('info');
  }
  const mockParamMap = jasmine.createSpyObj('ParamMap', ['get']);
  mockParamMap.get.and.returnValue('456');
  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    await TestBed.configureTestingModule({
      imports: [FocusSearchComponent,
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
        { provide: HelpService, useValue: Help },
        { provide: ToastrService, useClass: MockToastrService },
        { provide: Router, useValue: routerSpy },
        { provide: HomeService, useValue: home },

        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 1 }),
            },
          },
        },
        CoreService,
        HelpService,
        BsModalService,
        HttpClient,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        AuthService,
        DictionaryService,
        HomeService,
        HttpHandler,
        ApiHelpService,
      ],
    }).compileComponents();
   helpService = TestBed.get(HelpService);
    fixture = TestBed.createComponent(FocusSearchComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.rowDatas;
    service = TestBed.inject(HttpClient);
    //dictServiceSpy = TestBed.inject(DictionaryService) as jasmine.SpyObj<DictionaryService>;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call initializePageTracking with route parameters', () => {
    spyOn(component, 'initializePageTracking');

    component.ngOnInit(); // triggers the method

    expect(component.initializePageTracking).toHaveBeenCalledWith({
      FunctionCode: null,
      EncounterOID: null,
      PatientOID: null,
      FormOID: null,
      EpisodeOID: null,
    });
    // component.loadDictionaryData();
  });
  it('should call purgeSelf and navigate to the return route', () => {
    // Arrange
    spyOn(component, 'purgeSelf');
    spyOn(component, 'getReturnRoute').and.returnValue('/home');

    // Act
    component.closeForm();

    // Assert
    expect(component.purgeSelf).toHaveBeenCalled();
    expect(component.getReturnRoute).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  // it('should call getDictionary and set rowDatas', () => {
  //   component.loadDictionaryData();

  //   expect(mockDictService.getDictionary).toHaveBeenCalledWith('TestDict', undefined);
  //   expect(component.rowDatas).toEqual([{ id: 1, name: 'Test Dict Entry' }]);
  // });

  // describe(`initializePageTracking`, () => {
  //   it(`should update open items tabs, gather data from session, and set up local variables`, () => {
  //     // Arrange
  //     const parameters = {
  //       FunctionCode: 'TEST',
  //       EncounterOID: 1,
  //       PatientOID: 1,
  //       FormOID: 1,
  //       EpisodeOID: 1,
  //     };
  //     spyOn(component, 'getStoredData').and.callFake(() => {
  //       return {
  //         rowDatas: '',
  //       };
  //     });
  //     spyOn(component, 'getOrInitializePill').and.callFake(() => true);
  //     const GetOrInitializePillSpy = spyOn(component, 'getOrInitializePill').and.callFake(() => null);

  //     // Act
  //     component.initializePageTracking(parameters);

  //     // Assert
  //     expect(GetOrInitializePillSpy).toHaveBeenCalled();
  //   });
  // });

  // it('should call loadHelpDocument with correct key', () => {
  //   component.loadHelpDocument();

  //   expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Functions_FocusEntry');
  // });
  it('should parse dictionary', () => {
    const mockResponse: DictLookupResults = {
      Results: {
        Dict: [
          {
            OID: 2851,
            DisplayValue: "202305230957",
            Type: "E",
            Name: "202305230957"
          },
          
        ],
        
      },
      ColumnHeaders: ["Type", "Name"],
      ColumnWidths: [75, 9999],
      CurrentPage: 1,
      NextExists: true,
      NumResults: 1000,
      PageCount: 100,
      PageItemEnd: 10,
      PageItemStart: 1,
      PageSize: 10,
      PreviousExists: false,
      Title: "Focus-Criteria Definition",
      WorkID: 2274782
    };
  
    const result = component['parseDictionary'](mockResponse);
  
    expect(result.length).toBe(1);
    expect(result[0].OID).toBe(2851);
    expect(result[0].Name).toBe("202305230957");
  });

  it('should correctly parse a dictionary row based on headers', () => {
    const dictRow = {
      OID: 2851,
      DisplayValue: "202305230957",
      Name: "202305230957"
    };
  
    const headers = ["Type", "Name"];
  
    const result = component['parseRowForDisplay'](dictRow, headers);
  
    expect(result.OID).toBe(2851);
    expect(result.Name).toBe("202305230957");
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
      getBatchSpy = spyOn(component['dictService'], 'getBatch').and.returnValue(of({
        Results: {
          Dict: [{ OID: '123', Name: 'Test', Code: '001' }]
        },
        ColumnHeaders: ['Name', 'Code'],
      }));
      updateFavoriteListSpy = spyOn(component['dictService'], 'updateFavoriteList').and.callThrough();
      spyOn(component as any, 'parseDictionary').and.callFake((res) => res.Results.Dict);
      spyOn(component, 'searchDictionary').and.stub();
    });
  
    it('should call searchDictionary when pageSize has changed', () => {
      const event = {
        detail: {
          pageSize: 20,
          previous: { pageSize: 10 },
          page: 2
        }
      } as CustomEvent<any>;
  
      component.onPageChange(event);
  
      expect(component.searchDictionary).toHaveBeenCalledWith(20);
    });
  
    it('should call getBatch and update rowDatas when pageSize has not changed', () => {
      const event = {
        detail: {
          pageSize: 10,
          previous: { pageSize: 10 },
          page: 2
        }
      } as CustomEvent<any>;
  
      component.paging.WorkID=123 ; // mock required paging data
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
          page: 2
        }
      } as CustomEvent<any>;
  
      component.paging.WorkID =  123 ;
      component.onPageChange(event);
  
      expect(component.rowDatas).toEqual([]);
    });
  
    it('should call updateFavoriteList when filter is ManageFavoritesFunction', () => {
      component.filter = 'ManageFavoritesFunction';
  
      const event = {
        detail: {
          pageSize: 10,
          previous: { pageSize: 10 },
          page: 2
        }
      } as CustomEvent<any>;
  
      component.paging.WorkID=123 ;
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
