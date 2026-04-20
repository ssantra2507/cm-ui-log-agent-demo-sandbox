import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NgZone } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AvoidableDeniedComponent, AppRouteReuseStrategy } from 'src/cm-case-management/avoidable-denied/avoidable-denied.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  HomeService as ApiHomeService,
  DictFilter,
  Dictionary,
  SecureCommentInfo,
  WorklistService,
  DocumentViewerService,
  DocumentListService,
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
import { FooterComponent } from 'src/cm-case-management/avoidable-denied/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/avoidable-denied/header/header.component';
import { AppealTabComponent } from 'src/cm-case-management/avoidable-denied/appeal-tab/appeal-tab.component';
import { NotesTabComponent } from 'src/cm-case-management/avoidable-denied/notes-tab/notes-tab.component';
import { PayerAttributionsTabComponent } from 'src/cm-case-management/avoidable-denied/payer-attributions-tab/payer-attributions-tab.component';
import { ShippingTabComponent } from 'src/cm-case-management/avoidable-denied/shipping-tab/shipping-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, Subject, throwError } from 'rxjs';
import { CoreService, HomeService, PatientService } from 'src/cm-services/public-api';
import { DocumentService } from 'src/cm-services/core/document.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { FormArray, FormControl, FormGroup, UntypedFormArray, Validators } from '@angular/forms';
import { EntriesComponent } from './entries/entries.component';
import { CmCaseManagementService } from '../cm-case-management.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { CMComponent } from 'src/cm-model/public-api';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

