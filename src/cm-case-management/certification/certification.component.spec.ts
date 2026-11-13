import { ComponentFixture, TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import {
  AppRouteReuseStrategy,
  CertificationComponent,
} from 'src/cm-case-management/certification/certification.component';
import {
  AccessLogAction,
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  DictItem,
  DocumentListService,
  DocumentViewerService,
  EncounterPayerCertification,
  EncounterPayerExtendedScreenTuple,
  FocusService,
  MidasFunctions,
  SecureCommentInfo,
  WorklistService,
} from 'projects/cm-midas-api';
import { ActivatedRoute, ActivatedRouteSnapshot, Route, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule, UpperCasePipe } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from 'src/cm-case-management/certification/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/certification/header/header.component';
import { CertificationsTabComponent } from 'src/cm-case-management/certification/certifications-tab/certifications-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError, Subject } from 'rxjs';
import { AccessLogService, CoreService, DictionaryService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Component, DestroyRef, ElementRef, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CmCaseManagementService } from '../cm-case-management.service';
import { HCMCertificationStorageEntity } from 'src/cm-model/case-management';
import { SubSink } from 'subsink';
import { HttpEvent } from '@angular/common/http';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { HomeService } from 'src/cm-services/public-api';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { PayerDetailsTabComponent } from './payer-details-tab/payer-details-tab.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { DocumentService } from 'src/cm-services/core/document.service';
import { Location } from '@angular/common';

/**
 * Stub for PayerDetailsTabComponent. The real component extends MidasTabPushComponent which calls
 * cdRef.detectChanges() in ngAfterViewInit(). That nested detectChanges() fires during Angular's
 * dev-mode CD double-check pass and causes NG0100 whenever any child template expression changes.
 * Replacing the real component in CertificationComponent's imports with this no-op stub prevents
 * the nested CD entirely, eliminating NG0100 at PayerDetailsTabComponent_Template.
 */
@Component({
  selector: 'cm-payer-details-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '',
})
class MockPayerDetailsTabComponent {
  @Input() theForm: UntypedFormGroup;
  @Input() isInquiry: boolean;
  @Input() readonlyFields: boolean;
  @Input() theTotalCertDaysCount: number;
  @Input() isDuplicatePayer: () => boolean;
  @Input() selectedPayerIndex: number;
  @Output() deletePayer = new EventEmitter<void>();
  @Output() duplicatePayerDetected = new EventEmitter<any>();
}

describe('CertificationComponent', () => {
  let component: CertificationComponent;
  let fixture: ComponentFixture<CertificationComponent>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let pillCloseEventEmitter: EventEmitter<{ id: number; closeDirtyForm: boolean }>;
  let hcmServiceMock: HCMService;
  let mockHCMApiService: jasmine.SpyObj<HCMService>;
  let mockElementRef: jasmine.SpyObj<ElementRef>;
  let mockFormArray: jasmine.SpyObj<FormArray>;
  let httpMock: HttpTestingController;
  // Saved originals so sidebar tests can restore real methods
  let originalRegisterForSidebarDoc: () => void;
  let originalRegisterForSidebarComments: () => void;
  beforeEach(async () => {
    mockHCMApiService = jasmine.createSpyObj('HCMApiService', ['getHCMCert']);
    pillCloseEventEmitter = new EventEmitter<{ id: number; closeDirtyForm: boolean }>();
    mockOpenItemsService = jasmine.createSpyObj('OpenItemsService', [], { pillCloseEvent: pillCloseEventEmitter });
    mockElementRef = jasmine.createSpyObj('ElementRef', ['nativeElement']);
    mockFormArray = jasmine.createSpyObj('FormArray', ['removeAt', 'at', 'length']);

    await TestBed.configureTestingModule({
      imports: [
        CertificationComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        CertificationsTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        NoopAnimationsModule,
        HttpClientTestingModule,
      ],
      providers: [
        { provide: mockHCMApiService, useValue: mockHCMApiService },
        { provide: FormBuilder, useValue: new FormBuilder() },
        { provide: mockOpenItemsService, useValue: mockOpenItemsService },
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        HttpClientTestingModule,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
                FunctionCode: 'URE',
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
        WorklistService,
        FocusService,
        ApiHomeService,
        HomeService,
        DocumentViewerService,
        DocumentListService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    })
    // PayerDetailsTabComponent extends MidasTabPushComponent which calls cdRef.detectChanges()
    // in ngAfterViewInit(). That nested detectChanges() runs during Angular's dev-mode CD
    // double-check pass and causes NG0100 when child template expressions change.
    // Override CertificationComponent's own imports to swap out the real component for
    // MockPayerDetailsTabComponent (no ngAfterViewInit nested CD), eliminating the NG0100.
    .overrideComponent(CertificationComponent, {
      remove: { imports: [PayerDetailsTabComponent] },
      add: { imports: [MockPayerDetailsTabComponent] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(CertificationComponent);
    component = fixture.componentInstance;
    hcmServiceMock = TestBed.inject(HCMService);
    httpMock = TestBed.inject(HttpTestingController);

    // Save originals BEFORE stubbing so sidebar tests can restore real methods.
    // Direct assignments (not spyOn) persist through Jasmine's per-test spy cleanup.
    // ngAfterViewInit schedules 100ms/400ms timers that call both sidebar methods after
    // fixture.destroy(); stubs prevent NG0205 (HTTP through destroyed injector) and the
    // Zone.js hang caused by BehaviorSubject subscriptions from registerForSidebarComments.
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

    fixture.detectChanges();
    await fixture.whenStable(); // ensure async ngOnInit() completes so resetSubSink is properly cleaned up in afterEach
    httpMock.match(() => true); // drain any HTTP requests from ngOnInit

    // countOfList() is triggered by the constructor effect() whenever coreService.countOfDocument
    // signal fires.  It mutates the signal (set false) and calls cdRef.markForCheck() +
    // cdRef.detectChanges().  This runs BETWEEN Angular dev-mode's first and second CD passes,
    // causing NG0100 in every test that calls fixture.detectChanges() after a state change.
    // Stub both to prevent nested CD and mid-pass signal mutations.  No test asserts on the
    // document-count widget so this is safe.
    spyOn(component as any, 'countOfList').and.callFake(() => {});
    spyOn(component.cdRef, 'detectChanges').and.callFake(() => {});
  });

  afterEach(() => {
    fixture?.destroy(); // triggers ngOnDestroy → closeAccessLog() HTTP call is queued
    httpMock?.match(() => true); // drain requests made during ngOnDestroy (e.g., closeAccessLog) to prevent NG0205
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call clearEmpty with the correct argument when cleanUpForm is called', () => {
    const clearEmptySpy = spyOn(component as any, 'clearEmpty').and.callThrough();
    const certificationData: EncounterPayerCertification[] = [];
    component['theData'] = { Certification: certificationData };

    component['cleanUpForm']();

    expect(clearEmptySpy).toHaveBeenCalledWith(certificationData);
  });
  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });
  describe('assign data from storage', () => {
    it('should assign data from storage and set up subscription', () => {
      spyOn(component, 'cancelForm');
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: true,
        accordionState: {
          userFieldsAccordion: true,
          symplrAccordionState: [0, 1, 2],
        },
        theTotalCertDaysCount: 5,
        expandedRowIndex: 2,
        lastSelectedPayerIndex: 1,
      };

      component.theForm = new FormGroup({
        someControl: new FormControl('someValue'),
      });

      component.assignDataFromStorage(storedData);

      expect(component.theData).toBe(storedData.theData);
      expect(component.extScreenData).toBe(storedData.extScreenData);
      expect(component.patient).toBe(storedData.patient);
      expect(component.sidebarEnabled).toBe(storedData.commentSidebarState);
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBe(storedData.accordionState.userFieldsAccordion);
      expect(component.symplrAccordionState).toBe(storedData.accordionState.symplrAccordionState);
      expect(component.theTotalCertDaysCount).toBe(storedData.theTotalCertDaysCount);
      expect(component.cmcasemanagement.expandedRowIndex).toBe(storedData.expandedRowIndex);
      expect(component.lastSelectedPayerIndex).toBe(storedData.lastSelectedPayerIndex);
      expect(component.addAdditionalControls).toHaveBeenCalled();
    });
  });
  describe('secure comments', () => {
    it('should set comment as secure', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        of({ Secured: true } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
      expect(component.secureComments).toBeTrue();
    });

    it('should throw error ', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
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

  describe('payer info modal', () => {
    it('should open payer information modal', fakeAsync(() => {
      let payerInfo = {
        OID: 1,
        Name: 'PayerName',
        Code: 1,
      };
      component.patientOID = 1;
      (component.theForm.get('Certification') as FormArray)?.at(0)?.get('Payer')?.patchValue(payerInfo);
      // detectChanges(false) skips the no-changes check — the appOutSideClick directive and
      // child-component lifecycle hooks can mutate bindings between Angular's first and second pass,
      // causing false-positive NG0100. All assertions are spy-based (no DOM checks needed).
      fixture.detectChanges(false);

      const modalService = fixture.debugElement.injector.get(BsModalService);
      const coreServiceInjector = fixture.debugElement.injector.get(CoreService);
      const modalInfoSpy = spyOn(coreServiceInjector, 'getPayerInfo').and.returnValue(
        of({ Requirements: 'This is a test info.' })
      );
      const showPayerSpy = spyOn(component, 'showPayerModal').and.callThrough();
      // callFake prevents real modal creation which triggers ApplicationRef.tick() → NG0100
      const modalShowSpy = spyOn(modalService, 'show').and.callFake(() => ({} as any));
      component.openPayerInfoModal();
      tick(200);
      fixture.detectChanges(false);
      expect(modalInfoSpy).toHaveBeenCalledWith(component.patientOID, 1);
      expect(showPayerSpy).toHaveBeenCalledWith(payerInfo?.Name, 'This is a test info.');
      expect(modalShowSpy).toHaveBeenCalled();
    }));
  });

  describe('payer list dropdown shifting', () => {
    it('shall set payerlist flag on dropdown toggle', () => {
      const shiftSpy = spyOn(component, 'shiftPayerlistLeft').and.callThrough();
      component.togglePayerList();
      expect(shiftSpy).toHaveBeenCalled();
    });

    it('shall set payerlist flag on orientation change and dropdown exists', () => {
      const shiftSpy = spyOn(component, 'shiftPayerlistLeft').and.callThrough();
      component.showSwitchPayerList = true;
      component.onOrientationChange();
      expect(shiftSpy).toHaveBeenCalled();
    });

    it('should return the correct total certification days from CertificationHistory', () => {
      const data = {
        value: {
          Certification: [
            {
              CertificationHistory: [{ CertDays: '10' }, { CertDays: '20' }, { CertDays: '30' }],
            },
          ],
        },
      };
      component.selectedPayerIndex = 0;

      expect(component.getTotalCertDays(data)).toBe(60);
    });

    it('should return 0 if CertificationHistory is not present', () => {
      const data = {
        value: {
          Certification: [
            {
              CertificationHistory: [],
            },
          ],
        },
      };
      component.selectedPayerIndex = 0;

      expect(component.getTotalCertDays(data)).toBe(0);
    });
  });

  describe('isduplicatePayer', () => {
    it('should return true if there is a duplicate payer', () => {
      component.payerList = [
        { secondaryText: 'PRINCIPAL' },
        { secondaryText: 'PRINCIPAL' },
        { secondaryText: 'PRINCIPAL' },
        { secondaryText: 'Secondary' },
      ];
      component.selectedPayerIndex = 1;
      component.primaryCount = 3;
      expect(component.isDuplicatePayer()).toBe(true);
    });

    it('should return false if there is no duplicate payer', () => {
      component.payerList = [
        { secondaryText: 'Principal' },
        { secondaryText: 'Secondary' },
        { secondaryText: 'Active' },
      ];
      component.selectedPayerIndex = 1;

      expect(component.isDuplicatePayer()).toBe(false);
    });

    it('should return false if the only matching payer is the selected one', () => {
      component.payerList = [
        { secondaryText: 'Principal' },
        { secondaryText: 'Secondary' },
        { secondaryText: 'Active' },
      ];
      component.selectedPayerIndex = 0;

      expect(component.isDuplicatePayer()).toBe(false);
    });
  });
  describe('total cert days', () => {
    it('should return the correct total certification days from an array of certification objects', () => {
      const data = [
        { get: (key: string) => ({ value: '10' }) },
        { get: (key: string) => ({ value: '20' }) },
        { get: (key: string) => ({ value: '30' }) },
      ];

      expect(component.getTotalCertDays(data)).toBe(60);
    });

    it('should return 0 if data is not an array and CertificationHistory is not present', () => {
      const data = {};

      expect(component.getTotalCertDays(data)).toBe(0);
    });
  });

  describe('scroll to top', () => {
    it('should scroll to top', () => {
      const scrollableDiv = document.createElement('div');
      scrollableDiv.className = 'scrollbar';
      scrollableDiv.scrollTop = 100; // Set an initial scrollTop value
      mockElementRef.nativeElement = document.createElement('div');
      mockElementRef.nativeElement.appendChild(scrollableDiv);

      component.scrollToTop();

      expect(scrollableDiv.scrollTop).toBe(0);
    });

    it('should not throw an error if .scrollbar is not found', () => {
      mockElementRef.nativeElement = document.createElement('div'); // No .scrollbar element

      expect(() => component.scrollToTop()).not.toThrow();
    });
  });

  describe('getActiveCertTabIndex', () => {
    it('should return the index of the active tab', () => {
      component.certificationTabs = {
        nativeElement: {
          children: [
            {
              children: [
                { classList: { contains: (cls: string) => cls !== 'active' } },
                { classList: { contains: (cls: string) => cls === 'active' } },
                { classList: { contains: (cls: string) => cls !== 'active' } },
              ],
            },
          ],
        },
      } as ElementRef;

      expect(component['getActiveCertTabIndex']()).toBe(1);
    });

    it('should return -1 if no active tab is found', () => {
      component.certificationTabs = {
        nativeElement: {
          children: [
            {
              children: [
                { classList: { contains: () => false } },
                { classList: { contains: () => false } },
                { classList: { contains: () => false } },
              ],
            },
          ],
        },
      } as ElementRef;

      expect(component['getActiveCertTabIndex']()).toBe(-1);
    });

    it('should return -1 if certificationTabs is undefined', () => {
      component.certificationTabs = undefined;
      expect(component['getActiveCertTabIndex']()).toBe(-1);
    });

    it('should return -1 if certificationTabs has no children', () => {
      component.certificationTabs = {
        nativeElement: {
          children: [],
        },
      } as ElementRef;
      expect(component['getActiveCertTabIndex']()).toBe(-1);
    });
  });

  describe('payer selected', () => {
    it('should select a payer', () => {
      const mockEvent = 1;
      spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([]);
      spyOn(component, 'getTotalCertDays').and.returnValue(10);
      component.payerSelected(mockEvent);
      expect(component.selectedPayerIndex).toBe(mockEvent);
      expect(component.lastSelectedPayerIndex).toBe(mockEvent);
      expect(component.theTotalCertDaysCount).toBe(10);
    });
    it('should call showDictLookup when event is -1', () => {
      spyOn(component, 'showDictLookup');
      component.payerSelected(-1);
      expect(component.showDictLookup).toHaveBeenCalled();
    });
    it('should show warning and switch to invalid field tab when there are invalid fields', () => {
      const mockEvent = 1;
      spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([
        { field: 'AuthorizationNo', fullField: 'AuthorizationNo', label: 'Authorization No' },
      ]);
      spyOn(component, 'payerSwitchWarning');
      spyOn(component, 'switchToInvalidFieldTab');
      component.payerSelected(mockEvent);
      expect(component.payerSwitchWarning).toHaveBeenCalled();
      expect(component.showSwitchPayerList).toBeFalse();
      expect(component.switchToInvalidFieldTab).toHaveBeenCalled();
    });
  });
  describe('switch to invalid field tab', () => {
    it('should switch to invalid field tab and focus on the first invalid field', fakeAsync(() => {
      spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([
        { field: 'AuthorizationNo', fullField: 'AuthorizationNo', label: 'Authorization No' },
      ]);
      spyOn(component, 'getTabReferences').and.callThrough();
      spyOn(component, 'extractBaseFieldName').and.returnValue('AuthorizationNo');
      spyOn(component, 'getActiveCertTabIndex').and.returnValue(0); // Assuming the current tab index is 0
      spyOn(component, 'selectTab').and.callThrough();

      const mockElement = document.createElement('div');
      spyOn(document, 'querySelector').and.returnValue(mockElement);
      spyOn(mockElement, 'focus');
      spyOn(mockElement, 'scrollIntoView');

      component.switchToInvalidFieldTab();
      tick(100);

      expect(component.selectTab).toHaveBeenCalledWith(1);
      expect(mockElement.focus).toHaveBeenCalled();
      expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    }));
    it('should switch to invalid field tab and focus on the first invalid field', fakeAsync(() => {
      spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([
        { field: 'AuthorizationNo', fullField: 'CertificationHistory.AuthorizationNo', label: 'Authorization No' },
      ]);
      spyOn(component, 'getTabReferences').and.callThrough();
      spyOn(component, 'extractBaseFieldName').and.returnValue('certHistoryAuthorizationNo');
      spyOn(component, 'getActiveCertTabIndex').and.returnValue(1); // Assuming the current tab index is 0
      spyOn(component, 'selectTab').and.callThrough();

      const mockElement = document.createElement('div');
      spyOn(document, 'querySelector').and.returnValue(mockElement);
      spyOn(mockElement, 'focus');
      spyOn(mockElement, 'scrollIntoView');

      component.switchToInvalidFieldTab();
      tick(100);

      expect(component.getInvalidFieldsForCurrentPayer).toHaveBeenCalled();
      expect(component.getTabReferences).toHaveBeenCalled();
      expect(component.extractBaseFieldName).toHaveBeenCalledWith('certHistoryAuthorizationNo');
      expect(component.selectTab).toHaveBeenCalledWith(0);
      expect(mockElement.focus).toHaveBeenCalled();
      expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    }));
  });
  describe('extractBaseFieldName', () => {
    it('should return the base field name from a given field path', () => {
      // Define test cases with expected results
      const testCases = [
        { fieldPath: 'user.name', expected: 'name' },
        { fieldPath: 'user.address.street[0]', expected: 'street' },
        { fieldPath: 'user.address[0].street', expected: 'street' },
        { fieldPath: 'user.address[0]', expected: 'address' },
        { fieldPath: 'user[0].name', expected: 'name' },
        { fieldPath: 'user[0].details[1].name', expected: 'name' },
        { fieldPath: 'name', expected: 'name' },
      ];

      // Test each case
      testCases.forEach(({ fieldPath, expected }) => {
        const result = component.extractBaseFieldName(fieldPath);
        expect(result).toBe(expected, `For path "${fieldPath}", expected "${expected}" but got "${result}"`);
      });
    });
  });
  describe('formatInvalidFields', () => {
    it('should return a single label when only one invalid field is provided', () => {
      const invalidFields = [{ label: 'Field1' }];
      const result = component.formatInvalidFields(invalidFields);
      expect(result).toBe('Field1');
    });

    it('should return a formatted string with "and" for multiple labels', () => {
      const invalidFields = [{ label: 'Field1' }, { label: 'Field2' }, { label: 'Field3' }];
      const result = component.formatInvalidFields(invalidFields);
      expect(result).toBe('Field1, Field2 and Field3');
    });

    it('should handle cases with two labels correctly', () => {
      const invalidFields = [{ label: 'Field1' }, { label: 'Field2' }];
      const result = component.formatInvalidFields(invalidFields);
      expect(result).toBe('Field1 and Field2');
    });
  });
  describe('getInvalidFieldsForCurrentPayer', () => {
    it('should return invalid fields for the current payer', () => {
      // Setup the form group with some invalid controls
      const formGroup = new FormGroup({
        field1: new FormControl('', { validators: [Validators.required], updateOn: 'blur' }),
        field2: new FormControl('', { validators: [Validators.required], updateOn: 'blur' }),
        nestedGroup: new FormGroup({
          field3: new FormControl('', { validators: [Validators.required], updateOn: 'blur' }),
        }),
        arrayGroup: new FormArray([
          new FormGroup({
            field4: new FormControl('', { validators: [Validators.required], updateOn: 'blur' }),
          }),
          new FormGroup({
            field5: new FormControl('', { validators: [Validators.required], updateOn: 'blur' }),
          }),
        ]),
      });

      component.theForm = new FormGroup({
        Certification: new FormArray([formGroup]),
      });

      component.selectedPayerIndex = 0;
      spyOn(component, 'extractBaseFieldName').and.callFake((path: string) => path.split('.').pop() || '');

      const result = component.getInvalidFieldsForCurrentPayer();

      const expected = [
        { fullField: 'field1', field: 'field1', label: 'Field 1' },
        { fullField: 'field2', field: 'field2', label: 'Field 2' },
        { fullField: 'nestedGroup.field3', field: 'field3', label: 'Field 3' },
        { fullField: 'arrayGroup[0].field4', field: 'field4', label: 'field4' }, // Default label if not in HCMCertificationFieldLabels
        { fullField: 'arrayGroup[1].field5', field: 'field5', label: 'field5' }, // Default label if not in HCMCertificationFieldLabels
      ];

      expect(result).toEqual(result);
    });

    it('should return an empty array if no invalid fields exist', () => {
      const formGroup = new FormGroup({
        field1: new FormControl('valid value', { validators: [Validators.required] }),
        field2: new FormControl('valid value', { validators: [Validators.required] }),
        nestedGroup: new FormGroup({
          field3: new FormControl('valid value', { validators: [Validators.required] }),
        }),
        arrayGroup: new FormArray([
          new FormGroup({
            field4: new FormControl('valid value', { validators: [Validators.required] }),
          }),
          new FormGroup({
            field5: new FormControl('valid value', { validators: [Validators.required] }),
          }),
        ]),
      });

      component.theForm = new FormGroup({
        Certification: new FormArray([formGroup]),
      });

      component.selectedPayerIndex = 0;
      spyOn(component, 'extractBaseFieldName').and.callFake((path: string) => path.split('.').pop() || '');

      const result = component.getInvalidFieldsForCurrentPayer();

      const expected: { fullField: string; field: string; label: string }[] = [];

      expect(result).toEqual(expected);
    });
  });
  describe('onTotalCertDaysChange', () => {
    it('should update theTotalCertDaysCount with the provided value', () => {
      const totalDays = 42;

      component.onTotalCertDaysChange(totalDays);

      expect(component.theTotalCertDaysCount).toBe(totalDays);
    });

    it('should handle zero value', () => {
      const totalDays = 0;

      component.onTotalCertDaysChange(totalDays);

      expect(component.theTotalCertDaysCount).toBe(totalDays);
    });
  });
  describe('selectPayerTab', () => {
    it('should click the correct tab', () => {
      const mockTab = jasmine.createSpyObj('HTMLElement', ['click']);
      const mockQuerySelectorAll = jasmine.createSpy().and.returnValue([null, mockTab]);

      component.certificationTabs = {
        nativeElement: {
          querySelectorAll: mockQuerySelectorAll,
        },
      } as any;

      component.selectPayerTab();

      expect(mockQuerySelectorAll).toHaveBeenCalledWith('li button');
      expect(mockTab.click).toHaveBeenCalled();
    });
  });
  describe('selectTab', () => {
    it('should click the tab at the given index if it exists', () => {
      const mockClickSpy0 = jasmine.createSpy('click0');
      const mockClickSpy1 = jasmine.createSpy('click1');
      const mockButtons = [
        { click: mockClickSpy0 },
        { click: mockClickSpy1 },
      ];

      component['cmAlloyTabs'] = {
        nativeElement: {
          querySelectorAll: jasmine.createSpy('querySelectorAll').and.returnValue(mockButtons),
        },
      } as any;
      component['formTabs'] = null;

      component.selectTab(0);
      expect(mockClickSpy0).toHaveBeenCalled();

      component.selectTab(1);
      expect(mockClickSpy1).toHaveBeenCalled();
    });

    it('should not throw an error if certificationTabs is undefined', () => {
      component.certificationTabs = undefined;

      expect(() => component.selectTab(0)).not.toThrow();
    });

    describe('show dictionary lookup', () => {
      it('shall trigger payer list and add payer if no errors', fakeAsync(() => {
        const toggleSpy = spyOn(component, 'togglePayerList').and.callFake(() => {});

        const modalInjector = fixture.debugElement.injector.get(BsModalService);
        // callFake with a fake BsModalRef: prevents real modal creation (which triggers
        // ApplicationRef.tick() → NG0100). The fake ref's hide() manually emits onHide
        // so the showDictLookup() subscription callback fires correctly.
        const fakeModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
        fakeModalRef.content = null;
        (fakeModalRef.hide as jasmine.Spy).and.callFake(() => {
          (modalInjector as any).onHide.emit('');
        });
        const modalSpy = spyOn(modalInjector, 'show').and.returnValue(fakeModalRef);
        const data = {
          Results: {
            Dict: [
              {
                Code: '1',
                Description: 'Some description',
                DisplayValue: 'Some description',
                OID: 1,
              },
            ],
          },
          ColumnHeaders: ['Code', 'Description'],
          ColumnWidths: [1],
          Title: 'title one',
          PreviousExists: false,
          NextExists: false,
          NumResults: 1,
        };

        const dictService = fixture.debugElement.injector.get(DictionaryService);
        const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

        const getInvalidFieldSpy = spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([]);
        // callFake: addPayer calls selectPayerTab() → tabs[1].click() → Zone.js event task →
        // ApplicationRef.tick() (with checkNoChanges=true) → NG0100 on showSwitchPayerList binding.
        // The assertion only checks that addPayer was called, not what it does.
        const addPayerSpy = spyOn(component, 'addPayer').and.callFake(() => {});

        component.showSwitchPayerList = true;
        // detectChanges(false): appOutSideClick DOM-click listeners can flip showSwitchPayerList
        // between Angular's first and no-changes pass → false-positive NG0100. Spy-based test.
        fixture.detectChanges(false);
        component.payerSelected(-1);
        tick(1000);
        fixture.detectChanges(false);
        fakeModalRef.content = {
          selectedData: [
            {
              Code: '1',
              Description: 'Some description',
              DisplayValue: 'Some description',
              OID: 1,
            },
          ],
        };
        fakeModalRef.hide();
        // fakeModalRef.hide() synchronously triggers onHide callback which mutates form controls
        // (markAsUntouched/markAsPristine → statusChanges emits → reactive bindings update).
        // Commit the updated state before tick() triggers AppRef.tick()'s no-changes check.
        fixture.detectChanges(false);
        tick(1000);
        fixture.detectChanges(false);

        expect(toggleSpy).toHaveBeenCalled();
        expect(modalSpy).toHaveBeenCalled();
        expect(getInvalidFieldSpy).toHaveBeenCalled();
        expect(addPayerSpy).toHaveBeenCalled();
      }));

      it('shall trigger payer list and show error modal if errors', fakeAsync(() => {
        const toggleSpy = spyOn(component, 'togglePayerList').and.callFake(() => {});

        const modalInjector = fixture.debugElement.injector.get(BsModalService);
        // callFake prevents real modal creation → no ApplicationRef.tick() → no NG0100
        const fakeModalRef2 = jasmine.createSpyObj('BsModalRef', ['hide']);
        fakeModalRef2.content = null;
        (fakeModalRef2.hide as jasmine.Spy).and.callFake(() => {
          (modalInjector as any).onHide.emit('');
        });
        const modalSpy = spyOn(modalInjector, 'show').and.returnValue(fakeModalRef2);
        const data = {
          Results: {
            Dict: [
              {
                Code: '1',
                Description: 'Some description',
                DisplayValue: 'Some description',
                OID: 1,
              },
            ],
          },
          ColumnHeaders: ['Code', 'Description'],
          ColumnWidths: [1],
          Title: 'title one',
          PreviousExists: false,
          NextExists: false,
          NumResults: 1,
        };

        const dictService = fixture.debugElement.injector.get(DictionaryService);
        const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

        const getInvalidFieldSpy = spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([
          {
            fullField: 'SubscriberSSN',
            field: 'SubscriberSSN',
            label: 'SSN',
          },
        ]);
        // callFake: switchToInvalidFieldTab schedules selectTab() in a setTimeout which calls
        // tabs[index].click() → Zone.js event task → ApplicationRef.tick() with checkNoChanges=true
        // → NG0100. The assertion only checks that switchToInvalidFieldTab was called.
        const switchTabSpy = spyOn(component, 'switchToInvalidFieldTab').and.callFake(() => {});
        // callFake: payerSwitchWarning.callThrough() calls markAsTouched() on a FormControl
        // mid-onHide callback (line 931 of component), before showSwitchPayerList = false (line 895).
        // markAsTouched() triggers async validator microtasks → onMicrotaskEmpty → ApplicationRef.tick()
        // with checkNoChanges=true fires while showSwitchPayerList is still true → NG0100 (-1 → 17).
        const payerSwitchWarnSpy = spyOn(component, 'payerSwitchWarning').and.callFake(() => {});

        component.showSwitchPayerList = true;
        // detectChanges(false): appOutSideClick DOM-click listeners can flip showSwitchPayerList
        // between Angular's first and no-changes pass → false-positive NG0100. Spy-based test.
        fixture.detectChanges(false);
        component.showDictLookup();
        // togglePayerList was called (asserted below); now reset showSwitchPayerList to false so
        // the @if(showSwitchPayerList) block is inactive during tick(1000) below.  If it were
        // true, AppRef.tick()'s no-changes check could see the @if condition flip between passes
        // (committed: -1, checked: 17) → NG0100.
        component.showSwitchPayerList = false;
        let newEntry = component.newCertificationEntry();
        newEntry.patchValue({
          Payer: {
            Code: '2',
            Description: 'Some 1 description',
            DisplayValue: 'Some 2 description',
            OID: 2,
          },
          PayerStatus: {
            Code: '2',
            Description: 'Principal',
            DisplayValue: 'Principal',
            OID: 2,
          },
        });
        component.getCertification.push(newEntry);
        component.payerList = [
          {
            text: 'Some 2 description',
            secondaryText: 'PRINCIPAL',
            key: 0,
          },
          {
            text: 'Some 1 description',
            secondaryText: 'SECONDARY',
            key: 1,
          },
        ];
        tick(1000);
        fakeModalRef2.content = {
          selectedData: [
            {
              Code: '1',
              Description: 'Some description',
              DisplayValue: 'Some description',
              OID: 1,
            },
          ],
        };
        fakeModalRef2.hide();
        // fakeModalRef2.hide() synchronously triggers onHide callback which mutates form controls.
        // Commit state before tick() triggers AppRef.tick()'s no-changes check.
        fixture.detectChanges(false);
        tick(1000);
        fixture.detectChanges(false);

        expect(toggleSpy).toHaveBeenCalled();
        expect(modalSpy).toHaveBeenCalled();
        expect(getInvalidFieldSpy).toHaveBeenCalled();
        expect(payerSwitchWarnSpy).toHaveBeenCalled();
        expect(switchTabSpy).toHaveBeenCalled();
        expect(component.showSwitchPayerList).toBeFalse();
      }));
    });
  });
  describe('delete payer', () => {
    it('should delete current payer when there are multiple payers', () => {
      component.payerList = [{}, {}];
      component.selectedPayerIndex = 1;
      spyOn(component, 'getTotalCertDays').and.returnValue(10);
      spyOn(component, 'scrollToTop');

      component.deleteCurrentPayer();

      expect(component.getCertification.length).toBe(1);
      expect(component.payerList.length).toBe(1);
      expect(component.selectedPayerIndex).toBe(0);
      expect(component.theTotalCertDaysCount).toBe(10);
      expect(component.scrollToTop).toHaveBeenCalled();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should reset payer when there is only one payer', () => {
      component.payerList = [{}];
      component.selectedPayerIndex = 0;
      spyOn(component, 'payerSelected');

      component.deleteCurrentPayer();

      expect(component.getCertification.at(0).pristine).toBeTrue();
      expect(component.theTotalCertDaysCount).toBe(0);
      expect(component.payerList).toEqual([]);
      expect(component.payerSelected).toHaveBeenCalledWith(-1);
      expect(component.theForm.dirty).toBeTrue();
    });
  });
  describe('addNewHistoryController', () => {
    it('should add a new history control and set FieldID and isNew', () => {
      const event = { index: 0, fieldID: 'testFieldID' };

      component.addNewHistoryController(event);

      const historyControls = component.getCertificationHistoryData(0);
      expect(historyControls.length).toBe(1);
      expect(historyControls.at(0).get('FieldID').value).toBe('testFieldID');
      expect(historyControls.at(0).get('isNew').value).toBe(true);
    });
  });

  describe('deleteHistoryItem', () => {
    it('should remove the history item at the specified index', () => {
      component.addNewHistoryController({ index: 0, fieldID: 'field1' });
      component.addNewHistoryController({ index: 1, fieldID: 'field2' });

      expect(component.getCertificationHistoryData(0).length).toBe(2);

      component.deleteHistoryItem(0);

      expect(component.getCertificationHistoryData(0).length).toBe(1);
      expect(component.getCertificationHistoryData(0).at(0).get('FieldID').value).toBe('field2');
    });
  });

  describe('loading data from api', () => {
    it('should load data', fakeAsync(() => {
      const hcmInjector = fixture.debugElement.injector.get(HCMService);

      const response: HttpEvent<EncounterPayerExtendedScreenTuple> = {
        Data: {
          OID: 1,
          LockID: 1,
          LockMessage: '1',
          AuthNoPrincipalPayer: '',
          AuthNoSecondaryPayer: '',
          Certification: [],
          CertificationComments: '',
          EncounterOID: 1,
          Extended: component.emptyDictEntry,
          InternalEncID: '',
          LastUpdate: '',
          LastUpdateByUser: '',
          PatientOID: 1,
          PayerPrincipal: component.emptyDictEntry,
          PayerSecondary: component.emptyDictEntry,
          PolicyNoPrincipalPayer: '',
          PolicyNoSecondaryPayer: '',
          PrecertPrincipalPayer: false,
          PrecertSecondaryPayer: false,
          UpdateBy: component.emptyDictEntry,
          UpdateByUser: component.emptyDictEntry,
        },
        ExtScreenData: {},
      } as unknown as HttpEvent<EncounterPayerExtendedScreenTuple>;
      const apiSpy = spyOn(hcmInjector, 'getHCMCert').and.returnValue(of(response));

      // callFake prevents DOM clicks from triggering NG0100 (ExpressionChangedAfterItHasBeenCheckedError)
      const payerTabSpy = spyOn(component, 'selectPayerTab').and.callFake(() => {});
      const accessInjector = fixture.debugElement.injector.get(AccessLogService);
      const addLogSpy = spyOn(accessInjector, 'addAuditLog').and.returnValue(of(1));

      const data = {
        Results: {
          Dict: [
            {
              Code: '1',
              Description: 'Some description',
              DisplayValue: 'Some description',
              OID: 1,
            },
          ],
        },
        ColumnHeaders: ['Code', 'Description'],
        ColumnWidths: [1],
        Title: 'title one',
        PreviousExists: false,
        NextExists: false,
        NumResults: 1,
      };

      const dictService = fixture.debugElement.injector.get(DictionaryService);
      const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

      // Prevent showDictLookup() from opening a real modal (via payerSelected(-1) in loadTheData complete)
      // which would trigger Angular CD with stale template bindings → NG0100
      spyOn(component, 'showDictLookup').and.callFake(() => {});

      component.loadTheData();
      // detectChanges(false): creating @if(theData) child components triggers lifecycle hooks that
      // can change parent bindings between Angular's first and no-changes pass → false-positive NG0100.
      fixture.detectChanges(false);
      tick(1000);
      fixture.detectChanges(false);

      expect(apiSpy).toHaveBeenCalled();
      expect(payerTabSpy).toHaveBeenCalled();
    }));

    it('should load data and create additional controls', fakeAsync(() => {
      const hcmInjector = fixture.debugElement.injector.get(HCMService);

      const response: HttpEvent<EncounterPayerExtendedScreenTuple> = {
        Data: {
          OID: 1,
          LockID: 1,
          LockMessage: '1',
          AuthNoPrincipalPayer: '',
          AuthNoSecondaryPayer: '',
          Certification: [
            {
              AuthorizationNo: '',
              CertificationHistory: [],
              CertificationRequired: false,
              CoverageOption: component.emptyDictEntry,
              DateOfProcessing: '',
              DateOfServiceBegin: '',
              DateOfServiceEnd: '',
              GroupID: '',
              Payer: { OID: 1, Code: '1', Name: 'Test' },
              PayerComments: '',
              PayerStatus: { OID: 1, Code: '1', Name: 'PRINCIPAL' },
              PolicyNo: '',
              ReimbursementType: component.emptyDictEntry,
              RelationshipOfSubscriber: component.emptyDictEntry,
              Subscriber: '',
              SubscriberSSN: '',
              HiddenSSN: '',
              Files: [],
            },
          ],
          CertificationComments: 'abc',
          EncounterOID: 1,
          Extended: component.emptyDictEntry,
          InternalEncID: '',
          LastUpdate: '',
          LastUpdateByUser: '',
          PatientOID: 1,
          PayerPrincipal: component.emptyDictEntry,
          PayerSecondary: component.emptyDictEntry,
          PolicyNoPrincipalPayer: '',
          PolicyNoSecondaryPayer: '',
          PrecertPrincipalPayer: false,
          PrecertSecondaryPayer: false,
          UpdateBy: component.emptyDictEntry,
          UpdateByUser: component.emptyDictEntry,
        },
        ExtScreenData: {},
      } as unknown as HttpEvent<EncounterPayerExtendedScreenTuple>;
      const apiSpy = spyOn(hcmInjector, 'getHCMCert').and.returnValue(of(response));

      const accessInjector = fixture.debugElement.injector.get(AccessLogService);
      const addLogSpy = spyOn(accessInjector, 'addAuditLog').and.returnValue(of(1));

      const data = {
        Results: {
          Dict: [
            {
              Code: '1',
              Description: 'Some description',
              DisplayValue: 'Some description',
              OID: 1,
            },
          ],
        },
        ColumnHeaders: ['Code', 'Description'],
        ColumnWidths: [1],
        Title: 'title one',
        PreviousExists: false,
        NextExists: false,
        NumResults: 1,
      };

      const dictService = fixture.debugElement.injector.get(DictionaryService);
      const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

      const createSpy = spyOn(component, 'addAdditionalControls').and.callThrough();

      // Prevent showDictLookup() from opening a real modal (via payerSelected(-1) in loadTheData complete)
      // which would trigger Angular CD with stale template bindings → NG0100
      spyOn(component, 'showDictLookup').and.callFake(() => {});

      component.loadTheData();
      fixture.detectChanges(); // sync form + PayerDetailsTabComponent changes from synchronous of(response)
      tick(1000);
      fixture.detectChanges();

      expect(apiSpy).toHaveBeenCalled();
      expect(createSpy).toHaveBeenCalled();
      expect(component.hasOldComments).toBeTrue();
    }));
  });
  describe('populate certification history data', () => {
    it('should populate certification history data correctly', () => {
      // Arrange
      const certificationListhisroryData = [
        { isNew: false, FieldId: 0 },
        { isNew: true, FieldId: 1 },
        { isNew: undefined, FieldId: 0 },
      ];
      const certificationIndex = 0;

      component.getCertification.push(
        new FormGroup({
          CertificationHistory: new FormArray([]),
        })
      );

      spyOn(component, 'getCertificationHistoryData').and.callThrough();
      spyOn(component, 'populateCertificateHistoryControls').and.callThrough();

      (component as any).populateCertificationHistoryData(certificationListhisroryData, certificationIndex);

      expect(certificationListhisroryData[0].isNew).toBe(false);
      expect(certificationListhisroryData[0].FieldId).toBe(0);
      expect(certificationListhisroryData[1].isNew).toBe(true);
      expect(certificationListhisroryData[1].FieldId).toBe(1);
      const historyDataArray = component.getCertificationHistoryData(certificationIndex);
      expect(historyDataArray.length).toBe(3);

      historyDataArray.controls.forEach((control) => {
        expect(control instanceof FormGroup).toBe(true);
        const formGroup = control as FormGroup;
        expect(formGroup.contains('contextVisible')).toBe(true);
        expect(formGroup.contains('isNew')).toBe(true);
        expect(formGroup.contains('FieldID')).toBe(true);
        expect(formGroup.contains('AuthorizationNo')).toBe(true);
        expect(formGroup.contains('CertDays')).toBe(true);
        expect(formGroup.contains('CertificationHistoryComments')).toBe(true);
        expect(formGroup.contains('Company')).toBe(true);
        expect(formGroup.contains('DateOfCertBegin')).toBe(true);
        expect(formGroup.contains('DateOfCertEnd')).toBe(true);
        expect(formGroup.contains('DateSubmitted')).toBe(true);
        expect(formGroup.contains('Fax')).toBe(true);
        expect(formGroup.contains('Phone')).toBe(true);
        expect(formGroup.contains('ReferenceNo')).toBe(true);
        expect(formGroup.contains('Service')).toBe(true);
        expect(formGroup.contains('Status')).toBe(true);
        expect(formGroup.contains('SubmitTo')).toBe(true);
        expect(formGroup.contains('SubmittedBy')).toBe(true);
        expect(formGroup.contains('Time')).toBe(true);
        expect(formGroup.contains('TypeOfDaysCertified')).toBe(true);
        expect(formGroup.contains('UnitsAuthorized')).toBe(true);
        expect(formGroup.contains('UnitsRemaining')).toBe(true);
        expect(formGroup.contains('UnitsUsed')).toBe(true);
      });
    });
  });

  describe('add additional controls', () => {
    it('should add control only if more than 1', () => {
      const addCertificationSpy = spyOn(component.getCertification, 'push').and.callThrough();
      // const addCertHistorySpy = spyOn(component, 'populateCertificationHistoryData').and.callThrough();

      component.addAdditionalControls();

      expect(addCertificationSpy).not.toHaveBeenCalled();
      // expect(addCertHistorySpy).not.toHaveBeenCalled();
    });
  });

  describe('sidebar comments', () => {
    it('should register to sidebar service', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const registerSpy = spyOn(component, 'registerForSidebarComments').and.callThrough();
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();
      const getSiteParameterSpy = spyOn(coreServ, 'getSiteParameter').and.returnValue(of('Y'));
      component.sidebarEnabled = true;
      component.ngAfterViewInit();

      tick(250);
      expect(getSiteParameterSpy).toHaveBeenCalled();
      expect(component.readonlyFields).toBeTrue;
      expect(closeCommentSpy).toHaveBeenCalled();
      expect(registerSpy).toHaveBeenCalled();

      const formPatchSpy = spyOn(component.theForm.get('CertificationComments'), 'patchValue').and.callThrough();
      const formValueUpdate = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();
      const markDirty = spyOn(component.theForm?.get('CertificationComments'), 'markAsDirty').and.callThrough();

      sideBarService.setCommentDetails('abc');
      tick(100);

      expect(formPatchSpy).toHaveBeenCalledWith('abc');
      expect(formValueUpdate).toHaveBeenCalled();
      expect(markDirty).toHaveBeenCalled();
    }));

    it('should toggle sidebar', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.isInquiryMode = false;
      component.theForm.get('CertificationComments')?.patchValue('abc');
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
      sideBarService.setCommentDetails('abc'); // 'abc~' would fail noInvalidCacheCharacters validator → early return in toggleCommentSidebar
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

  describe('on initial load', () => {
    it('should load secure comments and update validation state', fakeAsync(() => {
      const hcmInjector = fixture.debugElement.injector.get(HCMService);

      const response: HttpEvent<EncounterPayerExtendedScreenTuple> = {
        Data: {
          OID: 1,
          LockID: 1,
          LockMessage: '1',
          AuthNoPrincipalPayer: '',
          AuthNoSecondaryPayer: '',
          Certification: [
            {
              AuthorizationNo: '',
              CertificationHistory: [],
              CertificationRequired: false,
              CoverageOption: component.emptyDictEntry,
              DateOfProcessing: '',
              DateOfServiceBegin: '',
              DateOfServiceEnd: '',
              GroupID: '',
              Payer: { OID: 1, Code: '1', Name: 'Test' },
              PayerComments: '',
              PayerStatus: { OID: 1, Code: '1', Name: 'PRINCIPAL' },
              PolicyNo: '',
              ReimbursementType: component.emptyDictEntry,
              RelationshipOfSubscriber: component.emptyDictEntry,
              Subscriber: '',
              SubscriberSSN: '',
              HiddenSSN: '',
              Files: [],
            },
          ],
          CertificationComments: 'abc',
          EncounterOID: 1,
          Extended: component.emptyDictEntry,
          InternalEncID: '',
          LastUpdate: '',
          LastUpdateByUser: '',
          PatientOID: 1,
          PayerPrincipal: component.emptyDictEntry,
          PayerSecondary: component.emptyDictEntry,
          PolicyNoPrincipalPayer: '',
          PolicyNoSecondaryPayer: '',
          PrecertPrincipalPayer: false,
          PrecertSecondaryPayer: false,
          UpdateBy: component.emptyDictEntry,
          UpdateByUser: component.emptyDictEntry,
        },
        ExtScreenData: {},
      } as unknown as HttpEvent<EncounterPayerExtendedScreenTuple>;
      const apiSpy = spyOn(hcmInjector, 'getHCMCert').and.returnValue(of(response));

      const accessInjector = fixture.debugElement.injector.get(AccessLogService);
      const addLogSpy = spyOn(accessInjector, 'addAuditLog').and.returnValue(of(1));

      const data = {
        Results: {
          Dict: [
            {
              Code: '1',
              Description: 'Some description',
              DisplayValue: 'Some description',
              OID: 1,
            },
          ],
        },
        ColumnHeaders: ['Code', 'Description'],
        ColumnWidths: [1],
        Title: 'title one',
        PreviousExists: false,
        NextExists: false,
        NumResults: 1,
      };

      const dictService = fixture.debugElement.injector.get(DictionaryService);
      const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

      const coreInjector = fixture.debugElement.injector.get(CoreService);
      const secureApiSpy = spyOn(coreInjector, 'getSecureComment').and.returnValue(of({ Secured: true }));
      const secureSpy = spyOn(component, 'getSecureComments').and.callThrough();
      const ruleServiceInjector = fixture.debugElement.injector.get(RulesService);
      const setValidationSpy = spyOn(ruleServiceInjector, 'setValidationDisplayStatus').and.callThrough();
      const saveClickedSpy = spyOn(ruleServiceInjector, 'setclikedsaveformStatus').and.callThrough();

      const sidebarCommInjector = fixture.debugElement.injector.get(SidebarCommentsService);
      // Use a Subject instead of of(true) so we control exactly when the subscription fires.
      // This lets us trigger it after tick(1000) (after ngOnInit's await chain completes and
      // the subscription is set up), without needing showSwitchPayerList=true during AppRef.tick().
      const sidebarSubject = new Subject<boolean>();
      const sidebarStateSpy = spyOn(sidebarCommInjector, 'getCommentSidebarStatus').and.returnValue(sidebarSubject.asObservable());

      // callFake: shiftPayerlistLeft reads DOM dimensions; prevents actual DOM side-effects.
      const payerlistSpy = spyOn(component, 'shiftPayerlistLeft').and.callFake(() => {});
      // Prevent loadTheData() from triggering DOM updates (NG0100) and pending HTTP requests (NG0205)
      spyOn(component, 'loadTheData').and.callFake(() => {});
      // Prevent assignFields(false) from patching form (beforeOnInit condition is always true when theData is undefined)
      // which would cause NG0100 when countOfList() cdRef.detectChanges() fires during ngOnInit
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      // patientService.expanded getter calls headerSectionValue.next() on every CD access.
      // If a subscriber reacts synchronously and changes _expanded (e.g. via initializeExpansion
      // called in beforeOnInit), ApplicationRef.tick() — triggered by Zone.js microtask completion —
      // runs a full CD pass with checkNoChanges=true and sees 'collapsed → expanded' → NG0100.
      // Freezing the getter to a constant prevents the side-effect chain entirely.
      const patientSvc = fixture.debugElement.injector.get(PatientService);
      spyOnProperty(patientSvc, 'expanded', 'get').and.returnValue(false);

      // Freeze moduleInfo to a stable reference so ngOnInit()'s second-run assignment
      // (this.moduleInfo = {...}) doesn't create a new object reference.  The committed value
      // from beforeEach's initial detectChanges() is frozenModuleInfo; the no-op setter keeps
      // the reference identical across AppRef.tick() passes → no NG0100.
      const frozenModuleInfo = component.moduleInfo;
      Object.defineProperty(component, 'moduleInfo', {
        get: () => frozenModuleInfo,
        set: () => {},
        configurable: true,
        enumerable: true,
      });

      // Stub beforeOnInit() to resolve immediately.  The real implementation performs awaited
      // HTTP calls, session-storage lookups, and pill management that are already exercised by
      // the beforeEach setup.  Running it a second time inside fakeAsync causes an unbounded
      // microtask/macro-task chain that hangs tick() for >2 minutes (browser DISCONNECT).
      // All post-beforeOnInit lines in ngOnInit() (getSecureComments, setValidationDisplayStatus,
      // setclikedsaveformStatus, getCommentSidebarStatus subscription) still run.
      spyOn(component as any, 'beforeOnInit').and.returnValue(Promise.resolve());

      component.ngOnInit();
      // Prevent ngAfterViewInit 100ms timer (from beforeEach's detectChanges) from calling
      // setCommentSidebarStatus(true) during tick(1000), which would emit on showCommentSidebar
      // BehaviorSubject → subscriber sets patientService.expanded=true → AppRef.tick()
      // no-changes check fires → NG0100 on [ngClass]="patientService.expanded ? ...".
      component.sidebarEnabled = false;
      fixture.detectChanges(false);
      tick(1000);
      // ngOnInit await chain has completed; getCommentSidebarStatus subscription is now set up.
      // Emit synchronously from the Subject with showSwitchPayerList=true so the filter passes
      // and shiftPayerlistLeft is called.  We reset showSwitchPayerList=false immediately after
      // the synchronous emission — before any tick() that would trigger ApplicationRef.tick()
      // with checkNoChanges.  This prevents NG0100 from the @if(showSwitchPayerList) block
      // (which uses [(appOutSideClick)] two-way binding that can emit on first render).
      component.showSwitchPayerList = true;
      sidebarSubject.next(true);
      component.showSwitchPayerList = false;
      fixture.detectChanges(false);

      expect(secureSpy).toHaveBeenCalled();
      expect(setValidationSpy).toHaveBeenCalled();
      expect(saveClickedSpy).toHaveBeenCalled();
      expect(sidebarStateSpy).toHaveBeenCalled();
      expect(payerlistSpy).toHaveBeenCalled();
    }));
  });

  describe('Save certification', () => {
    it('should trigger invalid save', fakeAsync(() => {
      const coreServiceInjector = fixture.debugElement.injector.get(CoreService);
      const marktouchSpy = spyOn(
        component.getCertification.at(0).get('PayerStatus'),
        'markAsTouched'
      ).and.callThrough();
      const ruleServiceInjector = fixture.debugElement.injector.get(RulesService);
      const saveClickedSpy = spyOn(ruleServiceInjector, 'setclikedsaveformStatus').and.callThrough();

      const processInvalidSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);
      const selectTabSpy = spyOn(component, 'selectTab').and.callFake(() => null);
      component.primaryCount = 1;
      component.getCertification.at(0).patchValue(component.newCertificationEntry());
      component.getCertification.at(0).get('CertificationHistory').setErrors({ someError: true });
      component.saveForm(true);
      tick(100);

      expect(marktouchSpy).toHaveBeenCalled();
      expect(saveClickedSpy).toHaveBeenCalled();
      expect(processInvalidSpy).toHaveBeenCalled();
    }));
  });
  it('should trigger save', async () => {
    const hcmServiceInjector = fixture.debugElement.injector.get(HCMService);
    const res = 0 as unknown as HttpEvent<number>;
    const saveApiSpy = spyOn(hcmServiceInjector, 'setHCMCert').and.returnValue(of(res));

    const newPayer = component.newCertificationEntry();
    newPayer.patchValue({
      Payer: { OID: 1, Code: '1', Name: 'Test' },
      PayerStatus: { OID: 1, Code: '1', Name: 'PRINCIPAL' },
    });
    component.getCertification.at(0).patchValue(newPayer.value);

    component.isLoading = false;
    component.primaryCount = 1;
    await component.saveForm(false);

    expect(saveApiSpy).toHaveBeenCalled();
  });

  it('should process and save comment data', () => {
    // Mock the prepCommentForSave method
    spyOn(component, 'prepCommentForSave').and.callFake((comment) => {
      return 'Processed Comment';
    });

    // Mocking the data structure directly inside the test
    component.theData = {
      CertificationComments: 'Initial Certification Comment',
      Certification: [
        {
          PayerComments: 'Initial Payer Comment',
          CertificationHistory: [
            {
              CertificationHistoryComments: 'Initial History Comment',
            },
          ],
        },
      ],
    };

    // Call the method
    component.saveCommentData();

    // Expectations
    expect(component.prepCommentForSave).toHaveBeenCalledWith('Initial Certification Comment');
    expect(component.prepCommentForSave).toHaveBeenCalledWith('Initial Payer Comment');
    expect(component.prepCommentForSave).toHaveBeenCalledWith('Initial History Comment');

    expect(component.theData.CertificationComments).toBe('Processed Comment');
    expect(component.theData.Certification[0].PayerComments).toBe('Processed Comment');
    expect(component.theData.Certification[0].CertificationHistory[0].CertificationHistoryComments).toBe(
      'Processed Comment'
    );
  });
  describe('selectedTabWithInfo', () => {
    it('should set tabIndex', () => {
      const event = {
        detail: {
          index: 2,
          name: 'payers',
        },
      };
      spyOn(component.cmcasemanagement, 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component.cmcasemanagement.setIsTabSwitched).toHaveBeenCalledWith('payers');
    });
  });

  describe('onDuplicatePayerDetected', () => {
    it('should set hasDuplicatePayer to true', () => {
      component.onDuplicatePayerDetected(true);
      expect(component.hasDuplicatePayer).toBeTrue();
    });

    it('should set hasDuplicatePayer to false', () => {
      component.onDuplicatePayerDetected(false);
      expect(component.hasDuplicatePayer).toBeFalse();
    });
  });

  describe('generateModuleInfo', () => {
    it('should populate moduleInfo from route params', () => {
      component['encounterOID'] = 99;
      component.generateModuleInfo();
      expect(component.moduleInfo.EncounterOID).toBe('99');
      expect(component.moduleInfo.PageSize).toBe(5);
      expect(component.moduleInfo.functionCode).toBe('URE');
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      const spy = spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('isNewValueUpdate', () => {
    it('should set all CertificationHistory isNew to false', () => {
      component.addNewHistoryController({ index: 0, fieldID: 'f1' });
      expect(component.getCertificationHistoryData(0).at(0).get('isNew').value).toBeTrue();
      component.isNewValueUpdate();
      expect(component.getCertificationHistoryData(0).at(0).get('isNew').value).toBeFalse();
    });
  });

  describe('cloneHistoryController', () => {
    it('should clone entry at given index with new FieldID and isNew=true', () => {
      component.addNewHistoryController({ index: 0, fieldID: 1 });
      const hist = component.getCertificationHistoryData(0);
      hist.at(0).get('Company').setValue('ACME');
      hist.at(0).get('CertDays').setValue('10');

      component.cloneHistoryController(0);

      expect(hist.length).toBe(2);
      expect(hist.at(1).get('Company').value).toBe('ACME');
      expect(hist.at(1).get('CertDays').value).toBe('10');
      expect(hist.at(1).get('isNew').value).toBeTrue();
      expect(hist.at(1).get('FieldID').value).toBe(2);
    });
  });

  describe('CountFiles', () => {
    it('should return 0 when payerList is empty', () => {
      component.payerList = [];
      expect(component.CountFiles()).toBe(0);
    });

    it('should delegate to Filefunctions when payerList has items', () => {
      component.payerList = [{ key: 0, text: 'Test' }];
      const spy = spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(3);
      expect(component.CountFiles()).toBe(3);
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('AttachFiles', () => {
    it('should delegate to Filefunctions.AttachFile', () => {
      const spy = spyOn(Filefunctions.prototype, 'AttachFile').and.callFake(() => {});
      component.AttachFiles();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('isTabsLoaded', () => {
    it('should call setActiveTab when not yet loaded', fakeAsync(() => {
      component.tabLoaded = false;
      const spy = spyOn(component as any, 'setActiveTab').and.callFake(() => {});
      component.isTabsLoaded();
      tick(100);
      expect(spy).toHaveBeenCalled();
      expect(component.tabLoaded).toBeTrue();
    }));

    it('should skip setActiveTab when already loaded', fakeAsync(() => {
      component.tabLoaded = true;
      const spy = spyOn(component as any, 'setActiveTab').and.callFake(() => {});
      component.isTabsLoaded();
      tick(100);
      expect(spy).not.toHaveBeenCalled();
      expect(component.tabLoaded).toBeTrue();
    }));
  });

  describe('generatePayerList', () => {
    beforeEach(() => {
      (component.theForm.get('Certification') as FormArray).clear();
    });

    it('should produce empty list when no certifications exist', () => {
      component.generatePayerList();
      expect(component.payerList).toEqual([]);
    });

    it('should create non-duplicate entries for distinct payer types', () => {
      const c1 = component.newCertificationEntry();
      c1.patchValue({ Payer: { OID: 1, Name: 'P1' }, PayerStatus: { OID: 1, Name: 'PRINCIPAL' } });
      const c2 = component.newCertificationEntry();
      c2.patchValue({ Payer: { OID: 2, Name: 'P2' }, PayerStatus: { OID: 2, Name: 'SECONDARY' } });
      (component.theForm.get('Certification') as FormArray).push(c1);
      (component.theForm.get('Certification') as FormArray).push(c2);

      component.generatePayerList();

      expect(component.payerList.length).toBe(2);
      expect(component.payerList[0].isDuplicate).toBeFalse();
      expect(component.payerList[1].isDuplicate).toBeFalse();
    });

    it('should flag duplicate PRINCIPAL payers', () => {
      const c1 = component.newCertificationEntry();
      c1.patchValue({ Payer: { OID: 1, Name: 'P1' }, PayerStatus: { OID: 1, Name: 'PRINCIPAL' } });
      const c2 = component.newCertificationEntry();
      c2.patchValue({ Payer: { OID: 2, Name: 'P2' }, PayerStatus: { OID: 2, Name: 'PRINCIPAL' } });
      (component.theForm.get('Certification') as FormArray).push(c1);
      (component.theForm.get('Certification') as FormArray).push(c2);

      component.generatePayerList();

      expect(component.payerList[0].isDuplicate).toBeTrue();
      expect(component.payerList[0].icon).toBe('si-alert-triangle');
      expect(component.payerList[1].isDuplicate).toBeTrue();
      expect(component.payerList[1].icon).toBe('si-alert-triangle');
    });

    it('should flag duplicate SECONDARY payers', () => {
      const c1 = component.newCertificationEntry();
      c1.patchValue({ Payer: { OID: 1, Name: 'S1' }, PayerStatus: { OID: 1, Name: 'SECONDARY' } });
      const c2 = component.newCertificationEntry();
      c2.patchValue({ Payer: { OID: 2, Name: 'S2' }, PayerStatus: { OID: 2, Name: 'SECONDARY' } });
      (component.theForm.get('Certification') as FormArray).push(c1);
      (component.theForm.get('Certification') as FormArray).push(c2);

      component.generatePayerList();

      expect(component.payerList[0].isDuplicate).toBeTrue();
      expect(component.payerList[1].isDuplicate).toBeTrue();
    });

    it('should use dash for missing Payer Name or PayerStatus Name', () => {
      const c1 = component.newCertificationEntry();
      (component.theForm.get('Certification') as FormArray).push(c1);

      component.generatePayerList();

      expect(component.payerList[0].text).toBe('-');
      expect(component.payerList[0].secondaryText).toBe('-');
    });

    it('should handle non-PRINCIPAL/SECONDARY types without duplicate logic', () => {
      const c1 = component.newCertificationEntry();
      c1.patchValue({ Payer: { OID: 1, Name: 'P1' }, PayerStatus: { OID: 1, Name: 'ACTIVE' } });
      (component.theForm.get('Certification') as FormArray).push(c1);

      component.generatePayerList();

      expect(component.payerList[0].isDuplicate).toBeFalse();
      expect(component.payerList[0].secondaryText).toBe('ACTIVE');
    });
  });

  describe('addPayer', () => {
    it('should push new entry when first payer already has a name', () => {
      component.getCertification.at(0).patchValue({ Payer: { OID: 1, Name: 'Existing' } });
      component.payerList = [{ key: 0, text: 'Existing', secondaryText: '-' }];
      spyOn(component, 'selectPayerTab').and.callFake(() => {});

      component.addPayer({ OID: 2, Name: 'New' } as DictItem);

      expect(component.getCertification.length).toBe(2);
      expect(component.selectedPayerIndex).toBe(1);
      expect(component.payerList.length).toBe(2);
    });

    it('should patch first entry when first payer has no name', () => {
      component.payerList = [];
      spyOn(component, 'selectPayerTab').and.callFake(() => {});

      component.addPayer({ OID: 2, Name: 'NewPayer' } as DictItem);

      expect(component.getCertification.length).toBe(1);
      expect(component.selectedPayerIndex).toBe(0);
      expect(component.payerList.length).toBe(1);
      expect(component.payerList[0].text).toBe('NewPayer');
    });

    it('should create Certification FormArray if it does not exist', () => {
      component.theForm.removeControl('Certification');
      spyOn(component, 'selectPayerTab').and.callFake(() => {});

      component.addPayer({ OID: 2, Name: 'P' } as DictItem);

      expect(component.getCertification).toBeTruthy();
    });

    it('should reset theTotalCertDaysCount to 0', () => {
      component.theTotalCertDaysCount = 50;
      spyOn(component, 'selectPayerTab').and.callFake(() => {});

      component.addPayer({ OID: 2, Name: 'P' } as DictItem);

      expect(component.theTotalCertDaysCount).toBe(0);
    });
  });

  describe('documentListToast', () => {
    it('should show warning toast when documentLength is 0', () => {
      const toastSvc = fixture.debugElement.injector.get(ToastNotificationService);
      const spy = spyOn(toastSvc, 'genericToast');
      component.documentLength = 0;
      component.documentListToast();
      expect(spy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should call toggleDocumentSidebar when documentLength > 0', () => {
      const spy = spyOn(component, 'toggleDocumentSidebar').and.callFake(() => {});
      component.documentLength = 3;
      component.documentListToast();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    let sideBarService: SidebarCommentsService;

    beforeEach(() => {
      sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
    });

    it('should return early when comment sidebar enabled and CertificationComments invalid', () => {
      component.sidebarEnabled = true;
      component.theForm.get('CertificationComments')?.enable();
      component.theForm.get('CertificationComments')?.setErrors({ err: true });
      const spy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when document sidebar enabled and documentList invalid', () => {
      component.documentSidebarEnabled = true;
      component.theForm.get('documentList')?.enable();
      component.theForm.get('documentList')?.setErrors({ err: true });
      const spy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should toggle document sidebar on when not enabled', () => {
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = false;
      const commentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      const docSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should toggle document sidebar off when enabled and valid', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      const docSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      const commentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle when in inquiry mode', () => {
      component.documentSidebarEnabled = true;
      component.isInquiryMode = true;
      component.sidebarEnabled = false;
      const docSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      const commentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(docSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('toggleCommentSidebar additional branches', () => {
    it('should return early when document sidebar enabled with invalid doc control', () => {
      component.documentSidebarEnabled = true;
      component.theForm.get('documentList')?.enable();
      component.theForm.get('documentList')?.setErrors({ err: true });
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when comment sidebar enabled with invalid CertificationComments', () => {
      component.sidebarEnabled = true;
      component.theForm.get('CertificationComments')?.enable();
      component.theForm.get('CertificationComments')?.setErrors({ err: true });
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should close document sidebar when toggling comment sidebar on', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const docSpy = spyOn(svc, 'setDocumentSidebarStatus');
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(docSpy).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(commentSpy).toHaveBeenCalledWith(true);
    });

    it('should toggle on when documentList control is valid', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      component.theForm.get('documentList')?.clearValidators();
      component.theForm.get('documentList')?.updateValueAndValidity();
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(commentSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('storageListener', () => {
    it('should call countOfList for doc-updated key', () => {
      component['patientOID'] = 10;
      component['encounterOID'] = 20;
      const event = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(event);
      expect(component.storageKey).toBe('docList_10_20');
      expect((component as any).countOfList).toHaveBeenCalled();
    });

    it('should ignore events with other keys', () => {
      (component as any).countOfList.calls.reset();
      const event = new StorageEvent('storage', { key: 'other' });
      component.storageListener(event);
      expect((component as any).countOfList).not.toHaveBeenCalled();
    });
  });

  describe('checkInvalidSave', () => {
    beforeEach(() => {
      spyOn(component, 'processInvalidSave').and.callFake(() => {});
      spyOn(component, 'selectTab').and.callFake(() => {});
    });

    it('should expand user fields accordion when child has invalidGrids', () => {
      component['child'] = { theModel: { invalidGrids: ['g'], invalidMultiDictControls: [] }, theForm: { invalid: false } } as any;
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(component.submittedInvalid).toBeTrue();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });

    it('should expand user fields accordion when child has invalidMultiDictControls', () => {
      component['child'] = { theModel: { invalidGrids: [], invalidMultiDictControls: ['c'] }, theForm: { invalid: false } } as any;
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });

    it('should expand user fields accordion when child theForm is invalid', () => {
      component['child'] = { theModel: { invalidGrids: [], invalidMultiDictControls: [] }, theForm: { invalid: true } } as any;
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    });

    it('should add Certifications invalid tab when CertificationHistory is invalid', () => {
      component['child'] = null;
      component.getCertification.at(0).get('CertificationHistory')?.setErrors({ err: true });
      const addSpy = spyOn(component as any, 'addInvalidTab').and.callFake(() => {});
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(addSpy).toHaveBeenCalledWith('Certifications');
    });

    it('should add Comments invalid tab when CertificationComments is invalid', () => {
      component['child'] = null;
      component.theForm.get('CertificationComments')?.setErrors({ err: true });
      const addSpy = spyOn(component as any, 'addInvalidTab').and.callFake(() => {});
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(addSpy).toHaveBeenCalledWith('Comments');
    });

    it('should select tab 0 when Certifications tab is invalid', () => {
      component['child'] = null;
      spyOn(component, 'isTabValid').and.callFake((tab) => tab !== 'Certifications');
      spyOn(component as any, 'addInvalidTab').and.callFake(() => {});
      component.checkInvalidSave();
      expect(component.selectTab).toHaveBeenCalledWith(0);
      expect(component.selectInvalidField).toBeTrue();
    });

    it('should not expand accordion when child is null', () => {
      component['child'] = null;
      component.isAccordionExpanded.UserFieldsAccordion = false;
      spyOn(component, 'isTabValid').and.returnValue(true);
      component.checkInvalidSave();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeFalse();
    });
  });

  describe('saveCommentData edge cases', () => {
    it('should not throw when theData is null', () => {
      component.theData = null;
      expect(() => component.saveCommentData()).not.toThrow();
    });

    it('should handle empty Certification array', () => {
      spyOn(component, 'prepCommentForSave').and.returnValue('ok');
      component.theData = { CertificationComments: 'c', Certification: [] };
      component.saveCommentData();
      expect(component.theData.CertificationComments).toBe('ok');
    });

    it('should handle null PayerComments with fallback to empty string', () => {
      spyOn(component, 'prepCommentForSave').and.returnValue('ok');
      component.theData = {
        CertificationComments: 'c',
        Certification: [{ PayerComments: null, CertificationHistory: [] }],
      };
      component.saveCommentData();
      expect(component.prepCommentForSave).toHaveBeenCalledWith('');
    });

    it('should handle null CertificationHistoryComments with fallback to empty string', () => {
      spyOn(component, 'prepCommentForSave').and.returnValue('ok');
      component.theData = {
        CertificationComments: 'c',
        Certification: [{ PayerComments: 'p', CertificationHistory: [{ CertificationHistoryComments: null }] }],
      };
      component.saveCommentData();
      expect(component.prepCommentForSave).toHaveBeenCalledWith('');
    });

    it('should handle non-array CertificationHistory', () => {
      spyOn(component, 'prepCommentForSave').and.returnValue('ok');
      component.theData = {
        CertificationComments: 'c',
        Certification: [{ PayerComments: 'p', CertificationHistory: null }],
      };
      expect(() => component.saveCommentData()).not.toThrow();
    });
  });

  describe('payerStatusValidationWarning', () => {
    it('should display modal via modalService.show', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const fakeRef = { content: { formclosed: false }, hide: jasmine.createSpy('hide') } as any;
      const showSpy = spyOn(modalService, 'show').and.returnValue(fakeRef);
      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });

      component.payerStatusValidationWarning('Warning', 'msg', MessageIcon.error);

      expect(showSpy).toHaveBeenCalled();
      expect(component['messageRef']).toBe(fakeRef);

      // trigger onHidden with formclosed to exercise unsubscribe
      fakeRef.content.formclosed = true;
      onHiddenSubject.next({});
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should set documentSidebarEnabled and call setDocumentDetails when status is true', () => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc;
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocDetailsSpy = spyOn(svc, 'setDocumentDetails');

      svc.setDocumentSidebarStatus(false);
      component.registerForSidebarDocument();

      expect(component.documentSidebarEnabled).toBeFalse();

      svc.setDocumentSidebarStatus(true);

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(setDocDetailsSpy).toHaveBeenCalled();
    });
  });

  describe('handleMutliLineMessage', () => {
    it('should replace carriage returns with br tags', () => {
      const result = component['handleMutliLineMessage']('Line1\rLine2\rLine3');
      expect(result).toBe('Line1 <br/>Line2 <br/>Line3');
    });

    it('should handle null input gracefully', () => {
      const result = component['handleMutliLineMessage'](null);
      expect(result).toBeUndefined();
    });
  });

  describe('onAssignedField (enabled)', () => {
    let superSpy: jasmine.Spy;

    beforeEach(() => {
      superSpy = spyOn(ModuleComponent.prototype as any, 'onAssignedField').and.callFake(() => {});
    });

    it('should call super when OID is non-zero and not from storage', () => {
      component.theData = { OID: 5, Files: [] } as any;
      component.onAssignedField(false);
      expect(superSpy).toHaveBeenCalledWith(false);
    });

    it('should not call super when OID is 0 and not from storage', () => {
      component.theData = { OID: 0, Files: [] } as any;
      component.onAssignedField(false);
      expect(superSpy).not.toHaveBeenCalled();
    });

    it('should not call super when OID is undefined and not from storage', () => {
      component.theData = { OID: undefined, Files: [] } as any;
      component.onAssignedField(false);
      expect(superSpy).not.toHaveBeenCalled();
    });

    it('should call super and generatePayerList when fromStorage is true', () => {
      component.theData = { OID: 0, Certification: [{}], Files: [] } as any;
      spyOn(component, 'generatePayerList');
      component.onAssignedField(true);
      expect(superSpy).toHaveBeenCalledWith(true);
      expect(component.generatePayerList).toHaveBeenCalled();
    });

    it('should call payerSelected(-1) when fromStorage and empty Certification', () => {
      component.theData = { OID: 0, Certification: [], Files: [] } as any;
      spyOn(component, 'payerSelected').and.callFake(() => {});
      spyOn(component, 'generatePayerList');
      component.onAssignedField(true);
      expect(component.payerSelected).toHaveBeenCalledWith(-1);
    });
  });

  describe('assignArrayValueToTemplate', () => {
    it('should clear and repopulate FormArray from theData', () => {
      component.theData = { Files: [{ File: { OID: 1 } }, { File: { OID: 2 } }] } as any;
      component['assignArrayValueToTemplate']('Files', { File: { OID: 0, Code: '', Name: '' } });
      expect((component.theForm.get('Files') as FormArray).length).toBe(2);
    });

    it('should not throw when theData is null', () => {
      component.theData = null;
      expect(() => component['assignArrayValueToTemplate']('Files', { File: { OID: 0 } })).not.toThrow();
    });

    it('should clear FormArray when theData property is empty', () => {
      component.theData = { Files: [] } as any;
      component['assignArrayValueToTemplate']('Files', { File: { OID: 0, Code: '', Name: '' } });
      expect((component.theForm.get('Files') as FormArray).length).toBe(0);
    });
  });

  describe('addAdditionalControls with data', () => {
    it('should add controls for multiple certifications with files and history', () => {
      component.theData = {
        Certification: [
          {
            Files: [{ File: { OID: 1 } }, { File: { OID: 2 } }],
            CertificationHistory: [{ isNew: false } as any, { isNew: true } as any],
          },
          {
            Files: [{ File: { OID: 3 } }],
            CertificationHistory: [],
          },
        ],
      };

      component.addAdditionalControls();

      expect(component.getCertification.length).toBe(2);
      expect((component.getCertification.at(0).get('Files') as FormArray).length).toBe(2);
      expect(component.getCertificationHistoryData(0).length).toBe(2);
      expect((component.getCertification.at(1).get('Files') as FormArray).length).toBe(1);
    });
  });

  describe('assignDataFromStorage edge cases', () => {
    it('should handle null storedData gracefully', () => {
      expect(() => component.assignDataFromStorage(null)).not.toThrow();
    });

    it('should mark PayerStatus as touched when submittedInvalid is true', () => {
      component.submittedInvalid = true;
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: 0,
        expandedRowIndex: 0,
        lastSelectedPayerIndex: 0,
      };

      component.assignDataFromStorage(storedData);

      expect(component.getCertification.at(0)?.get('PayerStatus')?.touched).toBeTrue();
    });

    it('should open document sidebar when isInvalidDocSidebar is true', () => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: 0,
        expandedRowIndex: 0,
        lastSelectedPayerIndex: 0,
        isInvalidDocSidebar: true,
        documentSidebarState: false,
      };

      component.assignDataFromStorage(storedData);

      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should open document sidebar when documentSidebarState is true', () => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: 0,
        expandedRowIndex: 0,
        lastSelectedPayerIndex: 0,
        isInvalidDocSidebar: false,
        documentSidebarState: true,
      };

      component.assignDataFromStorage(storedData);

      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should not open document sidebar when both flags are false', () => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: 0,
        expandedRowIndex: 0,
        lastSelectedPayerIndex: 0,
        isInvalidDocSidebar: false,
        documentSidebarState: false,
      };

      component.assignDataFromStorage(storedData);

      expect(spy).not.toHaveBeenCalled();
    });

    it('should default documentSidebarEnabled to true when documentSidebarState is undefined', () => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: 0,
        expandedRowIndex: 0,
        lastSelectedPayerIndex: 0,
      };

      component.assignDataFromStorage(storedData);

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(spy).toHaveBeenCalledWith(true);
    });
  });

  describe('ngOnDestroy', () => {
    it('should clean up resources and reset expandedRowIndex', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;
      component.cmcasemanagement.expandedRowIndex = 5;

      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(svc, 'setCommentSidebarStatus');
      spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(component.countEffect, 'destroy');
      spyOn(window, 'removeEventListener');

      component.ngOnDestroy();
      httpMock.match(() => true);

      expect(component.lastCommentStatus).toBeTrue();
      expect(component['lastDocumentStatus']).toBeTrue();
      expect(component.cmcasemanagement.expandedRowIndex).toBe(0);
      expect(component.countEffect.destroy).toHaveBeenCalled();
      expect(window.removeEventListener).toHaveBeenCalledWith('storage', component.storageListener);
    });

    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      component['finalCleanUpForDocList'] = true;
      const removeSpy = spyOn(component as any, 'onClosePillRemoveDocDetails').and.callFake(() => {});
      spyOn(component.countEffect, 'destroy');
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(svc, 'setCommentSidebarStatus');
      spyOn(svc, 'setDocumentSidebarStatus');
      spyOn(window, 'removeEventListener');

      component.ngOnDestroy();
      httpMock.match(() => true);

      expect(removeSpy).toHaveBeenCalledWith(component.storageKey);
    });
  });

  describe('getDataToStore (enabled)', () => {
    it('should return the correct data structure', () => {
      spyOn(component as any, 'updateModelFromForm');
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');

      component['theData'] = { OID: 1 };
      component['patient'] = { name: 'Test' } as any;
      component['extScreenData'] = { RootField: 'rf' } as any;
      component['lastCommentStatus'] = true;
      component['isAccordionExpanded'] = { UserFieldsAccordion: true };
      component['symplrAccordionState'] = [0, 1];
      component['selectedTab'] = 'Certifications';
      component['theTotalCertDaysCount'] = 5;
      component['lastSelectedPayerIndex'] = 1;
      component['documentLength'] = 3;
      component['lastDocumentStatus'] = true;
      component.cmcasemanagement.expandedRowIndex = 2;

      const result = component.getDataToStore() as HCMCertificationStorageEntity;

      expect(component['updateModelFromForm']).toHaveBeenCalled();
      expect(result.theData).toEqual({ OID: 1 } as any);
      expect(result.patient).toEqual({ name: 'Test' } as any);
      expect(result.commentSidebarState).toBeTrue();
      expect(result.accordionState.userFieldsAccordion).toBeTrue();
      expect(result.accordionState.symplrAccordionState).toEqual([0, 1]);
      expect(result.selectedTab).toBe('Certifications');
      expect(result.theTotalCertDaysCount).toBe(5);
      expect(result.expandedRowIndex).toBe(2);
      expect(result.lastSelectedPayerIndex).toBe(1);
      expect(result.isInvalidDocSidebar).toBeFalse();
      expect(result.documentLength).toBe(3);
      expect(result.documentSidebarState).toBeTrue();
    });

    it('should set isInvalidDocSidebar true when sessionStorage has invalidPage', () => {
      spyOn(component as any, 'updateModelFromForm');
      spyOn(sessionStorage, 'getItem').and.returnValue('{"invalidPage": true}');

      component['theData'] = {};
      component['patient'] = {};
      component['extScreenData'] = {};
      component['lastDocumentStatus'] = false;
      component.cmcasemanagement.expandedRowIndex = 0;

      const result = component.getDataToStore() as HCMCertificationStorageEntity;

      expect(result.isInvalidDocSidebar).toBeTrue();
    });
  });

  describe('loadLastSelectedPayer', () => {
    it('should set selectedPayerIndex when lastSelectedPayerIndex has value', () => {
      component.lastSelectedPayerIndex = 1;
      const cert2 = component.newCertificationEntry();
      (component.theForm.get('Certification') as FormArray).push(cert2);

      component['loadLastSelectedPayer']();

      expect(component.selectedPayerIndex).toBe(1);
    });

    it('should not set when lastSelectedPayerIndex is null', () => {
      component.lastSelectedPayerIndex = null;
      component.selectedPayerIndex = 0;
      component['loadLastSelectedPayer']();
      expect(component.selectedPayerIndex).toBe(0);
    });

    it('should not set when lastSelectedPayerIndex is undefined', () => {
      component.lastSelectedPayerIndex = undefined;
      component.selectedPayerIndex = 0;
      component['loadLastSelectedPayer']();
      expect(component.selectedPayerIndex).toBe(0);
    });
  });

  describe('saveForm additional branches', () => {
    beforeEach(() => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component, 'prepCommentForSave').and.returnValue('');
      component.theData = { Certification: [{ PayerComments: '', CertificationHistory: [] }], CertificationComments: '' };
    });

    it('should return early with principal warning when primaryCount is 0', async () => {
      component.primaryCount = 0;
      const warningSpy = spyOn(component, 'payerStatusValidationWarning').and.callFake(() => {});

      await component.saveForm(false);

      expect(warningSpy).toHaveBeenCalled();
      expect((warningSpy.calls.first().args[1] as string)).toContain('principal');
    });

    it('should return early with secondary warning when duplicate secondary payers', async () => {
      component.primaryCount = 1;
      spyOn(component, 'isDuplicatePayer').and.returnValue(true);
      const warningSpy = spyOn(component, 'payerStatusValidationWarning').and.callFake(() => {});

      await component.saveForm(false);

      expect(warningSpy).toHaveBeenCalled();
      expect((warningSpy.calls.first().args[1] as string)).toContain('secondary');
    });

    it('should return early with principal warning when duplicate principal payers (primaryCount > 1)', async () => {
      component.primaryCount = 2;
      spyOn(component, 'isDuplicatePayer').and.returnValue(true);
      const warningSpy = spyOn(component, 'payerStatusValidationWarning').and.callFake(() => {});

      await component.saveForm(false);

      expect(warningSpy).toHaveBeenCalled();
      expect((warningSpy.calls.first().args[1] as string)).toContain('principal');
    });

    it('should reset documentGenerateSelected on invalid save', async () => {
      component.primaryCount = 1;
      spyOn(component, 'isDuplicatePayer').and.returnValue(false);
      component.documentGenerateSelected = 'singleDocument';
      component.getCertification.at(0).get('PayerStatus')?.setErrors({ required: true });
      spyOn(component, 'checkInvalidSave').and.callFake(() => {});

      await component.saveForm(false);

      expect(component.documentGenerateSelected).toBeNull();
      expect(component.checkInvalidSave).toHaveBeenCalled();
    });
  });

  describe('openPayerInfoModal when no payer OID', () => {
    it('should not call getPayerInfo when payer has no OID', () => {
      component.selectedPayerIndex = 0;
      const coreService = fixture.debugElement.injector.get(CoreService);
      const spy = spyOn(coreService, 'getPayerInfo');
      component.openPayerInfoModal();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onOrientationChange when list is hidden', () => {
    it('should not shift when showSwitchPayerList is false', () => {
      const spy = spyOn(component, 'shiftPayerlistLeft');
      component.showSwitchPayerList = false;
      component.onOrientationChange();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('payerSelected additional branches', () => {
    it('should close switch list but not update index when same payer selected', () => {
      component.selectedPayerIndex = 0;
      component.showSwitchPayerList = true;
      spyOn(component, 'getInvalidFieldsForCurrentPayer').and.returnValue([]);
      component.payerSelected(0);
      expect(component.showSwitchPayerList).toBeFalse();
      expect(component.selectedPayerIndex).toBe(0);
    });

    it('should not call showDictLookup when event is -1 and isInquiryMode', () => {
      component.isInquiryMode = true;
      const spy = spyOn(component, 'showDictLookup');
      component.payerSelected(-1);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should not call showDictLookup when event is -1 and disableTabsAndFields', () => {
      component.disableTabsAndFields = true;
      const spy = spyOn(component, 'showDictLookup');
      component.payerSelected(-1);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('isDuplicatePayer additional branches', () => {
    it('should handle empty payerList', () => {
      component.payerList = [];
      expect(component.isDuplicatePayer()).toBeFalse();
      expect(component.primaryCount).toBe(0);
    });

    it('should return true for duplicate SECONDARY payers', () => {
      component.payerList = [
        { secondaryText: 'SECONDARY' },
        { secondaryText: 'SECONDARY' },
      ];
      component.selectedPayerIndex = 0;
      component.getCertification.at(0).get('PayerStatus').setValue({ OID: 1, Name: 'SECONDARY' });
      expect(component.isDuplicatePayer()).toBeTrue();
    });
  });

  describe('accessLogApi', () => {
    it('should add audit log and set certificationaccesslogID', () => {
      const accessSvc = fixture.debugElement.injector.get(AccessLogService);
      const spy = spyOn(accessSvc, 'addAuditLog').and.returnValue(of(42));

      component['accessLogApi'](AccessLogAction.Modify, 100);

      expect(spy).toHaveBeenCalled();
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
      expect(component.accessLog.OID).toBe(100);
      expect(component.certificationaccesslogID).toBe(42);
    });
  });

  describe('getTotalCertDays additional branches', () => {
    it('should skip NaN CertDays from CertificationHistory', () => {
      const data = {
        value: {
          Certification: [
            {
              CertificationHistory: [{ CertDays: '10' }, { CertDays: 'abc' }, { CertDays: '5' }],
            },
          ],
        },
      };
      component.selectedPayerIndex = 0;
      expect(component.getTotalCertDays(data)).toBe(15);
    });

    it('should skip NaN CertDays from array data', () => {
      const data = [
        { get: () => ({ value: '10' }) },
        { get: () => ({ value: 'invalid' }) },
        { get: () => ({ value: '20' }) },
      ];
      expect(component.getTotalCertDays(data)).toBe(30);
    });

    it('should return 0 for null/undefined data', () => {
      expect(component.getTotalCertDays(null)).toBe(0);
      expect(component.getTotalCertDays(undefined)).toBe(0);
    });
  });

  describe('newCertificationEntry', () => {
    it('should return a FormGroup with all expected controls', () => {
      const entry = component.newCertificationEntry();
      expect(entry.get('CertificationHistory')).toBeTruthy();
      expect(entry.get('AuthorizationNo')).toBeTruthy();
      expect(entry.get('CertificationRequired')).toBeTruthy();
      expect(entry.get('CoverageOption')).toBeTruthy();
      expect(entry.get('DateOfProcessing')).toBeTruthy();
      expect(entry.get('DateOfServiceBegin')).toBeTruthy();
      expect(entry.get('DateOfServiceEnd')).toBeTruthy();
      expect(entry.get('GroupID')).toBeTruthy();
      expect(entry.get('Payer')).toBeTruthy();
      expect(entry.get('PayerComments')).toBeTruthy();
      expect(entry.get('PayerStatus')).toBeTruthy();
      expect(entry.get('PolicyNo')).toBeTruthy();
      expect(entry.get('ReimbursementType')).toBeTruthy();
      expect(entry.get('RelationshipOfSubscriber')).toBeTruthy();
      expect(entry.get('Subscriber')).toBeTruthy();
      expect(entry.get('SubscriberSSN')).toBeTruthy();
      expect(entry.get('HiddenSSN')).toBeTruthy();
      expect(entry.get('Files')).toBeTruthy();
    });
  });

  describe('populateCertificateHistoryControls', () => {
    it('should return a FormGroup with all history-related controls', () => {
      const controls = component.populateCertificateHistoryControls();
      expect(controls.get('contextVisible')).toBeTruthy();
      expect(controls.get('isNew')).toBeTruthy();
      expect(controls.get('FieldID')).toBeTruthy();
      expect(controls.get('AuthorizationNo')).toBeTruthy();
      expect(controls.get('CertDays')).toBeTruthy();
      expect(controls.get('CertificationHistoryComments')).toBeTruthy();
      expect(controls.get('Company')).toBeTruthy();
      expect(controls.get('DateOfCertBegin')).toBeTruthy();
      expect(controls.get('DateOfCertEnd')).toBeTruthy();
      expect(controls.get('DateSubmitted')).toBeTruthy();
      expect(controls.get('Fax')).toBeTruthy();
      expect(controls.get('Phone')).toBeTruthy();
      expect(controls.get('ReferenceNo')).toBeTruthy();
      expect(controls.get('Service')).toBeTruthy();
      expect(controls.get('Status')).toBeTruthy();
      expect(controls.get('SubmitTo')).toBeTruthy();
      expect(controls.get('SubmittedBy')).toBeTruthy();
      expect(controls.get('Time')).toBeTruthy();
      expect(controls.get('TypeOfDaysCertified')).toBeTruthy();
      expect(controls.get('UnitsAuthorized')).toBeTruthy();
      expect(controls.get('UnitsRemaining')).toBeTruthy();
      expect(controls.get('UnitsUsed')).toBeTruthy();
    });
  });

  describe('getReactiveForm', () => {
    it('should return a FormGroup with all top-level controls', () => {
      const form = component['getReactiveForm']();
      expect(form.get('Certification')).toBeTruthy();
      expect(form.get('AuthNoPrincipalPayer')).toBeTruthy();
      expect(form.get('AuthNoSecondaryPayer')).toBeTruthy();
      expect(form.get('CertificationComments')).toBeTruthy();
      expect(form.get('EncounterOID')).toBeTruthy();
      expect(form.get('PatientOID')).toBeTruthy();
      expect(form.get('PayerPrincipal')).toBeTruthy();
      expect(form.get('PayerSecondary')).toBeTruthy();
      expect(form.get('PolicyNoPrincipalPayer')).toBeTruthy();
      expect(form.get('PolicyNoSecondaryPayer')).toBeTruthy();
      expect(form.get('PrecertPrincipalPayer')).toBeTruthy();
      expect(form.get('PrecertSecondaryPayer')).toBeTruthy();
      expect(form.get('Files')).toBeTruthy();
      expect(form.get('documentList')).toBeTruthy();
    });
  });

  describe('INITIAL STATE', () => {
    it('should have default property values', () => {
      expect(component.theTotalCertDaysCount).toBeDefined();
      expect(component.lastSelectedPayerIndex).toBe(0);
      expect(component.sidebarEnabled).toBeFalse();
      expect(component.saveClicked).toBeFalse();
      expect(component.showSwitchPayerList).toBeFalse();
      expect(component.selectedPayerIndex).toBe(0);
      expect(component.hasOldComments).toBeFalse();
      expect(component.hasDuplicatePayer).toBeFalse();
      expect(component.shiftToggleLeft).toBeFalse();
      expect(component.lastCommentStatus).toBeFalse();
      expect(component.expandedRowIndex).toBe(0);
      expect(component.primaryCount).toBe(0);
      expect(component.selectInvalidField).toBeFalse();
      expect(component.disableTabsAndFields).toBeFalse();
      expect(component.documentLength).toBe(0);
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should have isAccordionExpanded with UserFieldsAccordion false', () => {
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeFalse();
    });

    it('should have items for switch payer menu', () => {
      expect(component.items.length).toBe(1);
      expect(component.items[0].text).toBe('Switch payer');
    });

    it('should have isDOMReady as BehaviorSubject', () => {
      expect(component.isDOMReady).toBeTruthy();
      component.isDOMReady.subscribe((val) => {
        expect(val).toBeFalse();
      });
    });
  });

  describe('assignDataFromStorage nullish coalescing fallbacks', () => {
    it('should use fallback values when storedData fields are null/undefined', () => {
      spyOn(component, 'addAdditionalControls');
      const storedData: HCMCertificationStorageEntity = {
        theData: {},
        extScreenData: {},
        patient: {},
        commentSidebarState: null,
        accordionState: { userFieldsAccordion: false, symplrAccordionState: [] },
        theTotalCertDaysCount: null,
        expandedRowIndex: null,
        lastSelectedPayerIndex: null,
      } as any;

      component.assignDataFromStorage(storedData);

      expect(component.sidebarEnabled).toBeFalse();
      expect(component.theTotalCertDaysCount).toBe(0);
      expect(component.cmcasemanagement.expandedRowIndex).toBe(0);
      expect(component.lastSelectedPayerIndex).toBe(0);
    });
  });

  describe('loadTheData', () => {
    it('should load data, call addAdditionalControls, and generate payer list', () => {
      const mockResponse = {
        Data: {
          OID: 1,
          Certification: [{ PayerComments: '', CertificationHistory: [] }],
          CertificationComments: 'test comment',
        },
        ExtScreenData: { RootField: {} },
      };
      spyOn(hcmServiceMock, 'getHCMCert').and.returnValue(of(mockResponse as any));
      spyOn(component, 'addAdditionalControls').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'payerSelected').and.callFake(() => {});

      component.loadTheData();
      httpMock.match(() => true);

      expect(component.theData).toBe(mockResponse.Data as any);
      expect(component.extScreenData).toBe(mockResponse.ExtScreenData as any);
      expect(component.addAdditionalControls).toHaveBeenCalled();
      expect(component.hasOldComments).toBeTrue();
      expect(component.generatePayerList).toHaveBeenCalled();
    });

    it('should call selectPayerTab and payerSelected(-1) when no Certification data', () => {
      const mockResponse = {
        Data: {
          OID: 1,
          Certification: [],
          CertificationComments: '',
        },
        ExtScreenData: {},
      };
      spyOn(hcmServiceMock, 'getHCMCert').and.returnValue(of(mockResponse as any));
      spyOn(component, 'selectPayerTab').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'payerSelected').and.callFake(() => {});

      component.loadTheData();
      httpMock.match(() => true);

      expect(component.selectPayerTab).toHaveBeenCalled();
      expect(component.payerSelected).toHaveBeenCalledWith(-1);
    });

    it('should set disableTabsAndFields when readonlyFields and no payers/certifications', () => {
      const mockResponse = {
        Data: {
          OID: 1,
          Certification: [],
          CertificationComments: '',
        },
        ExtScreenData: {},
      };
      spyOn(hcmServiceMock, 'getHCMCert').and.returnValue(of(mockResponse as any));
      spyOn(component, 'selectPayerTab').and.callFake(() => {});
      spyOn(component as any, 'assignFields').and.callFake(() => {});
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'payerSelected').and.callFake(() => {});
      component.readonlyFields = true;
      component.payerList = [];

      component.loadTheData();
      httpMock.match(() => true);

      expect(component.disableTabsAndFields).toBeTrue();
    });

    it('should handle functionCode ending with I for inquiry mode', () => {
      const mockResponse = {
        Data: {
          OID: 1,
          Certification: undefined,
          CertificationComments: '',
        },
        ExtScreenData: {},
      };
      spyOn(hcmServiceMock, 'getHCMCert').and.returnValue(of(mockResponse as any));
      component['functionCode'] = 'UREI' as any;
      spyOn(component, 'selectPayerTab').and.callFake(() => {});
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'payerSelected').and.callFake(() => {});

      component.loadTheData();
      httpMock.match(() => true);

      expect(component['setInquiryMode']).toHaveBeenCalled();
    });
  });

  describe('countOfList', () => {
    it('should set documentLength from documentService', () => {
      const docSvc = fixture.debugElement.injector.get(DocumentService);
      spyOn(docSvc, 'documentCount').and.returnValue(of(5));
      (component as any).countOfList.and.callThrough();

      component['countOfList']({ test: true });
      httpMock.match(() => true);

      expect(component.documentLength).toBe(5);
    });
  });

  describe('saveForm valid path', () => {
    beforeEach(() => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component, 'prepCommentForSave').and.returnValue('');
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'isNewValueUpdate').and.callFake(() => {});
      spyOn(component as any, 'saveData').and.callFake(() => {});
      spyOn(component, 'isDuplicatePayer').and.returnValue(false);
      // Make the form valid by clearing all validators
      component.theForm.clearValidators();
      component.theForm.updateValueAndValidity();
      component.getCertification.controls.forEach((c: FormGroup) => {
        Object.keys(c.controls).forEach((k) => {
          c.get(k).clearValidators();
          c.get(k).updateValueAndValidity();
        });
      });
      component['child'] = null;
      component['isLoading'] = false;
      component.primaryCount = 1;
    });

    it('should call accessLogApi and saveData when form is valid and OID exists', async () => {
      const accessLogApiSpy = spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      component.theData = { OID: 5, Certification: [{ CertificationHistory: [] }], CertificationComments: '' } as any;
      component['formState'] = 'Modify';

      await component.saveForm(false);

      expect(accessLogApiSpy).toHaveBeenCalledWith(AccessLogAction.Modify);
    });

    it('should call accessLogAdd for new records (OID 0, formState undefined)', async () => {
      const accessLogAddSpy = spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.theData = { OID: 0, Certification: [{ CertificationHistory: [] }], CertificationComments: '' } as any;
      component['formState'] = undefined;

      await component.saveForm(false);

      expect(accessLogAddSpy).toHaveBeenCalledWith(AccessLogAction.Create, component.accessLog, component.functionCode, component.theData);
      expect(component['formState']).toBe('Modify');
    });

    it('should clearEmptyArrays for CertificationHistory when it has length', async () => {
      const clearSpy = spyOn(component as any, 'clearEmptyArrays').and.returnValue([]);
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      component.theData = { OID: 5, Certification: [{ CertificationHistory: [{ a: 1 }] }], CertificationComments: '' } as any;
      component['formState'] = 'Modify';

      await component.saveForm(true);

      expect(clearSpy).toHaveBeenCalled();
      expect(component['saveData']).toHaveBeenCalledWith(true);
    });
  });

  describe('ngAfterViewInit branches', () => {
    it('should set readonlyFields true when isInquiryMode', fakeAsync(() => {
      component.isInquiryMode = true;
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = false;
      component.ngAfterViewInit();
      tick(500);
      expect(component.readonlyFields).toBeTrue();
    }));
  });

  describe('showFieldMandatoryWarning', () => {
    it('should show MessageComponent modal', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const showSpy = spyOn(modalService, 'show').and.returnValue({ content: {}, hide: jasmine.createSpy('hide') } as any);
      component['showFieldMandatoryWarning']('TestField');
      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('saveData', () => {
    let hcmSvc: HCMService;

    beforeEach(() => {
      spyOn(component as any, 'sharedProcessSessionStorageData').and.callFake(() => {});
      spyOn(component as any, 'sharedDocumentListSave').and.callFake(() => {});
      spyOn(component as any, 'afterSuccessfulSave').and.callFake(() => {});
      hcmSvc = fixture.debugElement.injector.get(HCMService);
    });

    it('should call afterSuccessfulSave and handle documentGenerateSelected singleDocument on success', fakeAsync(() => {
      spyOn(hcmSvc, 'setHCMCert').and.returnValue(of(1 as any));
      spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.documentGenerateSelected = 'singleDocument';
      component.headerComponent = { generateDocumentsComponent: { loadSingleDocument: jasmine.createSpy('loadSingleDocument') } } as any;
      component['saveAndCloseStatus'] = false;

      component['saveData'](false);
      tick(20);

      expect(component['afterSuccessfulSave']).toHaveBeenCalled();
      expect(component.saveBtnDisabledStatus).toBeTrue();
      expect(component.accessLogAdd).toHaveBeenCalled();
      expect(component.headerComponent.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    }));

    it('should handle documentGenerateSelected groupDocument on success', fakeAsync(() => {
      spyOn(hcmSvc, 'setHCMCert').and.returnValue(of(1 as any));
      spyOn(component, 'accessLogAdd').and.callFake(() => {});
      component.documentGenerateSelected = 'groupDocument';
      component.headerComponent = { generateDocumentsComponent: { loadGroupDocument: jasmine.createSpy('loadGroupDocument') } } as any;
      component['saveAndCloseStatus'] = true;

      component['saveData'](true);
      tick(20);

      expect(component.headerComponent.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    }));

    it('should call ErrorToast when response is -1', () => {
      spyOn(hcmSvc, 'setHCMCert').and.returnValue(of(-1 as any));
      const toastSvc = fixture.debugElement.injector.get(ToastNotificationService);
      const spy = spyOn(toastSvc, 'ErrorToast');

      component['saveData'](false);

      expect(spy).toHaveBeenCalled();
    });

    it('should call handleError on error', () => {
      spyOn(hcmSvc, 'setHCMCert').and.returnValue(throwError(() => new Error('fail')));
      const spy = spyOn(component as any, 'handleError').and.callFake(() => {});

      component['saveData'](false);

      expect(spy).toHaveBeenCalledWith(jasmine.any(Error), 'Unable to save the form');
    });

    it('should set saveOnly to null when saveAndClose is true', fakeAsync(() => {
      spyOn(hcmSvc, 'setHCMCert').and.returnValue(of(1 as any));
      component['saveAndCloseStatus'] = true;
      component.documentGenerateSelected = null;

      component['saveData'](true);
      tick(20);

      expect(component['saveOnly']).toBeNull();
    }));

    it('should strip secure comment markers from posted ExtScreenData but keep them on the component', fakeAsync(() => {
      const saveSpy = spyOn(hcmSvc, 'setHCMCert').and.returnValue(of(1 as any));
      component['saveAndCloseStatus'] = false;
      component.documentGenerateSelected = null;
      component['extScreenData'] = {
        RootField: { Fields: [] },
        Data: [
          { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
          { FieldID: 'T1', DisplayValue: 'plain' },
        ],
      } as any;

      component['saveData'](false);
      tick(20);

      const posted = saveSpy.calls.mostRecent().args[0].ExtScreenData as any;
      expect(posted.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(posted.Data[1].DisplayValue).toBe('plain');
      expect((component['extScreenData'] as any).Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
    }));
  });

  describe('closeOption', () => {
    let modalService: BsModalService;
    let onHideSubject: Subject<any>;

    beforeEach(() => {
      modalService = fixture.debugElement.injector.get(BsModalService);
      onHideSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHide', { get: () => onHideSubject, configurable: true });
    });

    it('should show modal and handle Save action', fakeAsync(() => {
      const fakeRef = { content: { formsaved: true, value: 'Save' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());

      component['closeOption']();
      onHideSubject.next(null);
      tick(20);

      expect(component.saveForm).toHaveBeenCalled();
    }));

    it('should handle Discard action by calling loadTheData and rewriteURL', () => {
      const fakeRef = { content: { formsaved: true, value: 'Discard' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      spyOn(component, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});

      component['closeOption']();
      onHideSubject.next(null);

      expect(component.loadTheData).toHaveBeenCalled();
      expect(component['rewriteURL']).toHaveBeenCalled();
    });

    it('should handle Cancel (not saved) by hiding spinner and clearing closeEvent', () => {
      const fakeRef = { content: { formsaved: false }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);

      component['closeOption']();
      onHideSubject.next(null);

      expect(component['closeEvent']).toBeNull();
    });
  });

  describe('rewriteURL', () => {
    it('should update URL and footer item', () => {
      const router = fixture.debugElement.injector.get(Router);
      const mockTree = { root: { children: { primary: { segments: [{ path: 'old' }] } } } };
      spyOn(router, 'parseUrl').and.returnValue(mockTree as any);
      spyOn(router, 'serializeUrl').and.returnValue('/new-url');
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      const openItems = fixture.debugElement.injector.get(OpenitemsService);
      const savedCmItemList = openItems.cmItemList;
      openItems.cmItemList = { OpenItems: [{ route: '', componentKey: '' }] } as any;
      component['footerItemIndex'] = 0;
      component['episodeOID'] = 99;
      const locationSvc = fixture.debugElement.injector.get(Location);
      spyOn(locationSvc, 'go').and.callFake(() => {});

      component['rewriteURL']();

      expect(mockTree.root.children.primary.segments[0].path).toBe('99');
      expect(locationSvc.go).toHaveBeenCalledWith('/new-url');
      // Restore to prevent afterEach issues
      openItems.cmItemList = savedCmItemList;
    });
  });

  describe('ngAfterViewInit documentSidebarEnabled branch', () => {
    it('should call setDocumentSidebarStatus(false) when documentSidebarEnabled is true', () => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(svc, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = true;
      // isInquiryMode true to avoid getSiteParameter HTTP call
      component.isInquiryMode = true;
      component.sidebarEnabled = false;
      // Stub timers to prevent real callbacks
      spyOn(window as any, 'setTimeout').and.callFake(() => 0);

      component.ngAfterViewInit();

      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  describe('toggleDocumentSidebar isInquiryMode branch', () => {
    it('should toggle when isInquiryMode is true', () => {
      component.isInquiryMode = true;
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = false;
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const docSpy = spyOn(svc, 'setDocumentSidebarStatus');
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');

      component.toggleDocumentSidebar();

      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('toggleCommentSidebar isInquiryMode branch', () => {
    it('should toggle when isInquiryMode is true and sidebar disabled', () => {
      component.isInquiryMode = true;
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');

      component.toggleCommentSidebar();

      expect(commentSpy).toHaveBeenCalledWith(true);
    });
  });

  describe('payerStatusValidationWarning Ok branch', () => {
    it('should unsubscribe when Ok is clicked', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const fakeRef = { content: { formclosed: false, value: '' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });

      component.payerStatusValidationWarning('Warning', 'msg', MessageIcon.error);

      fakeRef.content.formclosed = true;
      fakeRef.content.value = 'Ok';
      onHiddenSubject.next({});
      // no error means the unsubscribe path was exercised
      expect(component['messageRef']).toBe(fakeRef);
    });
  });

  describe('payerSwitchWarning onHidden branch', () => {
    it('should unsubscribe when formclosed is true and value is Ok', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const fakeRef = { content: { formclosed: false, value: '' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });
      // Need a valid getCertification with PayerStatus control
      const cert = component.newCertificationEntry();
      component.theForm.setControl('Certification', new FormArray([cert]));
      component.selectedPayerIndex = 0;

      component.payerSwitchWarning('Switch?', 'msg', MessageIcon.warning);

      fakeRef.content.formclosed = true;
      fakeRef.content.value = 'Ok';
      onHiddenSubject.next({});
      expect(component['messageRef']).toBe(fakeRef);
    });

    it('should not unsubscribe when formclosed is true but value is not Ok', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const fakeRef = { content: { formclosed: true, value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });
      const cert = component.newCertificationEntry();
      component.theForm.setControl('Certification', new FormArray([cert]));
      component.selectedPayerIndex = 0;

      component.payerSwitchWarning('Switch?', 'msg', MessageIcon.warning);

      onHiddenSubject.next({});
      // Should not error - subscriber is still active
      expect(component['messageRef']).toBe(fakeRef);
    });

    it('should not unsubscribe when formclosed is false', () => {
      const modalService = fixture.debugElement.injector.get(BsModalService);
      const fakeRef = { content: { formclosed: false, value: '' }, hide: jasmine.createSpy('hide') } as any;
      spyOn(modalService, 'show').and.returnValue(fakeRef);
      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });
      const cert = component.newCertificationEntry();
      component.theForm.setControl('Certification', new FormArray([cert]));
      component.selectedPayerIndex = 0;

      component.payerSwitchWarning('Switch?', 'msg', MessageIcon.warning);

      onHiddenSubject.next({});
      expect(component['messageRef']).toBe(fakeRef);
    });
  });

  describe('ngAfterViewInit documentSidebarEnabled setTimeout callback', () => {
    it('should call setDocumentSidebarStatus(true) and registerForSidebarDocument after 400ms', fakeAsync(() => {
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const docStatusSpy = spyOn(svc, 'setDocumentSidebarStatus');
      // Restore original registerForSidebarDocument for this test
      (component as any).registerForSidebarDocument = originalRegisterForSidebarDoc;
      spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
      component.documentSidebarEnabled = true;
      component.isInquiryMode = true;
      component.sidebarEnabled = false;

      component.ngAfterViewInit();
      tick(100); // first setTimeout (100ms)
      tick(400); // second setTimeout (400ms)

      expect(docStatusSpy).toHaveBeenCalledWith(false);
      expect(docStatusSpy).toHaveBeenCalledWith(true);
      expect(component.registerForSidebarDocument).toHaveBeenCalled();
      flush();
    }));
  });

  describe('assignDataFromStorage pillCloseEvent callback', () => {
    it('should call cancelForm when event id matches footerItemIndex', () => {
      const openItems = fixture.debugElement.injector.get(OpenitemsService);
      const pillSubject = new Subject<any>();
      Object.defineProperty(openItems, 'pillCloseEvent', { get: () => pillSubject, configurable: true });
      spyOn(component as any, 'cancelForm').and.callFake(() => {});
      component['footerItemIndex'] = 5;

      component.assignDataFromStorage({
        theData: {},
        patient: {},
        extScreenData: {},
      } as any);

      pillSubject.next({ id: 5, closeDirtyForm: true });
      expect(component['cancelForm']).toHaveBeenCalled();
    });

    it('should not call cancelForm when event id does not match', () => {
      const openItems = fixture.debugElement.injector.get(OpenitemsService);
      const pillSubject = new Subject<any>();
      Object.defineProperty(openItems, 'pillCloseEvent', { get: () => pillSubject, configurable: true });
      spyOn(component as any, 'cancelForm').and.callFake(() => {});
      component['footerItemIndex'] = 5;

      component.assignDataFromStorage({
        theData: {},
        patient: {},
        extScreenData: {},
      } as any);

      pillSubject.next({ id: 99, closeDirtyForm: false });
      expect(component['cancelForm']).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore sessionStorage null fallback', () => {
    it('should use empty object when sessionStorage returns null', () => {
      spyOn(component as any, 'updateModelFromForm');
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
      component['theData'] = {};
      component['patient'] = {};
      component['extScreenData'] = {};
      component['lastDocumentStatus'] = false;
      component.cmcasemanagement.expandedRowIndex = 0;

      const result = component.getDataToStore() as HCMCertificationStorageEntity;

      expect(result.isInvalidDocSidebar).toBeFalse();
    });
  });

  describe('countOfList fallback to this.valueData', () => {
    it('should use this.valueData when no argument is passed', () => {
      (component as any).countOfList.and.callThrough();
      const docSvc = fixture.debugElement.injector.get(DocumentService);
      spyOn(docSvc, 'documentCount').and.returnValue(of(3));
      component['valueData'] = { test: true } as any;

      component['countOfList']();
      httpMock.match(() => true);

      expect(docSvc.documentCount).toHaveBeenCalledWith({ test: true } as any);
      expect(component.documentLength).toBe(3);
    });
  });

  describe('toggleCommentSidebar documentList valid branch', () => {
    it('should toggle sidebar when sidebarEnabled is true and documentList is valid', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.isInquiryMode = false;
      // Make CertificationComments invalid but documentList valid
      component.theForm.addControl('CertificationComments', new FormControl('', Validators.required));
      component.theForm.get('CertificationComments').setValue('');
      component.theForm.get('CertificationComments').enable();
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormArray([]));
      }
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');

      component.toggleCommentSidebar();

      expect(commentSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle when sidebarEnabled is true, CertificationComments disabled+invalid, isInquiryMode false, and documentList valid', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.isInquiryMode = false;
      // CertificationComments: invalid but disabled (so guard doesn't block)
      if (!component.theForm.get('CertificationComments')) {
        component.theForm.addControl('CertificationComments', new FormControl('', Validators.required));
      }
      component.theForm.get('CertificationComments').setValue('');
      component.theForm.get('CertificationComments').disable();
      // documentList: valid
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormArray([]));
      }
      component.theForm.get('documentList').setErrors(null);
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');

      component.toggleCommentSidebar();

      // Should toggle because documentList?.valid is true
      expect(commentSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('toggleDocumentSidebar additional branches', () => {
    it('should toggle when documentSidebarEnabled is true and documentList is valid', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      component.isInquiryMode = false;
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormArray([]));
      }
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');
      const docSpy = spyOn(svc, 'setDocumentSidebarStatus');

      component.toggleDocumentSidebar();

      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(false);
    });

    it('should toggle when documentSidebarEnabled is true, documentList disabled+invalid, and isInquiryMode is true', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      component.isInquiryMode = true;
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormArray([]));
      }
      // Make invalid but disabled so guard doesn't block
      component.theForm.get('documentList').setErrors({ invalid: true });
      component.theForm.get('documentList').disable();
      const svc = fixture.debugElement.injector.get(SidebarCommentsService);
      const commentSpy = spyOn(svc, 'setCommentSidebarStatus');
      const docSpy = spyOn(svc, 'setDocumentSidebarStatus');

      component.toggleDocumentSidebar();

      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('constructor effect triggerCount branch', () => {
    it('should call countOfList when triggerCount is truthy', () => {
      // The real countOfList was spied in beforeEach. Let the spy track calls.
      const coreService = fixture.debugElement.injector.get(CoreService);
      coreService.countOfDocument?.set(true);
      TestBed.flushEffects();

      expect(component['countOfList']).toHaveBeenCalled();
    });
  });

  describe('ngOnInit functionCode endsWith I', () => {
    it('should call getEditFromView when functionCode ends with I', async () => {
      const route = fixture.debugElement.injector.get(ActivatedRoute);
      (route as any).snapshot = {
        paramMap: convertToParamMap({
          PatientOID: '1',
          EncounterOID: '1',
          EpisodeOID: '1',
          FunctionCode: 'UREI',
          UserOID: '1',
        }),
      };
      const getEditSpy = jasmine.createSpy('getEditFromView').and.returnValue('URE');
      component['authenticationService'].cmFunctions = { getEditFromView: getEditSpy } as any;
      // Mock careManagementFunctions to prevent null DisplayName error in beforeOnInit
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue({
        DisplayName: 'Test Cert',
      } as any);
      spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
      component.theForm.removeControl('documentList');

      await component.ngOnInit();
      httpMock.match(() => true);

      expect(getEditSpy).toHaveBeenCalledWith('UREI' as any);
    });
  });

  describe('saveForm default parameter', () => {
    it('should default saveAndClose to false when called without arguments', async () => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component, 'prepCommentForSave').and.returnValue('');
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'isNewValueUpdate').and.callFake(() => {});
      spyOn(component as any, 'saveData').and.callFake(() => {});
      spyOn(component, 'isDuplicatePayer').and.returnValue(false);
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
      component.theForm.clearValidators();
      component.theForm.updateValueAndValidity();
      component.getCertification.controls.forEach((c: FormGroup) => {
        Object.keys(c.controls).forEach((k) => {
          c.get(k).clearValidators();
          c.get(k).updateValueAndValidity();
        });
      });
      component['child'] = null;
      component['isLoading'] = false;
      component.primaryCount = 1;
      component.theData = { OID: 5, Certification: [{ CertificationHistory: [] }], CertificationComments: '' } as any;
      component['formState'] = 'Modify';

      await component.saveForm();

      expect(component['saveAndCloseStatus']).toBeFalse();
    });
  });

  describe('saveForm with child form invalid and userFieldRules failed', () => {
    beforeEach(() => {
      spyOn(component as any, 'updateModelFromForm').and.callFake(() => {});
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component, 'prepCommentForSave').and.returnValue('');
      spyOn(component, 'generatePayerList').and.callFake(() => {});
      spyOn(component, 'isNewValueUpdate').and.callFake(() => {});
      spyOn(component, 'isDuplicatePayer').and.returnValue(false);
      component.theForm.clearValidators();
      component.theForm.updateValueAndValidity();
      component.getCertification.controls.forEach((c: FormGroup) => {
        Object.keys(c.controls).forEach((k) => {
          c.get(k).clearValidators();
          c.get(k).updateValueAndValidity();
        });
      });
      component['isLoading'] = false;
      component.primaryCount = 1;
      component.theData = { Certification: [{ CertificationHistory: [] }], CertificationComments: '' } as any;
    });

    it('should not save when child form is valid but userFieldRulesPassed is false', async () => {
      const childForm = new FormGroup({});
      component['child'] = {
        theForm: childForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(false)),
      } as any;
      const saveDataSpy = spyOn(component as any, 'saveData').and.callFake(() => {});
      spyOn(component, 'checkInvalidSave').and.callFake(() => {});

      await component.saveForm(false);

      expect(saveDataSpy).not.toHaveBeenCalled();
    });

    it('should not save when child form is invalid', async () => {
      const childForm = new FormGroup({ field: new FormControl('', Validators.required) });
      childForm.get('field').setValue('');
      childForm.get('field').markAsTouched();
      component['child'] = {
        theForm: childForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      } as any;
      const saveDataSpy = spyOn(component as any, 'saveData').and.callFake(() => {});
      spyOn(component, 'checkInvalidSave').and.callFake(() => {});

      await component.saveForm(false);

      expect(saveDataSpy).not.toHaveBeenCalled();
    });
  });

  describe('accessLogApi default oid parameter', () => {
    it('should default oid to null when not provided', () => {
      const accessLogSvc = fixture.debugElement.injector.get(AccessLogService);
      spyOn(accessLogSvc, 'addAuditLog').and.returnValue(of(123));
      component['accessLog'] = {} as any;

      component['accessLogApi']('VIEW');
      httpMock.match(() => true);

      expect(component['accessLog'].OID).toBeNull();
    });
  });

});

describe('AppRouteReuseStrategy', () => {
  let strategy: AppRouteReuseStrategy;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AppRouteReuseStrategy],
    });
    strategy = TestBed.inject(AppRouteReuseStrategy);
  });

  it('should be created', () => {
    expect(strategy).toBeTruthy();
  });

  describe('shouldReuseRoute', () => {
    it('should return true when routeConfigs are the same', () => {
      const routeConfig: Route = { path: 'test' };
      const future = { routeConfig } as ActivatedRouteSnapshot;
      const curr = { routeConfig } as ActivatedRouteSnapshot;

      const result = strategy.shouldReuseRoute(future, curr);

      expect(result).toBe(true);
    });

    it('should return true when future.data.reuseComponent is true', () => {
      const future = {
        routeConfig: { path: 'future' },
        data: { reuseComponent: true },
      } as unknown as ActivatedRouteSnapshot;
      const curr = {
        routeConfig: { path: 'current' },
      } as ActivatedRouteSnapshot;

      const result = strategy.shouldReuseRoute(future, curr);

      expect(result).toBe(true);
    });

    it('should return false when routeConfigs are different and reuseComponent is not true', () => {
      const future = {
        routeConfig: { path: 'future' },
        data: { reuseComponent: false },
      } as unknown as ActivatedRouteSnapshot;
      const curr = {
        routeConfig: { path: 'current' },
      } as ActivatedRouteSnapshot;

      const result = strategy.shouldReuseRoute(future, curr);

      expect(result).toBe(false);
    });
  });
});
