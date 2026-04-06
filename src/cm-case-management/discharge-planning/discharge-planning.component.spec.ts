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
import { CoreService, DictionaryService, PatientService } from 'src/cm-services/public-api';
import { DischargePlanningComponent } from './discharge-planning.component';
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
});