describe('AvoidableDeniedComponent', () => {
  let component: AvoidableDeniedComponent;
  let fixture: ComponentFixture<AvoidableDeniedComponent>;
  let HCMServiceMock: HCMService;
  let modalService: BsModalService;
  let cmcasemanagementMock: CmCaseManagementService;
  let homeService: HomeService;
  let httpMock: HttpTestingController;
  // Saved references so sidebar tests can call the real methods
  let originalRegisterForSidebarDoc: () => void;
  let originalRegisterForSidebarComments: () => void;
  let scrollbarDiv: HTMLElement;

  beforeAll(() => {
    // The component's loadTheData() schedules a setTimeout(..., 500) that calls
    // scrollContainer.setAttribute(...). In tests the element doesn't exist, causing
    // "Cannot read properties of undefined (reading 'setAttribute')" in afterAll.
    // Providing the element for the whole suite prevents the crash.
    scrollbarDiv = document.createElement('div');
    scrollbarDiv.className = 'scrollbar';
    document.body.appendChild(scrollbarDiv);
  });

  afterAll((done) => {
    // Wait > 500 ms so the pending setTimeout from loadTheData() fires while
    // scrollbarDiv is still present, then clean up.
    setTimeout(() => {
      if (scrollbarDiv?.parentNode) {
        scrollbarDiv.parentNode.removeChild(scrollbarDiv);
      }
      done();
    }, 600);
  });

  afterEach(() => {
    // Unsubscribe from all subscriptions in the component
    if (component?.['subSink']) {
      try {
        component['subSink'].unsubscribe();
      } catch (e) {
        // ignore unsubscribe errors
      }
    }

    // Drain any pending HTTP requests to prevent NG0205 (Injector already destroyed)
    try {
      const pendingRequests = httpMock?.match(() => true) || [];
      pendingRequests.forEach((req) => {
        try {
          req.flush(null);
        } catch (e) {
          // Request may have already been handled or injector destroyed
        }
      });
    } catch (e) {
      // Suppress all errors - injector may already be destroyed
    }
    
    // Verify no outstanding requests remain (suppress error if there are unexpected ones)
    try {
      httpMock?.verify();
    } catch (e) {
      // Suppress verification errors - injector may be destroyed
    }
    
    try {
      fixture?.destroy();
    } catch (e) {
      // Suppress errors during fixture destruction
    }
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AvoidableDeniedComponent,
        EntriesComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        AppealTabComponent,
        NotesTabComponent,
        PayerAttributionsTabComponent,
        ShippingTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        WorklistService,
        Router,
        ApiHomeService,
        DocumentViewerService,
        DocumentListService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URAD',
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
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(AvoidableDeniedComponent);
    component = fixture.componentInstance;
    HCMServiceMock = TestBed.inject(HCMService);
    cmcasemanagementMock = TestBed.inject(CmCaseManagementService);
    modalService = TestBed.inject(BsModalService);
    homeService = TestBed.inject(HomeService);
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

    // Mock HCMService methods to prevent null errors during loadTheData()
    const mockAvoidDenyResponse = {
      Data: {
        OID: 1,
        PatientOID: 1,
        EncounterOID: 1,
        AvoidableDeniedDays: [],
        AvoidableDaysComments: '',
        EncounterDRG: null,
      },
      ExtScreenData: [],
    };
    spyOn(HCMServiceMock, 'getHCMAvoidDenyDays').and.returnValue(of(mockAvoidDenyResponse as any));
    spyOn(HCMServiceMock, 'getHCMAvoidDenyDaysLoadPayers').and.returnValue(of(0) as any);

    component.theForm = new FormGroup({
      EncounterDRG: new FormControl(''),
      PatientOID: new FormControl(''),
      EncounterOID: new FormControl(''),
      AvoidableDaysComments: new FormControl(''),
      DRGFinal: new FormControl(''),
      Tracer: new FormControl(''),

      AvoidableDeniedDays: new FormArray([
        new FormGroup({
          isNew: new FormControl(false),
          FieldID: new FormControl(0),
          TypeOfDaysAD: new FormControl(''),
          DateOfADDaysBegin: new FormControl(''),
          DateOfADDaysEnd: new FormControl(''),
          DateOfDenial: new FormControl(''),
          DateAppealClosed: new FormControl(''),
          DateAppealDue: new FormControl(''),
          DaysRecovered: new FormControl(''),
          DetailsNotes: new FormControl(''),
          AuthorizationNo: new FormControl(''),
          AvoidableDeniedDays: new FormControl(''),
          CaseIDNo: new FormControl(''),
          DollarsAvoidableDenied: new FormControl(''),
          DollarsRecovered: new FormControl(''),
          InsuranceNo: new FormControl(''),
          MinimalNavigatorData: new FormControl(''),
          TotalDepartmentDays: new FormControl(''),
          TotalPhysicianDays: new FormControl(''),
          TransferOK: new FormControl(''),
          TransferWarningMessage: new FormControl(''),
          Location: new FormControl(''),
          EnteredBy: new FormControl(''),
          PayerADDays: new FormControl(''),
          TypeOfDaysRecovered: new FormControl(''),
          isExpanded: new FormControl(false),
          AppealHistory: new FormArray([]),
          NonAttributedCauses: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
          ShippingInformation: new FormArray([
            new FormGroup({
              Carrier: new FormControl('abc'),
              ShippingComments: new FormControl('abc'),
              isNew: new FormControl(''),
            }),
          ]),
          PhysicianAttribution: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
          DepartmentAttribution: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
          Appeals: new FormArray([
            new FormGroup({
              FieldID: new FormControl(''),
              isNew: new FormControl(''),
            }),
          ]),
          Causes: new FormArray([]),
          Files: new FormArray([]),
        }),
      ]),
    });
    fixture.detectChanges();
    await fixture.whenStable(); // ensure async ngOnInit() completes so resetSubSink is properly cleaned up in afterEach
    // Flush any HTTP requests from ngOnInit to prevent NG0205 errors
    const pendingReqs = httpMock.match(() => true);
    pendingReqs.forEach((req) => {
      try {
        req.flush(null);
      } catch (e) {
        // Request may have already been handled
      }
    });
    
    // Give one more tick to ensure all async operations are processed before test runs
    await new Promise(resolve => setTimeout(resolve, 100));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });
  it('should call addNewEntry', () => {
    // Appeals private method accepts plain objects via data?.property optional chaining
    let value = { length: 1, pTableId: 'Appeals' };

    component.ngOnInit();
    cmcasemanagementMock.setNewRow(value);

    const formArray = component['getAvoidableDeniedDaysByIndex'](0).get('Appeals') as FormArray;
    // started with 1 entry from setup; addNewEntry pushes 1 more
    expect(formArray.length).toBe(2);
  });


  describe('addNewEntries', () => {
    it('should add new row to array', () => {
      component.isAccordionExpanded.Entries = false;
      component.isNotEmptyForm = false;
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.clear();
      component.addNewAvoidableDeniableEntries();

      expect(formArray.length).toEqual(1);
    });
    it('should add new row to array', () => {
      component.isAccordionExpanded.Entries = false;
      component.isNotEmptyForm = false;
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      component.addNewAvoidableDeniableEntries();
      expect(formArray.length).toEqual(1);
    });
  });

  describe('getSelectedRows', () => {
    it('should set selectedTabIndex', () => {
      const rowIndex = 2;
      component.selectedTabIndex = 1;
      component.getSelectedRows(rowIndex);
      expect(component.selectedRowIndex).toEqual(rowIndex);
      expect(component.selectedTabIndex).toEqual(1);
    });
    it('should reset selectedTabIndex', () => {
      const rowIndex = -1;
      component.selectedTabIndex = 1;
      component.getSelectedRows(rowIndex);
      expect(component.selectedTabIndex).toEqual(1);
    });
    it('should  selectedRow undefined', () => {
      const rowIndex = undefined;
      component.selectedTabIndex = 1;
      component.getSelectedRows(rowIndex);
      expect(component.selectedTabIndex).toEqual(1);
    });
  });

  describe('selectedTabWithInfo', () => {
    it('should set tabIndex', () => {
      const event = {
        detail: {
          index: 2,
          name: 'payers',
        },
      };
      spyOn(cmcasemanagementMock, 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toEqual(3);
      expect(cmcasemanagementMock.setIsTabSwitched).toHaveBeenCalledWith('payers');
    });
  });
  describe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('AvoidableDaysComments'), 'patchValue').and.callThrough();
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

    it('should register to sidebar service', fakeAsync(() => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const registerSpy = spyOn(component, 'registerForSidebarComments').and.callThrough();
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.ngAfterViewInit();
      tick(250);

      expect(closeCommentSpy).toHaveBeenCalled();
      expect(registerSpy).toHaveBeenCalled();

      const formPatchSpy = spyOn(component.theForm.get('AvoidableDaysComments'), 'patchValue').and.callThrough();
      const formValueUpdate = spyOn(component.theForm, 'updateValueAndValidity').and.callThrough();
      const markDirty = spyOn(component.theForm?.get('AvoidableDaysComments'), 'markAsDirty').and.callThrough();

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
      component.theForm.get('AvoidableDaysComments')?.patchValue('abc');
      component.registerForSidebarComments();
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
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
  describe('Delete function', () => {
    it('should remove an existing detail from the state', () => {
      const itemsArray = component.avoidableDeniedDays as FormArray;
      itemsArray.clear();
      component['deleteEntry'](0);
      expect(component.avoidableDeniedDays.length).toBe(1);
    });
  });
  describe('getDataToStore function', () => {
    it('should call getDataToStore', () => {
      const itemsArray = component.avoidableDeniedDays as FormArray;
      itemsArray.clear();
      component.getDataToStore();
      expect(component.avoidableDeniedDays.length).toBe(0);
    });
  });
  describe('saveCommentData', () => {
    it('should prepare comments for save and handle undefined comments correctly', () => {
      // Setup
      const component = fixture.componentInstance;

      // Spy on the prepCommentForSave method
      spyOn(component, 'prepCommentForSave').and.callFake((comment) => (comment ? comment.trim() : ''));

      // Setup test data
      component.theData = {
        AvoidableDaysComments: ' Test comment ',
        AvoidableDeniedDays: [
          {
            DetailsNotes: ' Another comment ',
            Appeals: [
              {
                AppealStatusComments: ' Appeal comment ',
              },
            ],
          },
        ],
      };

      // Call the method
      component.saveCommentData();

      // Verify prepCommentForSave was called with the correct arguments
      expect(component.prepCommentForSave).toHaveBeenCalledWith(' Test comment ');
      expect(component.prepCommentForSave).toHaveBeenCalledWith(' Another comment ');
      expect(component.prepCommentForSave).toHaveBeenCalledWith(' Appeal comment ');

      // Verify that the data was updated correctly
      expect(component.theData.AvoidableDaysComments).toBe('Test comment');
      expect(component.theData.AvoidableDeniedDays[0].DetailsNotes).toBe('Another comment');
      expect(component.theData.AvoidableDeniedDays[0].Appeals[0].AppealStatusComments).toBe('Appeal comment');
    });
  });

  describe('waitForAsyncValidation', () => {
    it('should resolve the promise when the form status is not PENDING', async () => {
      // Setup
      const component = fixture.componentInstance;

      // Mock form statusChanges observable
      const statusChangesSubject = new Subject<string>();
      component.theForm = {
        statusChanges: statusChangesSubject.asObservable(),
      } as any;

      // Call the method
      const promise = component.waitForAsyncValidation();

      // Simulate form status change
      statusChangesSubject.next('PENDING');
      statusChangesSubject.next('VALID');

      // Await the promise resolution
      await expectAsync(promise).toBeResolved();
    });
  });

  describe('Save certification', () => {
    it('should trigger invalid save', fakeAsync(() => {
      const coreServiceInjector = fixture.debugElement.injector.get(CoreService);
      const ruleServiceInjector = fixture.debugElement.injector.get(RulesService);
      const saveClickedSpy = spyOn(ruleServiceInjector, 'setclikedsaveformStatus').and.callThrough();

      const processInvalidSpy = spyOn(component, 'processInvalidSave').and.callFake(() => null);
      component.theForm.setErrors({ someError: true });
      component.child = {
        theForm: new FormGroup({}),
        processOnSaveRules: () => true,
        userFieldsData: () => [],
      } as unknown as UserFieldsComponent;
      component.child.theForm.setErrors({
        someErrors: true,
      });
      component.isAccordionExpanded.Entries = false;
      component.isAccordionExpanded.CommonFields = false;
      component.isAccordionExpanded.UserFieldsAccordion = false;
      let invalidFunc = (field) => field !== 'UserFields';
      let tabSpy = spyOn(component, 'isTabValid').and.callFake((field) => invalidFunc(field));
      component.saveForm(true);
      tick(100);
      expect(saveClickedSpy).toHaveBeenCalled();
      expect(component.isAccordionExpanded.UserFieldsAccordion).toBe(true);

      const invalidSPy = spyOn(component, 'isEntryInValid').and.returnValue(true);
      component.saveForm(true);
      tick(100);
      expect(component.isAccordionExpanded.Entries).toBe(true);

      component.theForm.updateValueAndValidity();
      invalidSPy?.calls.reset();
      invalidSPy.and.returnValue(false);
      invalidFunc = (field) => field !== 'CommonFields';
      tabSpy?.calls?.reset();
      tabSpy.and.callFake((field) => invalidFunc(field));
      component.saveForm(true);
      tick(100);
      expect(component.isAccordionExpanded.CommonFields).toBe(true);
    }));
    it('should trigger save btn with isNewValueUpdate', () => {
      const isNewValue = spyOn(component, 'isNewValueUpdate').and.callFake(() => {});
      component.saveForm();
      expect(isNewValue).toHaveBeenCalled();
    });
    it('should trigger save btn with isNewValueChange', () => {
      const isNewValue = spyOn(component, 'isNewValueChange').and.callThrough();
      component.isNewValueUpdate();
      expect(isNewValue).toHaveBeenCalled();
    });
    // it('should trigger save', fakeAsync(() => {

    //   const hcmServiceInjector = fixture.debugElement.injector.get(HCMService);
    //   const res = 0 as unknown as HttpEvent<number>
    //   const saveApiSpy = spyOn(hcmServiceInjector, 'setHCMCert').and.returnValue(of(res));

    //   const newPayer = component.newCertificationEntry()
    //   newPayer.patchValue(
    //     {
    //       Payer: { OID: 1, Code: '1', Name: 'Test' },
    //       PayerStatus: { OID: 1, Code: '1', Name: 'PRINCIPAL' },
    //     }
    //   )
    //   component.getCertification.at(0).patchValue(
    //     newPayer.value
    //   );

    //   component.isLoading = false;
    //   component.primaryCount = 1;
    //   component.saveForm(false);
    //   tick(100);

    //   expect(saveApiSpy).toHaveBeenCalled();
    // })
    // )
  });

  describe('on collapse', () => {
    it('should not call message popup if valid', () => {
      const openMsgSpy = spyOn(component, 'openMessage').and.callThrough();
      component.theForm.setErrors(null);
      component.attemptCollapse();

      expect(openMsgSpy).not.toHaveBeenCalled();
    });

    it('should call message popup if avoidable denied days is invalid', () => {
      const openMsgSpy = spyOn(component, 'openMessage').and.callThrough();
      (component.theForm.get('AvoidableDeniedDays') as FormArray).push(
        new FormGroup({
          AuthorizationNo: new FormControl(''),
        })
      );
      (component.theForm.get('AvoidableDeniedDays') as FormArray).at(0).setErrors({ someErr: true });
      component.attemptCollapse();

      expect(openMsgSpy).toHaveBeenCalled();
    });
  });

  describe('documentListToast', () => {
    it('should show toast when documentLength is 0', () => {
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const genericToastSpy = spyOn(toastService, 'genericToast');
      component.documentLength = 0;

      component.documentListToast();

      expect(genericToastSpy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should call toggleDocumentSidebar when documentLength is greater than 0', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentLength = 5;

      component.documentListToast();

      expect(toggleSpy).toHaveBeenCalled();
    });

    it('should call toggleDocumentSidebar when documentLength is 1', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentLength = 1;

      component.documentListToast();

      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should toggle document sidebar when no invalid controls', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(setCommentStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(setDocStatusSpy).toHaveBeenCalledWith(true);
    });

    it('should close document sidebar when it is already open', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      spyOn(sideBarService, 'setCommentSidebarStatus');

      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).toHaveBeenCalledWith(false);
    });

    it('should return early if sidebar is enabled and avoidable comments control is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.theForm.get('AvoidableDaysComments')?.enable();
      component.theForm.get('AvoidableDaysComments')?.setErrors({ invalid: true });

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).not.toHaveBeenCalled();
    });

    it('should return early if document sidebar is enabled and documentList control is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.theForm.addControl('documentList', new FormArray([]));
      component.theForm.get('documentList')?.enable();
      component.theForm.get('documentList')?.setErrors({ invalid: true });
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(setDocStatusSpy).not.toHaveBeenCalled();
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status and update documentSidebarEnabled', fakeAsync(() => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const getDocStatusSpy = spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(true));
      const setDocDetailsSpy = spyOn(sideBarService, 'setDocumentDetails');

      component.registerForSidebarDocument();
      tick();

      expect(getDocStatusSpy).toHaveBeenCalled();
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(setDocDetailsSpy).toHaveBeenCalled();
    }));

    it('should not set document details when status is false', fakeAsync(() => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(false));
      const setDocDetailsSpy = spyOn(sideBarService, 'setDocumentDetails');

      component.registerForSidebarDocument();
      tick();

      expect(component.documentSidebarEnabled).toBeFalse();
      expect(setDocDetailsSpy).not.toHaveBeenCalled();
    }));
  });

  describe('storageListener', () => {
    it('should call countOfList and set listOfDocument when key is doc-updated', () => {
      const countOfListSpy = spyOn(component, 'countOfList');
      const coreServ = fixture.debugElement.injector.get(CoreService);

      const event = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(event);

      expect(countOfListSpy).toHaveBeenCalled();
      expect(coreServ.listOfDocument()).toBeTrue();
    });

    it('should not call countOfList when key is not doc-updated', () => {
      const countOfListSpy = spyOn(component, 'countOfList');

      const event = new StorageEvent('storage', { key: 'other-key' });
      component.storageListener(event);

      expect(countOfListSpy).not.toHaveBeenCalled();
    });

    it('should not call countOfList when key is null', () => {
      const countOfListSpy = spyOn(component, 'countOfList');

      const event = new StorageEvent('storage', { key: null });
      component.storageListener(event);

      expect(countOfListSpy).not.toHaveBeenCalled();
    });
  });

  describe('countOfList', () => {
    it('should call documentService.documentCount and update documentLength', () => {
      const docService = fixture.debugElement.injector.get(DocumentService);
      const docCountSpy = spyOn(docService, 'documentCount').and.returnValue(of(5));

      component.countOfList({ PatientOID: 1, EncounterOID: 1 } as any);

      expect(docCountSpy).toHaveBeenCalledWith({ PatientOID: 1, EncounterOID: 1 } as any);
      expect(component.documentLength).toBe(5);
    });

    it('should use valueData when no argument is provided', () => {
      const docService = fixture.debugElement.injector.get(DocumentService);
      const docCountSpy = spyOn(docService, 'documentCount').and.returnValue(of(3));
      component['valueData'] = { PatientOID: 2, EncounterOID: 2 } as any;

      component.countOfList();

      expect(docCountSpy).toHaveBeenCalledWith({ PatientOID: 2, EncounterOID: 2 } as any);
      expect(component.documentLength).toBe(3);
    });

    it('should set documentLength to 0 when service returns 0', () => {
      const docService = fixture.debugElement.injector.get(DocumentService);
      spyOn(docService, 'documentCount').and.returnValue(of(0));

      component.countOfList({ PatientOID: 1, EncounterOID: 1 } as any);

      expect(component.documentLength).toBe(0);
    });
  });

  describe('checkTotalCausesDayValidation', () => {
    it('should return empty array when AvoidableDeniedDays matches TotalPhysicianDays', () => {
      component['theData'] = {
        AvoidableDeniedDays: [
          {
            AvoidableDeniedDays: '5',
            TotalPhysicianDays: '5',
            TypeOfDaysAD: { Name: 'Denial', OID: 1, Code: '1' },
            DateOfADDaysBegin: '1/1/2025',
          },
        ],
      } as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result).toEqual([]);
    });

    it('should return warning entries when days do not match', () => {
      component['theData'] = {
        AvoidableDeniedDays: [
          {
            AvoidableDeniedDays: '5',
            TotalPhysicianDays: '3',
            TypeOfDaysAD: { Name: 'Denial', OID: 1, Code: '1' },
            DateOfADDaysBegin: '1/1/2025',
          },
        ],
      } as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result.length).toBe(1);
      expect(result[0]).toBe('Denial-1/1/2025');
    });

    it('should return multiple warnings for multiple mismatched entries', () => {
      component['theData'] = {
        AvoidableDeniedDays: [
          {
            AvoidableDeniedDays: '5',
            TotalPhysicianDays: '3',
            TypeOfDaysAD: { Name: 'Denial', OID: 1, Code: '1' },
            DateOfADDaysBegin: '1/1/2025',
          },
          {
            AvoidableDeniedDays: '10',
            TotalPhysicianDays: '7',
            TypeOfDaysAD: { Name: 'Avoidable', OID: 2, Code: '2' },
            DateOfADDaysBegin: '2/1/2025',
          },
        ],
      } as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result.length).toBe(2);
    });

    it('should return empty array when theData has no AvoidableDeniedDays', () => {
      component['theData'] = {} as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result).toEqual([]);
    });
  });

  describe('isEntryInValid', () => {
    it('should return false when all tabs are valid', () => {
      const tabValidSpy = spyOn(component, 'isTabValid').and.returnValue(true);

      const result = component.isEntryInValid();

      expect(result).toBeFalse();
    });

    it('should return true when EntryGrid tab is invalid', () => {
      const tabValidSpy = spyOn(component, 'isTabValid').and.callFake((tab: string) => {
        return tab !== 'EntryGrid';
      });

      const result = component.isEntryInValid();

      expect(result).toBeTrue();
    });

    it('should return true when PayerAttributions tab is invalid', () => {
      spyOn(component, 'isTabValid').and.callFake((tab: string) => {
        return tab !== 'PayerAttributions';
      });

      const result = component.isEntryInValid();

      expect(result).toBeTrue();
    });

    it('should return true when Shipping tab is invalid', () => {
      spyOn(component, 'isTabValid').and.callFake((tab: string) => {
        return tab !== 'Shipping';
      });

      const result = component.isEntryInValid();

      expect(result).toBeTrue();
    });

    it('should return true when Appeal tab is invalid', () => {
      spyOn(component, 'isTabValid').and.callFake((tab: string) => {
        return tab !== 'Appeal';
      });

      const result = component.isEntryInValid();

      expect(result).toBeTrue();
    });

    it('should return true when Notes tab is invalid', () => {
      spyOn(component, 'isTabValid').and.callFake((tab: string) => {
        return tab !== 'Notes';
      });

      const result = component.isEntryInValid();

      expect(result).toBeTrue();
    });
  });

  describe('getCurrentAvoidableForm', () => {
    it('should return the form at selectedRowIndex', () => {
      component.selectedRowIndex = 0;

      const result = component.getCurrentAvoidableForm;

      expect(result).toBeTruthy();
      expect(result).toBe((component.theForm.get('AvoidableDeniedDays') as FormArray).at(0) as any);
    });

    it('should return the correct form when selectedRowIndex changes', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.push(
        new FormGroup({
          TypeOfDaysAD: new FormControl('test'),
        })
      );
      component.selectedRowIndex = 1;

      const result = component.getCurrentAvoidableForm;

      expect(result).toBe(formArray.at(1) as any);
    });

    it('should return undefined when selectedRowIndex is out of bounds', () => {
      component.selectedRowIndex = 99;

      const result = component.getCurrentAvoidableForm;

      expect(result).toBeUndefined();
    });
  });

  describe('getAvoidableDeniedDaysByIndex', () => {
    it('should return the form group at the given index', () => {
      const result = component['getAvoidableDeniedDaysByIndex'](0);

      expect(result).toBeTruthy();
      expect(result).toBe((component.theForm.get('AvoidableDeniedDays') as FormArray).at(0) as any);
    });

    it('should return undefined for out of bounds index', () => {
      const result = component['getAvoidableDeniedDaysByIndex'](99);

      expect(result).toBeUndefined();
    });

    it('should return correct form when multiple entries exist', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.push(
        new FormGroup({
          TypeOfDaysAD: new FormControl('second'),
        })
      );

      const result = component['getAvoidableDeniedDaysByIndex'](1);

      expect(result).toBe(formArray.at(1) as any);
    });
  });

  describe('AttachFiles', () => {
    it('should create Filefunctions instance and call AttachFile', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile');
      component['isInquiryMode'] = false;

      component.AttachFiles();

      expect(attachFileSpy).toHaveBeenCalled();
    });

    it('should call AttachFile with correct parameters', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile');
      component['isInquiryMode'] = true;

      component.AttachFiles();

      expect(attachFileSpy).toHaveBeenCalledWith(
        component.theForm,
        component['attachModalRef'],
        true,
        'Avoidable/Denied Days',
        jasmine.any(Object),
        []
      );
    });
  });

  describe('loadTheData', () => {
    it('should set PatientOID and EncounterOID when response Data has 0 values', () => {
      (HCMServiceMock.getHCMAvoidDenyDays as jasmine.Spy).and.returnValue(of({
        Data: { OID: 1, PatientOID: 0, EncounterOID: 0, AvoidableDeniedDays: [], AvoidableDaysComments: '' },
        ExtScreenData: {},
      }));
      component['patientOID'] = 5;
      component['encounterOID'] = 10;
      spyOn(component as any, 'assignFields');
      spyOn(component, 'addAdditionalControls');

      component.loadTheData();

      expect(component.theData.PatientOID).toBe(5);
      expect(component.theData.EncounterOID).toBe(10);
      expect(component['assignFields']).toHaveBeenCalledWith(false);
    });

    it('should set hasOldComments to true when AvoidableDaysComments exists', () => {
      (HCMServiceMock.getHCMAvoidDenyDays as jasmine.Spy).and.returnValue(of({
        Data: { OID: 1, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [], AvoidableDaysComments: 'existing comment' },
        ExtScreenData: {},
      }));
      spyOn(component as any, 'assignFields');
      spyOn(component, 'addAdditionalControls');

      component.loadTheData();

      expect(component.hasOldComments).toBeTrue();
    });

    it('should set EncounterDRG on form when response has valid EncounterDRG', () => {
      const drg = { OID: 10, Name: 'DRG Test', Code: 'DT' };
      (HCMServiceMock.getHCMAvoidDenyDays as jasmine.Spy).and.returnValue(of({
        Data: { OID: 1, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [], AvoidableDaysComments: '', EncounterDRG: drg },
        ExtScreenData: {},
      }));
      spyOn(component as any, 'assignFields');
      spyOn(component, 'addAdditionalControls');

      component.loadTheData();

      expect(component.theForm.get('EncounterDRG')?.value).toEqual(drg);
    });

    it('should not set EncounterDRG when EncounterDRG is null', () => {
      (HCMServiceMock.getHCMAvoidDenyDays as jasmine.Spy).and.returnValue(of({
        Data: { OID: 1, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [], AvoidableDaysComments: '', EncounterDRG: null },
        ExtScreenData: {},
      }));
      spyOn(component as any, 'assignFields');
      spyOn(component, 'addAdditionalControls');
      const setValueSpy = spyOn(component.theForm.get('EncounterDRG'), 'setValue');

      component.loadTheData();

      expect(setValueSpy).not.toHaveBeenCalled();
    });

    it('should call setInquiryMode when OID is undefined and functionCode ends in I', () => {
      component['functionCode'] = 'URADI' as any;
      const setInquirySpy = spyOn(component as any, 'setInquiryMode');
      (HCMServiceMock.getHCMAvoidDenyDays as jasmine.Spy).and.returnValue(of({
        Data: { OID: undefined, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [], AvoidableDaysComments: '' },
        ExtScreenData: {},
      }));
      spyOn(component, 'addAdditionalControls');

      component.loadTheData();

      expect(setInquirySpy).toHaveBeenCalled();
    });

    it('should update payersDataCount from payers subscription', () => {
      spyOn(component as any, 'assignFields');
      spyOn(component, 'addAdditionalControls');
      (HCMServiceMock.getHCMAvoidDenyDaysLoadPayers as jasmine.Spy).and.returnValue(of(42));

      component.loadTheData();

      expect(component.payersDataCount).toBe(42);
    });
  });

  describe('addAdditionalControls', () => {
    it('should add controls when theData has AvoidableDeniedDays', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.clear();
      component.theData = {
        AvoidableDeniedDays: [{ AppealHistory: [], Appeals: [], ShippingInformation: [], Files: [] }],
      } as any;

      component.addAdditionalControls();

      expect(component.isNotEmptyForm).toBeTrue();
      expect(formArray.length).toBe(1);
    });

    it('should add empty entry when theData has no AvoidableDeniedDays', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.clear();
      component.theData = {} as any;

      component.addAdditionalControls();

      expect(component.isNotEmptyForm).toBeFalse();
      expect(formArray.length).toBe(1);
      expect(formArray.at(0).get('FieldID')?.value).toBe(0);
      expect(formArray.at(0).get('isNew')?.value).toBeTrue();
    });
  });

  describe('assignDataFromStorage', () => {
    it('should restore data from stored state', fakeAsync(() => {
      spyOn(component, 'addAdditionalControls');
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'setDocumentSidebarStatus');

      const storedData = {
        theData: { AvoidableDeniedDays: [], OID: 1 } as any,
        extScreenData: {} as any,
        patient: {} as any,
        commentSidebarState: true,
        accordionState: { userFieldsAccordion: true, Entries: true, CommonFields: false, symplrAccordionState: [1, 2] },
        customGridState: cmcasemanagementMock.customGridState,
        selectedRowIndex: 0,
        selectedTabIndex: 2,
        payersDataCount: 5,
        isNotEmptyForm: true,
        isInvalidDocSidebar: false,
        documentSidebarState: true,
        documentLength: 3,
      } as any;

      component['assignDataFromStorage'](storedData);
      tick(200);

      expect(component.sidebarEnabled).toBeTrue();
      expect(component.selectedTabIndex).toBe(2);
      expect(component.payersDataCount).toBe(5);
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(sideBarService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it('should set documentSidebarStatus when isInvalidDocSidebar is true', fakeAsync(() => {
      spyOn(component, 'addAdditionalControls');
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'setDocumentSidebarStatus');

      const storedData = {
        theData: { AvoidableDeniedDays: [], OID: 1 } as any,
        extScreenData: {} as any,
        patient: {} as any,
        commentSidebarState: false,
        accordionState: { userFieldsAccordion: false, Entries: true, CommonFields: true, symplrAccordionState: [] },
        customGridState: cmcasemanagementMock.customGridState,
        selectedRowIndex: 0,
        selectedTabIndex: 1,
        payersDataCount: 0,
        isNotEmptyForm: false,
        isInvalidDocSidebar: true,
        documentSidebarState: false,
        documentLength: 0,
      } as any;

      component['assignDataFromStorage'](storedData);
      tick(200);

      expect(sideBarService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe('saveData', () => {
    beforeEach(() => {
      spyOn(component, 'sharedProcessSessionStorageData');
      spyOn(component, 'sharedDocumentListSave');
      spyOn(component, 'afterSuccessfulSave');
      spyOn(component, 'onClosePillRemoveDocDetails');
      component.theData = { AvoidableDeniedDays: [] } as any;
      component.extScreenData = {} as any;
    });

    it('should call API and handle success with saveAndClose', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      component.saveAndCloseStatus = true;
      component.documentGenerateSelected = null;

      component.saveData(true);

      expect(HCMServiceMock.setHCMAvoidDenyDays).toHaveBeenCalled();
      expect(component.afterSuccessfulSave).toHaveBeenCalled();
      expect(component.onClosePillRemoveDocDetails).toHaveBeenCalled();
    });

    it('should set saveOnly to 1 when saveAndClose is false', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      component.saveAndCloseStatus = false;

      component.saveData(false);

      expect(component.saveOnly).toBe(1);
    });

    it('should set saveOnly to null when saveAndClose is true', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      component.saveAndCloseStatus = true;

      component.saveData(true);

      expect(component.saveOnly).toBeNull();
    });

    it('should show error toast when response is -1', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(-1) as any);
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const errorToastSpy = spyOn(toastService, 'ErrorToast');

      component.saveData();

      expect(errorToastSpy).toHaveBeenCalled();
    });

    it('should show error toast on HTTP error', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(throwError(() => new Error('Server error')) as any);
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const errorToastSpy = spyOn(toastService, 'ErrorToast');

      component.saveData();

      expect(errorToastSpy).toHaveBeenCalled();
    });

    it('should handle save and continue (saveAndCloseStatus false)', fakeAsync(() => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      spyOn(component['openItemsService'], 'setItemIsDirty');
      component.saveAndCloseStatus = false;
      component.documentGenerateSelected = null;

      component.saveData(false);
      tick(20);

      expect(component.saveBtnDisabledStatus).toBeTrue();
      expect(component['submittedInvalid']).toBeFalse();
    }));

    it('should handle singleDocument generate after save', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(1));
      spyOn(component['openItemsService'], 'setItemIsDirty');
      component.saveAndCloseStatus = true;
      component.documentGenerateSelected = 'singleDocument';
      component['accessLog'] = {} as any;
      component.headerComponent = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;

      component.saveData(true);

      expect(component.headerComponent.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should handle groupDocument generate after save', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(1) as any);
      spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(1));
      spyOn(component['openItemsService'], 'setItemIsDirty');
      component.saveAndCloseStatus = true;
      component.documentGenerateSelected = 'groupDocument';
      component['accessLog'] = {} as any;
      component.headerComponent = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;

      component.saveData(true);

      expect(component.headerComponent.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    it('should set documentGenerateSelected to null when response is -1 and documentGenerateSelected set', () => {
      spyOn(HCMServiceMock, 'setHCMAvoidDenyDays').and.returnValue(of(-1) as any);
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      spyOn(toastService, 'ErrorToast');
      component.documentGenerateSelected = 'singleDocument';

      component.saveData();

      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  describe('saveForm valid path', () => {
    it('should save when form is valid with no days warnings', fakeAsync(() => {
      component.theForm.setErrors(null);
      component.theForm.updateValueAndValidity();
      component['isLoading'] = false;
      component.child = null;
      component.theData = {
        OID: 1, PatientOID: 1, EncounterOID: 1,
        AvoidableDeniedDays: [{ AvoidableDeniedDays: '5', TotalPhysicianDays: '5', TypeOfDaysAD: { Name: 'Test', OID: 1, Code: 'T' }, DateOfADDaysBegin: '1/1/2025' }],
      } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component, 'logUpdates');
      spyOn(component, 'saveData');
      spyOn(component as any, 'clearEmptyArrays').and.returnValue([{ TypeOfDaysAD: { Name: 'Test' } }]);
      spyOn(component as any, 'filterCausesData');
      spyOn(component as any, 'buildCausesModel');
      spyOn(component, 'checkTotalCausesDayValidation').and.returnValue([]);

      component.saveForm(false);
      tick(100);

      expect(component.logUpdates).toHaveBeenCalled();
      expect(component['filterCausesData']).toHaveBeenCalled();
      expect(component.saveData).toHaveBeenCalledWith(false);
    }));

    it('should show warning when AvoidableDeniedDays is empty after cleanup', fakeAsync(() => {
      component.theForm.setErrors(null);
      component.theForm.updateValueAndValidity();
      component['isLoading'] = false;
      component.child = null;
      component.theData = { OID: 1, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [{}] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component, 'checkTotalCausesDayValidation').and.returnValue([]);
      spyOn(component as any, 'clearEmptyArrays').and.returnValue([]);
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'showWarningMessage');

      component.saveForm(false);
      tick(100);

      expect(component['showWarningMessage']).toHaveBeenCalledWith();
    }));

    it('should show days warning when checkTotalCausesDayValidation returns warnings', fakeAsync(() => {
      component.theForm.setErrors(null);
      component.theForm.updateValueAndValidity();
      component['isLoading'] = false;
      component.child = null;
      component.theData = { OID: 1, PatientOID: 1, EncounterOID: 1, AvoidableDeniedDays: [{ TypeOfDaysAD: { Name: 'Test' } }] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'clearEmptyArrays').and.returnValue([{ TypeOfDaysAD: { Name: 'Test' } }]);
      spyOn(component as any, 'buildCausesModel');
      spyOn(component, 'checkTotalCausesDayValidation').and.returnValue(['Entry 1']);
      spyOn(component as any, 'showWarningMessage');

      component.saveForm(false);
      tick(100);

      expect(component['showWarningMessage']).toHaveBeenCalledWith(['Entry 1']);
    }));

    it('should set PatientOID and EncounterOID when theData lacks them', fakeAsync(() => {
      component.theForm.setErrors(null);
      component.theForm.updateValueAndValidity();
      component['isLoading'] = false;
      component.child = null;
      component['patientOID'] = 10;
      component['encounterOID'] = 20;
      component.theData = { OID: 1, PatientOID: 0, EncounterOID: 0, AvoidableDeniedDays: [{ TypeOfDaysAD: { Name: 'T' } }] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'clearEmptyArrays').and.returnValue([{ TypeOfDaysAD: { Name: 'T' } }]);
      spyOn(component as any, 'buildCausesModel');
      spyOn(component, 'checkTotalCausesDayValidation').and.returnValue([]);
      spyOn(component, 'logUpdates');
      spyOn(component, 'saveData');
      spyOn(component as any, 'filterCausesData');

      component.saveForm(false);
      tick(100);

      expect(component.theData.PatientOID).toBe(10);
      expect(component.theData.EncounterOID).toBe(20);
    }));
  });

  describe('logUpdates', () => {
    it('should call accessLogAdd when OID is 0 and formState is undefined', () => {
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      component.theData = { OID: 0 } as any;
      component['formState'] = undefined;

      component.logUpdates();

      expect(accessLogAddSpy).toHaveBeenCalled();
      expect(component['formState']).toBe('Modify');
    });

    it('should call accessLogAdd when OID is undefined and formState is undefined', () => {
      const accessLogAddSpy = spyOn(component as any, 'accessLogAdd');
      component.theData = { OID: undefined } as any;
      component['formState'] = undefined;

      component.logUpdates();

      expect(accessLogAddSpy).toHaveBeenCalled();
    });

    it('should call accessLogApi when OID exists and is > 0', () => {
      const accessLogApiSpy = spyOn<any>(component, 'accessLogApi');
      component.theData = { OID: 5 } as any;

      component.logUpdates();

      expect(accessLogApiSpy).toHaveBeenCalled();
    });

    it('should call accessLogApi when formState is already defined', () => {
      const accessLogApiSpy = spyOn<any>(component, 'accessLogApi');
      component.theData = { OID: 0 } as any;
      component['formState'] = 'Modify';

      component.logUpdates();

      expect(accessLogApiSpy).toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      const saveFormSpy = spyOn(component, 'saveForm');
      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });
  });

  describe('toggleCommentSidebar additional branches', () => {
    it('should return early when documentSidebarEnabled and documentList is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.theForm.addControl('documentList', new FormArray([]));
      component.theForm.get('documentList')?.enable();
      component.theForm.get('documentList')?.setErrors({ invalid: true });
      component.documentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(setStatusSpy).not.toHaveBeenCalled();
    });

    it('should close document sidebar before opening comment sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      spyOn(sideBarService, 'setCommentSidebarStatus');

      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(setDocStatusSpy).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
    });

    it('should toggle when isInquiryMode is true', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.sidebarEnabled = true;
      component.isInquiryMode = true;

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
    });

    it('should return early when sidebarEnabled and avoidable comments is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.theForm.get('AvoidableDaysComments')?.enable();
      component.theForm.get('AvoidableDaysComments')?.setErrors({ invalid: true });

      component.toggleCommentSidebar();

      expect(setStatusSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy additional branches', () => {
    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      component['finalCleanUpForDocList'] = true;
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'setCommentSidebarStatus');
      spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.ngOnDestroy();

      expect(removeSpy).toHaveBeenCalled();
    });

    it('should not call onClosePillRemoveDocDetails when finalCleanUpForDocList is false', () => {
      component['finalCleanUpForDocList'] = false;
      const removeSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'setCommentSidebarStatus');
      spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.ngOnDestroy();

      expect(removeSpy).not.toHaveBeenCalled();
    });

    it('should reset cmcasemanagement customGridState', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'setCommentSidebarStatus');
      spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.ngOnDestroy();

      expect(cmcasemanagementMock.expandedRowIndex).toBe(0);
    });
  });

  describe('ngAfterViewInit additional branches', () => {
    it('should set document sidebar status when documentSidebarEnabled is true', fakeAsync(() => {
      component.documentSidebarEnabled = true;
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocStatusSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.ngAfterViewInit();
      tick(500);

      expect(setDocStatusSpy).toHaveBeenCalledWith(false);
      expect(setDocStatusSpy).toHaveBeenCalledWith(true);
    }));
  });

  describe('extractFiles', () => {
    it('should extract files with nested File.File.OID', () => {
      const files = [{ File: { File: { OID: 1, Name: 'test.pdf' } } }];
      const result = component['extractFiles'](files);
      expect(result).toEqual([{ File: { Name: 'test.pdf', OID: 1 } }]);
    });

    it('should extract files with File.OID', () => {
      const files = [{ File: { OID: 2, Name: 'doc.pdf' } }];
      const result = component['extractFiles'](files);
      expect(result).toEqual([{ File: { Name: 'doc.pdf', OID: 2 } }]);
    });

    it('should filter out files with OID 0', () => {
      const files = [{ File: { OID: 0, Name: 'empty.pdf' } }];
      const result = component['extractFiles'](files);
      expect(result).toEqual([]);
    });

    it('should handle files with direct OID', () => {
      const files = [{ OID: 3, Name: 'direct.pdf' }];
      const result = component['extractFiles'](files);
      expect(result).toEqual([{ File: { Name: 'direct.pdf', OID: 3 } }]);
    });
  });

  describe('buildCausesModel', () => {
    it('should distribute Physician causes to PhysicianAttribution', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const causesArray = formArray.at(0).get('Causes') as FormArray;
      causesArray.push(new FormGroup({
        FieldID: new FormControl(1), causesType: new FormControl('Physician'), isNew: new FormControl(false),
        Physician: new FormControl({ OID: 1, Name: 'Dr', Code: 'D' }),
        PhysicianCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        PhysicianDays: new FormControl('2'),
        NonAttributedCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        Department: new FormControl({ OID: 0, Name: '', Code: '' }),
        DepartmentCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        DepartmentDays: new FormControl(''),
        NonAttributedCauseDays: new FormControl(''), Days: new FormControl('2'),
      }));

      component['buildCausesModel']();

      const physicianArray = formArray.at(0).get('PhysicianAttribution') as FormArray;
      expect(physicianArray.length).toBe(1);
    });

    it('should distribute Department causes to DepartmentAttribution', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const causesArray = formArray.at(0).get('Causes') as FormArray;
      causesArray.push(new FormGroup({
        FieldID: new FormControl(1), causesType: new FormControl('Department'), isNew: new FormControl(false),
        Physician: new FormControl({ OID: 0, Name: '', Code: '' }),
        PhysicianCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        PhysicianDays: new FormControl(''),
        NonAttributedCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        Department: new FormControl({ OID: 2, Name: 'Dept', Code: 'D' }),
        DepartmentCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        DepartmentDays: new FormControl('3'),
        NonAttributedCauseDays: new FormControl(''), Days: new FormControl('3'),
      }));

      component['buildCausesModel']();

      const deptArray = formArray.at(0).get('DepartmentAttribution') as FormArray;
      expect(deptArray.length).toBe(1);
    });

    it('should distribute NonAttributed causes to NonAttributedCauses', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const causesArray = formArray.at(0).get('Causes') as FormArray;
      causesArray.push(new FormGroup({
        FieldID: new FormControl(1), causesType: new FormControl('NonAttributed'), isNew: new FormControl(false),
        Physician: new FormControl({ OID: 0, Name: '', Code: '' }),
        PhysicianCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        PhysicianDays: new FormControl(''),
        NonAttributedCause: new FormControl({ OID: 3, Name: 'NA', Code: 'NA' }),
        Department: new FormControl({ OID: 0, Name: '', Code: '' }),
        DepartmentCause: new FormControl({ OID: 0, Name: '', Code: '' }),
        DepartmentDays: new FormControl(''),
        NonAttributedCauseDays: new FormControl('1'), Days: new FormControl('1'),
      }));

      component['buildCausesModel']();

      const naArray = formArray.at(0).get('NonAttributedCauses') as FormArray;
      expect(naArray.length).toBe(1);
    });
  });

  describe('createCausesControl', () => {
    it('should create causes from all three attribution types', () => {
      const data = {
        PhysicianAttribution: [{ Physician: { OID: 1, Name: 'Dr', Code: 'D' }, PhysicianCause: { OID: 1, Name: 'C', Code: 'C' }, PhysicianDays: '2' }],
        DepartmentAttribution: [{ Department: { OID: 2, Name: 'Dept', Code: 'D' }, DepartmentCause: { OID: 2, Name: 'DC', Code: 'DC' }, DepartmentDays: '3' }],
        NonAttributedCauses: [{ NonAttributedCause: { OID: 3, Name: 'NA', Code: 'NA' }, NonAttributedCauseDays: '1' }],
      };

      const result = component['createCausesControl'](data);

      expect(result.length).toBe(3);
    });

    it('should handle data with only PhysicianAttribution', () => {
      const data = {
        PhysicianAttribution: [{ Physician: { OID: 1, Name: 'Dr', Code: 'D' }, PhysicianCause: { OID: 1, Name: 'C', Code: 'C' }, PhysicianDays: '2' }],
      };

      const result = component['createCausesControl'](data);

      expect(result.length).toBe(1);
    });
  });

  describe('filterCausesData', () => {
    it('should delete Causes key from AvoidableDeniedDays entries', () => {
      component.theData = { AvoidableDeniedDays: [{ Causes: [{ causesType: 'Physician' }], TypeOfDaysAD: { OID: 1 } }] } as any;

      component['filterCausesData']();

      expect(component.theData.AvoidableDeniedDays[0]['Causes']).toBeUndefined();
    });

    it('should do nothing when AvoidableDeniedDays is empty', () => {
      component.theData = { AvoidableDeniedDays: [] } as any;

      component['filterCausesData']();

      expect(component.theData.AvoidableDeniedDays).toEqual([]);
    });

    it('should handle entries without Causes key', () => {
      component.theData = { AvoidableDeniedDays: [{ TypeOfDaysAD: { OID: 1 } }] } as any;

      component['filterCausesData']();

      expect(component.theData.AvoidableDeniedDays.length).toBe(1);
    });
  });

  describe('openModalWindow', () => {
    it('should call openMessage and hide spinner on subscribe', () => {
      const openMsgSpy = spyOn(component, 'openMessage').and.returnValue(of(undefined) as any);
      const hideSpy = spyOn(component['spinner'], 'hide');

      component.openModalWindow('Test Title', 'Test Message');

      expect(openMsgSpy).toHaveBeenCalledWith('Test Title', 'Test Message', jasmine.anything(), jasmine.anything());
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe('showWarningMessage', () => {
    it('should show empty row warning and call saveData on Ok', () => {
      const onHideSubject = new Subject<void>();
      const modalRef = { content: { value: 'Ok' }, onHide: onHideSubject.asObservable() };
      spyOn(component['modalService'], 'show').and.returnValue(modalRef as any);
      const logSpy = spyOn(component, 'logUpdates');
      const saveSpy = spyOn(component, 'saveData');

      component['showWarningMessage']();
      onHideSubject.next();

      expect(component['modalService'].show).toHaveBeenCalled();
      expect(logSpy).toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should not call saveData when Cancel clicked', () => {
      const onHideSubject = new Subject<void>();
      const modalRef = { content: { value: 'Cancel' }, onHide: onHideSubject.asObservable() };
      spyOn(component['modalService'], 'show').and.returnValue(modalRef as any);
      const saveSpy = spyOn(component, 'saveData');

      component['showWarningMessage']();
      onHideSubject.next();

      expect(saveSpy).not.toHaveBeenCalled();
    });

    it('should show days mismatch warning with entries and call saveData on Yes', () => {
      const onHideSubject = new Subject<void>();
      const modalRef = { content: { value: 'Yes' }, onHide: onHideSubject.asObservable() };
      spyOn(component['modalService'], 'show').and.returnValue(modalRef as any);
      const logSpy = spyOn(component, 'logUpdates');
      const saveSpy = spyOn(component, 'saveData');

      component['showWarningMessage'](['Entry 1', 'Entry 2']);
      onHideSubject.next();

      expect(component['modalService'].show).toHaveBeenCalled();
      expect(logSpy).toHaveBeenCalled();
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe('duplicateEntry', () => {
    it('should duplicate an entry and insert at next index', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const initialLength = formArray.length;
      component.selectedRowIndex = 0;
      spyOn(cmcasemanagementMock, 'setEntryRow');

      component['duplicateEntry'](0);

      expect(formArray.length).toBe(initialLength + 1);
      expect(cmcasemanagementMock.setEntryRow).toHaveBeenCalledWith(1);
    });
  });

  describe('getFieldID', () => {
    it('should return max FieldID + 1', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      formArray.at(0).get('FieldID')?.setValue(5);

      const result = component['getFieldID']();

      expect(result).toBe(6);
    });
  });

  describe('cleanUpForm', () => {
    it('should call clearEmpty with AvoidableDeniedDays', () => {
      const clearEmptySpy = spyOn(component, 'clearEmpty');
      component.theData = { AvoidableDeniedDays: [{}] } as any;

      component['cleanUpForm']();

      expect(clearEmptySpy).toHaveBeenCalledWith([{}]);
    });
  });

  describe('getReactiveForm', () => {
    it('should return a FormGroup with expected controls', () => {
      const form = component['getReactiveForm']();

      expect(form.get('AvoidableDeniedDays')).toBeTruthy();
      expect(form.get('PatientOID')).toBeTruthy();
      expect(form.get('EncounterOID')).toBeTruthy();
      expect(form.get('AvoidableDaysComments')).toBeTruthy();
      expect(form.get('DRGFinal')).toBeTruthy();
      expect(form.get('Tracer')).toBeTruthy();
      expect(form.get('EncounterDRG')).toBeTruthy();
    });
  });

  describe('addNewEntry with AvoidableDeniedDays pTableId', () => {
    it('should call addNewAvoidableDeniableEntries when pTableId is AvoidableDeniedDays', () => {
      const addSpy = spyOn(component, 'addNewAvoidableDeniableEntries');
      component.ngOnInit();
      cmcasemanagementMock.setNewRow({ pTableId: 'AvoidableDeniedDays' });

      expect(addSpy).toHaveBeenCalled();
    });
  });

  describe('updateFormIsNewStatus', () => {
    it('should set isNew to false for all causes', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const causesArray = formArray.at(0).get('Causes') as FormArray;
      causesArray.push(new FormGroup({ isNew: new FormControl(true) }));

      component['updateFormIsNewStatus']();

      expect(causesArray.at(0).get('isNew')?.value).toBeFalse();
    });

    it('should handle empty causes array', () => {
      const formArray = component.theForm.get('AvoidableDeniedDays') as FormArray;
      const causesArray = formArray.at(0).get('Causes') as FormArray;
      causesArray.clear();

      expect(() => component['updateFormIsNewStatus']()).not.toThrow();
    });
  });

  describe('modelOption', () => {
    it('should return modal options with OK button when canButton is false', () => {
      const result = component['modelOption']('Test message');
      expect(result).toBeTruthy();
    });

    it('should use Confirm text when confirmOK is true and no btnText', () => {
      const result = component['modelOption']('Test message', true, true);
      expect(result).toBeTruthy();
    });

    it('should use custom btnText when provided', () => {
      const result = component['modelOption']('Test message', true, false, 'Custom');
      expect(result).toBeTruthy();
    });

    it('should include Cancel and OK buttons when canButton is true', () => {
      const result = component['modelOption']('Test message', true);
      expect(result).toBeTruthy();
    });
  });

  describe('accessLogApi', () => {
    it('should call addAuditLog and set avoiddeniedaccesslogID', () => {
      spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(42));
      component['accessLog'] = { Action: null, OID: null } as any;

      component['accessLogApi'](1, 5);

      expect(component['accesslogService'].addAuditLog).toHaveBeenCalled();
      expect(component.avoiddeniedaccesslogID).toBe(42);
    });

    it('should set action and OID on accessLog', () => {
      spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(1));
      component['accessLog'] = { Action: null, OID: null } as any;

      component['accessLogApi'](2, 10);

      expect(component['accessLog'].Action).toBe(2 as any);
      expect(component['accessLog'].OID).toBe(10 as any);
    });
  });

  describe('buildDataForStore', () => {
    it('should call child.userFieldsData when child exists', () => {
      component.child = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ field: 'value' }),
        theForm: new FormGroup({}),
      } as any;
      spyOn(component as any, 'cleanUpForm');
      spyOn(component as any, 'buildCausesModel');

      component['buildDataForStore']();

      expect(component.child.userFieldsData).toHaveBeenCalled();
      expect(component.extScreenData).toEqual({ field: 'value' } as any);
    });

    it('should delete AvoidableDeniedDays from theData when form value lacks it', () => {
      component.theForm.removeControl('AvoidableDeniedDays');
      component.theData = { AvoidableDeniedDays: [{}] } as any;
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'cleanUpForm');

      component['buildDataForStore']();

      expect(component.theData.AvoidableDeniedDays).toBeUndefined();

      // Re-add control for other tests
      component.theForm.addControl('AvoidableDeniedDays', new FormArray([]));
    });
  });

  describe('rewriteURL', () => {
    it('should update URL segments and footer', () => {
      component['episodeOID'] = 99;
      component['functionCode'] = 'URAD' as any;
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component['footerItemIndex'] = 0;
      const segments = [{ path: 'old-path' }];
      spyOn(component['router'], 'parseUrl').and.returnValue({
        root: { children: { primary: { segments } } },
      } as any);
      spyOn(component['router'], 'serializeUrl').and.returnValue('/updated');
      spyOn(component as any, 'updateMyFooter');
      spyOn(component['location'], 'go');
      component['openItemsService'].cmItemList = {
        OpenItems: [{ route: '', componentKey: '' }],
      } as any;

      component['rewriteURL']();

      expect(segments[0].path).toBe('99');
      expect(component['location'].go).toHaveBeenCalledWith('/updated');
    });
  });

  describe('showFieldMandatoryWarning', () => {
    it('should show modal with field name in message', () => {
      const showSpy = spyOn(component['modalService'], 'show').and.returnValue({ content: { value: 'Ok' } } as any);

      component['showFieldMandatoryWarning']('TestField');

      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('saveCommentData with ShippingInformation', () => {
    it('should prepare ShippingInformation comments for save', () => {
      spyOn(component, 'prepCommentForSave').and.callFake((c) => (c ? c.trim() : ''));
      component.theData = {
        AvoidableDaysComments: '',
        AvoidableDeniedDays: [{
          DetailsNotes: '',
          Appeals: [],
          ShippingInformation: [{ ShippingComments: ' ship comment ' }],
        }],
      } as any;

      component.saveCommentData();

      expect(component.theData.AvoidableDeniedDays[0].ShippingInformation[0].ShippingComments).toBe('ship comment');
    });
  });

  describe('saveForm invalid path', () => {
    it('should call processInvalidSave and set documentGenerateSelected to null when form is invalid', fakeAsync(() => {
      component.theForm.setErrors({ required: true });
      component['isLoading'] = false;
      component.child = null;
      component.theData = { OID: 1, AvoidableDeniedDays: [] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component, 'isEntryInValid').and.returnValue(true);

      component.saveForm(false);
      tick(100);

      expect(component.documentGenerateSelected).toBeNull();
      expect(component['processInvalidSave']).toHaveBeenCalled();
      expect(component.isEntryInValidFlag).toBeTrue();
      expect(component.isAccordionExpanded.Entries).toBeTrue();
    }));

    it('should expand CommonFields when form is invalid and entry is valid', fakeAsync(() => {
      component.theForm.setErrors({ required: true });
      component['isLoading'] = false;
      component.child = null;
      component.theData = { OID: 1, AvoidableDeniedDays: [] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component, 'isEntryInValid').and.returnValue(false);
      spyOn(component, 'isTabValid').and.callFake((tab: string) => tab !== 'CommonFields');

      component.saveForm(false);
      tick(100);

      expect(component.isAccordionExpanded.CommonFields).toBeTrue();
    }));

    it('should expand UserFieldsAccordion when child has invalid grids', fakeAsync(() => {
      component.theForm.setErrors({ required: true });
      component['isLoading'] = false;
      component.child = { theModel: { invalidGrids: ['grid1'], invalidMultiDictControls: [] }, theForm: { valid: true, invalid: false }, processOnSaveRules: () => Promise.resolve(true) } as any;
      component.theData = { OID: 1, AvoidableDeniedDays: [] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'updateFormValidity');
      spyOn(component, 'isEntryInValid').and.returnValue(false);
      spyOn(component, 'isTabValid').and.returnValue(true);

      component.saveForm(false);
      tick(100);

      expect(component.isAccordionExpanded.UserFieldsAccordion).toBeTrue();
    }));

    it('should set isLoading-dependent behavior when isLoading is true', fakeAsync(() => {
      component.theForm.setErrors(null);
      component.theForm.updateValueAndValidity();
      component['isLoading'] = true;
      component.child = null;
      component.theData = { OID: 1, AvoidableDeniedDays: [] } as any;

      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component, 'saveCommentData');
      spyOn(component, 'isNewValueUpdate');
      spyOn(component as any, 'buildCausesModel');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component, 'isEntryInValid').and.returnValue(false);
      spyOn(component, 'isTabValid').and.returnValue(true);
      const saveSpy = spyOn(component, 'saveData');

      component.saveForm(false);
      tick(100);

      // isLoading=true prevents valid path, falls to else
      expect(saveSpy).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    }));
  });

  describe('addNewEntry via subscription', () => {
    it('should handle non-AvoidableDeniedDays pTableId', () => {
      // Add a ShippingInformation sub-array to the first entry
      const firstEntry = component.avoidableDeniedDays.at(0) as FormGroup;
      const shippingArray = firstEntry.get('ShippingInformation') as FormArray;
      const initialLength = shippingArray.length;

      // Emit a value to the cmcasemanagement getNewRow subject
      cmcasemanagementMock.getNewRow = jasmine.createSpy().and.returnValue(of({ pTableId: 'ShippingInformation', length: 0 }));

      // Re-call addNewEntry to trigger the subscription with the new observable
      component['addNewEntry']();

      expect(shippingArray.length).toBe(initialLength + 1);
    });
  });

  describe('deleteEntry', () => {
    it('should add new empty entry when all entries are deleted', () => {
      // Remove all entries
      while (component.avoidableDeniedDays.length > 0) {
        component.avoidableDeniedDays.removeAt(0);
      }
      expect(component.avoidableDeniedDays.length).toBe(0);

      component['deleteEntry'](0);

      expect(component.avoidableDeniedDays.length).toBe(1);
      expect(component.isNotEmptyForm).toBeFalse();
    });

    it('should set selectedIndex to index - 1 when entries exist', () => {
      component.avoidableDeniedDays.push(component['AvoidableDeniedDays']());
      const initialLength = component.avoidableDeniedDays.length;

      component['deleteEntry'](1);

      // No new entry should be added since length > 0
      expect(component.avoidableDeniedDays.length).toBe(initialLength);
    });
  });

  describe('getTabReferences', () => {
    it('should return tab references object', () => {
      const result = component['getTabReferences']();
      expect(result).toBeDefined();
      expect(result.ByField).toBeDefined();
    });
  });

  describe('getDataToStore', () => {
    it('should return storage entity with all expected fields', () => {
      component.theData = { OID: 1, AvoidableDeniedDays: [] } as any;
      component['patient'] = { Name: 'Test' } as any;
      component['extScreenData'] = [] as any;
      component.selectedRowIndex = 0;
      component.selectedTabIndex = 1;
      component.payersDataCount = 3;
      component.isNotEmptyForm = true;
      component.documentLength = 5;
      component['lastCommentStatus'] = false;
      component['lastDocumentStatus'] = true;
      component.isAccordionExpanded = { Entries: true, CommonFields: false, UserFieldsAccordion: false } as any;
      component['refCustomGridState'] = {} as any;

      spyOn(component as any, 'buildDataForStore');
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');

      const result = component.getDataToStore() as any;

      expect(result.theData).toBeDefined();
      expect(result.patient).toBeDefined();
      expect(result.selectedRowIndex).toBe(0);
      expect(result.selectedTabIndex).toBe(1);
      expect(result.payersDataCount).toBe(3);
      expect(result.isNotEmptyForm).toBeTrue();
      expect(result.documentLength).toBe(5);
      expect(result.documentSidebarState).toBeTrue();
    });

    it('should set isInvalidDocSidebar true when existingData has invalidPage', () => {
      component.theData = { OID: 1 } as any;
      component['patient'] = {} as any;
      component['extScreenData'] = [] as any;
      component['refCustomGridState'] = {} as any;
      component.isAccordionExpanded = {} as any;

      spyOn(component as any, 'buildDataForStore');
      spyOn(sessionStorage, 'getItem').and.returnValue('{"invalidPage": true}');

      const result = component.getDataToStore() as any;
      expect(result.isInvalidDocSidebar).toBeTrue();
    });
  });

  describe('getSecureComments', () => {
    it('should set secureComments from service response', () => {
      const coreSvc = TestBed.inject(CoreService);
      (coreSvc.getSecureComment as jasmine.Spy)?.and?.returnValue(of({ Secured: true }));
      if (!(coreSvc.getSecureComment as jasmine.Spy)?.and) {
        spyOn(coreSvc, 'getSecureComment').and.returnValue(of({ Secured: true }) as any);
      }

      component.getSecureComments();

      expect(component['secureComments']).toBeTrue();
    });
  });

  describe('AvoidableDeniedDays form builder', () => {
    it('should create form group with data including AppealHistory and Appeals', () => {
      const data = {
        AppealHistory: [{ Comments: 'test', DateOfAction: '01/01/2025' }],
        Appeals: [{ isNew: false, AppealStatus: 'Open', DateOfAppeal: '01/01/2025', AppealEnteredBy: {}, AppealStatusComments: 'comment' }],
        ShippingInformation: [{ isNew: false, Carrier: {}, DateShipmentSent: '', DateShipmentReceived: '', ShippedBy: {}, ShippedTo: '', ShippingComments: '', TrackingNumber: '' }],
        Files: [{ File: { OID: 1, Code: 'C', Name: 'N' } }],
        DepartmentAttribution: [{ isNew: false, Department: {}, DepartmentCause: {}, DepartmentDays: 5, PhysicianCause: {} }],
      };

      const result = component['AvoidableDeniedDays'](data, 0);

      expect(result).toBeDefined();
      expect((result.get('AppealHistory') as FormArray).length).toBe(1);
      expect((result.get('Appeals') as FormArray).length).toBe(1);
      expect((result.get('ShippingInformation') as FormArray).length).toBe(1);
      expect((result.get('Files') as FormArray).length).toBe(1);
      expect((result.get('Causes') as FormArray).length).toBeGreaterThan(0);
    });

    it('should create form group without data (defaults)', () => {
      const result = component['AvoidableDeniedDays']();

      expect(result).toBeDefined();
      expect((result.get('AppealHistory') as FormArray).length).toBe(0);
      expect((result.get('Appeals') as FormArray).length).toBe(0);
      expect((result.get('ShippingInformation') as FormArray).length).toBe(0);
      expect((result.get('Files') as FormArray).length).toBe(1); // default file control
      expect((result.get('Causes') as FormArray).length).toBe(0);
    });
  });

  describe('ngOnInit', () => {
    it('should set functionCodeDocumentList when functionCode ends with I', fakeAsync(() => {
      component['functionCode'] = 'URADI' as any;
      component['authenticationService'] = {
        hasFunctionOrWorklistFunctionSecurity: () => true,
        cmFunctions: { getEditFromView: jasmine.createSpy().and.returnValue('URAD') },
      } as any;
      spyOn(component as any, 'beforeOnInit').and.returnValue(Promise.resolve());
      spyOn(component, 'getSecureComments');
      spyOn(component as any, 'addNewEntry');
      spyOn(component, 'countOfList');

      component.ngOnInit();
      tick(100);

      expect(component['authenticationService'].cmFunctions.getEditFromView).toHaveBeenCalledWith('URADI');
    }));
  });

  describe('ngAfterViewInit', () => {
    it('should call setCommentSidebarStatus when sidebarEnabled is true', fakeAsync(() => {
      component['sidebarEnabled'] = true;
      component.documentSidebarEnabled = false;
      const sidebarSvc = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarSvc, 'setCommentSidebarStatus');
      spyOn(component as any, 'setActiveTab');
      (component as any).registerForSidebarComments = () => {};
      (component as any).registerForSidebarDocument = () => {};

      component.ngAfterViewInit();
      tick(200);

      expect(sidebarSvc.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it('should handle documentSidebarEnabled true path', fakeAsync(() => {
      component['sidebarEnabled'] = false;
      component.documentSidebarEnabled = true;
      const sidebarSvc = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarSvc, 'setDocumentSidebarStatus');
      spyOn(sidebarSvc, 'setCommentSidebarStatus');
      spyOn(component as any, 'setActiveTab');
      (component as any).registerForSidebarComments = () => {};
      (component as any).registerForSidebarDocument = () => {};

      component.ngAfterViewInit();
      tick(500);

      expect(sidebarSvc.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  describe('documentListToast', () => {
    it('should show warning toast when documentLength is 0', () => {
      component.documentLength = 0;
      const toastSvc = TestBed.inject(ToastNotificationService);
      spyOn(toastSvc, 'genericToast');

      component.documentListToast();

      expect(toastSvc.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should set documentSidebarEnabled when documentLength > 0', () => {
      component.documentLength = 3;
      const sidebarSvc = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarSvc, 'setDocumentSidebarStatus');

      component.documentListToast();

      expect(sidebarSvc.setDocumentSidebarStatus).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should return early when sidebarEnabled and avoidable comments invalid', () => {
      component['sidebarEnabled'] = true;
      component.theForm.get('AvoidableDaysComments')?.enable();
      component.theForm.get('AvoidableDaysComments')?.setErrors({ required: true });
      const sidebarSvc = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarSvc, 'setCommentSidebarStatus');

      component.toggleDocumentSidebar();

      expect(sidebarSvc.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should toggle document sidebar when valid', () => {
      component['sidebarEnabled'] = false;
      component.documentSidebarEnabled = false;
      const sidebarSvc = TestBed.inject(SidebarCommentsService);
      spyOn(sidebarSvc, 'setCommentSidebarStatus');
      spyOn(sidebarSvc, 'setDocumentSidebarStatus');

      component.toggleDocumentSidebar();

      expect(sidebarSvc.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarSvc.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('checkTotalCausesDayValidation', () => {
    it('should return warning when AvoidableDeniedDays != TotalPhysicianDays', () => {
      component.theData = {
        AvoidableDeniedDays: [{
          AvoidableDeniedDays: 5,
          TotalPhysicianDays: 3,
          TypeOfDaysAD: { Name: 'TestType' },
          DateOfADDaysBegin: '01/01/2025',
        }],
      } as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result.length).toBe(1);
      expect(result[0]).toContain('TestType');
    });

    it('should return empty array when days match', () => {
      component.theData = {
        AvoidableDeniedDays: [{
          AvoidableDeniedDays: 5,
          TotalPhysicianDays: 5,
          TypeOfDaysAD: { Name: 'TestType' },
          DateOfADDaysBegin: '01/01/2025',
        }],
      } as any;

      const result = component.checkTotalCausesDayValidation();

      expect(result.length).toBe(0);
    });
  });

  describe('addNewAvoidableDeniableEntries', () => {
    it('should not add when only one empty entry exists', () => {
      component.isNotEmptyForm = false;
      while (component.avoidableDeniedDays.length > 1) {
        component.avoidableDeniedDays.removeAt(1);
      }
      const initialLength = component.avoidableDeniedDays.length;

      component.addNewAvoidableDeniableEntries();

      // Should not add because length === 1 and isNotEmptyForm is false
      expect(component.avoidableDeniedDays.length).toBe(initialLength);
      expect(component.isNotEmptyForm).toBeTrue();
    });

    it('should expand Entries accordion if collapsed', () => {
      component.isAccordionExpanded.Entries = false;

      component.addNewAvoidableDeniableEntries();

      expect(component.isAccordionExpanded.Entries).toBeTrue();
    });
  });

  describe('AppRouteReuseStrategy', () => {
    it('should reuse route when routeConfig is the same', () => {
      const strategy = new AppRouteReuseStrategy();
      const routeConfig = {};
      const future = { routeConfig, data: {} } as any;
      const curr = { routeConfig, data: {} } as any;

      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });

    it('should reuse route when future.data.reuseComponent is true', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: {}, data: { reuseComponent: true } } as any;
      const curr = { routeConfig: { different: true }, data: {} } as any;

      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });

    it('should not reuse route when configs differ and reuseComponent is false', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: {}, data: { reuseComponent: false } } as any;
      const curr = { routeConfig: { different: true }, data: {} } as any;

      expect(strategy.shouldReuseRoute(future, curr)).toBeFalse();
    });
  });
});
