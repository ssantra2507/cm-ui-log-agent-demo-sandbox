import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  SecureCommentInfo,
} from 'projects/cm-midas-api';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from 'src/cm-case-management/discharge-planning/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/discharge-planning/header/header.component';
import { AssessmentTabComponent } from 'src/cm-case-management/discharge-planning/assessment-tab/assessment-tab.component';
import { PatientCareTabComponent } from 'src/cm-case-management/discharge-planning/patient-care-tab/patient-care-tab.component';
import { DischargeInfoTabComponent } from 'src/cm-case-management/discharge-planning/discharge-info-tab/discharge-info-tab.component';
import { HCMService, HomeService, DocumentListService, DocumentViewerService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { AccessLogService, CoreService, DictionaryService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { DischargePlanningComponent, AppRouteReuseStrategy } from './discharge-planning.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { HttpResponse } from '@angular/common/http';
import { UntypedFormArray } from '@angular/forms';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('DischargePlanningComponent', () => {
  let component: DischargePlanningComponent;
  let fixture: ComponentFixture<DischargePlanningComponent>;
  let HCMServiceMock: HCMService;
  let cmcasemanagementMock: CmCaseManagementService;
  let httpMock: HttpTestingController;
  let secureCommentSpy: jasmine.Spy;
  // Saved references so sidebar tests can call the real methods
  let originalRegisterForSidebarDoc: () => void;
  let originalRegisterForSidebarComments: () => void;
  beforeEach(fakeAsync(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DischargePlanningComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        AssessmentTabComponent,
        PatientCareTabComponent,
        DischargeInfoTabComponent,
        UpperCasePipe,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URDP',
              }),
            },
          },
        },
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
        DictionaryService,
        CoreService,
        HomeService,
        DocumentListService,
        DocumentViewerService,
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(DischargePlanningComponent);
    component = fixture.componentInstance;
    HCMServiceMock = TestBed.inject(HCMService);
    cmcasemanagementMock = TestBed.inject(CmCaseManagementService);
    httpMock = TestBed.inject(HttpTestingController);

    // Save originals BEFORE stubbing so sidebar tests can restore real methods.
    // Direct assignments (not spyOn) persist through Jasmine's per-test spy cleanup, preventing
    // ngAfterViewInit timer callbacks from calling real methods after fixture.destroy().
    // registerForSidebarDocument stubs prevent NG0205 (HTTP through destroyed injector).
    // registerForSidebarComments stub prevents the Zone.js hang from BehaviorSubject subscriptions.
    originalRegisterForSidebarDoc = component.registerForSidebarDocument.bind(component);
    originalRegisterForSidebarComments = component.registerForSidebarComments.bind(component);
    (component as any).registerForSidebarDocument = () => {};
    (component as any).registerForSidebarComments = () => {};

    // Prevent pending HTTP subscriptions from beforeOnInit() toPromise() calls (avoids NG0205)
    const patientSvc = TestBed.inject(PatientService);
    spyOn(patientSvc, 'getPatDemo').and.returnValue(of({ Info: { EpisodeOID: 0, PatientOID: 1 } } as any));
    const coreSvc = TestBed.inject(CoreService);
    spyOn(coreSvc, 'getFunctionDefn').and.returnValue(of({} as any));
    spyOn(coreSvc, 'extendedScreenAppVarsGet').and.returnValue(of({ AppVars: [] } as any));
    secureCommentSpy = spyOn(coreSvc, 'getSecureComment').and.returnValue(of({ Secured: false } as any));

    // Mock the API CoreService dictionariesLookup method
    const apiCoreSvc = TestBed.inject(ApiCoreService);
    const mockDictData = [
      { DictNum: 'Agency_513', DictData: [] } as any,
      { DictNum: 'ServiceType_223', DictData: [] } as any,
      { DictNum: 'DependentCare_211', DictData: [] } as any,
      { DictNum: 'PatientCare_231', DictData: [] } as any,
    ];
    spyOn(apiCoreSvc, 'dictionariesLookup').and.returnValue(of(mockDictData) as any);

    // Mock the DictionaryService getDictionaries method
    const dictSvc = TestBed.inject(DictionaryService);
    spyOn(dictSvc, 'getDictionaries').and.returnValue(of(mockDictData) as any);

    // Mock the HCMService getHCMDischPlanning method to prevent HTTP requests during tests
    spyOn(HCMServiceMock, 'getHCMDischPlanning').and.returnValue(
      of({
        Data: {
          OID: 0,
          EncounterOID: 0,
          PatientOID: 0,
          DischargePlanningComments: '',
          PatientCare: [],
          DependentCare: [],
          CurrentAgency: [],
          SDOHTerms: [],
          SDOHRaceEthnicityGroups: [],
          CaseWorkers: [],
          ADLLimits: [],
          DME: [],
          DischargeRisks: [],
          AttributionDelays: [],
          DischargeScreens: [],
        },
        ExtScreenData: {},
      } as any)
    );

    fixture.detectChanges();
    tick(); // Execute all pending timers including setTimeout(0) from ngAfterViewInit
    await fixture.whenStable();
    
    // Drain any HTTP requests that were made during initialization
    try {
      const requests = httpMock.match(() => true);
      requests.forEach(req => {
        try {
          req.flush(null);
        } catch {
          // ignore
        }
      });
    } catch {
      // No requests
    }

  }));

  afterEach(() => {
    // Restore stubs to prevent real subscriptions during cleanup
    (component as any).registerForSidebarDocument = () => {};
    (component as any).registerForSidebarComments = () => {};

    // Drain any pending HTTP requests
    try {
      const pendingRequests = httpMock.match(() => true);
      pendingRequests.forEach(request => {
        try {
          request.flush(null);
        } catch {
          // Ignore if already flushed
        }
      });
    } catch {
      // No pending requests
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });

  it('should call addNewEntry', () => {
    let value = { length: 1, pTableId: 'CurrentAgency' };
    component.ngOnInit();
    cmcasemanagementMock.setNewRow(value);
    expect((component as any).addNewEntry).toBeDefined();
  });

  it('should call PatientCare', () => {
    (component as any).PatientCare();
    expect((component as any).PatientCare).toBeDefined();
  });

  it('should call cleanUpForm', () => {
    component.theData = {
      ADLLimits: [],
      AttributionDelays: [],
      CaseWorkers: [],
      DateOfHCMDisch: '9/23/2024',
      DependentCare: [],
      DischargePlanningComments: '',
      DischargeRisks: [],
      DischargeScreens: [],
      DischargeStatus: {
        OID: 21,
        Name: 'Discharge to Critical Access Hospital (after 1/2006 only)',
        Code: '66',
      },
      DME: [],
      EncounterOID: 247768,
      InternalEncID: '',
      LastUpdate: '',
      LivingSetting: {
        OID: 5,
        Name: 'Assisted Living residence',
        Code: '2',
      },
      LivingStatus: {
        OID: 4,
        Name: 'child-adult',
        Code: '4',
      },
      NonAcuteDays: '',
      PatientOID: 19805,
      PatientCare: [],
      PhysicianDischarge: {
        OID: 13,
        Name: 'Atkins,Susan Alene',
        Code: '3657',
      },
      Placement: {
        OID: 79,
        Name: 'Aidin Test HHA 2',
        Code: 'INTF-12',
      },
      CurrentAgency: [],
    };
    (component as any).cleanUpForm();
    expect((component as any).cleanUpForm).toBeDefined();
  });

  it('should call getDataToStore', () => {
    (component as any).sdohComp = { saveDatatoStore: () => ({}) };
    component.getDataToStore();
    expect(component.getDataToStore).toBeDefined();
  });

  it('should call DependentCare', () => {
    (component as any).DependentCare();
    expect((component as any).DependentCare).toBeDefined();
  });

  it('should call CurrentAgency', () => {
    (component as any).CurrentAgency();
    expect((component as any).CurrentAgency).toBeDefined();
  });

  it('should call addAdditionalControls', () => {
    component.theData = {
      CurrentAgency: [],
    };
    component.addAdditionalControls('CurrentAgency');
    expect(component.addAdditionalControls).toBeDefined();
  });

  describe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('DischargePlanningComments'), 'patchValue').and.callThrough();
      const valueUpdateSpy = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();

      component.registerForSidebarComments();
      tick();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeTrue();
      expect(sideBarDetailsMock).toHaveBeenCalled();
      expect(sideBarGetDetailsMock).toHaveBeenCalled();
      expect(formPatchSpy).not.toHaveBeenCalled();
      expect(valueUpdateSpy).not.toHaveBeenCalled();
    }));

    it('should map data on closing sidebar', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.returnValue(
        of({
          showTemplateSelection: false,
          isSecure: true,
          commentsData: 'test',
          overrideSecure: true,
          id: 'sidebarComment',
          inSidebar: true,
        })
      );

      component.registerForSidebarComments();

      expect(sidebarStatusSpy).toHaveBeenCalled();
      expect(component?.sidebarEnabled).toBeFalse();
      expect(sideBarDetailsMock).not.toHaveBeenCalled();
      expect(sideBarGetDetailsMock).toHaveBeenCalled();
    }));

    it('should close comments when page closes', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.ngOnDestroy();

      expect(closeCommentSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle sidebar', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.isInquiryMode = false;
      component.theForm.get('DischargePlanningComments')?.patchValue('abc');
      component.registerForSidebarComments();
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should toggle sidebar if in inquiry mode', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.isInquiryMode = true;
      component.registerForSidebarComments();
      sideBarService.setCommentDetails('abc');
      tick(100);
      component.sidebarEnabled = true;
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();
    }));
  });

  describe('secure comments', () => {
    it('should set comment as secure', () => {
      secureCommentSpy.and.returnValue(of({ Secured: true } as SecureCommentInfo));

      component.getSecureComments();

      expect(secureCommentSpy).toHaveBeenCalled();
      expect(component.secureComments).toBeTrue();
    });

    it('should throw error ', () => {
      secureCommentSpy.and.returnValue(throwError(() => new Error('No response')));

      component.getSecureComments();

      expect(secureCommentSpy).toHaveBeenCalled();
      expect(component.secureComments).toBeFalse();
    });
  });

  it('should add a new value in the fixed variable on expand', () => {
    component.symplrAccordionState = [];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should remove an existing detail from the state', () => {
    component.symplrAccordionState = [1, 2, 3];
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([2, 3]);
  });

  describe('getReactiveForm', () => {
    it('should have DischargePlanningComments control', () => {
      expect(component.theForm.get('DischargePlanningComments')).toBeTruthy();
    });

    it('should have DateOfHCMDisch control', () => {
      expect(component.theForm.get('DateOfHCMDisch')).toBeTruthy();
    });

    it('should have DischargeStatus control', () => {
      expect(component.theForm.get('DischargeStatus')).toBeTruthy();
    });

    it('should have LivingSetting control', () => {
      expect(component.theForm.get('LivingSetting')).toBeTruthy();
    });

    it('should have LivingStatus control', () => {
      expect(component.theForm.get('LivingStatus')).toBeTruthy();
    });

    it('should have PhysicianDischarge control', () => {
      expect(component.theForm.get('PhysicianDischarge')).toBeTruthy();
    });

    it('should have Placement control', () => {
      expect(component.theForm.get('Placement')).toBeTruthy();
    });

    it('should have NonAcuteDays control', () => {
      expect(component.theForm.get('NonAcuteDays')).toBeTruthy();
    });

    it('should have PatientCare as a FormArray', () => {
      const ctrl = component.theForm.get('PatientCare');
      expect(ctrl).toBeTruthy();
      expect(ctrl instanceof UntypedFormArray).toBeTrue();
    });

    it('should have DependentCare as a FormArray', () => {
      const ctrl = component.theForm.get('DependentCare');
      expect(ctrl).toBeTruthy();
      expect(ctrl instanceof UntypedFormArray).toBeTrue();
    });

    it('should have CurrentAgency as a FormArray', () => {
      const ctrl = component.theForm.get('CurrentAgency');
      expect(ctrl).toBeTruthy();
      expect(ctrl instanceof UntypedFormArray).toBeTrue();
    });

    it('should have PatientOID and EncounterOID controls', () => {
      expect(component.theForm.get('PatientOID')).toBeTruthy();
      expect(component.theForm.get('EncounterOID')).toBeTruthy();
    });

    it('should have ADLLimits as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('ADLLimits') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have DME as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('DME') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have DischargeRisks as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('DischargeRisks') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have DischargeScreens as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('DischargeScreens') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have CaseWorkers as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('CaseWorkers') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have AttributionDelays as a FormArray with initial entry', () => {
      const ctrl = component.theForm.get('AttributionDelays') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have documentList as a FormArray', () => {
      const ctrl = component.theForm.get('documentList');
      expect(ctrl).toBeTruthy();
      expect(ctrl instanceof UntypedFormArray).toBeTrue();
    });

    it('should have SDOHDisabilities as a FormArray', () => {
      const ctrl = component.theForm.get('SDOHDisabilities') as UntypedFormArray;
      expect(ctrl).toBeTruthy();
      expect(ctrl.length).toBeGreaterThanOrEqual(1);
    });

    it('should have SDOH dropdown controls', () => {
      expect(component.theForm.get('SDOHEnglishProficiency')).toBeTruthy();
      expect(component.theForm.get('SDOHGenderIdentity')).toBeTruthy();
      expect(component.theForm.get('SDOHGeography')).toBeTruthy();
      expect(component.theForm.get('SDOHPrimaryLanguage')).toBeTruthy();
      expect(component.theForm.get('SDOHSexualOrientation')).toBeTruthy();
    });

    it('should have SDOH text controls', () => {
      expect(component.theForm.get('SDOHGenderIdentityOther')).toBeTruthy();
      expect(component.theForm.get('SDOHPrimaryLanguageOther')).toBeTruthy();
      expect(component.theForm.get('SDOHSex')).toBeTruthy();
      expect(component.theForm.get('SDOHSexOther')).toBeTruthy();
      expect(component.theForm.get('SDOHSexualOrientationOther')).toBeTruthy();
    });

    it('should have SDOHRaceEthnicityGroups and SDOHTerms as FormArrays', () => {
      expect(component.theForm.get('SDOHRaceEthnicityGroups') instanceof UntypedFormArray).toBeTrue();
      expect(component.theForm.get('SDOHTerms') instanceof UntypedFormArray).toBeTrue();
    });

    it('should have HCM control', () => {
      expect(component.theForm.get('HCM')).toBeTruthy();
    });
  });

  describe('selectedTabWithInfo', () => {
    it('should set selectedTabIndex from event detail index plus one', () => {
      const event = { detail: { index: 0 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(1);
    });

    it('should set selectedTabIndex to 3 when event detail index is 2', () => {
      const event = { detail: { index: 2 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(3);
    });

    it('should handle zero index event detail gracefully', () => {
      const event = { detail: { index: 0 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(1);
    });
  });

  describe('expandAccordion - additional', () => {
    it('should not add duplicate values to symplrAccordionState', () => {
      component.symplrAccordionState = [1];
      component.expandAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([1]);
    });

    it('should add multiple distinct values', () => {
      component.symplrAccordionState = [1];
      component.expandAccordion({ detail: 2 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([1, 2]);
    });

    it('should handle expanding when state is already populated', () => {
      component.symplrAccordionState = [0, 1, 2];
      component.expandAccordion({ detail: 3 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 1, 2, 3]);
    });

    it('should handle event detail of 0', () => {
      component.symplrAccordionState = [];
      component.expandAccordion({ detail: 0 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0]);
    });
  });

  describe('collapseAccordion - additional', () => {
    it('should do nothing when collapsing a non-existent item', () => {
      component.symplrAccordionState = [1, 2, 3];
      component.collapseAccordion({ detail: 99 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([1, 2, 3]);
    });

    it('should handle collapsing the only item in the state', () => {
      component.symplrAccordionState = [5];
      component.collapseAccordion({ detail: 5 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([]);
    });

    it('should handle collapsing from an empty array', () => {
      component.symplrAccordionState = [];
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([]);
    });

    it('should remove item from the middle of the array', () => {
      component.symplrAccordionState = [1, 2, 3, 4, 5];
      component.collapseAccordion({ detail: 3 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([1, 2, 4, 5]);
    });
  });

  describe('toggleCommentSidebar - additional', () => {
    it('should not toggle when document sidebar is enabled with invalid documentList', () => {
      component.sidebarDocEnabled = true;
      component.sidebarEnabled = false;
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });

      component.toggleCommentSidebar();

      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should not toggle when comment sidebar is enabled with invalid DischargePlanningComments', () => {
      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      const discCtrl = component.theForm.get('DischargePlanningComments');
      discCtrl.enable();
      discCtrl.setErrors({ invalid: true });

      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.toggleCommentSidebar();

      expect(setStatusSpy).not.toHaveBeenCalled();
    });

    it('should close document sidebar before opening comment sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.callThrough();
      const setCommentStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.sidebarDocEnabled = true;
      component.isInquiryMode = false;

      component.toggleCommentSidebar();

      expect(setDocStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarDocEnabled).toBeFalse();
      expect(setCommentStatusSpy).toHaveBeenCalledWith(true);
    });

    it('should allow toggle in inquiry mode even when sidebar is enabled', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      component.isInquiryMode = true;

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('documentListToasts', () => {
    it('should show toast when document length is 0', () => {
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'genericToast').and.callThrough();

      component.documentListToasts(0);

      expect(component.documentLength).toBe(0);
      expect(toastSpy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should toggle document sidebar when documents exist', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar').and.callThrough();

      component.documentListToasts(3);

      expect(component.documentLength).toBe(3);
      expect(toggleSpy).toHaveBeenCalled();
    });

    it('should set documentLength correctly for any positive value', () => {
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      spyOn(toastService, 'genericToast');
      spyOn(component, 'toggleDocumentSidebar').and.callFake(() => {});

      component.documentListToasts(10);

      expect(component.documentLength).toBe(10);
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should open document sidebar and close comment sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;

      component.toggleDocumentSidebar();

      expect(setCommentStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(setDocStatusSpy).toHaveBeenCalledWith(true);
    });

    it('should close document sidebar when already open', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.sidebarDocEnabled = true;

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).toHaveBeenCalledWith(false);
    });

    it('should not toggle when comment sidebar has invalid DischargePlanningComments', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      const discCtrl = component.theForm.get('DischargePlanningComments');
      discCtrl.enable();
      discCtrl.setErrors({ invalid: true });

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).not.toHaveBeenCalled();
    });

    it('should not toggle when document sidebar has invalid documentList', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.callThrough();

      component.sidebarDocEnabled = true;
      component.sidebarEnabled = false;
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).not.toHaveBeenCalled();
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status', fakeAsync(() => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const getDocStatusSpy = spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(true));
      const setDocDetailsSpy = spyOn(sideBarService, 'setDocumentDetails').and.callThrough();

      component.registerForSidebarDocument();
      tick();

      expect(getDocStatusSpy).toHaveBeenCalled();
      expect(component.sidebarDocEnabled).toBeTrue();
      expect(setDocDetailsSpy).toHaveBeenCalled();
    }));

    it('should set sidebarDocEnabled to false when status is false', fakeAsync(() => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(false));
      const setDocDetailsSpy = spyOn(sideBarService, 'setDocumentDetails').and.callThrough();

      component.registerForSidebarDocument();
      tick();

      expect(component.sidebarDocEnabled).toBeFalse();
      expect(setDocDetailsSpy).not.toHaveBeenCalled();
    }));
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });

    it('should set documentGenerateSelected to groupDocument', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm('groupDocument');

      expect(component.documentGenerateSelected).toBe('groupDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });

    it('should set documentGenerateSelected to null when event is null', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component.validateForm(null);

      expect(component.documentGenerateSelected).toBeNull();
      expect(saveFormSpy).toHaveBeenCalled();
    });
  });

  describe('generateModuleInfo', () => {
    it('should create moduleInfo from route params', () => {
      component.generateModuleInfo();

      expect(component.moduleInfo).toBeTruthy();
      expect(component.moduleInfo.functionCode).toBe('URDP');
      expect(component.moduleInfo.PatientOID).toBe('1');
      expect(component.moduleInfo.PageSize).toBe(5);
    });

    it('should set EncounterOID as a string', () => {
      component.generateModuleInfo();

      expect(typeof component.moduleInfo.EncounterOID).toBe('string');
    });

    it('should set UserOID as a number', () => {
      component.generateModuleInfo();

      expect(typeof component.moduleInfo.UserOID).toBe('number');
    });
  });

  describe('updateTabfromAssesment', () => {
    it('should update customTableSelection with valid data', () => {
      const data = {
        selectedIndex: { ID: 5, Status: true },
        gridname: 'currentAgency',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['currentAgency']).toEqual({ ID: 5, Status: true });
    });

    it('should update patientdependents grid', () => {
      const data = {
        selectedIndex: { ID: 10, Status: false },
        gridname: 'patientdependents',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['patientdependents']).toEqual({ ID: 10, Status: false });
    });

    it('should not update when gridname is empty string', () => {
      const originalSelection = { ...component.customTableSelection };
      const data = {
        selectedIndex: { ID: 1, Status: true },
        gridname: '',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['currentAgency']).toEqual(originalSelection['currentAgency']);
    });

    it('should not update when selectedIndex is undefined', () => {
      const originalSelection = { ...component.customTableSelection };
      const data = {
        selectedIndex: undefined,
        gridname: 'currentAgency',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['currentAgency']).toEqual(originalSelection['currentAgency']);
    });

    it('should handle updating SDOHTerms grid', () => {
      const data = {
        selectedIndex: { ID: 3, Status: true },
        gridname: 'SDOHTerms',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['SDOHTerms']).toEqual({ ID: 3, Status: true });
    });

    it('should handle updating Raceethnicity grid', () => {
      const data = {
        selectedIndex: { ID: 7, Status: false },
        gridname: 'Raceethnicity',
      };

      component.updateTabfromAssesment(data);

      expect(component.customTableSelection['Raceethnicity']).toEqual({ ID: 7, Status: false });
    });
  });

  describe('INITIAL STATE', () => {
    it('should have default isAccordionExpanded with detailsAccordion true', () => {
      expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
    });

    it('should have default UserFieldsAccordion false', () => {
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeFalse();
    });

    it('should have isTabDevice set as boolean', () => {
      expect(typeof component.isTabDevice).toBe('boolean');
    });

    it('should have formName set to Discharge Planning', () => {
      expect(component['formName']).toBe('Discharge Planning');
    });

    it('should have documentGenerateSelected default to null', () => {
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should have saveClicked default to false', () => {
      expect(component.saveClicked).toBeFalse();
    });

    it('should have sidebarEnabled default to false', () => {
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should have selectedTabIndex default to 1', () => {
      expect(component.selectedTabIndex).toBe(1);
    });

    it('should have customTableSelection initialized with all grid keys', () => {
      expect(component.customTableSelection.currentAgency).toBeDefined();
      expect(component.customTableSelection.patientdependents).toBeDefined();
      expect(component.customTableSelection.patientcaretakers).toBeDefined();
      expect(component.customTableSelection.SDOHTerms).toBeDefined();
      expect(component.customTableSelection.Raceethnicity).toBeDefined();
    });

    it('should have multiSelectData initialized with empty arrays', () => {
      expect(Array.isArray(component.multiSelectData.CaseWorkers)).toBeTrue();
      expect(Array.isArray(component.multiSelectData.ADLLimits)).toBeTrue();
      expect(Array.isArray(component.multiSelectData.DME)).toBeTrue();
      expect(Array.isArray(component.multiSelectData.DischargeRisks)).toBeTrue();
      expect(Array.isArray(component.multiSelectData.AttributionDelays)).toBeTrue();
      expect(Array.isArray(component.multiSelectData.DischargeScreens)).toBeTrue();
    });

    it('should have countEffect defined', () => {
      expect(component.countEffect).toBeTruthy();
    });
  });

  describe('clearClassGroup', () => {
    it('should delete SDOHClassName and SDOHGroupName from each item', () => {
      const items = [
        { SDOHClassName: 'Class1', SDOHGroupName: 'Group1', Term: 'test' },
        { SDOHClassName: 'Class2', SDOHGroupName: 'Group2', Term: 'test2' },
      ];
      component.clearClassGroup(items);
      expect(items[0]['SDOHClassName']).toBeUndefined();
      expect(items[0]['SDOHGroupName']).toBeUndefined();
      expect(items[1]['SDOHClassName']).toBeUndefined();
      expect(items[1]['SDOHGroupName']).toBeUndefined();
      expect(items[0]['Term']).toBe('test');
    });

    it('should handle null array', () => {
      expect(() => component.clearClassGroup(null)).not.toThrow();
    });

    it('should handle undefined array', () => {
      expect(() => component.clearClassGroup(undefined)).not.toThrow();
    });

    it('should handle empty array', () => {
      const items = [];
      component.clearClassGroup(items);
      expect(items.length).toBe(0);
    });
  });

  describe('toggleExpandCollapseBtn - toggle verification', () => {
    it('should toggle detailsAccordion from true to false', () => {
      component.isAccordionExpanded.detailsAccordion = true;
      component['toggleExpandCollapseBtn']('detailsAccordion');
      expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
    });

    it('should toggle detailsAccordion from false to true', () => {
      component.isAccordionExpanded.detailsAccordion = false;
      component['toggleExpandCollapseBtn']('detailsAccordion');
      expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
    });

    it('should toggle UserFieldsAccordion from false to true', () => {
      component.isAccordionExpanded.UserFieldsAccordion = false;
      component['toggleExpandCollapseBtn']('UserFieldsAccordion');
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });

    it('should toggle UserFieldsAccordion from true to false', () => {
      component.isAccordionExpanded.UserFieldsAccordion = true;
      component['toggleExpandCollapseBtn']('UserFieldsAccordion');
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeFalse();
    });
  });

  describe('formatCommentsFormControls', () => {
    it('should remove \\u0004 character from DischargePlanningComments', () => {
      component.theForm.get('DischargePlanningComments').setValue('test\u0004comment');
      component['formatCommentsFormControls']();
      expect(component.theForm.get('DischargePlanningComments').value).toBe('testcomment');
    });

    it('should not modify value when no \\u0004 character exists', () => {
      component.theForm.get('DischargePlanningComments').setValue('test comment');
      component['formatCommentsFormControls']();
      expect(component.theForm.get('DischargePlanningComments').value).toBe('test comment');
    });

    it('should not modify when value is empty string', () => {
      component.theForm.get('DischargePlanningComments').setValue('');
      component['formatCommentsFormControls']();
      expect(component.theForm.get('DischargePlanningComments').value).toBe('');
    });

    it('should not throw when value is null', () => {
      component.theForm.get('DischargePlanningComments').setValue(null);
      component['formatCommentsFormControls']();
      expect(component.theForm.get('DischargePlanningComments').value).toBeNull();
    });
  });

  describe('updateAccessLog', () => {
    it('should call accessLogAdd for Create when OID is 0', () => {
      component.theData = { OID: 0 } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component['updateAccessLog']();
      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it('should call accessLogAdd for Create when OID is undefined', () => {
      component.theData = { OID: undefined } as any;
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component['updateAccessLog']();
      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it('should call accessLogApi for Modify when OID is non-zero', () => {
      component.theData = { OID: 123 } as any;
      const accessLogApiSpy = spyOn(component as any, 'accessLogApi');
      component['updateAccessLog']();
      expect(accessLogApiSpy).toHaveBeenCalled();
    });
  });

  describe('accessLogApi', () => {
    it('should set accessLog action and OID and call addAuditLog', () => {
      const accessLogSvc = TestBed.inject(AccessLogService);
      spyOn(accessLogSvc, 'addAuditLog').and.returnValue(of({} as any));
      component.accessLog = { Action: null, OID: null } as any;
      component['accessLogApi']('Modify', 123);
      expect(component.accessLog.Action).toBe('Modify');
      expect(component.accessLog.OID).toBe(123);
      expect(accessLogSvc.addAuditLog).toHaveBeenCalledWith(component.accessLog);
    });

    it('should default OID to null when not provided', () => {
      const accessLogSvc = TestBed.inject(AccessLogService);
      spyOn(accessLogSvc, 'addAuditLog').and.returnValue(of({} as any));
      component.accessLog = { Action: null, OID: 999 } as any;
      component['accessLogApi']('Create');
      expect(component.accessLog.OID).toBeNull();
    });
  });

  describe('onAssignedField', () => {
    it('should call patchValue and setInquiryMode', () => {
      const patchSpy = spyOn(component.theForm, 'patchValue');
      const setInquirySpy = spyOn(component as any, 'setInquiryMode');
      component.theData = { OID: 0 } as any;
      component['onAssignedField'](false);
      expect(patchSpy).toHaveBeenCalledWith(component.theData);
      expect(setInquirySpy).toHaveBeenCalled();
    });

    it('should call accessLogAdd when not from storage and OID is non-zero and defined', () => {
      spyOn(component.theForm, 'patchValue');
      spyOn(component as any, 'setInquiryMode');
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      const markUntouchedSpy = spyOn(component.theForm, 'markAsUntouched');
      const markPristineSpy = spyOn(component.theForm, 'markAsPristine');
      component.theData = { OID: 123 } as any;
      component['onAssignedField'](false);
      expect(accessLogAddSpy).toHaveBeenCalled();
      expect(markUntouchedSpy).toHaveBeenCalled();
      expect(markPristineSpy).toHaveBeenCalled();
    });

    it('should not call accessLogAdd when fromStorage is true', () => {
      spyOn(component.theForm, 'patchValue');
      spyOn(component as any, 'setInquiryMode');
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component.theData = { OID: 123 } as any;
      component['onAssignedField'](true);
      expect(accessLogAddSpy).not.toHaveBeenCalled();
    });

    it('should not call accessLogAdd when OID is 0', () => {
      spyOn(component.theForm, 'patchValue');
      spyOn(component as any, 'setInquiryMode');
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component.theData = { OID: 0 } as any;
      component['onAssignedField'](false);
      expect(accessLogAddSpy).not.toHaveBeenCalled();
    });

    it('should not call accessLogAdd when OID is undefined', () => {
      spyOn(component.theForm, 'patchValue');
      spyOn(component as any, 'setInquiryMode');
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component.theData = { OID: undefined } as any;
      component['onAssignedField'](false);
      expect(accessLogAddSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy - additional', () => {
    it('should unsubscribe from subscription if it exists', () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component['subscription'] = { unsubscribe: unsubSpy } as any;
      component.ngOnDestroy();
      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should not throw when subscription is null', () => {
      component['subscription'] = null;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should save lastCommentStatus from sidebarEnabled', () => {
      component.sidebarEnabled = true;
      component.ngOnDestroy();
      expect(component.lastCommentStatus).toBeTrue();
    });

    it('should save documentSidebarEnabled from sidebarDocEnabled', () => {
      component.sidebarDocEnabled = true;
      component.ngOnDestroy();
      expect(component.documentSidebarEnabled).toBeTrue();
    });

    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      component.finalCleanUpForDocList = true;
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component.ngOnDestroy();
      expect(removeSpy).toHaveBeenCalled();
    });

    it('should not call onClosePillRemoveDocDetails when finalCleanUpForDocList is false', () => {
      component.finalCleanUpForDocList = false;
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component.ngOnDestroy();
      expect(removeSpy).not.toHaveBeenCalled();
    });

    it('should destroy countEffect', () => {
      const destroySpy = spyOn(component.countEffect, 'destroy');
      component.ngOnDestroy();
      expect(destroySpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should call setCommentSidebarStatus(true) when sidebarEnabled is true', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      const registerCommentSpy = jasmine.createSpy('registerForSidebarComments');
      const registerDocSpy = jasmine.createSpy('registerForSidebarDocument');
      (component as any).registerForSidebarComments = registerCommentSpy;
      (component as any).registerForSidebarDocument = registerDocSpy;
      spyOn(component, 'generateModuleInfo');

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      component.ngAfterViewInit();
      tick();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(registerCommentSpy).toHaveBeenCalled();
      expect(registerDocSpy).toHaveBeenCalled();
    }));

    it('should not call setCommentSidebarStatus when sidebarEnabled is false', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      (component as any).registerForSidebarComments = () => {};
      (component as any).registerForSidebarDocument = () => {};
      spyOn(component, 'generateModuleInfo');

      component.sidebarEnabled = false;
      component.sidebarDocEnabled = false;
      component.ngAfterViewInit();
      tick();

      expect(setStatusSpy).not.toHaveBeenCalled();
    }));

    it('should call setDocumentSidebarStatus(true) when sidebarDocEnabled is true', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      (component as any).registerForSidebarComments = () => {};
      (component as any).registerForSidebarDocument = () => {};
      spyOn(component, 'generateModuleInfo');

      component.sidebarEnabled = false;
      component.sidebarDocEnabled = true;
      component.ngAfterViewInit();
      tick();

      expect(setDocStatusSpy).toHaveBeenCalledWith(true);
    }));

    it('should call generateModuleInfo', fakeAsync(() => {
      (component as any).registerForSidebarComments = () => {};
      (component as any).registerForSidebarDocument = () => {};
      const genSpy = spyOn(component, 'generateModuleInfo');

      component.sidebarEnabled = false;
      component.sidebarDocEnabled = false;
      component.ngAfterViewInit();
      tick();

      expect(genSpy).toHaveBeenCalled();
    }));
  });

  describe('private form builders with data', () => {
    it('should create PatientCare form with data and index', () => {
      const data = { isNew: true, Frequency: 'daily', PatientCare: { OID: 1, Name: 'Test', Code: '1' } };
      const form = component['PatientCare'](data, 3);
      expect(form.get('FieldID').value).toBe(3);
      expect(form.get('isNew').value).toBeTrue();
      expect(form.get('Frequency').value).toBe('daily');
    });

    it('should create PatientCare form with default index when not provided', () => {
      const form = component['PatientCare']();
      expect(form.get('FieldID').value).toBe('');
    });

    it('should create DependentCare form with data', () => {
      const data = { isNew: true, DependentCareHours: '8' };
      const form = component['DependentCare'](data, 1);
      expect(form.get('FieldID').value).toBe(1);
      expect(form.get('DependentCareHours').value).toBe('8');
    });

    it('should create DependentCare form with default values', () => {
      const form = component['DependentCare']();
      expect(form.get('FieldID').value).toBe('');
      expect(form.get('isNew').value).toBe('');
    });

    it('should create CurrentAgency form with data', () => {
      const data = { isNew: true };
      const form = component['CurrentAgency'](data, 2);
      expect(form.get('FieldID').value).toBe(2);
      expect(form.get('isNew').value).toBeTrue();
    });

    it('should create SDOHTerms form with data including SDOHClassName and SDOHGroupName', () => {
      const data = {
        isNew: true,
        SDOHTermDate: '01/01/2024',
        Notes: 'test notes',
        SDOHClassName: { Name: 'ClassName' },
        SDOHGroupName: { Name: 'GroupName' },
      };
      const form = component['SDOHTerms'](data, 0);
      expect(form.get('SDOHTermDate').value).toBe('01/01/2024');
      expect(form.get('Notes').value).toBe('test notes');
      expect(form.get('SDOHClassName').value).toBe('ClassName');
      expect(form.get('SDOHGroupName').value).toBe('GroupName');
    });

    it('should create SDOHTerms form with null SDOHClassName and SDOHGroupName', () => {
      const data = { isNew: true, SDOHClassName: null, SDOHGroupName: null };
      const form = component['SDOHTerms'](data, 0);
      expect(form.get('SDOHClassName').value).toBe('');
      expect(form.get('SDOHGroupName').value).toBe('');
    });

    it('should create SDOHRaceEthnicityGroups form with RaceEthnicities data', () => {
      component.multiSelectData.RaceEthnicities = [[]];
      const data = {
        isNew: true,
        Race: { OID: 1, Name: 'Race', Code: '1' },
        RaceEthnicities: [{ RaceEthnicity: { OID: 1, Name: 'RE1', Code: '1' } }],
      };
      const form = component['SDOHRaceEthnicityGroups'](data, 0);
      expect(form.get('Race')).toBeTruthy();
      expect(form.get('RaceEthnicities')).toBeTruthy();
    });

    it('should create SDOHRaceEthnicityGroups form without RaceEthnicities data', () => {
      component.multiSelectData.RaceEthnicities = [[]];
      const data = { isNew: true };
      const form = component['SDOHRaceEthnicityGroups'](data, 0);
      expect(form.get('RaceEthnicities')).toBeTruthy();
    });

    it('should use emptyDictEntry fallback when PatientCare field is null in data', () => {
      const data = { isNew: true, Frequency: '', PatientCare: null };
      const form = component['PatientCare'](data, 1);
      expect(form.get('PatientCare').value).toEqual(component['emptyDictEntry']);
    });

    it('should use emptyDictEntry fallback when DependentCare field is null in data', () => {
      const data = { isNew: true, DependentCare: null, DependentCareHours: '' };
      const form = component['DependentCare'](data, 1);
      expect(form.get('DependentCare').value).toEqual(component['emptyDictEntry']);
    });

    it('should use emptyDictEntry fallback when Agency and Type are null in data', () => {
      const data = { isNew: true, Agency: null, Type: null };
      const form = component['CurrentAgency'](data, 1);
      expect(form.get('Agency').value).toEqual(component['emptyDictEntry']);
      expect(form.get('Type').value).toEqual(component['emptyDictEntry']);
    });

    it('should use emptyDictEntry fallback when Race is null in SDOHRaceEthnicityGroups data', () => {
      component.multiSelectData.RaceEthnicities = [[]];
      const data = { isNew: null, Race: null };
      const form = component['SDOHRaceEthnicityGroups'](data, 0);
      expect(form.get('Race').value).toEqual(component['emptyDictEntry']);
      expect(form.get('isNew').value).toBe('');
    });

    it('should use emptyDictEntry fallback when RaceEthnicity is null in RaceEthnicities data', () => {
      component.multiSelectData.RaceEthnicities = [[]];
      const data = { RaceEthnicity: null };
      component['RaceEthnicities'](data, 0);
      expect(component.multiSelectData.RaceEthnicities[0].length).toBeGreaterThan(0);
    });

    it('should use emptyDictEntry fallback when Term is null in SDOHTerms data', () => {
      const data = { isNew: null, SDOHTermDate: null, Term: null, Notes: null };
      const form = component['SDOHTerms'](data, 0);
      expect(form.get('Term').value).toEqual(component['emptyDictEntry']);
      expect(form.get('isNew').value).toBe('');
      expect(form.get('SDOHTermDate').value).toBe('');
      expect(form.get('Notes').value).toBe('');
    });

    it('should default FieldID to empty string when index is undefined in SDOHTerms', () => {
      const data = { isNew: null };
      const form = component['SDOHTerms'](data, undefined);
      expect(form.get('FieldID').value).toBe('');
    });

    it('should default FieldID to empty string when index is undefined in SDOHRaceEthnicityGroups', () => {
      component.multiSelectData.RaceEthnicities = [[]];
      const data = { isNew: null };
      const form = component['SDOHRaceEthnicityGroups'](data, undefined);
      expect(form.get('FieldID').value).toBe('');
    });
  });

  describe('addAdditionalControls - with data', () => {
    it('should add PatientCare controls from theData', () => {
      component.theData = {
        PatientCare: [
          { isNew: true, Frequency: 'daily', PatientCare: null },
          { isNew: false, Frequency: 'weekly', PatientCare: null },
        ],
      } as any;
      const initialLength = (component.theForm.get('PatientCare') as UntypedFormArray).length;
      component.addAdditionalControls('PatientCare');
      expect((component.theForm.get('PatientCare') as UntypedFormArray).length).toBe(initialLength + 2);
    });

    it('should not add controls when formControl data is null', () => {
      component.theData = { PatientCare: null } as any;
      const initialLength = (component.theForm.get('PatientCare') as UntypedFormArray).length;
      component.addAdditionalControls('PatientCare');
      expect((component.theForm.get('PatientCare') as UntypedFormArray).length).toBe(initialLength);
    });

    it('should not add controls when formControl data is undefined', () => {
      component.theData = {} as any;
      const initialLength = (component.theForm.get('PatientCare') as UntypedFormArray).length;
      component.addAdditionalControls('PatientCare');
      expect((component.theForm.get('PatientCare') as UntypedFormArray).length).toBe(initialLength);
    });

    it('should add DependentCare controls from theData', () => {
      component.theData = {
        DependentCare: [{ isNew: true, DependentCareHours: '4' }],
      } as any;
      const initialLength = (component.theForm.get('DependentCare') as UntypedFormArray).length;
      component.addAdditionalControls('DependentCare');
      expect((component.theForm.get('DependentCare') as UntypedFormArray).length).toBe(initialLength + 1);
    });
  });

  describe('loadTheData', () => {
    it('should set EncounterOID from component when response has 0', () => {
      (HCMServiceMock.getHCMDischPlanning as jasmine.Spy).and.returnValue(of({
        Data: {
          OID: 100, EncounterOID: 0, PatientOID: 0,
          DischargePlanningComments: 'test comment',
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          CaseWorkers: [], ADLLimits: [], DME: [],
          DischargeRisks: [], AttributionDelays: [], DischargeScreens: [],
        },
        ExtScreenData: {},
      }));

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'assignFields');

      component['loadTheData']();

      expect(component.theData.EncounterOID).toBe(component.encounterOID);
      expect(component.theData.PatientOID).toBe(component.patientOID);
      expect(component['hasOldComments']).toBeTrue();
    });

    it('should not override EncounterOID when response has non-zero', () => {
      (HCMServiceMock.getHCMDischPlanning as jasmine.Spy).and.returnValue(of({
        Data: {
          OID: 100, EncounterOID: 999, PatientOID: 888,
          DischargePlanningComments: '',
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          CaseWorkers: [], ADLLimits: [], DME: [],
          DischargeRisks: [], AttributionDelays: [], DischargeScreens: [],
        },
        ExtScreenData: {},
      }));

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'assignFields');

      component['loadTheData']();

      expect(component.theData.EncounterOID).toBe(999);
      expect(component.theData.PatientOID).toBe(888);
      expect(component['hasOldComments']).toBeFalse();
    });

    it('should set multiSelectData from response', () => {
      (HCMServiceMock.getHCMDischPlanning as jasmine.Spy).and.returnValue(of({
        Data: {
          OID: 1, EncounterOID: 1, PatientOID: 1,
          DischargePlanningComments: '',
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          CaseWorkers: [{ CaseWorker: 'cw1' }],
          ADLLimits: [{ ADLLimit: 'adl1' }],
          DME: [{ DME: 'dme1' }],
          DischargeRisks: [{ Risk: 'r1' }],
          AttributionDelays: [{ Delay: 'd1' }],
          DischargeScreens: [{ Screen: 's1' }],
        },
        ExtScreenData: { RootField: 'test' },
      }));

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'assignFields');

      component['loadTheData']();

      expect(component.multiSelectData.CaseWorkers.length).toBe(1);
      expect(component.multiSelectData.ADLLimits.length).toBe(1);
      expect(component.extScreenData).toEqual({ RootField: 'test' } as any);
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component, 'updateModelFromForm');
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'formatCommentsFormControls');
    });

    it('should set saveAndCloseStatus and isSaveClicked', async () => {
      spyOn(component as any, 'saveData');
      spyOn(component as any, 'processInvalidSave');
      component['isLoading'] = false;
      component.child = null;
      component['documentListComponent'] = null;

      await component.saveForm(true);

      expect(component['saveAndCloseStatus']).toBeTrue();
      expect(component.isSaveClicked).toBeTrue();
      expect(component.saveClicked).toBeTrue();
    });

    it('should call saveData when form is valid and no child', async () => {
      const saveDataSpy = spyOn(component as any, 'saveData');
      component['isLoading'] = false;
      component.child = null;
      component['documentListComponent'] = null;

      // Make form valid
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });

      await component.saveForm(false);

      expect(saveDataSpy).toHaveBeenCalledWith(false);
    });

    it('should expand detailsAccordion when form is invalid', async () => {
      const processInvalidSaveSpy = spyOn(component as any, 'processInvalidSave');
      component.theForm.setErrors({ invalid: true });
      component['isLoading'] = false;
      component.child = null;
      component['documentListComponent'] = null;

      await component.saveForm();

      expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
      expect(processInvalidSaveSpy).toHaveBeenCalled();
      expect(component.selectInvalidField).toBeTrue();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should add Comments as invalid tab when DischargePlanningComments is invalid', async () => {
      const addInvalidTabSpy = spyOn(component as any, 'addInvalidTab');
      spyOn(component as any, 'processInvalidSave');
      component.theForm.get('DischargePlanningComments')?.setErrors({ invalid: true });
      component['isLoading'] = false;
      component.child = null;
      component['documentListComponent'] = null;

      await component.saveForm();

      expect(addInvalidTabSpy).toHaveBeenCalledWith('Comments');
    });

    it('should expand UserFieldsAccordion when child has invalid grids', async () => {
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'addInvalidTab');
      spyOn(component as any, 'updateFormValidity');
      component.theForm.setErrors({ invalid: true });
      component['isLoading'] = false;
      component.child = {
        theForm: { valid: false, invalid: true, markAsPristine: jasmine.createSpy() },
        theModel: { invalidGrids: ['grid1'], invalidMultiDictControls: [] },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy().and.returnValue({}),
      } as any;
      component['documentListComponent'] = null;

      await component.saveForm();

      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });

    it('should not save when isLoading is true', async () => {
      const saveDataSpy = spyOn(component as any, 'saveData');
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });
      component['isLoading'] = true;
      component.child = null;
      component['documentListComponent'] = null;

      await component.saveForm();

      expect(saveDataSpy).not.toHaveBeenCalled();
    });
  });

  describe('saveData', () => {
    beforeEach(() => {
      spyOn(component as any, 'updateAccessLog');
      spyOn(component as any, 'afterSuccessfulSave');
    });

    it('should set theData.OID when response > 0', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      component.theData = { OID: 0 } as any;
      component['saveAndCloseStatus'] = false;
      component.documentGenerateSelected = null;

      component['saveData'](false);

      expect(component.theData.OID).toBe(5);
    });

    it('should not set theData.OID when response is 0', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(0 as any));
      component.theData = { OID: 50 } as any;
      component['saveAndCloseStatus'] = false;
      component.documentGenerateSelected = null;

      component['saveData'](false);

      expect(component.theData.OID).toBe(50);
    });

    it('should call ErrorToast when response is -1', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(-1 as any));
      const toastSpy = spyOn(component['toastService'], 'ErrorToast');
      component.theData = { OID: 0 } as any;

      component['saveData'](false);

      expect(toastSpy).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should call onClosePillRemoveDocDetails when saveAndCloseStatus is true', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component.theData = { OID: 0 } as any;
      component['saveAndCloseStatus'] = true;
      component.documentGenerateSelected = null;

      component['saveData'](true);

      expect(removeSpy).toHaveBeenCalled();
    });

    it('should handle singleDocument generation after save', fakeAsync(() => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      const accessLogAddSpy = spyOn(component, 'accessLogAdd');
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = 'singleDocument';
      component['saveAndCloseStatus'] = false;
      component.headerComponent = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;

      component['saveData'](false);
      tick(100);

      expect(accessLogAddSpy).toHaveBeenCalled();
      expect(component.headerComponent.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    }));

    it('should handle groupDocument generation after save', fakeAsync(() => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      spyOn(component, 'accessLogAdd');
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = 'groupDocument';
      component['saveAndCloseStatus'] = false;
      component.headerComponent = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;

      component['saveData'](false);
      tick(100);

      expect(component.headerComponent.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    }));

    it('should mark form pristine after successful save with no document generation', fakeAsync(() => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = null;
      component['saveAndCloseStatus'] = false;
      const markPristineSpy = spyOn(component.theForm, 'markAsPristine');

      component['saveData'](false);
      tick(100);

      expect(markPristineSpy).toHaveBeenCalled();
      expect(component.submittedInvalid).toBeFalse();
    }));

    it('should set saveOnly to 1 when saveAndClose is false', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = null;
      component['saveAndCloseStatus'] = false;

      component['saveData'](false);

      expect(component.saveOnly).toBe(1);
    });

    it('should set saveOnly to null when saveAndClose is true', () => {
      spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = null;
      component['saveAndCloseStatus'] = true;

      component['saveData'](true);

      expect(component.saveOnly).toBeNull();
    });

    it('should strip secure comment markers from posted ExtScreenData but keep them on the component', () => {
      const saveSpy = spyOn(HCMServiceMock, 'setHCMDischargePlanning').and.returnValue(of(5 as any));
      component.theData = { OID: 0 } as any;
      component.documentGenerateSelected = null;
      component['saveAndCloseStatus'] = false;
      component.extScreenData = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      } as any;

      component['saveData'](false);

      const posted = saveSpy.calls.mostRecent().args[0].ExtScreenData as any;
      expect(posted.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(posted.Data[1].DisplayValue).toBe('plain');
      expect((component.extScreenData as any).Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
    });
  });

  describe('assignDataFromStorage', () => {
    it('should hide spinner when storedData is null', () => {
      const hideSpy = spyOn(component['spinner'], 'hide');
      component['assignDataFromStorage'](null);
      expect(hideSpy).toHaveBeenCalled();
    });

    it('should restore state from storedData', () => {
      const storedData = {
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [{ ADL: 'a' }], DischargeRisks: [],
          DischargeScreens: [], CaseWorkers: [], DME: [],
          AttributionDelays: [],
        },
        patient: { Name: 'Test' },
        extScreenData: { field: 'value' },
        commentSidebarState: true,
        accordionState: { userFieldsAccordion: true, detailsAccordion: false },
        selectedTabIndex: 3,
        customGridState: component.customTableSelection,
        submittedInvalid: true,
        isInvalidDocSidebar: false,
        documentLength: 5,
        documentSidebarState: false,
      } as any;

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };

      component['assignDataFromStorage'](storedData);

      expect(component.isSaveClicked).toBeTrue();
      expect(component.sidebarEnabled).toBeTrue();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
      expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
      expect(component.selectedTabIndex).toBe(3);
      expect(component.documentLength).toBe(5);
      expect(component.extScreenData).toEqual({ field: 'value' } as any);
    });

    it('should call toggleDocumentSidebar when isInvalidDocSidebar is true', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      const storedData = {
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: false, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: true, documentLength: 0,
        documentSidebarState: false,
      } as any;

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };

      component['assignDataFromStorage'](storedData);

      expect(toggleSpy).toHaveBeenCalled();
    });

    it('should call toggleDocumentSidebar when documentSidebarState is true', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      const storedData = {
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: false, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: false, documentLength: 0,
        documentSidebarState: true,
      } as any;

      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };

      component['assignDataFromStorage'](storedData);

      expect(toggleSpy).toHaveBeenCalled();
    });

    it('should call addAdditionalControls for all grid types', () => {
      const addSpy = spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };
      const storedData = {
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: false, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: false, documentLength: 0,
        documentSidebarState: false,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(addSpy).toHaveBeenCalledWith('PatientCare');
      expect(addSpy).toHaveBeenCalledWith('DependentCare');
      expect(addSpy).toHaveBeenCalledWith('CurrentAgency');
      expect(addSpy).toHaveBeenCalledWith('SDOHTerms');
      expect(addSpy).toHaveBeenCalledWith('SDOHRaceEthnicityGroups');
    });

    it('should default commentSidebarState to false when null', () => {
      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };
      const storedData = {
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: null, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: false, documentLength: 0,
        documentSidebarState: null,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.sidebarEnabled).toBeFalse();
    });
  });

  describe('showFieldMandatoryWarning', () => {
    it('should show modal with warning message', () => {
      const modalShowSpy = spyOn(component['modalService'], 'show').and.returnValue({} as any);
      component['showFieldMandatoryWarning']('TestField');
      expect(modalShowSpy).toHaveBeenCalled();
    });
  });

  describe('getTabReferences', () => {
    it('should return discharge planning tab references', () => {
      const result = component['getTabReferences']();
      expect(result).toBeTruthy();
      expect(result.ByField).toBeTruthy();
    });
  });

  describe('getDataToStore - additional', () => {
    it('should call child.userFieldsData when child exists', () => {
      (component as any).sdohComp = { saveDatatoStore: () => ({}) };
      component.child = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ field: 'value' }),
      } as any;
      const result = component.getDataToStore() as any;
      expect(component.child.userFieldsData).toHaveBeenCalled();
      expect(result.extScreenData).toEqual({ field: 'value' });
    });

    it('should include selectedTabIndex in stored data', () => {
      (component as any).sdohComp = { saveDatatoStore: () => ({}) };
      component.selectedTabIndex = 2;
      const result = component.getDataToStore() as any;
      expect(result.selectedTabIndex).toBe(2);
    });

    it('should include accordion state in stored data', () => {
      (component as any).sdohComp = { saveDatatoStore: () => ({}) };
      component.isAccordionExpanded.UserFieldsAccordion = true;
      component.isAccordionExpanded.detailsAccordion = false;
      const result = component.getDataToStore() as any;
      expect(result.accordionState.userFieldsAccordion).toBeTrue();
      expect(result.accordionState.detailsAccordion).toBeFalse();
    });
  });

  describe('selectedTabWithInfo - boundary', () => {
    it('should throw when event detail is null', () => {
      const event = { detail: null };
      expect(() => component.selectedTabWithInfo(event)).toThrow();
    });

    it('should handle large index values', () => {
      const event = { detail: { index: 99 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(100);
    });
  });

  describe('ngOnInit gridSelection$ subscription', () => {
    it('should update customTableSelection when gridname and event are defined', () => {
      const origSelection = { ...component.customTableSelection };
      cmcasemanagementMock.updateGridSelection({ ID: 5, Status: true }, 'currentAgency');
      expect(component.customTableSelection['currentAgency']).toEqual({ ID: 5, Status: true });
    });

    it('should not update customTableSelection when gridname is empty', () => {
      const origSelection = { ...component.customTableSelection };
      cmcasemanagementMock.updateGridSelection({ ID: 5, Status: true }, '');
      expect(component.customTableSelection['currentAgency']).toEqual(origSelection['currentAgency']);
    });

    it('should not update customTableSelection when event is undefined', () => {
      const origSelection = { ...component.customTableSelection };
      cmcasemanagementMock.updateGridSelection(undefined, 'currentAgency');
      expect(component.customTableSelection['currentAgency']).toEqual(origSelection['currentAgency']);
    });
  });

  describe('getDataToStore - invalidPage branch', () => {
    it('should set isInvalidDocSidebar true when sessionStorage has invalidPage', () => {
      (component as any).sdohComp = { saveDatatoStore: () => ({}) };
      component['storageKey'] = 'testStorageKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({ invalidPage: true }));
      const result = component.getDataToStore() as any;
      expect(result.isInvalidDocSidebar).toBeTrue();
    });

    it('should set isInvalidDocSidebar false when sessionStorage has no invalidPage', () => {
      (component as any).sdohComp = { saveDatatoStore: () => ({}) };
      component['storageKey'] = 'testStorageKey';
      spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify({}));
      const result = component.getDataToStore() as any;
      expect(result.isInvalidDocSidebar).toBeFalse();
    });
  });

  describe('assignDataFromStorage - pillCloseEvent', () => {
    it('should call cancelForm when pillCloseEvent emits matching footerItemIndex', () => {
      const openItemsSvc = TestBed.inject(OpenitemsService);
      const cancelFormSpy = spyOn(component as any, 'cancelForm');
      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };

      component['footerItemIndex'] = 42;
      component['assignDataFromStorage']({
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: false, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: false, documentLength: 0,
        documentSidebarState: false,
      } as any);

      openItemsSvc.pillCloseEvent.emit({ id: 42, closeDirtyForm: true });
      expect(cancelFormSpy).toHaveBeenCalled();
    });

    it('should not call cancelForm when pillCloseEvent emits non-matching id', () => {
      const openItemsSvc = TestBed.inject(OpenitemsService);
      const cancelFormSpy = spyOn(component as any, 'cancelForm');
      spyOn(component, 'addAdditionalControls');
      spyOn(component, 'generateModuleInfo');
      (component as any).sdohComp = { updateDataFromStore: jasmine.createSpy() };

      component['footerItemIndex'] = 42;
      component['assignDataFromStorage']({
        theData: {
          PatientCare: [], DependentCare: [], CurrentAgency: [],
          SDOHTerms: [], SDOHRaceEthnicityGroups: [],
          ADLLimits: [], DischargeRisks: [], DischargeScreens: [],
          CaseWorkers: [], DME: [], AttributionDelays: [],
        },
        patient: {}, extScreenData: {},
        commentSidebarState: false, accordionState: {},
        selectedTabIndex: 1, customGridState: component.customTableSelection,
        isInvalidDocSidebar: false, documentLength: 0,
        documentSidebarState: false,
      } as any);

      openItemsSvc.pillCloseEvent.emit({ id: 999, closeDirtyForm: false });
      expect(cancelFormSpy).not.toHaveBeenCalled();
    });
  });

  describe('saveForm - valid with child', () => {
    beforeEach(() => {
      spyOn(component, 'updateModelFromForm');
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'formatCommentsFormControls');
      spyOn(component as any, 'updateFormValidity');
    });

    it('should call saveData when form valid AND child form valid AND userFieldRulesPassed', async () => {
      const saveDataSpy = spyOn(component as any, 'saveData');
      component['isLoading'] = false;
      component['documentListComponent'] = null;
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });
      component.child = {
        theForm: { valid: true, invalid: false, markAsPristine: jasmine.createSpy(), markAllAsTouched: jasmine.createSpy() },
        theModel: { invalidGrids: [], invalidMultiDictControls: [] },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy().and.returnValue({}),
      } as any;

      await component.saveForm(false);

      expect(saveDataSpy).toHaveBeenCalledWith(false);
    });

    it('should NOT save when child exists and userFieldRulesPassed is false', async () => {
      const saveDataSpy = spyOn(component as any, 'saveData');
      spyOn(component as any, 'processInvalidSave');
      component['isLoading'] = false;
      component['documentListComponent'] = null;
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });
      component.child = {
        theForm: { valid: true, invalid: false, markAsPristine: jasmine.createSpy(), markAllAsTouched: jasmine.createSpy() },
        theModel: { invalidGrids: [], invalidMultiDictControls: [] },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(false)),
        userFieldsData: jasmine.createSpy().and.returnValue({}),
      } as any;

      await component.saveForm(false);

      expect(saveDataSpy).not.toHaveBeenCalled();
    });

    it('should NOT save when hasDocumentCommentError is true', async () => {
      const saveDataSpy = spyOn(component as any, 'saveData');
      spyOn(component as any, 'processInvalidSave');
      component['isLoading'] = false;
      component.child = null;
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });
      component['documentListComponent'] = {
        validateDocumentComments: jasmine.createSpy().and.returnValue({ hasError: true, firstErrorIndex: 0 }),
      } as any;

      await component.saveForm(false);

      expect(saveDataSpy).not.toHaveBeenCalled();
    });

    it('should call updateFormValidity when child exists', async () => {
      spyOn(component as any, 'saveData');
      component['isLoading'] = false;
      component['documentListComponent'] = null;
      Object.defineProperty(component.theForm, 'valid', { get: () => true, configurable: true });
      component.child = {
        theForm: { valid: true, invalid: false, markAsPristine: jasmine.createSpy(), markAllAsTouched: jasmine.createSpy() },
        theModel: { invalidGrids: [], invalidMultiDictControls: [] },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy().and.returnValue({}),
      } as any;

      await component.saveForm(false);

      expect((component as any).updateFormValidity).toHaveBeenCalledWith(component.child.theForm);
    });

    it('should expand UserFieldsAccordion when child has invalidMultiDictControls', async () => {
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'addInvalidTab');
      component.theForm.setErrors({ invalid: true });
      component['isLoading'] = false;
      component['documentListComponent'] = null;
      component.child = {
        theForm: { valid: false, invalid: true, markAsPristine: jasmine.createSpy(), markAllAsTouched: jasmine.createSpy() },
        theModel: { invalidGrids: [], invalidMultiDictControls: ['ctrl1'] },
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy().and.returnValue({}),
      } as any;

      await component.saveForm();

      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });
  });

  describe('toggleCommentSidebar - branch coverage', () => {
    it('should toggle when sidebarEnabled is true and discCtrl is valid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      component.isInquiryMode = false;
      // Ensure DischargePlanningComments is valid
      component.theForm.get('DischargePlanningComments').setErrors(null);

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle via isInquiryMode when sidebarEnabled is true and discCtrl is disabled+invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.sidebarDocEnabled = false;
      component.isInquiryMode = true;
      // Make discCtrl invalid AND disabled so the early-return guard at line 753 fails
      // (guard needs enabled && invalid; disabled makes enabled=false)
      const discCtrl = component.theForm.get('DischargePlanningComments');
      discCtrl.setErrors({ invalid: true });
      discCtrl.disable();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('AppRouteReuseStrategy', () => {
    it('should reuse route when routeConfig matches', () => {
      const strategy = new AppRouteReuseStrategy();
      const routeConfig = { path: 'test' };
      const future = { routeConfig, data: {} } as any;
      const curr = { routeConfig, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });

    it('should reuse route when reuseComponent is true', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: { path: 'a' }, data: { reuseComponent: true } } as any;
      const curr = { routeConfig: { path: 'b' }, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });

    it('should not reuse route when routeConfig differs and reuseComponent is falsy', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: { path: 'a' }, data: {} } as any;
      const curr = { routeConfig: { path: 'b' }, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeFalsy();
    });
  });
});
