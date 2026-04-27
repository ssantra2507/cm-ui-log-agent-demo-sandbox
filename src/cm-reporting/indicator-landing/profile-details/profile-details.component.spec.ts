import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileDetailsComponent } from './profile-details.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
import {
  AuthenticationService,
  CoreService,
  LockingService,
  PatientService,
  AccessLogService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { IndicatorProfileService } from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';

describe('ProfileDetailsComponent', () => {
  let component: ProfileDetailsComponent;
  let fixture: ComponentFixture<ProfileDetailsComponent>;
  let helpServiceMock: any;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    url: '/reporting/profile/123',
    events: of({}),
    getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue({
      extras: {
        state: {
          navParams: {
            payload: null,
            viewContext: null,
          },
        },
      },
    }),
  };

  const activatedRouteMock = {
    snapshot: {
      paramMap: {
        get: jasmine.createSpy('get').and.callFake((key: string) => {
          if (key === 'FunctionCode') return 'GIND';
          if (key === 'ProfileOID') return '123';
          if (key === 'ts') return '1234567890';
          return null;
        }),
      },
    },
    params: new BehaviorSubject({}),
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue({
      OID: 1,
      Name: 'Test User',
      Code: 'TEST',
    }),
    setToken: jasmine.createSpy('setToken'),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
  };

  const openItemsServiceMock = {
    pillCloseEvent: new Subject<any>(),
    openItems$: new BehaviorSubject([]),
    activeItem$: new BehaviorSubject(null),
    getItemList: () => [],
    registerItem: () => 0,
    removeItem: () => {},
    getItemIndexByProp: () => -1,
    selectItem: () => {},
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(true),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show'),
  };

  const toastrMock = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
  };

  const spinnerMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const coreServiceMock = {};

  const accessLogServiceMock = {};

  const fieldRulesServiceMock = {};

  const loaderServiceMock = {};

  const rulesServiceMock = {};

  const lockingServiceMock = {
    checkForLock: jasmine.createSpy('checkForLock').and.returnValue(of(true)),
  };

  const toastServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  const indicatorProfileServiceMock = {
    smarTrackCompileRINDDataGet: jasmine.createSpy('smarTrackCompileRINDDataGet').and.returnValue(
      of({
        ProfileTitle: 'Test Profile',
        Labels: [],
        IndicatorResults: { Indicators: [] },
      })
    ),
    smarTrackCompileDrillDown: jasmine.createSpy('smarTrackCompileDrillDown').and.returnValue(of({})),
  };

  const dashboardServiceMock = {
    graphPayload$: new BehaviorSubject(null),
  };

  helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  beforeEach(async () => {
    // Reset spies
    helpServiceMock.loadHelpDocument.calls.reset();
    routerMock.navigate.calls.reset();
    patientServiceMock.clearPatient.calls.reset();
    spinnerMock.show.calls.reset();
    spinnerMock.hide.calls.reset();

    await TestBed.configureTestingModule({
      imports: [ProfileDetailsComponent, FormsModule, ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: CMValidators, useValue: {} },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: LoaderService, useValue: loaderServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileDetailsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ============================================================
  // loadHelpDocument
  // ============================================================
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with Profile_Profile', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Profile_Profile');
    });

    it('should call helpService.loadHelpDocument exactly once', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledTimes(1);
    });

    it('should not throw error when called', () => {
      expect(() => component.loadHelpDocument()).not.toThrow();
    });
  });
});
