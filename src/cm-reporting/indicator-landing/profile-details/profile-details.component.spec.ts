import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ProfileDetailsComponent } from './profile-details.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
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
import {
  CoreService as ApiCoreService,
  DashboardService as DashboardServiceAPI,
  DocumentListService,
  IndicatorProfileService,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { HomeService } from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ProfileTableRow } from 'src/cm-model/indicator';
import { ProfileDetailsStorageEntity, ProfileViewContext } from 'src/cm-model/indicatorStorageEntity';
import { MessageAction, MessageButtonType } from 'src/cm-core/modal/message/message.component';

describe('ProfileDetailsComponent', () => {
  let component: ProfileDetailsComponent;
  let fixture: ComponentFixture<ProfileDetailsComponent>;
  let helpServiceMock: any;
  let indicatorProfileServiceMock: any;
  let toastServiceMock: any;
  let spinnerMock: any;
  let routerMock: any;
  let openItemsServiceMock: any;
  let patientServiceMock: any;
  let modalServiceMock: any;
  let dashboardServiceMock: any;
  let dashboardServiceApiMock: any;
  let homeServiceMock: any;
  let authenticationServiceMock: any;
  let coreServiceMock: any;
  let activatedRouteMock: any;

  beforeEach(() => {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === 'MidasUser') return JSON.stringify({ SessionID: '123', OID: 1 });
      return null;
    });
    spyOn(sessionStorage, 'setItem').and.stub();
  });

  beforeEach(async () => {
    routerMock = {
      navigate: jasmine.createSpy('navigate'),
      url: '/reporting/profile/123',
      events: of({}),
      getCurrentNavigation: jasmine.createSpy('getCurrentNavigation').and.returnValue({
        extras: {
          state: {
            navParams: {
              payload: {
                Profile: { OID: 123, Name: 'Test Profile' },
                Facilities: { AllFacilities: true, Facilities: [] },
                ProfileType: 'Total',
                Trend: 'Monthly',
                StartDate: '1/2024',
                EndDate: '12/2024',
                NoofComparisonPeriods: 0,
                ByFiscalYear: false,
              },
              viewContext: {
                profileType: SmarTrackCompileProfileType.Total,
                dropdownItems: [],
                dropdownLabel: '',
              } as ProfileViewContext,
            },
          },
        },
      }),
    };

    activatedRouteMock = {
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

    patientServiceMock = {
      clearPatient: jasmine.createSpy('clearPatient'),
    };

    openItemsServiceMock = {
      pillCloseEvent: new Subject<any>(),
      openItems$: new BehaviorSubject([]),
      activeItem$: new BehaviorSubject(null),
      accessArray: [],
      getItemList: () => [],
      registerItem: () => 0,
      removeItem: () => {},
      getItemIndexByProp: () => -1,
      selectItem: () => {},
      setItemDescription: jasmine.createSpy('setItemDescription'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      getItemProp: () => false,
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      getItem: () => ({ componentKey: '' }),
      getTraversalIndex: () => 0,
      getPreviousAvailablePill: () => 0,
      closeItem: jasmine.createSpy('closeItem'),
      cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
    };

    modalServiceMock = {
      show: jasmine.createSpy('show'),
      onHidden: new Subject(),
    };

    spinnerMock = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
    };

    toastServiceMock = {
      genericToast: jasmine.createSpy('genericToast'),
    };

    indicatorProfileServiceMock = {
      smarTrackCompileRINDDataGet: jasmine.createSpy('smarTrackCompileRINDDataGet').and.returnValue(
        of({
          ProfileTitle: 'Test Profile',
          Labels: [{ Label: 'Jan 2024' }, { Label: 'Feb 2024' }],
          IndicatorResults: {
            Indicators: [
              {
                Indicator: { OID: 1, Name: 'Indicator 1', Code: 'IND1' },
                Facility: { OID: 0, Name: '' },
                Values: [{ Value: '10' }, { Value: '20' }],
              },
            ],
          },
        } as any)
      ),
      smarTrackCompileRINDDataMore: jasmine.createSpy('smarTrackCompileRINDDataMore').and.returnValue(
        of({ Indicators: [] })
      ),
      indicatorProfileDefnGet: jasmine.createSpy('indicatorProfileDefnGet').and.returnValue(of(null)),
      smarTrackCompileDrillDown: jasmine.createSpy('smarTrackCompileDrillDown').and.returnValue(of(null)),
      confidentialityStatementGet: jasmine.createSpy('confidentialityStatementGet').and.returnValue(
        of({ Facilities: [{ ConfidentialityStatement: 'Test Statement' }] })
      ),
      dVNavNodeFind: jasmine.createSpy('dVNavNodeFind').and.returnValue(of('N1234560100')),
      dVNavNodeGet: jasmine.createSpy('dVNavNodeGet').and.returnValue(
        of({ Nodes: [{ DocumentName: 'TestDoc.htm', Indicator: { Code: 'IND1' } }] })
      ),
      userIndRestrictions: jasmine.createSpy('userIndRestrictions').and.returnValue(of('N')),
      indProfSeclistGet: jasmine.createSpy('indProfSeclistGet').and.returnValue(of('')),
    };

    dashboardServiceMock = {
      graphPayload$: new Subject(),
    };

    dashboardServiceApiMock = {
      getIndicatorGraph: jasmine.createSpy('getIndicatorGraph').and.returnValue(of({ SystemIndicator: false, Code: 'IND1' })),
    };

    homeServiceMock = {
      getSystemInfo: jasmine.createSpy('getSystemInfo').and.returnValue(of({ SiteCode: 'SITE1', Namespace: 'NS1' })),
    };

    authenticationServiceMock = {
      getUser: () => ({ OID: 1, Name: 'Test', Code: 'USR1', AuthFunctionsObj: { DVR: 0 } }),
      isUserLoggedIn: () => false,
      encryptString: jasmine.createSpy('encryptString').and.returnValue(of('encryptedToken123')),
      encryptCOWString: jasmine.createSpy('encryptCOWString').and.returnValue(of('encryptedToken123')),
    };

    coreServiceMock = {
      listOfDocument: signal(false),
      context$: new BehaviorSubject({}),
      moduleContext$: new BehaviorSubject({}),
      userContext$: new BehaviorSubject({}),
      getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('https://dvserver.example.com')),
    };

    helpServiceMock = {
      loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
    };

    await TestBed.configureTestingModule({
      teardown: { destroyAfterEach: true },
      imports: [ProfileDetailsComponent, FormsModule, ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: activatedRouteMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: ToastrService, useValue: { success: jasmine.createSpy(), error: jasmine.createSpy() } },
        { provide: CMValidators, useValue: {} },
        { provide: LockingService, useValue: { checkForLock: () => of(true) } },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: AccessLogService, useValue: { setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}), addAccessLog: jasmine.createSpy().and.returnValue(of({})), addAuditLog: jasmine.createSpy().and.returnValue(of({})) } },
        { provide: FieldRulesService, useValue: { showRules$: new BehaviorSubject(false), setShowRules: jasmine.createSpy('setShowRules') } },
        { provide: LoaderService, useValue: { isLoading: new BehaviorSubject(false) } },
        { provide: RulesService, useValue: { formsaveclickedStatus: new BehaviorSubject(false), getInterQualValue: () => of({}) } },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: IndicatorProfileService, useValue: indicatorProfileServiceMock },
        { provide: DashboardService, useValue: dashboardServiceMock },
        { provide: DashboardServiceAPI, useValue: dashboardServiceApiMock },
        { provide: HomeService, useValue: homeServiceMock },
        { provide: ApiCoreService, useValue: { documentCMDocListGetCount: () => of(0), getDocumentList: () => of([]) } },
        { provide: DocumentListService, useValue: {} },
        { provide: DocumentService, useValue: { countOfList: () => {} } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
    .overrideComponent(ProfileDetailsComponent, {
      set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' },
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProfileDetailsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor', () => {
    it('should set payload from navigation state', () => {
      expect(component['payload']).toBeTruthy();
      expect(component['payload'].Profile.Name).toBe('Test Profile');
    });

    it('should set viewContext from navigation state', () => {
      expect(component.viewContext()).toBeTruthy();
      expect(component.viewContext().profileType).toBe(SmarTrackCompileProfileType.Total);
    });

    it('should handle null navigation state gracefully', () => {
      routerMock.getCurrentNavigation.and.returnValue(null);
      const fix = TestBed.createComponent(ProfileDetailsComponent);
      expect(fix.componentInstance).toBeTruthy();
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component as any, 'initializeProfile').and.callThrough();
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
    });

    it('should add scroll listener', () => {
      spyOn(window, 'addEventListener');
      component.ngOnInit();
      expect(window.addEventListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), true);
    });

    it('should subscribe to pillCloseEvent', () => {
      spyOn(component as any, 'closeForm');
      component.ngOnInit();
      component['footerItemIndex'] = 5;
      openItemsServiceMock.pillCloseEvent.next({ id: 5 });
      expect(component['closeForm']).toHaveBeenCalled();
    });

    it('should not call closeForm if pill event id does not match', () => {
      spyOn(component as any, 'closeForm');
      component.ngOnInit();
      component['footerItemIndex'] = 5;
      openItemsServiceMock.pillCloseEvent.next({ id: 99 });
      expect(component['closeForm']).not.toHaveBeenCalled();
    });

    it('should re-initialize when route params change with different OID', () => {
      component.ngOnInit();
      component['currentTs'] = '111';
      component['currentProfileOID'] = '123';

      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.callFake((key: string) => {
        if (key === 'ProfileOID') return '456';
        if (key === 'ts') return '222';
        if (key === 'FunctionCode') return 'GIND';
        return null;
      });

      (component as any).initializeProfile.calls.reset();
      activatedRouteMock.params.next({});
      expect((component as any).initializeProfile).toHaveBeenCalled();
    });

    it('should not re-initialize when route params have same OID and ts', () => {
      component.ngOnInit();
      component['currentTs'] = '1234567890';
      component['currentProfileOID'] = '123';

      (component as any).initializeProfile.calls.reset();
      activatedRouteMock.params.next({});
      expect((component as any).initializeProfile).not.toHaveBeenCalled();
    });

    it('should save data to session storage before switching pills on route change', () => {
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnInit();
      component['currentTs'] = '111';
      component['currentProfileOID'] = '123';
      component['compileResults'] = {} as any;

      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.callFake((key: string) => {
        if (key === 'ProfileOID') return '456';
        if (key === 'ts') return '222';
        if (key === 'FunctionCode') return 'GIND';
        return null;
      });

      activatedRouteMock.params.next({});
      expect(component['saveDataToSessionStorage']).toHaveBeenCalled();
    });

    it('should capture nav state from history.state on route param change', () => {
      component.ngOnInit();
      component['currentTs'] = '111';
      component['currentProfileOID'] = '123';

      const newPayload = { Profile: { OID: 456, Name: 'New Profile' } };
      (window as any).history.replaceState({ navParams: { payload: newPayload, viewContext: null } }, '');

      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.callFake((key: string) => {
        if (key === 'ProfileOID') return '456';
        if (key === 'ts') return '222';
        if (key === 'FunctionCode') return 'GIND';
        return null;
      });

      activatedRouteMock.params.next({});
      expect(component['payload']).toEqual(newPayload as any);
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove scroll listener', () => {
      spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(window.removeEventListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), true);
    });

    it('should remove active portal menu from DOM', () => {
      const mockMenu = document.createElement('div');
      const removeSpy = spyOn(mockMenu, 'remove');
      component['activePortal'] = { host: document.createElement('div'), menu: mockMenu };
      component.ngOnDestroy();
      expect(removeSpy).toHaveBeenCalled();
      expect(component['activePortal']).toBeNull();
    });

    it('should not throw if activePortal is null', () => {
      component['activePortal'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('onTableScroll', () => {
    it('should call closePortaledMenus when target has p-datatable-wrapper class', () => {
      spyOn(component as any, 'closePortaledMenus');
      component['menuOpen'] = true;
      const el = document.createElement('div');
      el.classList.add('p-datatable-wrapper');
      component['onTableScroll']({ target: el } as any);
      expect(component['closePortaledMenus']).toHaveBeenCalled();
    });

    it('should not call closePortaledMenus when target does not have the class', () => {
      spyOn(component as any, 'closePortaledMenus');
      const el = document.createElement('div');
      component['onTableScroll']({ target: el } as any);
      expect(component['closePortaledMenus']).not.toHaveBeenCalled();
    });
  });

  describe('closePortaledMenus', () => {
    it('should trigger document.body.click when menuOpen is true', () => {
      spyOn(document.body, 'click');
      component['menuOpen'] = true;
      component['closePortaledMenus']();
      expect(document.body.click).toHaveBeenCalled();
    });

    it('should not trigger click when menuOpen is false', () => {
      spyOn(document.body, 'click');
      component['menuOpen'] = false;
      component['closePortaledMenus']();
      expect(document.body.click).not.toHaveBeenCalled();
    });
  });

  describe('initializeProfile', () => {
    beforeEach(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      spyOn(component as any, 'updateMyFooter');
    });

    it('should call patientService.clearPatient', () => {
      component['initializeProfile']();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
    });

    it('should show spinner', () => {
      component['initializeProfile']();
      expect(spinnerMock.show).toHaveBeenCalled();
    });

    it('should set functionCode from route params', () => {
      component['initializeProfile']();
      expect(component.functionCode).toBe('GIND' as any);
    });

    it('should call loadData when compileResults is null', () => {
      spyOn(component as any, 'loadData');
      component['compileResults'] = null;
      component['initializeProfile']();
      expect(component['loadData']).toHaveBeenCalled();
    });

    it('should not call loadData and hide spinner when compileResults exist', () => {
      spyOn(component as any, 'loadData');
      component['compileResults'] = {} as any;
      component['initializeProfile']();
      expect(component['loadData']).not.toHaveBeenCalled();
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should build indicator menu items with View Graph for Total profile type', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' }, ProfileType: 'Total' } as any;
      component['initializeProfile']();
      expect(component.indicatorMenuItems.length).toBe(2);
      expect(component.indicatorMenuItems[1].key).toBe('ViewGraph');
    });

    it('should build indicator menu items without View Graph for non-Total type', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' }, ProfileType: 'Service' } as any;
      component['initializeProfile']();
      expect(component.indicatorMenuItems.length).toBe(1);
      expect(component.indicatorMenuItems[0].key).toBe('IndicatorDetails');
    });

    it('should set initial dropdown selection when dropdownItems exist', () => {
      component.viewContext.set({
        profileType: SmarTrackCompileProfileType.Service,
        dropdownItems: [{ OID: 10, Name: 'Svc A' }],
        dropdownLabel: 'Service',
      } as any);
      component.selectedDropdownOID.set(null);
      component['initializeProfile']();
      expect(component.selectedDropdownOID()).toBe(10);
      expect(component.selectedDropdownKey()).toBe('10');
    });

    it('should update footer with profile name', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'My Profile' } } as any;
      component['initializeProfile']();
      expect(component['updateMyFooter']).toHaveBeenCalledWith({ description: 'My Profile' });
    });

    it('should restore from storage and set route on openItemsService', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      component['initializeProfile']();
      expect(openItemsServiceMock.setItemRoute).toHaveBeenCalled();
    });
  });

  describe('resetProfileState', () => {
    it('should reset all state to defaults', () => {
      component['compileResults'] = {} as any;
      component.profileTitle.set('Old');
      component.rows.set([{} as any]);
      component.columns.set([{} as any]);
      component.selectedDropdownOID.set(5);
      component.dataLoaded.set(true);
      component.showBenchMark.set(true);
      component.showNotes.set(true);
      component.profileComment.set('A comment');

      component['resetProfileState']();

      expect(component['compileResults']).toBeNull();
      expect(component.profileTitle()).toBe('');
      expect(component.rows()).toEqual([]);
      expect(component.columns()).toEqual([]);
      expect(component.selectedDropdownOID()).toBeNull();
      expect(component.selectedDropdownKey()).toBe('');
      expect(component.dropdownOptions()).toEqual([]);
      expect(component.selectedCell()).toBeNull();
      expect(component.sortField()).toBe('');
      expect(component.sortOrder()).toBeNull();
      expect(component.dataLoaded()).toBe(false);
      expect(component.showBenchMark()).toBe(false);
      expect(component.showNotes()).toBe(false);
      expect(component.profileComment()).toBe('');
    });
  });

  describe('loadData', () => {
    beforeEach(() => {
      spyOn(component as any, 'saveDataToSessionStorage');
    });

    it('should hide spinner and return if payload is null', () => {
      component['payload'] = null;
      component['loadData']();
      expect(spinnerMock.hide).toHaveBeenCalled();
      expect(indicatorProfileServiceMock.smarTrackCompileRINDDataGet).not.toHaveBeenCalled();
    });

    it('should call smarTrackCompileRINDDataGet with payload', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      component['loadData']();
      expect(indicatorProfileServiceMock.smarTrackCompileRINDDataGet).toHaveBeenCalledWith(component['payload']);
    });

    it('should build table data and hide spinner on success with single batch', () => {
      spyOn(component as any, 'buildTableData');
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.smarTrackCompileRINDDataGet.and.returnValue(
        of({ ProfileTitle: 'Test', Labels: [], IndicatorResults: { Indicators: [] }, Batches: 1 })
      );
      component['loadData']();
      expect(component['buildTableData']).toHaveBeenCalled();
      expect(component.dataLoaded()).toBe(true);
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should call loadRemainingBatches when Batches > 1', () => {
      spyOn(component as any, 'loadRemainingBatches');
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.smarTrackCompileRINDDataGet.and.returnValue(
        of({ ProfileTitle: 'Test', Labels: [], IndicatorResults: { Indicators: [], TargetValue: true }, Batches: 3 })
      );
      component['loadData']();
      expect(component['loadRemainingBatches']).toHaveBeenCalled();
    });

    it('should check indicator security restrictions after building table data (single batch)', () => {
      spyOn(component as any, 'buildTableData');
      spyOn(component as any, 'checkIndicatorSecurityRestrictions');
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.smarTrackCompileRINDDataGet.and.returnValue(
        of({ ProfileTitle: 'Test', Labels: [], IndicatorResults: { Indicators: [] }, Batches: 1 })
      );
      component['loadData']();
      expect(component['checkIndicatorSecurityRestrictions']).toHaveBeenCalled();
    });

    it('should show error toast on loadData failure', () => {
      spyOn(component as any, 'checkIndicatorSecurityRestrictions');
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.smarTrackCompileRINDDataGet.and.returnValue(throwError(() => new Error('fail')));
      component['loadData']();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', 'Failed to load profile data.', 'error');
      expect(component.dataLoaded()).toBe(true);
      expect(component['checkIndicatorSecurityRestrictions']).not.toHaveBeenCalled();
    });

    it('should set profileComment and showNotes when profile definition has comments', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.indicatorProfileDefnGet.and.returnValue(
        of({ Comments: 'Profile comment', ShowConfidentialityStatement: false })
      );
      component['loadData']();
      expect(component.profileComment()).toBe('Profile comment');
      expect(component.showNotes()).toBe(true);
    });

    it('should not overwrite existing profileComment when restoring', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      component.profileComment.set('Existing comment');
      indicatorProfileServiceMock.indicatorProfileDefnGet.and.returnValue(
        of({ Comments: 'New comment', ShowConfidentialityStatement: false })
      );
      component['loadData']();
      expect(component.profileComment()).toBe('Existing comment');
    });

    it('should fetch confidentiality statement when ShowConfidentialityStatement is true', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.indicatorProfileDefnGet.and.returnValue(
        of({ Comments: '', ShowConfidentialityStatement: true })
      );
      component['loadData']();
      expect(indicatorProfileServiceMock.confidentialityStatementGet).toHaveBeenCalled();
    });

    it('should not fetch confidentiality statement when ShowConfidentialityStatement is false', () => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' } } as any;
      indicatorProfileServiceMock.indicatorProfileDefnGet.and.returnValue(
        of({ Comments: '', ShowConfidentialityStatement: false })
      );
      indicatorProfileServiceMock.confidentialityStatementGet.calls.reset();
      component['loadData']();
      expect(indicatorProfileServiceMock.confidentialityStatementGet).not.toHaveBeenCalled();
    });
  });

  describe('loadRemainingBatches', () => {
    beforeEach(() => {
      spyOn(component as any, 'saveDataToSessionStorage');
      spyOn(component as any, 'buildTableData');
    });

    it('should load all remaining batches in parallel via forkJoin', () => {
      const initial: any = { IndicatorResults: { Indicators: [{ Indicator: { OID: 1 } }], TargetValue: true } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(
        of({ Indicators: [{ Indicator: { OID: 2 } }] })
      );
      component['loadRemainingBatches'](initial, 3);
      expect(indicatorProfileServiceMock.smarTrackCompileRINDDataMore).toHaveBeenCalledTimes(2);
      expect(indicatorProfileServiceMock.smarTrackCompileRINDDataMore).toHaveBeenCalledWith(2, true);
      expect(indicatorProfileServiceMock.smarTrackCompileRINDDataMore).toHaveBeenCalledWith(3, true);
    });

    it('should merge batch indicators into initialResults', () => {
      const initial: any = { IndicatorResults: { Indicators: [{ Indicator: { OID: 1 } }] } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(
        of({ Indicators: [{ Indicator: { OID: 2 } }, { Indicator: { OID: 3 } }] })
      );
      component['loadRemainingBatches'](initial, 2);
      expect(initial.IndicatorResults.Indicators.length).toBe(3);
    });

    it('should initialize Indicators array if not present', () => {
      const initial: any = { IndicatorResults: null };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(of({ Indicators: [] }));
      component['loadRemainingBatches'](initial, 2);
      expect(initial.IndicatorResults.Indicators).toEqual([]);
    });

    it('should show partial data warning on error and still build table', () => {
      const initial: any = { IndicatorResults: { Indicators: [] } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(throwError(() => new Error('batch err')));
      component['loadRemainingBatches'](initial, 2);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Partial Data Loaded',
        jasmine.any(String),
        'warning'
      );
      expect(component['buildTableData']).toHaveBeenCalled();
      expect(component.dataLoaded()).toBe(true);
    });

    it('should check indicator security restrictions after merging batches successfully', () => {
      spyOn(component as any, 'checkIndicatorSecurityRestrictions');
      const initial: any = { IndicatorResults: { Indicators: [] } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(of({ Indicators: [] }));
      component['loadRemainingBatches'](initial, 2);
      expect(component['checkIndicatorSecurityRestrictions']).toHaveBeenCalled();
    });

    it('should also check indicator security restrictions when a batch errors (partial data)', () => {
      spyOn(component as any, 'checkIndicatorSecurityRestrictions');
      const initial: any = { IndicatorResults: { Indicators: [] } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(throwError(() => new Error('batch err')));
      component['loadRemainingBatches'](initial, 2);
      expect(component['checkIndicatorSecurityRestrictions']).toHaveBeenCalled();
    });
  });

  describe('checkIndicatorSecurityRestrictions', () => {
    beforeEach(() => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Name: 'Test', Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      component['payload'] = { Profile: { OID: 301, Name: 'Test Profile' } } as any;
    });

    it('should do nothing when user code is missing', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: '' });
      component['checkIndicatorSecurityRestrictions']();
      expect(indicatorProfileServiceMock.userIndRestrictions).not.toHaveBeenCalled();
    });

    it('should do nothing when profile OID is missing', () => {
      component['payload'] = { Profile: { OID: 0, Name: 'Test Profile' } } as any;
      component['checkIndicatorSecurityRestrictions']();
      expect(indicatorProfileServiceMock.userIndRestrictions).not.toHaveBeenCalled();
    });

    it('should call userIndRestrictions with the JSON-stringified user code', () => {
      component['checkIndicatorSecurityRestrictions']();
      expect(indicatorProfileServiceMock.userIndRestrictions).toHaveBeenCalledWith(JSON.stringify('USR1'));
    });

    it('should not call indProfSeclistGet when restriction is not Y', () => {
      indicatorProfileServiceMock.userIndRestrictions.and.returnValue(of('N'));
      component['checkIndicatorSecurityRestrictions']();
      expect(indicatorProfileServiceMock.indProfSeclistGet).not.toHaveBeenCalled();
    });

    it('should call indProfSeclistGet with UserOID and a coerced numeric ProfileOID when restriction is Y', () => {
      indicatorProfileServiceMock.userIndRestrictions.and.returnValue(of('Y'));
      indicatorProfileServiceMock.indProfSeclistGet.and.returnValue(of(''));
      component['payload'] = { Profile: { OID: '301', Name: 'Test Profile' } } as any;
      component['checkIndicatorSecurityRestrictions']();
      expect(indicatorProfileServiceMock.indProfSeclistGet).toHaveBeenCalledWith({ UserOID: 'USR1', ProfileOID: 301 });
    });

    it('should not show a warning when the restricted indicator list is a genuinely empty string', () => {
      indicatorProfileServiceMock.userIndRestrictions.and.returnValue(of('Y'));
      indicatorProfileServiceMock.indProfSeclistGet.and.returnValue(of(''));
      spyOn(component as any, 'showRestrictedIndicatorsWarning');
      component['checkIndicatorSecurityRestrictions']();
      expect(component['showRestrictedIndicatorsWarning']).not.toHaveBeenCalled();
    });

    it('should not show a warning when the list is only a leading comma with nothing after it', () => {
      indicatorProfileServiceMock.userIndRestrictions.and.returnValue(of('Y'));
      indicatorProfileServiceMock.indProfSeclistGet.and.returnValue(of(','));
      spyOn(component as any, 'showRestrictedIndicatorsWarning');
      component['checkIndicatorSecurityRestrictions']();
      expect(component['showRestrictedIndicatorsWarning']).not.toHaveBeenCalled();
    });

    it('should show the warning with the leading comma trimmed and the user code when indicators are restricted', () => {
      indicatorProfileServiceMock.userIndRestrictions.and.returnValue(of('Y'));
      indicatorProfileServiceMock.indProfSeclistGet.and.returnValue(of(',indicator1 res,indicator2 res'));
      spyOn(component as any, 'showRestrictedIndicatorsWarning');
      component['checkIndicatorSecurityRestrictions']();
      expect(component['showRestrictedIndicatorsWarning']).toHaveBeenCalledWith('indicator1 res,indicator2 res', 'USR1');
    });
  });

  describe('showRestrictedIndicatorsWarning', () => {
    beforeEach(() => {
      component['payload'] = { Profile: { OID: 301, Name: 'Test Profile' } } as any;
    });

    it('should show a Yes/No Midas warning modal with no icon', () => {
      component['showRestrictedIndicatorsWarning']('indicator1 res', 'USR1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const initialState = modalServiceMock.show.calls.mostRecent().args[1].initialState;
      expect(initialState.title).toBe('Midas');
      expect(initialState.iconDisplay).toBe(false);
      expect(initialState.message).toContain('Your security is preventing one or more Indicators from displaying.');
      expect(initialState.message).toContain('View list of restricted Indicators now?');
      expect(initialState.responseButtons).toEqual([
        { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ]);
    });

    it('should show the restricted indicators list when the user clicks Yes', () => {
      const onHiddenSubject = new Subject<void>();
      modalServiceMock.show.and.returnValue({ content: { formsaved: true, value: 'yes' } });
      modalServiceMock.onHidden = onHiddenSubject.asObservable();
      spyOn(component as any, 'showRestrictedIndicatorsList');

      component['showRestrictedIndicatorsWarning']('indicator1 res', 'USR1');
      onHiddenSubject.next();

      expect(component['showRestrictedIndicatorsList']).toHaveBeenCalledWith('indicator1 res', 'USR1');
    });

    it('should not show the restricted indicators list when the user clicks No', () => {
      const onHiddenSubject = new Subject<void>();
      modalServiceMock.show.and.returnValue({ content: { formsaved: false, value: 'no' } });
      modalServiceMock.onHidden = onHiddenSubject.asObservable();
      spyOn(component as any, 'showRestrictedIndicatorsList');

      component['showRestrictedIndicatorsWarning']('indicator1 res', 'USR1');
      onHiddenSubject.next();

      expect(component['showRestrictedIndicatorsList']).not.toHaveBeenCalled();
    });

    it('should not show the restricted indicators list when formsaved is true but value is not yes', () => {
      const onHiddenSubject = new Subject<void>();
      modalServiceMock.show.and.returnValue({ content: { formsaved: true, value: 'no' } });
      modalServiceMock.onHidden = onHiddenSubject.asObservable();
      spyOn(component as any, 'showRestrictedIndicatorsList');

      component['showRestrictedIndicatorsWarning']('indicator1 res', 'USR1');
      onHiddenSubject.next();

      expect(component['showRestrictedIndicatorsList']).not.toHaveBeenCalled();
    });
  });

  describe('showRestrictedIndicatorsList', () => {
    let actionClickedSubject: Subject<string>;

    beforeEach(() => {
      component['payload'] = { Profile: { OID: 301, Name: 'KZP_RESTRICTION_TEST' } } as any;
      actionClickedSubject = new Subject<string>();
      modalServiceMock.show.and.returnValue({ content: { actionClicked: actionClickedSubject.asObservable() } });
    });

    it('should show a Midas modal with Profile, User, indicator names, and Copy as text / Close buttons', () => {
      component['showRestrictedIndicatorsList']('indicator1 res,indicator2 res', 'IRUSER');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const initialState = modalServiceMock.show.calls.mostRecent().args[1].initialState;
      expect(initialState.title).toBe('Midas');
      expect(initialState.iconDisplay).toBe(false);
      expect(initialState.message).toContain('Profile: KZP_RESTRICTION_TEST');
      expect(initialState.message).toContain('User: IRUSER');
      expect(initialState.message).toContain(
        'The following Indicators have been hidden from the selected Profile due to user and role securities:'
      );
      expect(initialState.message).toContain('indicator1 res<br>indicator2 res');
      expect(initialState.responseButtons).toEqual([
        {
          text: 'Copy as text',
          value: 'copy',
          buttonType: MessageButtonType.tertiary,
          action: MessageAction.action,
          icon: 'si-text',
        },
        { text: 'Close', value: 'close', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ]);
    });

    it('should default the Profile name to an empty string when payload has no profile name', () => {
      component['payload'] = { Profile: { OID: 301, Name: undefined } } as any;
      component['showRestrictedIndicatorsList']('indicator1 res', 'IRUSER');
      const initialState = modalServiceMock.show.calls.mostRecent().args[1].initialState;
      expect(initialState.message).toContain('Profile: <br>');
    });

    it('should copy the plain-text version (newline-joined, no <br>) when Copy as text is clicked, and not close the modal', () => {
      spyOn(component as any, 'copyRestrictedIndicatorsAsText');

      component['showRestrictedIndicatorsList']('indicator1 res,indicator2 res', 'IRUSER');
      actionClickedSubject.next('copy');

      expect(component['copyRestrictedIndicatorsAsText']).toHaveBeenCalledTimes(1);
      const copiedText = (component['copyRestrictedIndicatorsAsText'] as jasmine.Spy).calls.mostRecent().args[0];
      expect(copiedText).toContain('Profile: KZP_RESTRICTION_TEST');
      expect(copiedText).toContain('User: IRUSER');
      expect(copiedText).toContain('indicator1 res\nindicator2 res');
      expect(copiedText).not.toContain('<br>');
    });

    it('should not copy for an unrelated actionClicked value', () => {
      spyOn(component as any, 'copyRestrictedIndicatorsAsText');

      component['showRestrictedIndicatorsList']('indicator1 res', 'IRUSER');
      actionClickedSubject.next('close');

      expect(component['copyRestrictedIndicatorsAsText']).not.toHaveBeenCalled();
    });
  });

  describe('copyRestrictedIndicatorsAsText', () => {
    beforeEach(() => {
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    });

    it('should copy the given text to the clipboard and show a success toast', fakeAsync(() => {
      component['copyRestrictedIndicatorsAsText']('Profile: P\nUser: U');
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Profile: P\nUser: U');
      tick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Data copied as text',
        'You can now paste it anywhere you need.',
        'success'
      );
    }));

    it('should log and show an error toast on clipboard failure', fakeAsync(() => {
      (navigator.clipboard.writeText as jasmine.Spy).and.returnValue(Promise.reject(new Error('Clipboard error')));
      spyOn(console, 'error');
      component['copyRestrictedIndicatorsAsText']('text');
      tick();
      expect(console.error).toHaveBeenCalledWith('Failed to copy data:', jasmine.any(Error));
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Failed to copy data as text',
        'Please try again.',
        'error'
      );
    }));
  });

  describe('onCommentChange', () => {
    it('should update profileComment signal from event target value', () => {
      const event = { target: { value: 'New comment text' } } as any;
      component.onCommentChange(event);
      expect(component.profileComment()).toBe('New comment text');
    });
  });

  describe('onCommentBlur', () => {
    it('should update viewContext with current profileComment', () => {
      component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total } as any);
      component.profileComment.set('Updated comment');
      component.onCommentBlur();
      expect(component.viewContext().profileComment).toBe('Updated comment');
    });
  });

  describe('getConfidentialityStatement', () => {
    it('should set confidentialityStatement on viewContext from API result', () => {
      component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total } as any);
      indicatorProfileServiceMock.confidentialityStatementGet.and.returnValue(
        of({ Facilities: [{ ConfidentialityStatement: 'Confidential data' }] })
      );
      component['getConfidentialityStatement']();
      expect(component.viewContext().confidentialityStatement).toBe('Confidential data');
    });

    it('should set empty string when no facilities in result', () => {
      component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total } as any);
      indicatorProfileServiceMock.confidentialityStatementGet.and.returnValue(of({ Facilities: [] }));
      component['getConfidentialityStatement']();
      expect(component.viewContext().confidentialityStatement).toBe('');
    });
  });

  describe('onDropdownSelect', () => {
    beforeEach(() => {
      component['payload'] = { Profile: { OID: 1, Name: 'P' }, CurrentTypeOID: 0 } as any;
      component.selectedDropdownOID.set(10);
      spyOn(component as any, 'loadData');
    });

    it('should not proceed if oid is 0 (NaN from empty string)', () => {
      component.onDropdownSelect('');
      expect(component['loadData']).not.toHaveBeenCalled();
    });

    it('should not proceed if oid equals current selectedDropdownOID', () => {
      component.onDropdownSelect('10');
      expect(component['loadData']).not.toHaveBeenCalled();
    });

    it('should not proceed if payload is null', () => {
      component['payload'] = null;
      component.onDropdownSelect('20');
      expect(component['loadData']).not.toHaveBeenCalled();
    });

    it('should update selectedDropdownOID and selectedDropdownKey', () => {
      component.onDropdownSelect('20');
      expect(component.selectedDropdownOID()).toBe(20);
      expect(component.selectedDropdownKey()).toBe('20');
    });

    it('should update payload CurrentTypeOID', () => {
      component.onDropdownSelect('20');
      expect(component['payload'].CurrentTypeOID).toBe(20);
    });

    it('should update viewContext with provider defaults when available', () => {
      component.viewContext.set({
        profileType: SmarTrackCompileProfileType.Provider,
        providerDefaults: { 20: { defaultService: 'Cardiology', defaultSpecialty: 'Heart' } },
        dropdownItems: [],
        dropdownLabel: '',
      } as any);
      component.onDropdownSelect('20');
      expect(component.viewContext().defaultService).toBe('Cardiology');
      expect(component.viewContext().defaultSpecialty).toBe('Heart');
    });

    it('should reset sort state', () => {
      component.sortField.set('indicator');
      component.sortOrder.set(1);
      component.onDropdownSelect('20');
      expect(component.sortField()).toBe('');
      expect(component.sortOrder()).toBeNull();
    });

    it('should clear profileTable sort state', () => {
      const mockTable = { sortField: 'x', sortOrder: -1, multiSortMeta: [{}] } as any;
      (component as any).profileTable = () => mockTable;
      component.onDropdownSelect('20');
      expect(mockTable.sortField).toBeNull();
      expect(mockTable.sortOrder).toBe(1);
      expect(mockTable.multiSortMeta).toBeNull();
    });

    it('should show spinner and call loadData', () => {
      component.onDropdownSelect('20');
      expect(spinnerMock.show).toHaveBeenCalled();
      expect(component['loadData']).toHaveBeenCalled();
    });
  });

  describe('buildDropdownOptions', () => {
    it('should sort dropdown items by Name and map to key/text', () => {
      component.viewContext.set({
        dropdownItems: [
          { OID: 2, Name: 'Zeta' },
          { OID: 1, Name: 'Alpha' },
        ],
      } as any);
      component['buildDropdownOptions']();
      expect(component.dropdownOptions()).toEqual([
        { key: '1', text: 'Alpha' },
        { key: '2', text: 'Zeta' },
      ]);
    });

    it('should handle null dropdownItems', () => {
      component.viewContext.set({ dropdownItems: null } as any);
      component['buildDropdownOptions']();
      expect(component.dropdownOptions()).toEqual([]);
    });
  });

  describe('buildTableData', () => {
    it('should set profileTitle from results', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = { ProfileTitle: 'Built Title', Labels: [], IndicatorResults: { Indicators: [] } };
      component['buildTableData'](results);
      expect(component.profileTitle()).toBe('Built Title');
    });

    it('should set showBenchMark based on TargetValue', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: { Indicators: [], TargetValue: true },
      };
      component['buildTableData'](results);
      expect(component.showBenchMark()).toBe(true);
    });

    it('should filter out Total column when NoofComparisonPeriods > 0', () => {
      component['payload'] = { NoofComparisonPeriods: 2, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [{ Label: 'Jan 2024' }, { Label: 'Total' }],
        IndicatorResults: { Indicators: [] },
      };
      component['buildTableData'](results);
      expect(component.columns().length).toBe(1);
      expect(component.columns()[0].Label).toBe('Jan 2024');
    });

    it('should filter out Total column when Trend is Period', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Period' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [{ Label: 'Total' }, { Label: 'Feb 2024' }],
        IndicatorResults: { Indicators: [] },
      };
      component['buildTableData'](results);
      expect(component.columns().find((c) => c.Label === 'Total')).toBeUndefined();
    });

    it('should rename Total label to Period Total when not filtered', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [{ Label: 'Total' }],
        IndicatorResults: { Indicators: [] },
      };
      component['buildTableData'](results);
      expect(component.columns()[0].Label).toBe('Period Total');
    });

    it('should create spacer rows for empty indicators', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: { Indicators: [{ Indicator: { Name: '  ', OID: null }, Values: [] }] },
      };
      component['buildTableData'](results);
      expect(component.rows()[0].isSpacer).toBe(true);
    });

    it('should create sub-heading rows', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: { Indicators: [{ SubHeading: 'Section A', Indicator: { Name: 'Ind', OID: 1 }, Values: [] }] },
      };
      component['buildTableData'](results);
      expect(component.rows()[0].isSubHeading).toBe(true);
      expect(component.rows()[0].indicator).toBe('Section A');
    });

    it('should map indicator values to column labels', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [{ Label: 'Jan 2024' }, { Label: 'Feb 2024' }],
        IndicatorResults: {
          Indicators: [{ Indicator: { Name: 'Ind', OID: 1 }, Values: [{ Value: '5' }, { Value: '10' }], Facility: { OID: 0, Name: '' } }],
        },
      };
      component['buildTableData'](results);
      const dataRow = component.rows().find((r) => !r.isSubHeading && !r.isSpacer);
      expect(dataRow.values['Jan 2024']).toBe('5');
      expect(dataRow.values['Feb 2024']).toBe('10');
    });

    it('should set facility to All Facilities when FacilityOID is 0 and no LabelText', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          Indicators: [{ Indicator: { Name: 'Ind', OID: 1 }, Values: [], Facility: { OID: 0, Name: '' } }],
        },
      };
      component['buildTableData'](results);
      expect(component.rows().find((r) => r.indicator === 'Ind').facility).toBe('All Facilities');
    });

    it('should handle CrossTabValues', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const crossTab = { CrossTabVar: { OID: 5 } };
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          Indicators: [
            {
              Indicator: { Name: 'CrossInd', OID: 2, Code: 'CI' },
              Values: [],
              Facility: { OID: 1, Name: 'Fac' },
              CrossTabValues: { CrossTabs: [crossTab] },
            },
          ],
        },
      };
      component['buildTableData'](results);
      const row = component.rows().find((r) => r.indicator === 'CrossInd');
      expect(row.isCrossTabChild).toBe(true);
      expect(row.crossTabValues).toBe(crossTab);
      expect(row.hasMenu).toBe(false);
    });

    it('should set hasMenu=true for non-crossTab indicators with OID', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          Indicators: [{ Indicator: { Name: 'Ind', OID: 1, Code: 'I1' }, Values: [], Facility: { OID: 0, Name: '' } }],
        },
      };
      component['buildTableData'](results);
      expect(component.rows().find((r) => r.indicator === 'Ind').hasMenu).toBe(true);
    });

    it('should set benchMark when TargetValue is true', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          TargetValue: true,
          Indicators: [{ Indicator: { Name: 'Ind', OID: 1 }, Values: [], BenchMark: '95%', Facility: { OID: 0, Name: '' } }],
        },
      };
      component['buildTableData'](results);
      expect(component.rows().find((r) => r.indicator === 'Ind').benchMark).toBe('95%');
    });

    it('should set color, fontName, fontStyle, fontSize from indicator', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          Indicators: [
            {
              Indicator: { Name: 'Ind', OID: 1 },
              Values: [],
              Facility: { OID: 0, Name: '' },
              Color: '&hdf1111',
              FontName: 'Tahoma',
              FontStyle: 'Bold',
              FontSize: '15',
            },
          ],
        },
      };
      component['buildTableData'](results);
      const row = component.rows().find((r) => r.indicator === 'Ind');
      expect(row.color).toBe('&hdf1111');
      expect(row.fontName).toBe('Tahoma');
      expect(row.fontStyle).toBe('Bold');
      expect(row.fontSize).toBe('15');
    });

    it('should leave color, fontName, fontStyle, fontSize undefined when API sends no data', () => {
      component['payload'] = { NoofComparisonPeriods: 0, Trend: 'Monthly' } as any;
      const results: any = {
        ProfileTitle: '',
        Labels: [],
        IndicatorResults: {
          Indicators: [{ Indicator: { Name: 'Ind', OID: 1 }, Values: [], Facility: { OID: 0, Name: '' } }],
        },
      };
      component['buildTableData'](results);
      const row = component.rows().find((r) => r.indicator === 'Ind');
      expect(row.color).toBeUndefined();
      expect(row.fontName).toBeUndefined();
      expect(row.fontStyle).toBeUndefined();
      expect(row.fontSize).toBeUndefined();
    });
  });

  describe('getRowStyle', () => {
    // AB#1785968: legacy's "&hRRGGBB" is .NET's Color.Name with the alpha byte stripped — already RGB
    // order, never a VB6 RGB() Long (which would be BGR). decodeLegacyColor must be used as-is, with no
    // byte-order swap, so the rendered colour matches exactly what was picked in Display Properties.
    it('should decode a legacy "&H" colour straight through, with no byte-order swap', () => {
      const style = component.getRowStyle({ color: '&hdf1111' } as any);
      expect(style.color).toBe('#df1111');
    });

    it('should be case-insensitive for the "&h" prefix', () => {
      const style = component.getRowStyle({ color: '&HFFFFFF' } as any);
      expect(style.color).toBe('#ffffff');
    });

    it('should pad short hex values before converting', () => {
      const style = component.getRowStyle({ color: '&hFF' } as any);
      expect(style.color).toBe('#0000ff');
    });

    it('should default to legacy black when no color is provided', () => {
      const style = component.getRowStyle({} as any);
      expect(style.color).toBe('#000000');
    });

    it('should default to legacy black for an unrecognized (non-hex, non-named) value', () => {
      const style = component.getRowStyle({ color: 'not-a-color' } as any);
      expect(style.color).toBe('#000000');
    });

    it('should apply font-weight 700 and no italic for FontStyle "Bold"', () => {
      const style = component.getRowStyle({ fontStyle: 'Bold' } as any);
      expect(style['font-weight']).toBe('700');
      expect(style['font-style']).toBeNull();
    });

    it('should apply font-style italic and font-weight 400 for FontStyle "Italic"', () => {
      const style = component.getRowStyle({ fontStyle: 'Italic' } as any);
      expect(style['font-style']).toBe('italic');
      expect(style['font-weight']).toBe('400');
    });

    it('should apply both bold and italic for the comma-joined legacy FontStyle "Bold, Italic"', () => {
      const style = component.getRowStyle({ fontStyle: 'Bold, Italic' } as any);
      expect(style['font-weight']).toBe('700');
      expect(style['font-style']).toBe('italic');
    });

    it('should be case-insensitive when matching FontStyle flags', () => {
      const style = component.getRowStyle({ fontStyle: 'bold, italic' } as any);
      expect(style['font-weight']).toBe('700');
      expect(style['font-style']).toBe('italic');
    });

    it('should apply neither bold nor italic for FontStyle "Regular"', () => {
      const style = component.getRowStyle({ fontStyle: 'Regular' } as any);
      expect(style['font-weight']).toBe('400');
      expect(style['font-style']).toBeNull();
    });

    it('should apply underline text-decoration for FontStyle "Underline"', () => {
      const style = component.getRowStyle({ fontStyle: 'Underline' } as any);
      expect(style['text-decoration']).toBe('underline');
    });

    it('should apply line-through text-decoration for the legacy "Strikeout" flag', () => {
      const style = component.getRowStyle({ fontStyle: 'Strikeout' } as any);
      expect(style['text-decoration']).toBe('line-through');
    });

    it('should combine underline and strikeout text-decoration', () => {
      const style = component.getRowStyle({ fontStyle: 'Underline, Strikeout' } as any);
      expect(style['text-decoration']).toBe('underline line-through');
    });

    it('should return null text-decoration when neither underline nor strikeout is present', () => {
      const style = component.getRowStyle({ fontStyle: 'Bold' } as any);
      expect(style['text-decoration']).toBeNull();
    });

    it('should map fontName to font-family', () => {
      const style = component.getRowStyle({ fontName: 'Tahoma' } as any);
      expect(style['font-family']).toBe('Tahoma');
    });

    it('should return null font-family when fontName is not provided', () => {
      const style = component.getRowStyle({} as any);
      expect(style['font-family']).toBeNull();
    });

    it('should convert fontSize points to pixels (legacy pt * 4/3)', () => {
      const style = component.getRowStyle({ fontSize: '15' } as any);
      expect(style['font-size']).toBe('20px');
    });

    it('should fall back to legacy default font size (8.25pt) when fontSize is not provided', () => {
      const style = component.getRowStyle({} as any);
      expect(style['font-size']).toBe('11px');
    });

    it('should return legacy defaults (black, Regular, 8.25pt) when the row has no style data from the API', () => {
      const style = component.getRowStyle({ indicator: 'Ind', values: {} } as any);
      expect(style).toEqual({
        color: '#000000',
        'font-family': null,
        'font-style': null,
        'font-weight': '400',
        'font-size': '11px',
        'text-decoration': null,
      });
    });

    it('should map a full legacy row (Color, FontName, FontSize, FontStyle) to CSS', () => {
      const style = component.getRowStyle({
        color: '&hdf1111',
        fontName: 'Tahoma',
        fontStyle: 'Regular',
        fontSize: '15',
      } as any);
      expect(style).toEqual({
        color: '#df1111',
        'font-family': 'Tahoma',
        'font-style': null,
        'font-weight': '400',
        'font-size': '20px',
        'text-decoration': null,
      });
    });
  });

  describe('calculateGroupRowSpans', () => {
    it('should calculate spans when same indicator has multiple facilities', () => {
      component['payload'] = {
        Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] },
      } as any;
      const rows: ProfileTableRow[] = [
        { indicator: 'Ind', indicatorOID: 1, facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 0, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Ind', indicatorOID: 1, facility: 'Fac2', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateGroupRowSpans'](rows);
      expect(rows[0].groupRowSpan).toBe(2);
      expect(rows[1].isSpannedByParent).toBe(true);
    });

    it('should skip spacer, subheading, and crossTab rows', () => {
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      const rows: ProfileTableRow[] = [
        { indicator: '', isSpacer: true, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Sub', isSpacer: false, isSubHeading: true, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateGroupRowSpans'](rows);
      expect(rows[0].groupRowSpan).toBe(0);
      expect(rows[1].groupRowSpan).toBe(0);
    });
  });

  describe('calculateFacilityRowSpans', () => {
    it('should calculate facility row spans including crossTab children', () => {
      const rows: ProfileTableRow[] = [
        { indicator: 'Ind', facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isFirstInGroup: true, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Cross1', facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: true, isFirstInGroup: false, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Cross2', facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: true, isFirstInGroup: false, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateFacilityRowSpans'](rows);
      expect(rows[0].isFirstFacilityInBlock).toBe(true);
      expect(rows[0].facilityRowSpan).toBe(3);
      expect(rows[1].isFirstCrossTabChild).toBe(true);
    });

    it('should skip rows without facility', () => {
      const rows: ProfileTableRow[] = [
        { indicator: '', isSpacer: true, isSubHeading: false, isCrossTabChild: false, isFirstInGroup: false, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateFacilityRowSpans'](rows);
      expect(rows[0].isFirstFacilityInBlock).toBe(false);
    });
  });

  describe('onSort', () => {
    beforeEach(() => {
      spyOn(component as any, 'saveDataToSessionStorage');
    });

    it('should not re-sort if same sort is already applied', () => {
      component['lastAppliedSort'] = { field: 'indicator', order: 1 };
      component.rows.set([]);
      component.onSort({ field: 'indicator', order: 1 });
      expect(component.sortField()).toBe('');
    });

    it('should update sortField and sortOrder signals', fakeAsync(() => {
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.rows.set([
        { indicator: 'B', indicatorOID: 2, isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: { 'Jan': '20' } },
        { indicator: 'A', indicatorOID: 1, isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: { 'Jan': '10' } },
      ] as any[]);
      component.onSort({ field: 'indicator', order: 1 });
      tick();
      expect(component.sortField()).toBe('indicator');
      expect(component.sortOrder()).toBe(1);
      expect(component.rows()[0].indicator).toBe('A');
    }));

    it('should sort by numeric values when column values are numeric', fakeAsync(() => {
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.rows.set([
        { indicator: 'Ind1', indicatorOID: 1, isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: { 'Jan': '100' } },
        { indicator: 'Ind2', indicatorOID: 2, isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: { 'Jan': '20' } },
      ] as any[]);
      component.onSort({ field: 'Jan', order: 1 });
      tick();
      expect(component.rows()[0].values['Jan']).toBe('20');
    }));

    it('should sort by facility within indicators', fakeAsync(() => {
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      component.rows.set([
        { indicator: 'Ind', indicatorOID: 1, facility: 'Zebra', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 2, hasMenu: true, isFirstFacilityInBlock: true, isFirstCrossTabChild: false, facilityRowSpan: 1, values: {} },
        { indicator: 'Ind', indicatorOID: 1, facility: 'Alpha', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: true, isFirstInGroup: false, isLabelTextRow: false, groupRowSpan: 0, hasMenu: true, isFirstFacilityInBlock: true, isFirstCrossTabChild: false, facilityRowSpan: 1, values: {} },
      ] as any[]);
      component.onSort({ field: 'facility', order: 1 });
      tick();
      expect(component.rows()[0].facility).toBe('Alpha');
    }));
  });

  describe('buildSortGroups', () => {
    it('should group rows with sub-headings as prefix to next data row', () => {
      const rows: ProfileTableRow[] = [
        { indicator: 'Section', isSubHeading: true, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false } as any,
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true } as any,
      ];
      const groups = component['buildSortGroups'](rows);
      expect(groups.length).toBe(1);
      expect(groups[0].rows.length).toBe(2);
      expect(groups[0].parentRow.indicator).toBe('Ind1');
    });

    it('should handle orphan prefix buffer with no parent row', () => {
      const rows: ProfileTableRow[] = [
        { indicator: '', isSpacer: true, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false } as any,
      ];
      const groups = component['buildSortGroups'](rows);
      expect(groups.length).toBe(1);
      expect(groups[0].parentRow).toBeNull();
    });
  });

  describe('sortCrossTabChildren', () => {
    it('should sort crossTab children within a parent group', () => {
      const rows: any[] = [
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'Z-Cross', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'A-Cross', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
      ];
      component['sortCrossTabChildren'](rows, 'indicator', 1);
      expect(rows[1].indicator).toBe('A-Cross');
      expect(rows[2].indicator).toBe('Z-Cross');
    });

    it('should not reorder when only one crossTab child exists', () => {
      const rows: any[] = [
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'Only', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
      ];
      component['sortCrossTabChildren'](rows, 'indicator', 1);
      expect(rows[1].indicator).toBe('Only');
    });
  });

  describe('onCellClick', () => {
    beforeEach(() => {
      component['payload'] = { Trend: 'Monthly' } as any;
      component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total } as any);
      component.rows.set([
        { indicator: 'Ind', indicatorOID: 1, indicatorCode: 'I1', facility: 'Fac', facilityOID: 10, isLabelTextRow: false, isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: { 'Feb 2026': '5' } },
      ] as any[]);
    });

    it('should toggle selectedCell off when clicking same cell', () => {
      component.selectedCell.set({ rowIndex: 0, colLabel: 'Feb 2026' });
      component.onCellClick(0, 'Feb 2026');
      expect(component.selectedCell()).toBeNull();
    });

    it('should set selectedCell on new cell click', () => {
      component.onCellClick(0, 'Feb 2026');
      expect(component.selectedCell()).toEqual({ rowIndex: 0, colLabel: 'Feb 2026' });
    });

    it('should not call drilldown API for excluded columns', () => {
      component.onCellClick(0, 'PERIOD TOTAL');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).not.toHaveBeenCalled();
    });

    it('should not call drilldown API for BENCH MARK column', () => {
      component.onCellClick(0, 'Bench Mark');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).not.toHaveBeenCalled();
    });

    it('should not call drilldown API for SERVICE column', () => {
      component.onCellClick(0, 'Service');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).not.toHaveBeenCalled();
    });

    it('should not call drilldown for rows without indicatorOID', () => {
      component.rows.set([{ indicator: 'X', indicatorOID: null, isLabelTextRow: false } as any]);
      component.onCellClick(0, 'Feb 2026');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).not.toHaveBeenCalled();
    });

    it('should not call drilldown for labelText rows', () => {
      component.rows.set([{ indicator: 'X', indicatorOID: 1, isLabelTextRow: true } as any]);
      component.onCellClick(0, 'Feb 2026');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).not.toHaveBeenCalled();
    });

    it('should call smarTrackCompileDrillDown with correct input', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of(null));
      component.selectedDropdownOID.set(55);
      component.onCellClick(0, 'Feb 2026');
      expect(indicatorProfileServiceMock.smarTrackCompileDrillDown).toHaveBeenCalledWith(
        jasmine.objectContaining({
          EncIndicator: { OID: 1, Name: 'Ind', Code: 'I1' },
          EncFacility: { OID: 10, Name: 'Fac', Code: '' },
          StartDate: '2/2026',
          EndDate: '2/2026',
          CurrentTypeOID: 55,
        })
      );
    });

    it('should include EncCrossTab when row has crossTabValues', () => {
      const crossTab = { CrossTabVar: { OID: 7 } };
      component.rows.set([
        { indicator: 'Cross', indicatorOID: 2, indicatorCode: 'C', facility: 'F', facilityOID: 1, crossTabValues: crossTab, isLabelTextRow: false, isCrossTabChild: true, isSpacer: false, isSubHeading: false, isSpannedByParent: false, isFirstInGroup: false, groupRowSpan: 0, hasMenu: false, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} } as any,
      ]);
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of(null));
      component.onCellClick(0, 'Feb 2026');
      const callArg = indicatorProfileServiceMock.smarTrackCompileDrillDown.calls.mostRecent().args[0];
      expect(callArg.EncCrossTab).toBe(crossTab);
      expect(callArg.ProfileType).toBe(SmarTrackCompileProfileType.Crosstab);
    });

    it('should show warning toast for manual indicator drilldown type M', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of({ DrillDownType: 'M' }));
      component.onCellClick(0, 'Feb 2026');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Drill Down',
        'Cannot "Drill Down" on a manual indicator.',
        'warning'
      );
    });

    it('should show warning toast for provider drilldown type P', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of({ DrillDownType: 'P' }));
      component.onCellClick(0, 'Feb 2026');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Drill Down',
        'Drill Down not available by registrant.',
        'warning'
      );
    });

    it('should show warning toast for drilldown type X', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of({ DrillDownType: 'X' }));
      component.onCellClick(0, 'Feb 2026');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Drill Down',
        'Drill Down not available.',
        'warning'
      );
    });

    it('should show no data toast when no encounters and no module', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(
        of({ DrillDownType: 'E', Encounters: [], Module: null })
      );
      component.onCellClick(0, 'Feb 2026');
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('No data', jasmine.any(String), 'warning', jasmine.any(String));
    });

    it('should call onPointClick when result has encounters', () => {
      spyOn(component, 'onPointClick');
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(
        of({ DrillDownType: 'E', Encounters: [{ OID: 1 }] })
      );
      component.onCellClick(0, 'Feb 2026');
      expect(component.onPointClick).toHaveBeenCalled();
    });

    it('should call onPointClick when result has module', () => {
      spyOn(component, 'onPointClick');
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(
        of({ DrillDownType: 'E', Encounters: [], Module: 'SomeModule' })
      );
      component.onCellClick(0, 'Feb 2026');
      expect(component.onPointClick).toHaveBeenCalled();
    });

    it('should show error toast on drilldown API failure', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(throwError(() => new Error('fail')));
      component.onCellClick(0, 'Feb 2026');
      expect(spinnerMock.hide).toHaveBeenCalled();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Error', 'Failed to retrieve drill down data.', 'error');
    });

    it('should hide spinner when drilldown returns null', () => {
      indicatorProfileServiceMock.smarTrackCompileDrillDown.and.returnValue(of(null));
      component.onCellClick(0, 'Feb 2026');
      expect(spinnerMock.hide).toHaveBeenCalled();
    });
  });

  describe('portalMenu', () => {
    it('should portal menu element to document.body', () => {
      const host = document.createElement('sympl-quick-menu');
      const menu = document.createElement('sympl-contextual-menu');
      host.appendChild(menu);
      spyOn(document.body, 'appendChild');
      component.portalMenu({ target: host } as any);
      expect(document.body.appendChild).toHaveBeenCalledWith(menu);
      expect(component['menuOpen']).toBe(true);
    });

    it('should not throw when host is null', () => {
      expect(() => component.portalMenu({ target: null } as any)).not.toThrow();
    });
  });

  describe('unportalMenu', () => {
    it('should move menu back to host element', () => {
      const host = document.createElement('sympl-quick-menu');
      const menu = document.createElement('sympl-contextual-menu');
      component['activePortal'] = { host, menu };
      component['menuOpen'] = true;

      const appendSpy = spyOn(host, 'appendChild');
      component.unportalMenu({ target: host } as any);
      expect(appendSpy).toHaveBeenCalledWith(menu);
      expect(component['activePortal']).toBeNull();
      expect(component['menuOpen']).toBe(false);
    });

    it('should not throw when activePortal is null', () => {
      component['activePortal'] = null;
      const host = document.createElement('sympl-quick-menu');
      expect(() => component.unportalMenu({ target: host } as any)).not.toThrow();
    });

    it('should not throw when host is null', () => {
      expect(() => component.unportalMenu({ target: null } as any)).not.toThrow();
    });
  });

  describe('onIndicatorMenu', () => {
    it('should call viewGraphForIndicator for ViewGraph key', () => {
      spyOn(component as any, 'viewGraphForIndicator');
      const row = { indicatorOID: 1, indicator: 'Ind' } as any;
      component.onIndicatorMenu({ detail: 'ViewGraph' }, row);
      expect(component['viewGraphForIndicator']).toHaveBeenCalledWith(row);
    });

    it('should call openIndicatorDetails for IndicatorDetails key', () => {
      spyOn(component as any, 'openIndicatorDetails');
      const row = { indicatorOID: 1, indicator: 'Ind' } as any;
      component.onIndicatorMenu({ detail: 'IndicatorDetails' }, row);
      expect(component['openIndicatorDetails']).toHaveBeenCalledWith(row);
    });

    it('should do nothing for unknown key', () => {
      spyOn(component as any, 'viewGraphForIndicator');
      spyOn(component as any, 'openIndicatorDetails');
      component.onIndicatorMenu({ detail: 'Unknown' }, {} as any);
      expect(component['viewGraphForIndicator']).not.toHaveBeenCalled();
      expect(component['openIndicatorDetails']).not.toHaveBeenCalled();
    });
  });

  describe('openIndicatorDetails', () => {
    it('should not proceed when indicatorOID is missing', () => {
      component['openIndicatorDetails']({ indicatorOID: null } as any);
      expect(dashboardServiceApiMock.getIndicatorGraph).not.toHaveBeenCalled();
    });

    it('should call getIndicatorGraph API with the indicator OID', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: false, Code: 'IND1' }));
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(dashboardServiceApiMock.getIndicatorGraph).toHaveBeenCalledWith(5, 'body', true);
    });

    it('should show indicator details modal when SystemIndicator is false', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: false, Code: 'IND1' }));
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should call handleSystemIndicator when SystemIndicator is true', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: true, Code: 'CME_F' }));
      spyOn(component as any, 'handleSystemIndicator');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(component['handleSystemIndicator']).toHaveBeenCalledWith('CME_F');
    });

    it('should use row indicatorCode as fallback when API response has no Code', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: true }));
      spyOn(component as any, 'handleSystemIndicator');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'FALLBACK' } as any;
      component['openIndicatorDetails'](row);
      expect(component['handleSystemIndicator']).toHaveBeenCalledWith('FALLBACK');
    });

    it('should show indicator details modal on API error', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(throwError(() => new Error('API error')));
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });

    it('should show COW dialog for Rate type system indicators', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: true, Code: 'IND1', TypeOfRule: 'Rate' }));
      spyOn(component as any, 'handleSystemIndicator');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(component['handleSystemIndicator']).toHaveBeenCalledWith('IND1');
    });

    it('should silently return for non-system Rate type indicators', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: false, Code: 'IND1', TypeOfRule: 'Rate' }));
      spyOn(component as any, 'showIndicatorDetailsModal');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(component['showIndicatorDetailsModal']).not.toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should silently return for non-system Worklist type indicators', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: false, Code: 'IND1', TypeOfRule: 'Worklist' }));
      spyOn(component as any, 'showIndicatorDetailsModal');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(component['showIndicatorDetailsModal']).not.toHaveBeenCalled();
      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should silently return for case-insensitive rate type (non-system)', () => {
      dashboardServiceApiMock.getIndicatorGraph.and.returnValue(of({ SystemIndicator: false, Code: 'IND1', TypeOfRule: 'rate' }));
      spyOn(component as any, 'showIndicatorDetailsModal');
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['openIndicatorDetails'](row);
      expect(component['showIndicatorDetailsModal']).not.toHaveBeenCalled();
    });
  });

  describe('showIndicatorDetailsModal', () => {
    it('should show modal with correct indicator data', () => {
      const row = { indicatorOID: 5, indicator: 'Test Ind', indicatorCode: 'TI' } as any;
      component['showIndicatorDetailsModal'](row);
      expect(modalServiceMock.show).toHaveBeenCalled();
    });
  });

  describe('handleSystemIndicator', () => {
    it('should show confirmation dialog when user has DVR access (level 0)', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('Do you wish to go to the Clients Only Web Site?');
    });

    it('should show confirmation dialog when user has DVR access (level 1)', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 1 } });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('Do you wish to go to the Clients Only Web Site?');
    });

    it('should show confirmation dialog when user has DVR access (level 2)', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 2 } });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('Do you wish to go to the Clients Only Web Site?');
    });

    it('should show no-access message when user lacks DVR access (level 3)', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 3 } });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('You do not have security to view the Clients Only Web Site.');
    });

    it('should show no-access message when user has no DVR entry', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: {} });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('You do not have security to view the Clients Only Web Site.');
    });

    it('should show no-access message when AuthFunctionsObj is null', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: null });
      component['handleSystemIndicator']('IND1');
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('You do not have security to view the Clients Only Web Site.');
    });

    it('should call openClientsOnlyWebsite when user confirms Yes in modal', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      const onHiddenSubject = new Subject<void>();
      modalServiceMock.show.and.returnValue({ content: { formsaved: true, value: 'yes' } });
      modalServiceMock.onHidden = onHiddenSubject.asObservable();
      spyOn(component as any, 'openClientsOnlyWebsite');

      component['handleSystemIndicator']('IND1');
      onHiddenSubject.next();

      expect(component['openClientsOnlyWebsite']).toHaveBeenCalledWith('IND1');
    });

    it('should not call openClientsOnlyWebsite when user selects No', () => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      const onHiddenSubject = new Subject<void>();
      modalServiceMock.show.and.returnValue({ content: { formsaved: false, value: 'no' } });
      modalServiceMock.onHidden = onHiddenSubject.asObservable();
      spyOn(component as any, 'openClientsOnlyWebsite');

      component['handleSystemIndicator']('IND1');
      onHiddenSubject.next();

      expect(component['openClientsOnlyWebsite']).not.toHaveBeenCalled();
    });
  });

  describe('openClientsOnlyWebsite', () => {
    beforeEach(() => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      spyOn(window, 'open');
    });

    it('should open window with constructed URL on success', fakeAsync(() => {
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('https://dvserver.example.com'), '_blank');
    }));

    it('should include user code in URL', fakeAsync(() => {
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('Mid=USR1'), '_blank');
    }));

    it('should include site code in URL', fakeAsync(() => {
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('SiteCode=SITE1'), '_blank');
    }));

    it('should include namespace in URL', fakeAsync(() => {
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('NS=NS1'), '_blank');
    }));

    it('should show warning toast when no DV server is configured', fakeAsync(() => {
      coreServiceMock.getSiteParameter.and.returnValue(of(null));
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Configuration', 'No DataVision web server name has been defined.', 'warning');
      expect(window.open).not.toHaveBeenCalled();
    }));

    it('should not open window when user is null', fakeAsync(() => {
      authenticationServiceMock.getUser = () => null;
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).not.toHaveBeenCalled();
    }));

    it('should show help not found modal on exception', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(throwError(() => new Error('fail')));
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('Help information for this definition was not found.');
    }));

    it('should strip + and & characters from encrypted token', fakeAsync(() => {
      authenticationServiceMock.encryptString.and.returnValue(of('abc+def&ghi'));
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('Token=abcdefghi'), '_blank');
    }));

    it('should include Wid parameter from user Preferences.ClientsOnlyUsername', fakeAsync(() => {
      authenticationServiceMock.getUser = () => ({
        OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 },
        Preferences: { ClientsOnlyUsername: 'cowUser123' },
      });
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('Wid=cowUser123'), '_blank');
    }));

    it('should include Machine parameter as window.location.hostname', fakeAsync(() => {
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining(`Machine=${window.location.hostname}`), '_blank');
    }));

    it('should pass empty Wid when Preferences.ClientsOnlyUsername is not set', fakeAsync(() => {
      authenticationServiceMock.getUser = () => ({ OID: 1, Code: 'USR1', AuthFunctionsObj: { DVR: 0 } });
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('Wid=&'), '_blank');
    }));

    it('should show help not found modal when dvNavNodeFind returns null documentName', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of(''));
      component['openClientsOnlyWebsite']('IND1');
      tick();
      expect(modalServiceMock.show).toHaveBeenCalled();
      const callArgs = modalServiceMock.show.calls.mostRecent().args[1];
      expect(callArgs.initialState.message).toContain('Help information for this definition was not found.');
      expect(window.open).not.toHaveBeenCalled();
    }));

    it('should resolve CME code in Dest parameter', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('N1234560100'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(
        of({ Nodes: [{ DocumentName: 'Doc.htm', Indicator: { Code: 'CMEF' } }] })
      );
      component['openClientsOnlyWebsite']('CMEF');
      tick();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('Dest=CME:FREQ'), '_blank');
    }));
  });

  describe('resolveCMECode', () => {
    it('should return CME:FREQ for code ending in F', () => {
      expect(component['resolveCMECode']('CMEF')).toBe('CME:FREQ');
    });

    it('should return CME:ALOS for code ending in A', () => {
      expect(component['resolveCMECode']('CMEA')).toBe('CME:ALOS');
    });

    it('should return CME:HOME for code ending in H', () => {
      expect(component['resolveCMECode']('CMEH')).toBe('CME:HOME');
    });

    it('should return CME:READ for code ending in R', () => {
      expect(component['resolveCMECode']('CMER')).toBe('CME:READ');
    });

    it('should return CME:LOS for code ending in L', () => {
      expect(component['resolveCMECode']('CMEL')).toBe('CME:LOS');
    });

    it('should return original code for CME with unmapped suffix', () => {
      expect(component['resolveCMECode']('CMEX')).toBe('CMEX');
    });

    it('should return original code when not starting with CME', () => {
      expect(component['resolveCMECode']('IND123')).toBe('IND123');
    });

    it('should return code as-is when empty', () => {
      expect(component['resolveCMECode']('')).toBe('');
    });
  });

  describe('dvNavNodeFind', () => {
    it('should return null when dVNavNodeFind returns empty string', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of(''));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should return null when key length is 2 or less', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('AB'));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should return null when parsed node index is NaN (indicator-level key)', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('123456XX01'));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should return null when parsed node index is negative (indicator-level key)', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('1234560001'));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should return null when node index exceeds Nodes array length (indicator-level key)', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('0204010501'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(of({ Nodes: [{ DocumentName: 'Doc.htm' }] }));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should return null when node has no DocumentName (indicator-level key)', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('0204010101'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(of({ Nodes: [{ DocumentName: '' }] }));
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toBeNull();
    }));

    it('should strip 4 chars for indicator-level keys (>8 chars) and return result', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('0204010101'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(
        of({ Nodes: [{ DocumentName: 'Behavioral_Health.pdf', Indicator: { Code: 'CDBR:701' } }] })
      );
      let result: any;
      component['dvNavNodeFind']('CDB:701N').subscribe(r => result = r);
      tick();
      expect(indicatorProfileServiceMock.dVNavNodeGet).toHaveBeenCalledWith('N020401');
      expect(result).toEqual({ documentName: 'Behavioral_Health.pdf', indicatorCode: 'CDBR:701' });
    }));

    it('should strip 2 chars for rate-level keys (<=8 chars) and return result', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('02040101'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(
        of({ Nodes: [{ DocumentName: 'Behavioral_Health.pdf', Indicator: { Code: 'CDBR:701' } }] })
      );
      let result: any;
      component['dvNavNodeFind']('CDBR:701').subscribe(r => result = r);
      tick();
      expect(indicatorProfileServiceMock.dVNavNodeGet).toHaveBeenCalledWith('N020401');
      expect(result).toEqual({ documentName: 'Behavioral_Health.pdf', indicatorCode: 'CDBR:701' });
    }));

    it('should return empty indicatorCode when Indicator is null on node', fakeAsync(() => {
      indicatorProfileServiceMock.dVNavNodeFind.and.returnValue(of('0204010101'));
      indicatorProfileServiceMock.dVNavNodeGet.and.returnValue(
        of({ Nodes: [{ DocumentName: 'Doc.htm', Indicator: null }] })
      );
      let result: any;
      component['dvNavNodeFind']('IND1').subscribe(r => result = r);
      tick();
      expect(result).toEqual({ documentName: 'Doc.htm', indicatorCode: '' });
    }));
  });

  describe('viewGraphForIndicator', () => {
    beforeEach(() => {
      component['payload'] = {
        Facilities: { AllFacilities: true },
        Trend: 'Monthly',
        ByFiscalYear: false,
        StartDate: '1/2024',
        EndDate: '12/2024',
        NoofComparisonPeriods: 0,
        ProfileType: 'Total',
      } as any;
      component.functionCode = 'GIND' as any;
      spyOn(component as any, 'getOrInitializePill');
    });

    it('should navigate to graph route and set graphPayload$', () => {
      spyOn(dashboardServiceMock.graphPayload$, 'next');
      const row = { indicatorOID: 7, indicator: 'Graph Ind', indicatorCode: 'GI' } as any;
      component['viewGraphForIndicator'](row);
      expect(dashboardServiceMock.graphPayload$.next).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting/display-graph/GIND']);
    });

    it('should not navigate when indicatorOID is missing', () => {
      component['viewGraphForIndicator']({ indicatorOID: null } as any);
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should not navigate when payload is null', () => {
      component['payload'] = null;
      component['viewGraphForIndicator']({ indicatorOID: 1 } as any);
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });
  });

  describe('columnLabelToDates', () => {
    it('should parse single month-year format', () => {
      const result = component['columnLabelToDates']('Feb 2026');
      expect(result).toEqual({ startDate: '2/2026', endDate: '2/2026' });
    });

    it('should parse year-only format', () => {
      const result = component['columnLabelToDates']('2024');
      expect(result).toEqual({ startDate: '1/2024', endDate: '12/2024' });
    });

    it('should parse range with explicit start year', () => {
      const result = component['columnLabelToDates']('Oct 2024-Dec 2024');
      expect(result).toEqual({ startDate: '10/2024', endDate: '12/2024' });
    });

    it('should parse range without start year (inferred from end year)', () => {
      const result = component['columnLabelToDates']('Oct-Dec 2024');
      expect(result).toEqual({ startDate: '10/2024', endDate: '12/2024' });
    });

    it('should strip (FY) marker', () => {
      const result = component['columnLabelToDates']('2024(FY)');
      expect(result).toEqual({ startDate: '1/2024', endDate: '12/2024' });
    });

    it('should return cleaned label as-is for unrecognized format', () => {
      const result = component['columnLabelToDates']('Custom Label');
      expect(result).toEqual({ startDate: 'Custom Label', endDate: 'Custom Label' });
    });

    it('should handle all month abbreviations', () => {
      expect(component['columnLabelToDates']('Jan 2025')).toEqual({ startDate: '1/2025', endDate: '1/2025' });
      expect(component['columnLabelToDates']('Jun 2025')).toEqual({ startDate: '6/2025', endDate: '6/2025' });
      expect(component['columnLabelToDates']('Dec 2025')).toEqual({ startDate: '12/2025', endDate: '12/2025' });
    });
  });

  describe('exportToExcel', () => {
    beforeEach(() => {
      spyOn(Utilities, 'exportToExcelFile');
      // Safe defaults so buildExcelFooterLines() doesn't add Notes/Confidentiality rows unless a test opts in.
      component.showNotes.set(false);
      component.viewContext.set({ IndicatorProfiles: { ShowConfidentialityStatement: false }, confidentialityStatement: '' } as any);
    });

    it('prepends a Profile Title line and a blank separator ahead of the header row, then the formatted data (AB#1795143)', () => {
      component.profileTitle.set('Export Test');
      component.columns.set([{ Label: 'Jan 2024' }, { Label: 'Feb 2024' }] as any[]);
      component.rows.set([
        { indicator: 'Ind1', facility: 'Fac1', benchMark: '90%', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { 'Jan 2024': '10', 'Feb 2024': '20' } } as any,
      ]);
      // Multiple facilities selected → showFacilityColumn() is true → no extra "Facility: ..." header line.
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      component.showBenchMark.set(true);
      component.exportToExcel();
      const exportedData = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      expect(exportedData[0]).toEqual({ Indicator: 'Profile Title: Export Test' });
      expect(exportedData[1]).toEqual({});
      expect(exportedData[2]).toEqual(jasmine.objectContaining({
        Indicator: 'Indicator',
        Facility: 'Facility',
        'Bench Mark': 'Bench Mark',
        'Jan 2024': 'Jan 2024',
        'Feb 2024': 'Feb 2024',
      }));
      expect(exportedData[3]).toEqual(jasmine.objectContaining({ Indicator: 'Ind1', Facility: 'Fac1', 'Bench Mark': '90%' }));
      expect((Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[1]).toBe('Export Test');
    });

    it('should not include Facility column when showFacilityColumn is false, and prepends a "Facility: All Facilities" header line instead', () => {
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([{ indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '5' } } as any]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.showBenchMark.set(false);
      component.exportToExcel();
      const exportedData = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      // preRows: [Profile Title, "Facility: All Facilities", blank] → header at index 3, data at index 4
      expect(exportedData[1]).toEqual({ Indicator: 'Facility: All Facilities' });
      expect(exportedData[3].Facility).toBeUndefined();
      expect(exportedData[4].Facility).toBeUndefined();
    });

    it('should skip only subheading rows — spacer and labelText rows are now kept for legacy Report-Format parity (AB#1795143)', () => {
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Section', isSubHeading: true, isSpacer: false, isLabelTextRow: false, values: {} } as any,
        { indicator: '', isSpacer: true, isSubHeading: false, isLabelTextRow: false, values: {} } as any,
        { indicator: 'LT', isSubHeading: false, isSpacer: false, isLabelTextRow: true, values: {} } as any,
        { indicator: 'Real', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      const data = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      // preRows (Title + "Facility: All Facilities" + blank) = 3, header = 1, then spacer/labelText/real rows kept = 3
      expect(data.length).toBe(3 + 1 + 3);
      expect(data[3].Indicator).toBe('Indicator');
      expect(data[4].Indicator).toBe('');
      expect(data[5].Indicator).toBe('LT');
      expect(data[6].Indicator).toBe('Real');
    });

    it('appends Comments then Confidentiality Statement rows after the data rows, each behind its own blank separator, when both are visible (AB#1795143)', () => {
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([{ indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } } as any]);
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      component.showNotes.set(true);
      component.profileComment.set('Comments has been entered for this.');
      component.viewContext.set({
        IndicatorProfiles: { ShowConfidentialityStatement: true },
        confidentialityStatement: 'Confidentiality Entered',
      } as any);
      component.exportToExcel();
      const data = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      // preRows (Title + blank, facility column shown) = 2, header = 1, data = 1 → footer starts at index 4
      expect(data[4]).toEqual({});
      expect(data[5]).toEqual({ Indicator: 'Comments has been entered for this.' });
      expect(data[6]).toEqual({});
      expect(data[7]).toEqual({ Indicator: 'Confidentiality Entered' });
    });

    it('prefixes a crosstab child row\'s Indicator with 4 spaces, matching the on-screen indent (AB#1795143 follow-up — a literal tab character rendered inconsistently across viewers, so 4 spaces replaced it)', () => {
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Test Count DIV', isSubHeading: false, isSpacer: false, isLabelTextRow: false, isCrossTabChild: false, values: { Jan: '64' } } as any,
        { indicator: 'CORRECT ENC STATUS', isSubHeading: false, isSpacer: false, isLabelTextRow: false, isCrossTabChild: true, values: { Jan: '1' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      const data = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      // preRows (Title + "Facility: All Facilities" + blank) = 3, header = 1 → parent row at 4, child row at 5
      expect(data[4].Indicator).toBe('Test Count DIV');
      expect(data[5].Indicator).toBe('    CORRECT ENC STATUS');
      expect(data[5].Indicator.length).toBe('CORRECT ENC STATUS'.length + 4);
    });

    it('does not indent a non-crosstab-child row even when its Indicator text happens to start with spaces', () => {
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Parent', isSubHeading: false, isSpacer: false, isLabelTextRow: false, isCrossTabChild: false, values: { Jan: '1' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      const data = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[0];
      expect(data[4].Indicator).toBe('Parent');
    });

    it('should not export when no rows', () => {
      component.rows.set([]);
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.exportToExcel();
      expect(Utilities.exportToExcelFile).not.toHaveBeenCalled();
    });

    it('should not export when no columns', () => {
      component.rows.set([{ indicator: 'X' } as any]);
      component.columns.set([]);
      component.exportToExcel();
      expect(Utilities.exportToExcelFile).not.toHaveBeenCalled();
    });

    it('should use Profile as fallback title when profileTitle is empty', () => {
      component.profileTitle.set('');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([{ indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } } as any]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      expect((Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[1]).toBe('Profile');
    });

    it('should pass an empty boldRows array', () => {
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([{ indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } } as any]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      expect((Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[2]).toEqual([]);
    });

    it('should pass a customizeFn that applies per-row formatting using the same exportable rows (skipping only subheading) with the correct rowOffset (AB#1795143)', () => {
      spyOn(component as any, 'applyExcelRowFormatting');
      component.profileTitle.set('Title');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      const realRow = { indicator: 'Real', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } };
      component.rows.set([
        { indicator: 'Section', isSubHeading: true, isSpacer: false, isLabelTextRow: false, values: {} } as any,
        realRow as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();

      const customizeFn = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent().args[3];
      const fakeWorksheet = {} as any;
      customizeFn(fakeWorksheet);
      // preRows (Title + "Facility: All Facilities" + blank) = 3 → header is row 4 → rowOffset = 3 + 2 = 5
      expect(component['applyExcelRowFormatting']).toHaveBeenCalledWith(fakeWorksheet, [realRow as any], 5);
    });

    it('names the worksheet tab "Profile Export Data", matching legacy, independent of the Profile Title (AB#1795143 follow-up)', () => {
      component.profileTitle.set('Verifying in Profile Summary');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([{ indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '1' } } as any]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.exportToExcel();
      const call = (Utilities.exportToExcelFile as jasmine.Spy).calls.mostRecent();
      expect(call.args[1]).toBe('Verifying in Profile Summary');
      expect(call.args[4]).toBe(false);
      expect(call.args[5]).toBe('Profile Export Data');
    });
  });

  describe('applyExcelRowFormatting (AB#1785968 follow-up — Export to Excel mirrors Display Properties)', () => {
    const makeWorksheet = (rowsByIndex: Record<number, { font?: unknown }>): any => ({
      getRow: (n: number) => ({
        eachCell: (_opt: { includeEmpty: boolean }, cb: (cell: { font?: unknown }) => void) => cb(rowsByIndex[n]),
      }),
    });

    it('calls eachCell with includeEmpty: true so a blank-valued cell still gets the row font (ExcelJS skips null cells by default)', () => {
      const cell: { font?: unknown } = {};
      let capturedOpt: unknown;
      const worksheet: any = {
        getRow: () => ({
          eachCell: (opt: unknown, cb: (cell: { font?: unknown }) => void) => {
            capturedOpt = opt;
            cb(cell);
          },
        }),
      };

      component['applyExcelRowFormatting'](worksheet, [{ indicator: 'Ind', values: {} } as any], 2);

      expect(capturedOpt).toEqual({ includeEmpty: true });
      expect(cell.font).toBeDefined();
    });

    it('applies legacy defaults (Tahoma, 8.25pt, black, Regular) when a row has no style data from the API', () => {
      const cell: { font?: unknown } = {};
      const worksheet = makeWorksheet({ 2: cell });

      component['applyExcelRowFormatting'](worksheet, [{ indicator: 'Ind', values: {} } as any], 2);

      expect(cell.font).toEqual({
        name: 'Tahoma',
        size: 8.25,
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        color: { argb: 'FF000000' },
      });
    });

    it('decodes a legacy "&H" colour (straight RGB, no byte swap) and every FontStyle flag onto the cell font', () => {
      const cell: { font?: unknown } = {};
      const worksheet = makeWorksheet({ 2: cell });

      component['applyExcelRowFormatting'](worksheet, [
        {
          indicator: 'Ind',
          values: {},
          color: '&hdf1111',
          fontName: 'Arial',
          fontStyle: 'Bold, Italic, Underline, Strikeout',
          fontSize: '15',
        } as any,
      ], 2);

      expect(cell.font).toEqual({
        name: 'Arial',
        size: 15,
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        color: { argb: 'FFDF1111' },
      });
    });

    it('offsets data rows past the header row using the given rowOffset (ExcelJS row 1 is the header, data starts at row 2 with the default offset)', () => {
      const cell1: { font?: unknown } = {};
      const cell2: { font?: unknown } = {};
      const worksheet = makeWorksheet({ 2: cell1, 3: cell2 });

      component['applyExcelRowFormatting'](worksheet, [
        { indicator: 'First', values: {} } as any,
        { indicator: 'Second', values: {}, fontStyle: 'Bold' } as any,
      ], 2);

      expect((cell1.font as any).bold).toBe(false);
      expect((cell2.font as any).bold).toBe(true);
    });

    it('shifts formatting further down when rowOffset is larger — e.g. when the Profile Title/Facility header lines push the grid down (AB#1795143)', () => {
      const cell1: { font?: unknown } = {};
      const cell2: { font?: unknown } = {};
      const worksheet = makeWorksheet({ 5: cell1, 6: cell2 });

      component['applyExcelRowFormatting'](worksheet, [
        { indicator: 'First', values: {} } as any,
        { indicator: 'Second', values: {}, fontStyle: 'Bold' } as any,
      ], 5);

      expect((cell1.font as any).bold).toBe(false);
      expect((cell2.font as any).bold).toBe(true);
    });
  });

  describe('buildExcelHeaderLines (AB#1795143 — Profile Title / Facility header lines ahead of the grid)', () => {
    it('always starts with a "Profile Title: <title>" line', () => {
      component.profileTitle.set('Verifying in Profile Summary');
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines[0]).toEqual({ Indicator: 'Profile Title: Verifying in Profile Summary' });
    });

    it('adds "Facility: All Facilities" when AllFacilities is set with no explicit list', () => {
      component.profileTitle.set('Title');
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines[1]).toEqual({ Indicator: 'Facility: All Facilities' });
    });

    it('adds "Facility: <name>" when exactly one facility is selected and not AllFacilities', () => {
      component.profileTitle.set('Title');
      component['payload'] = {
        Facilities: { AllFacilities: false, Facilities: [{ OID: 1, Name: 'Midas General Hospital' }] },
      } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines[1]).toEqual({ Indicator: 'Facility: Midas General Hospital' });
    });

    it('falls back to an empty facility name when the single selected facility has no Name', () => {
      component.profileTitle.set('Title');
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }] } } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines[1]).toEqual({ Indicator: 'Facility: ' });
    });

    it('omits the Facility line when multiple facilities are selected — the grid Facility column already carries it', () => {
      component.profileTitle.set('Title');
      component['payload'] = {
        Facilities: { AllFacilities: false, Facilities: [{ OID: 1, Name: 'A' }, { OID: 2, Name: 'B' }] },
      } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines).toEqual([{ Indicator: 'Profile Title: Title' }, {}]);
    });

    it('always ends with a blank separator row before the grid', () => {
      component.profileTitle.set('Title');
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.rows.set([]);
      const lines = component['buildExcelHeaderLines']();
      expect(lines[lines.length - 1]).toEqual({});
    });
  });

  describe('buildExcelFooterLines (AB#1795143 — Comments/Confidentiality Statement appended after the grid)', () => {
    it('returns no rows when neither Notes nor Confidentiality Statement are visible', () => {
      component.showNotes.set(false);
      component.profileComment.set('');
      component.viewContext.set({ IndicatorProfiles: { ShowConfidentialityStatement: false }, confidentialityStatement: '' } as any);
      expect(component['buildExcelFooterLines']()).toEqual([]);
    });

    it('appends a blank separator then one row per Notes line when showNotes is true and the comment is non-empty', () => {
      component.showNotes.set(true);
      component.profileComment.set('Comments has been entered for this.\nSecond line.');
      component.viewContext.set({ IndicatorProfiles: { ShowConfidentialityStatement: false }, confidentialityStatement: '' } as any);
      const lines = component['buildExcelFooterLines']();
      expect(lines).toEqual([
        {},
        { Indicator: 'Comments has been entered for this.' },
        { Indicator: 'Second line.' },
      ]);
    });

    it('adds no Notes rows when showNotes is true but the comment is empty', () => {
      component.showNotes.set(true);
      component.profileComment.set('');
      component.viewContext.set({ IndicatorProfiles: { ShowConfidentialityStatement: false }, confidentialityStatement: '' } as any);
      expect(component['buildExcelFooterLines']()).toEqual([]);
    });

    it('adds no Notes rows when the comment is non-empty but showNotes is false', () => {
      component.showNotes.set(false);
      component.profileComment.set('Comments has been entered for this.');
      component.viewContext.set({ IndicatorProfiles: { ShowConfidentialityStatement: false }, confidentialityStatement: '' } as any);
      expect(component['buildExcelFooterLines']()).toEqual([]);
    });

    it('appends a blank separator then one row per Confidentiality Statement line when showConfidentialityStatement is true', () => {
      component.showNotes.set(false);
      component.profileComment.set('');
      component.viewContext.set({
        IndicatorProfiles: { ShowConfidentialityStatement: true },
        confidentialityStatement: 'Confidentiality Entered',
      } as any);
      expect(component['buildExcelFooterLines']()).toEqual([{}, { Indicator: 'Confidentiality Entered' }]);
    });

    it('adds no Confidentiality rows when the flag is true but the statement text is empty', () => {
      component.showNotes.set(false);
      component.profileComment.set('');
      component.viewContext.set({
        IndicatorProfiles: { ShowConfidentialityStatement: true },
        confidentialityStatement: '',
      } as any);
      expect(component['buildExcelFooterLines']()).toEqual([]);
    });

    it('appends Notes rows followed by Confidentiality Statement rows, each with its own separator, when both are visible', () => {
      component.showNotes.set(true);
      component.profileComment.set('Comments has been entered for this.');
      component.viewContext.set({
        IndicatorProfiles: { ShowConfidentialityStatement: true },
        confidentialityStatement: 'Confidentiality Entered',
      } as any);
      expect(component['buildExcelFooterLines']()).toEqual([
        {},
        { Indicator: 'Comments has been entered for this.' },
        {},
        { Indicator: 'Confidentiality Entered' },
      ]);
    });

    it('does not double up the blank separator when the Confidentiality Statement text itself starts with a stray leading newline (AB#1795143 follow-up)', () => {
      component.showNotes.set(true);
      component.profileComment.set('Comments has been entered for this.');
      component.viewContext.set({
        IndicatorProfiles: { ShowConfidentialityStatement: true },
        confidentialityStatement: '\nConfidentiality Entered',
      } as any);
      expect(component['buildExcelFooterLines']()).toEqual([
        {},
        { Indicator: 'Comments has been entered for this.' },
        {},
        { Indicator: 'Confidentiality Entered' },
      ]);
    });
  });

  describe('splitTextLines (AB#1795143 follow-up — trims stray leading/trailing blank lines from a multi-line field)', () => {
    it('returns the lines unchanged when there is no leading/trailing blank line', () => {
      expect(component['splitTextLines']('Line one\nLine two')).toEqual(['Line one', 'Line two']);
    });

    it('drops a leading blank line', () => {
      expect(component['splitTextLines']('\nLine one')).toEqual(['Line one']);
    });

    it('drops a trailing blank line', () => {
      expect(component['splitTextLines']('Line one\n')).toEqual(['Line one']);
    });

    it('drops multiple leading and trailing blank lines', () => {
      expect(component['splitTextLines']('\n\nLine one\n\n')).toEqual(['Line one']);
    });

    it('keeps an intentional blank line in the middle of the text (a paragraph break the user typed)', () => {
      expect(component['splitTextLines']('Comments has been entered for this.\n\nConfidentiality Statement is also added.')).toEqual([
        'Comments has been entered for this.',
        '',
        'Confidentiality Statement is also added.',
      ]);
    });
  });

  describe('copyAsText', () => {
    beforeEach(() => {
      spyOn(navigator.clipboard, 'writeText').and.returnValue(Promise.resolve());
    });

    it('should copy tab-separated text to clipboard and show success toast', fakeAsync(() => {
      component.columns.set([{ Label: 'Jan 2024' }] as any[]);
      component.rows.set([
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { 'Jan 2024': '10' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.showBenchMark.set(false);
      component.copyAsText();
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Indicator\tJan 2024\nInd1\t10');
      tick();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Data copied as text', 'You can now paste it anywhere you need.', 'success');
    }));

    it('should include Facility header when showFacilityColumn is true', fakeAsync(() => {
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Ind', facility: 'Fac', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '5' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      component.showBenchMark.set(false);
      component.copyAsText();
      const text = (navigator.clipboard.writeText as jasmine.Spy).calls.mostRecent().args[0];
      expect(text).toContain('Facility');
      expect(text).toContain('Fac');
      tick();
    }));

    it('should include Bench Mark header when showBenchMark is true', fakeAsync(() => {
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Ind', benchMark: '80%', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '5' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.showBenchMark.set(true);
      component.copyAsText();
      const text = (navigator.clipboard.writeText as jasmine.Spy).calls.mostRecent().args[0];
      expect(text).toContain('Bench Mark');
      expect(text).toContain('80%');
      tick();
    }));

    it('should not copy when no rows', () => {
      component.rows.set([]);
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.copyAsText();
      expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    });

    it('should not copy when no columns', () => {
      component.rows.set([{ indicator: 'X' } as any]);
      component.columns.set([]);
      component.copyAsText();
      expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
    });

    it('should handle missing values gracefully with empty string', fakeAsync(() => {
      component.columns.set([{ Label: 'Jan' }, { Label: 'Feb' }] as any[]);
      component.rows.set([
        { indicator: 'Ind', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '5' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.copyAsText();
      const text = (navigator.clipboard.writeText as jasmine.Spy).calls.mostRecent().args[0];
      expect(text).toContain('5\t');
      tick();
    }));

    it('should show error toast on clipboard failure', fakeAsync(() => {
      (navigator.clipboard.writeText as jasmine.Spy).and.returnValue(Promise.reject(new Error('Clipboard error')));
      spyOn(console, 'error');
      component.columns.set([{ Label: 'Jan' }] as any[]);
      component.rows.set([
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isLabelTextRow: false, values: { Jan: '10' } } as any,
      ]);
      component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
      component.showBenchMark.set(false);
      component.copyAsText();
      tick();
      expect(console.error).toHaveBeenCalledWith('Failed to copy data:', jasmine.any(Error));
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Failed to copy data as text', 'Please try again.', 'error');
    }));
  });

  describe('closeForm', () => {
    it('should call purgeSelf and navigate to return route', () => {
      spyOn(component as any, 'purgeSelf');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/reporting');
      component.closeForm();
      expect(component['purgeSelf']).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/reporting']);
    });
  });

  describe('getDataToStore', () => {
    it('should return ProfileDetailsStorageEntity with current state', () => {
      component.profileTitle.set('Stored Title');
      component['compileResults'] = { ProfileTitle: 'X' } as any;
      component['payload'] = { Profile: { OID: 1 } } as any;
      component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total, profileComment: '' } as any);
      component.profileComment.set('My comment');
      component.selectedDropdownOID.set(42);
      component.sortField.set('indicator');
      component.sortOrder.set(-1);

      const stored = component['getDataToStore']();
      expect(stored.profileTitle).toBe('Stored Title');
      expect(stored.compileResults).toBe(component['compileResults']);
      expect(stored.payload).toBe(component['payload']);
      expect(stored.viewContext.profileComment).toBe('My comment');
      expect(stored.selectedDropdownOID).toBe(42);
      expect(stored.sortField).toBe('indicator');
      expect(stored.sortOrder).toBe(-1);
    });

    it('should return undefined viewContext when viewContext signal is null', () => {
      component.viewContext.set(null);
      const stored = component['getDataToStore']();
      expect(stored.viewContext).toBeUndefined();
    });
  });

  describe('restoreFromStorageIfExists', () => {
    it('should call assignDataFromStorage when stored data exists', () => {
      spyOn(component as any, 'getStoredData').and.returnValue({ profileTitle: 'Restored' });
      spyOn(component as any, 'assignDataFromStorage');
      component['restoreFromStorageIfExists']();
      expect(component['assignDataFromStorage']).toHaveBeenCalledWith({ profileTitle: 'Restored' });
    });

    it('should not call assignDataFromStorage when no stored data', () => {
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      spyOn(component as any, 'assignDataFromStorage');
      component['restoreFromStorageIfExists']();
      expect(component['assignDataFromStorage']).not.toHaveBeenCalled();
    });
  });

  describe('assignDataFromStorage', () => {
    it('should return early when storedData is null', () => {
      component['assignDataFromStorage'](null);
      expect(component.viewContext()).toBeTruthy(); // unchanged from constructor
    });

    it('should restore viewContext and profileComment', () => {
      const stored: ProfileDetailsStorageEntity = {
        showNotes: true,
        viewContext: {
          profileType: SmarTrackCompileProfileType.Service,
          profileComment: 'Restored comment',
          dropdownItems: [],
          dropdownLabel: '',
        } as any,
      } as any;
      component['assignDataFromStorage'](stored);
      expect(component.viewContext().profileType).toBe(SmarTrackCompileProfileType.Service);
      expect(component.profileComment()).toBe('Restored comment');
      expect(component.showNotes()).toBe(true);
    });

    it('should not set showNotes when stored showNotes is false', () => {
      component.showNotes.set(false);
      const stored: ProfileDetailsStorageEntity = {
        showNotes: false,
        viewContext: {
          profileType: SmarTrackCompileProfileType.Total,
          profileComment: '',
          dropdownItems: [],
          dropdownLabel: '',
        } as any,
      } as any;
      component['assignDataFromStorage'](stored);
      expect(component.showNotes()).toBe(false);
    });

    it('should persist showNotes true even when profileComment is empty', () => {
      component.showNotes.set(false);
      const stored: ProfileDetailsStorageEntity = {
        showNotes: true,
        viewContext: {
          profileType: SmarTrackCompileProfileType.Total,
          profileComment: '',
          dropdownItems: [],
          dropdownLabel: '',
        } as any,
      } as any;
      component['assignDataFromStorage'](stored);
      expect(component.showNotes()).toBe(true);
      expect(component.profileComment()).toBe('');
    });

    it('should restore selectedDropdownOID and key', () => {
      const stored: ProfileDetailsStorageEntity = { selectedDropdownOID: 77 } as any;
      component['assignDataFromStorage'](stored);
      expect(component.selectedDropdownOID()).toBe(77);
      expect(component.selectedDropdownKey()).toBe('77');
    });

    it('should restore payload', () => {
      const stored: ProfileDetailsStorageEntity = { payload: { Profile: { OID: 9 } } } as any;
      component['assignDataFromStorage'](stored);
      expect(component['payload']).toEqual({ Profile: { OID: 9 } } as any);
    });

    it('should rebuild table data from compileResults', () => {
      spyOn(component as any, 'buildTableData');
      const results = { ProfileTitle: 'Cached', Labels: [], IndicatorResults: { Indicators: [] } };
      const stored: ProfileDetailsStorageEntity = { compileResults: results } as any;
      component['assignDataFromStorage'](stored);
      expect(component['buildTableData']).toHaveBeenCalledWith(results);
      expect(component.dataLoaded()).toBe(true);
    });

    it('should restore sort state by calling onSort', () => {
      spyOn(component, 'onSort');
      const stored: ProfileDetailsStorageEntity = { sortField: 'indicator', sortOrder: -1 } as any;
      component['assignDataFromStorage'](stored);
      expect(component.onSort).toHaveBeenCalledWith({ field: 'indicator', order: -1 });
    });

    it('should not call onSort when sortField or sortOrder is missing', () => {
      spyOn(component, 'onSort');
      component['assignDataFromStorage']({ sortField: 'x' } as any);
      expect(component.onSort).not.toHaveBeenCalled();

      component['assignDataFromStorage']({ sortOrder: 1 } as any);
      expect(component.onSort).not.toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with correct key', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Working_with_Indicator_Profiles');
    });
  });

  describe('saveForm', () => {
    it('should exist as a no-op', () => {
      expect(() => component.saveForm()).not.toThrow();
    });
  });

  describe('cleanUpForm', () => {
    it('should exist as a no-op', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('getTabReferences', () => {
    it('should return object with empty ByField', () => {
      expect(component['getTabReferences']()).toEqual({ ByField: {} });
    });
  });

  describe('onPointClick', () => {
    const mockResult = { Encounters: [1, 2, 3], TotalCount: 3 } as any;
    const mockDdi = {
      EncIndicator: { OID: 100, Name: 'Test Indicator', Code: 'TI' },
      EncFacility: { OID: 200, Name: 'Test Facility', Code: '' },
      StartDate: '2/2026',
      EndDate: '2/2026',
      ProfileType: 'Total',
    } as any;

    beforeEach(() => {
      routerMock.navigate.calls.reset();
      component.functionCode = 'GIND' as any;
      component['payload'] = { Trend: 'Monthly' } as any;
    });

    it('should navigate to indicator-drilldown route', () => {
      component.onPointClick(mockResult, mockDdi);
      expect(routerMock.navigate).toHaveBeenCalledWith(
        ['/reporting/indicator-drilldown/GIND/100/Total/22026-22026/0'],
        jasmine.objectContaining({ state: jasmine.any(Object) })
      );
    });

    it('should pass payload, ddi, and drilldownContext in navigation state', () => {
      component.onPointClick(mockResult, mockDdi);
      const navExtras = routerMock.navigate.calls.mostRecent().args[1];
      expect(navExtras.state.payload).toBe(mockResult);
      expect(navExtras.state.ddi).toBe(mockDdi);
      expect(navExtras.state.drilldownContext).toBeDefined();
      expect(navExtras.state.drilldownContext.source).toBe('profile');
    });

    it('should include crossTabOID from EncCrossTab.CrossTabVar', () => {
      const ddiWithCrossTab = { ...mockDdi, EncCrossTab: { CrossTabVar: { OID: 42 } } };
      component.onPointClick(mockResult, ddiWithCrossTab);
      const route = routerMock.navigate.calls.mostRecent().args[0][0];
      expect(route).toContain('/42');
    });

    it('should include crossTabOID from EncCrossTab.CrossTabDict when CrossTabVar is missing', () => {
      const ddiWithDict = { ...mockDdi, EncCrossTab: { CrossTabDict: { OID: 55 } } };
      component.onPointClick(mockResult, ddiWithDict);
      const route = routerMock.navigate.calls.mostRecent().args[0][0];
      expect(route).toContain('/55');
    });

    it('should include selectedDropdownLabel from matching dropdown option', () => {
      component.dropdownOptions.set([{ key: 'svc1', text: 'Service A' }]);
      component.selectedDropdownKey.set('svc1');
      component.onPointClick(mockResult, mockDdi);
      const ctx = routerMock.navigate.calls.mostRecent().args[1].state.drilldownContext;
      expect(ctx.selectedDropdownLabel).toBe('Service A');
    });

    it('should set empty selectedDropdownLabel when no match', () => {
      component.dropdownOptions.set([]);
      component.selectedDropdownKey.set('none');
      component.onPointClick(mockResult, mockDdi);
      const ctx = routerMock.navigate.calls.mostRecent().args[1].state.drilldownContext;
      expect(ctx.selectedDropdownLabel).toBe('');
    });

    it('should include defaultService and defaultSpecialty from viewContext', () => {
      component.viewContext.set({ defaultService: 'Cardio', defaultSpecialty: 'Heart' } as any);
      component.onPointClick(mockResult, mockDdi);
      const ctx = routerMock.navigate.calls.mostRecent().args[1].state.drilldownContext;
      expect(ctx.defaultService).toBe('Cardio');
      expect(ctx.defaultSpecialty).toBe('Heart');
    });

    it('should default to empty strings when viewContext is null', () => {
      component.viewContext.set(null);
      component.onPointClick(mockResult, mockDdi);
      const ctx = routerMock.navigate.calls.mostRecent().args[1].state.drilldownContext;
      expect(ctx.defaultService).toBe('');
      expect(ctx.defaultSpecialty).toBe('');
    });

    it('should include trend from payload', () => {
      component['payload'] = { Trend: 'Quarterly' } as any;
      component.onPointClick(mockResult, mockDdi);
      const ctx = routerMock.navigate.calls.mostRecent().args[1].state.drilldownContext;
      expect(ctx.trend).toBe('Quarterly');
    });
  });

  describe('computed signals', () => {
    describe('profileName', () => {
      it('should return profileTitle when set', () => {
        component.profileTitle.set('Custom Title');
        expect(component.profileName()).toBe('Custom Title');
      });

      it('should fallback to payload Profile Name', () => {
        component.profileTitle.set('');
        component['payload'] = { Profile: { Name: 'Payload Name' } } as any;
        expect(component.profileName()).toBe('Payload Name');
      });

      it('should return empty string when both are empty', () => {
        component.profileTitle.set('');
        component['payload'] = null;
        expect(component.profileName()).toBe('');
      });
    });

    describe('confidentialityStatement', () => {
      it('should return statement from viewContext', () => {
        component.viewContext.set({ confidentialityStatement: 'Secret stuff' } as any);
        expect(component.confidentialityStatement()).toBe('Secret stuff');
      });

      it('should return empty string when viewContext is null', () => {
        component.viewContext.set(null);
        expect(component.confidentialityStatement()).toBe('');
      });
    });

    describe('showConfidentialityStatement', () => {
      it('should be true when both flag and statement are present', () => {
        component.viewContext.set({
          IndicatorProfiles: { ShowConfidentialityStatement: true },
          confidentialityStatement: 'Text',
        } as any);
        expect(component.showConfidentialityStatement()).toBe(true);
      });

      it('should be false when flag is false', () => {
        component.viewContext.set({
          IndicatorProfiles: { ShowConfidentialityStatement: false },
          confidentialityStatement: 'Text',
        } as any);
        expect(component.showConfidentialityStatement()).toBe(false);
      });

      it('should be false when statement is empty', () => {
        component.viewContext.set({
          IndicatorProfiles: { ShowConfidentialityStatement: true },
          confidentialityStatement: '',
        } as any);
        expect(component.showConfidentialityStatement()).toBe(false);
      });
    });

    describe('showDropdown', () => {
      it('should be true when profileType is not Total and has dropdown items', () => {
        component.viewContext.set({
          profileType: SmarTrackCompileProfileType.Service,
          dropdownItems: [{ OID: 1, Name: 'Svc' }],
        } as any);
        expect(component.showDropdown()).toBe(true);
      });

      it('should be false when profileType is Total', () => {
        component.viewContext.set({
          profileType: SmarTrackCompileProfileType.Total,
          dropdownItems: [{ OID: 1, Name: 'Svc' }],
        } as any);
        expect(component.showDropdown()).toBe(false);
      });

      it('should be false when dropdownItems is empty', () => {
        component.viewContext.set({
          profileType: SmarTrackCompileProfileType.Service,
          dropdownItems: [],
        } as any);
        expect(component.showDropdown()).toBe(false);
      });
    });

    describe('isProviderType', () => {
      it('should be true for Provider profile type', () => {
        component.viewContext.set({ profileType: SmarTrackCompileProfileType.Provider } as any);
        expect(component.isProviderType()).toBe(true);
      });

      it('should be false for non-Provider profile type', () => {
        component.viewContext.set({ profileType: SmarTrackCompileProfileType.Total } as any);
        expect(component.isProviderType()).toBe(false);
      });
    });

    describe('totalColSpan', () => {
      it('should add columns + 1 for indicator column', () => {
        component.columns.set([{ Label: 'A' }, { Label: 'B' }] as any[]);
        component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
        component.showBenchMark.set(false);
        expect(component.totalColSpan()).toBe(3);
      });

      it('should add 1 for facility column when visible', () => {
        component.columns.set([{ Label: 'A' }] as any[]);
        component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
        component.rows.set([]);
        component.showBenchMark.set(false);
        expect(component.totalColSpan()).toBe(3);
      });

      it('should add 1 for bench mark when visible', () => {
        component.columns.set([{ Label: 'A' }] as any[]);
        component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
        component.showBenchMark.set(true);
        expect(component.totalColSpan()).toBe(3);
      });
    });

    describe('showFacilityColumn', () => {
      it('should be false when AllFacilities with no list', () => {
        component['payload'] = { Facilities: { AllFacilities: true, Facilities: [] } } as any;
        component.rows.set([]);
        expect(component.showFacilityColumn()).toBe(false);
      });

      it('should be false when exactly 1 facility and not AllFacilities', () => {
        component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }] } } as any;
        component.rows.set([]);
        expect(component.showFacilityColumn()).toBe(false);
      });

      it('should be true when multiple facilities', () => {
        component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
        component.rows.set([]);
        expect(component.showFacilityColumn()).toBe(true);
      });
    });
  });

  describe('sortFacilitiesWithinIndicators', () => {
    it('should sort facilities in ascending order within same indicator', () => {
      const rows: any[] = [
        { indicator: 'Ind', indicatorOID: 1, facility: 'Zebra', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
        { indicator: 'Ind', indicatorOID: 1, facility: 'Alpha', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
      ];
      const sorted = component['sortFacilitiesWithinIndicators'](rows, 1);
      expect(sorted[0].facility).toBe('Alpha');
      expect(sorted[1].facility).toBe('Zebra');
    });

    it('should preserve spacer and subheading rows in place', () => {
      const rows: any[] = [
        { indicator: '', isSpacer: true, isSubHeading: false, isCrossTabChild: false },
        { indicator: 'Ind', indicatorOID: 1, facility: 'Fac', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
      ];
      const sorted = component['sortFacilitiesWithinIndicators'](rows, 1);
      expect(sorted[0].isSpacer).toBe(true);
    });

    it('should push orphan crossTab rows to result', () => {
      const rows: any[] = [
        { indicator: 'Cross', isSpacer: false, isSubHeading: false, isCrossTabChild: true, indicatorOID: 1, facility: 'F' },
      ];
      const sorted = component['sortFacilitiesWithinIndicators'](rows, 1);
      expect(sorted.length).toBe(1);
      expect(sorted[0].indicator).toBe('Cross');
    });

    it('should break when next row has different indicatorOID', () => {
      const rows: any[] = [
        { indicator: 'Ind1', indicatorOID: 1, facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
        { indicator: 'Ind2', indicatorOID: 2, facility: 'Fac2', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
      ];
      const sorted = component['sortFacilitiesWithinIndicators'](rows, 1);
      expect(sorted.length).toBe(2);
      expect(sorted[0].indicator).toBe('Ind1');
      expect(sorted[1].indicator).toBe('Ind2');
    });

    it('should group crossTab children with their parent facility', () => {
      const rows: any[] = [
        { indicator: 'Ind', indicatorOID: 1, facility: 'Zebra', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
        { indicator: 'Cross1', indicatorOID: 1, facility: 'Zebra', isSpacer: false, isSubHeading: false, isCrossTabChild: true },
        { indicator: 'Ind', indicatorOID: 1, facility: 'Alpha', isSpacer: false, isSubHeading: false, isCrossTabChild: false },
      ];
      const sorted = component['sortFacilitiesWithinIndicators'](rows, 1);
      expect(sorted[0].facility).toBe('Alpha');
      expect(sorted[1].facility).toBe('Zebra');
      expect(sorted[2].isCrossTabChild).toBe(true);
    });
  });

  describe('ngOnInit - route param change with viewContext', () => {
    beforeEach(() => {
      spyOn(component as any, 'initializeProfile').and.callThrough();
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
    });

    it('should set viewContext from history.state on route param change', () => {
      component.ngOnInit();
      component['currentTs'] = '111';
      component['currentProfileOID'] = '123';

      const newViewContext = { profileType: SmarTrackCompileProfileType.Total, dropdownItems: [], dropdownLabel: 'Test' } as any;
      (window as any).history.replaceState({ navParams: { payload: { Profile: { OID: 456, Name: 'X' } }, viewContext: newViewContext } }, '');

      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.callFake((key: string) => {
        if (key === 'ProfileOID') return '456';
        if (key === 'ts') return '222';
        if (key === 'FunctionCode') return 'GIND';
        return null;
      });

      activatedRouteMock.params.next({});
      expect(component.viewContext()).toEqual(newViewContext);
    });
  });

  describe('loadRemainingBatches - Indicators null branch', () => {
    beforeEach(() => {
      spyOn(component as any, 'saveDataToSessionStorage');
      spyOn(component as any, 'buildTableData');
    });

    it('should initialize Indicators when IndicatorResults exists but Indicators is null', () => {
      const initial: any = { IndicatorResults: { Indicators: null } };
      indicatorProfileServiceMock.smarTrackCompileRINDDataMore.and.returnValue(of({ Indicators: [{ Indicator: { OID: 5 } }] }));
      component['loadRemainingBatches'](initial, 2);
      expect(initial.IndicatorResults.Indicators.length).toBe(1);
    });
  });

  describe('calculateGroupRowSpans - break on different indicator', () => {
    it('should break inner loop when next row has different indicator', () => {
      component['payload'] = { Facilities: { AllFacilities: false, Facilities: [{ OID: 1 }, { OID: 2 }] } } as any;
      const rows: ProfileTableRow[] = [
        { indicator: 'Ind1', indicatorOID: 1, facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 0, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Ind2', indicatorOID: 2, facility: 'Fac2', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true, isLabelTextRow: false, groupRowSpan: 0, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateGroupRowSpans'](rows);
      expect(rows[0].groupRowSpan).toBe(1);
      expect(rows[1].groupRowSpan).toBe(1);
    });
  });

  describe('calculateFacilityRowSpans - break on non-matching row', () => {
    it('should break when next row is not a crossTab child of same facility', () => {
      const rows: ProfileTableRow[] = [
        { indicator: 'Ind', facility: 'Fac1', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isFirstInGroup: true, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
        { indicator: 'Ind2', facility: 'Fac2', isSpacer: false, isSubHeading: false, isCrossTabChild: false, isFirstInGroup: false, isSpannedByParent: false, isLabelTextRow: false, groupRowSpan: 1, hasMenu: true, isFirstFacilityInBlock: false, isFirstCrossTabChild: false, facilityRowSpan: 0, values: {} },
      ];
      component['calculateFacilityRowSpans'](rows);
      expect(rows[0].facilityRowSpan).toBe(1);
    });
  });

  describe('buildSortGroups - multiple groups with subheadings', () => {
    it('should flush current group when subHeading appears after a parent row', () => {
      const rows: any[] = [
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true },
        { indicator: 'Child1', isSubHeading: false, isSpacer: true, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: false },
        { indicator: 'Section2', isSubHeading: true, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: false },
        { indicator: 'Ind2', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true },
      ];
      const groups = component['buildSortGroups'](rows);
      expect(groups.length).toBe(2);
      expect(groups[0].parentRow.indicator).toBe('Ind1');
      expect(groups[1].parentRow.indicator).toBe('Ind2');
    });

    it('should add crossTab/spacer children to current group when parentRow exists', () => {
      const rows: any[] = [
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true },
        { indicator: 'Cross1', isSubHeading: false, isSpacer: false, isCrossTabChild: true, isSpannedByParent: false, isFirstInGroup: false },
      ];
      const groups = component['buildSortGroups'](rows);
      expect(groups.length).toBe(1);
      expect(groups[0].rows.length).toBe(2);
      expect(groups[0].rows[1].indicator).toBe('Cross1');
    });
  });

  describe('sortCrossTabChildren - skip non-parent rows', () => {
    it('should skip crossTab, spacer, and subHeading rows at the start', () => {
      const rows: any[] = [
        { indicator: 'Skip', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'Z-Cross', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
        { indicator: 'A-Cross', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: {} },
      ];
      component['sortCrossTabChildren'](rows, 'indicator', 1);
      expect(rows[2].indicator).toBe('A-Cross');
      expect(rows[3].indicator).toBe('Z-Cross');
    });

    it('should skip spacer rows', () => {
      const rows: any[] = [
        { indicator: '', isCrossTabChild: false, isSpacer: true, isSubHeading: false, values: {} },
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: {} },
      ];
      component['sortCrossTabChildren'](rows, 'indicator', 1);
      expect(rows[0].isSpacer).toBe(true);
    });

    it('should sort by numeric values when field is a column key', () => {
      const rows: any[] = [
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: { 'Jan': '30' } },
        { indicator: 'C3', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Jan': '20' } },
        { indicator: 'C1', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Jan': '5' } },
      ];
      component['sortCrossTabChildren'](rows, 'Jan', 1);
      expect(rows[1].values['Jan']).toBe('5');
      expect(rows[2].values['Jan']).toBe('20');
    });

    it('should sort by string comparison when values are non-numeric', () => {
      const rows: any[] = [
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: { 'Col': 'Zebra' } },
        { indicator: 'C1', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Col': 'Alpha' } },
        { indicator: 'C2', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Col': 'Beta' } },
      ];
      component['sortCrossTabChildren'](rows, 'Col', 1);
      expect(rows[1].values['Col']).toBe('Alpha');
      expect(rows[2].values['Col']).toBe('Beta');
    });

    it('should handle empty string values in sort', () => {
      const rows: any[] = [
        { indicator: 'Parent', isCrossTabChild: false, isSpacer: false, isSubHeading: false, values: { 'Col': '' } },
        { indicator: 'C1', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Col': '' } },
        { indicator: 'C2', isCrossTabChild: true, isSpacer: false, isSubHeading: false, values: { 'Col': 'A' } },
      ];
      component['sortCrossTabChildren'](rows, 'Col', 1);
      expect(rows[2].values['Col']).toBe('A');
    });
  });

  describe('initializePageTracking - fallback branches', () => {
    beforeEach(() => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    });

    it('should use payload OID when route param is null', () => {
      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.returnValue(null);
      component['payload'] = { Profile: { OID: 999, Name: 'Fallback' } } as any;
      component['initializePageTracking']();
      expect(component['getOrInitializePill']).toHaveBeenCalledWith(
        jasmine.objectContaining({ componentKey: jasmine.stringMatching(/999/) })
      );
    });

    it('should use 0 and Date.now when payload and route params are null', () => {
      activatedRouteMock.snapshot.paramMap.get = jasmine.createSpy().and.returnValue(null);
      component['payload'] = null;
      component['initializePageTracking']();
      expect(component['getOrInitializePill']).toHaveBeenCalledWith(
        jasmine.objectContaining({ componentKey: jasmine.stringMatching(/INDICATOR_PROFILE\|0\|/) })
      );
    });
  });

  describe('buildSortGroups - additional branches', () => {
    it('should handle consecutive parent rows flushing previous group', () => {
      const rows: any[] = [
        { indicator: 'Ind1', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true },
        { indicator: 'Ind2', isSubHeading: false, isSpacer: false, isCrossTabChild: false, isSpannedByParent: false, isFirstInGroup: true },
      ];
      const groups = component['buildSortGroups'](rows);
      expect(groups.length).toBe(2);
      expect(groups[0].parentRow.indicator).toBe('Ind1');
      expect(groups[1].parentRow.indicator).toBe('Ind2');
    });
  });
});
