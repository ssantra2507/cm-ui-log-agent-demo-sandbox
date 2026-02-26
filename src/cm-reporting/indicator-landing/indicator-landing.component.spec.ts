import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { IndicatorLandingComponent } from './indicator-landing.component';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { Router, ActivatedRoute } from '@angular/router';

import {
  AuthenticationService,
  PatientService,
  OpenitemsService,
  LockingService,
  AccessLogService,
  DictionaryService
} from 'src/cm-services/public-api';

import { CoreService, DocumentListService, IndicatorProfileService } from 'projects/cm-midas-api/';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DocumentService } from 'src/cm-services/core/document.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';


describe('IndicatorLandingComponent', () => {
  let component: IndicatorLandingComponent;
  let fixture: ComponentFixture<IndicatorLandingComponent>;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/test-url',
    events: of({})
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: () => 'TEST'
      }
    }
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),

    accessArray: [],

    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => { },
    getItemIndexByProp: () => -1,
    selectItem: () => { },
    getTraversalIndex: () => 0,
    getItemProp: () => '',
    getPreviousAvailablePill: () => 0,
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
    closeItem: jasmine.createSpy('closeItem'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false)
  };


  const coreServiceMock = {
    context$: new BehaviorSubject({}),
    moduleContext$: new BehaviorSubject({}),
    userContext$: new BehaviorSubject({}),
    contextChanged$: new BehaviorSubject({}),
    getSiteParameter: () => of({})
  };


  const uiControlCompServiceMock = {
    UIControlValueChanges: new BehaviorSubject([''])
  };


  const rulesServiceMock = {
    formsaveclickedStatus: new BehaviorSubject(false),
    getInterQualValue: () => of({})
  };


  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        IndicatorLandingComponent, // standalone
        ReactiveFormsModule
      ],
      providers: [
        FormBuilder,

        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },

        { provide: AuthenticationService, useValue: {} },
        { provide: PatientService, useValue: { clearPatient: () => { } } },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: {} },
        { provide: AccessLogService, useValue: {} },
        {
          provide: CMValidators,
          useValue: {
            monthYearSyntaxValidator: () => () => null,
            noDuplicateValidator: () => () => null,
            monthRangeValidator: () => null,
            maxTwelveMonthRangeWhenComparisonValidator: () => null,
            dictionaryRequiredValidator: () => () => null
          }
        },

        {
          provide: CoreService,
          useValue:
            coreServiceMock
        },

        {
          provide: DictionaryService,
          useValue: {
            getDictionary: () =>
              of({
                Results: {
                  Dict: []
                }
              })
          }
        },

        {
          provide: IndicatorProfileService,
          useValue: {
            smartMenuUpdateCount: () => of(0),
            indicatorsMaintainedForSingleFacility: () => of(false)
          }
        },

        {
          provide: DashboardService,
          useValue: {
            graphPayload$: {
              next: jasmine.createSpy()
            }
          }
        },

        { provide: ToastNotificationService, useValue: {} },
        { provide: ToastrService, useValue: {} },
        {
          provide: FieldRulesService, useValue: {
            showRules$: new BehaviorSubject(false),
            setShowRules: jasmine.createSpy('setShowRules')
          }
        },
        {
          provide: LoaderService,
          useValue: {
            isLoading: new BehaviorSubject(false),
            show: jasmine.createSpy(),
            hide: jasmine.createSpy()
          }
        },
        {
          provide: RulesService,
          useValue: rulesServiceMock
        },
        { provide: UIControlComponentService, useValue: uiControlCompServiceMock },
        { provide: HelpService, useValue: {} },
        {
          provide: CommonPropertiesService,
          useValue: {
            getModuleCPTCopyrightNotice: () => of(''),
            getMidasUser: () => ({
              AuthFunctionsObj: {
                GIND: 1,
                RIND: 1,
                MIND: 1
              }
            })
          }
        },
        {
          provide: DocumentService,
          useValue: {
            getDocuments: () => of([])
          }
        },
        {
          provide: DocumentListService,
          useValue: {
            getDocumentList: () => of([])
          }
        }
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();


    fixture = TestBed.createComponent(IndicatorLandingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });


  it('should create component', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize form', () => {
    expect(component.theForm).toBeTruthy();
    expect(component.theForm.get('GraphTab')).toBeTruthy();
    expect(component.theForm.get('ProfileTab')).toBeTruthy();
  });

  // ---------------------------
  // TAB LOGIC
  // ---------------------------

  it('should set active tab to GraphTab when graphs access exists', () => {
    component.setActiveTab();
    expect(component.activeTab).toBe('GraphTab');
  });

  // ---------------------------
  // VALIDATION TEST
  // ---------------------------

  it('should mark GraphTab invalid when required fields missing', () => {
    const graphTab = component.theForm.get('GraphTab');
    graphTab?.patchValue({
      startMonth: '',
      endMonth: ''
    });

    component.onViewGraph();

    expect(graphTab?.invalid).toBeTrue();
  });

  // ---------------------------
  // SELECT ALL TOGGLE
  // ---------------------------

  it('should disable facility lookup when select all checked', fakeAsync(() => {
    component.onSelectAllToggle({
      checked: true,
      tab: 'GraphTab',
      type: 'facility'
    });

    tick(); // advance timers if any async logic
    fixture.detectChanges();

    expect(component.disableLookupMap.GraphTab.facility).toBeTrue();
  }));

  it('should enable facility lookup when select all unchecked', () => {
    component.onSelectAllToggle({
      checked: false,
      tab: 'GraphTab',
      type: 'facility'
    });

    expect(component.disableLookupMap.GraphTab.facility).toBeFalse();
  });

  // ---------------------------
  // RESET LOGIC
  // ---------------------------

  it('should reset active tab form', () => {
    component.activeTab = 'GraphTab';

    component.onReset();

    const graphTab = component.theForm.get('GraphTab');

    expect(graphTab?.pristine).toBeTrue();
  });

});