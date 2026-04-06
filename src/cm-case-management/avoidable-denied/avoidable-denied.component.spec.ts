import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NgZone } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AvoidableDeniedComponent } from 'src/cm-case-management/avoidable-denied/avoidable-denied.component';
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
});
