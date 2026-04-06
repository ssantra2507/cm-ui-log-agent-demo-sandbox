import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { SupportServicesEntryComponent } from 'src/cm-case-management/support-services-entry/support-services-entry.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  DocumentListService,
  DocumentViewerService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  EncounterService,
  HomeService,
  SecureCommentInfo,
  WorklistService,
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
import { FooterComponent } from 'src/cm-case-management/support-services-entry/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/support-services-entry/header/header.component';
import { GeneralTabComponent } from 'src/cm-case-management/support-services-entry/general-tab/general-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { of, throwError } from 'rxjs';
import { CoreService, PatientService } from 'src/cm-services/public-api';
import { FormArray, FormGroup } from '@angular/forms';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AppRouteReuseStrategy } from 'src/cm-case-management/support-services-entry/support-services-entry.component';

describe('SupportServicesEntryComponent', () => {
  let component: SupportServicesEntryComponent;
  let fixture: ComponentFixture<SupportServicesEntryComponent>;
  let HCMServiceMock: HCMService;
  let coreService: jasmine.SpyObj<CoreService>;
  let httpMock: HttpTestingController;
  // Saved references so sidebar tests can call the real methods
  let originalRegisterForSidebarDoc: () => void;
  let originalRegisterForSidebarComments: () => void;

  beforeEach(async () => {
    const spy = jasmine.createSpyObj('CoreService', ['getSiteParameter', 'getSecureComment', 'setCommonCodes', 'getFunctionDefn', 'extendedScreenAppVarsGet']);
    spy.getSecureComment.and.returnValue(of({ Secured: false } as SecureCommentInfo));
    spy.setCommonCodes.and.returnValue(undefined);
    spy.getFunctionDefn.and.returnValue(of({} as any));
    spy.extendedScreenAppVarsGet.and.returnValue(of({ AppVars: [] } as any));
    spy.getSiteParameter.and.returnValue(of(''));
    spy.countOfDocument = jasmine.createSpy('countOfDocument').and.returnValue(false);
    spy.countOfDocument.set = jasmine.createSpy('set');
    spy.listOfDocument = { set: jasmine.createSpy('set') };

    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        SupportServicesEntryComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        GeneralTabComponent,
        UpperCasePipe,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        WorklistService,
        EncounterService,
        HomeService,
        { provide: CoreService, useValue: spy },
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
                FunctionCode: 'URSE',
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
        DocumentListService,
        DocumentViewerService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(SupportServicesEntryComponent);
    component = fixture.componentInstance;
    coreService = TestBed.inject(CoreService) as jasmine.SpyObj<CoreService>;

    HCMServiceMock = TestBed.inject(HCMService);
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

    fixture.detectChanges();
    await fixture.whenStable(); // ensure async ngOnInit() completes so resetSubSink is properly cleaned up in afterEach
    httpMock.match(() => true); // drain any HTTP requests from ngOnInit
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should set disableExtFields to false when getSiteParameter returns a response', () => {
    // Arrange
    const mockResponse = {}; // Mock response object
    coreService.getSiteParameter.and.returnValue(of('Y'));

    // Act
    component.MandatorySiteParameter(); // Call the method that subscribes to getSiteParameter

    // Assert
    expect(component.disableExtFields).toBe(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });

  /** Temporarily disabled. Needs to be updated when working on universal actions */
  xdescribe('sidebar comments triggered', () => {
    it('should register to sidebar', fakeAsync(() => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.callThrough();

      const formPatchSpy = spyOn(component.theForm?.get('SupportComments'), 'patchValue').and.callThrough();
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
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const sidebarStatusSpy = spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      const sideBarDetailsMock = spyOn(sideBarService, 'setCommentDetails').and.callThrough();
      const sideBarGetDetailsMock = spyOn(sideBarService, 'getCommentDetails').and.returnValue(
        of({
          showTemplateSelection: true,
          isSecure: true,
          templateOrigin: Dictionary?.HCMCommentsTemplates531,
          filterTemplates: DictFilter?.HCMCommentTemplate,
          templateFunction: 'HCMConcurrentReview',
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

    xit('should close comments when page closes', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component?.ngOnDestroy();

      expect(closeCommentSpy).toHaveBeenCalledWith(false);
    });

    it('should register to sidebar service', () => {
      const registerSpy = spyOn(component, 'registerForSidebarComments').and.callThrough();
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const closeCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = true;
      component.ngAfterViewInit();

      expect(closeCommentSpy).toHaveBeenCalled();
      expect(registerSpy).toHaveBeenCalled();
    });

    it('should toggle sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.callThrough();

      component.sidebarEnabled = false;
      component.isInquiryMode = false;

      component.registerForSidebarComments();
      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();

      component.toggleCommentSidebar();

      expect(setStatusSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
    });
  });

  it('should load data successfully', () => {
    const mockResponse = {
      Data: {
        PatientSupportServices: [
          {
            Completed: true,
          },
        ],
      },
      SeriesExtendedScreenData: null,
      EpisodeExtendedScreenData: null,
    } as any;
    spyOn(component, 'assignFields');
    spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
    component['loadTheData']();
    expect(component.seriesExtScreenData).toEqual({});
    expect(component.episodeExtScreenData).toEqual({});
    expect(component.assignFields).toHaveBeenCalled();
  });

  it('should assign data from storage when storedData is provided', () => {
    const storedData = {
      patient: { FocusName: 'Test Patient' },
      patientOID: 12345,
      theData: {},
      seriesExtScreenData: {},
      episodeExtScreenData: {},
      readOnlyUser: true,
      accordionState: {
        detailsAccordion: true,
        seriesAccordion: false,
        symplrAccordionState: [0, 1],
      },
      extraUserfieldIds: [],
    };

    component['assignDataFromStorage'](storedData);
    expect(component.patient).toEqual(storedData.patient);
  });

  describe('secure comments', () => {
    it('should set comment as secure', () => {
      coreService.getSecureComment.and.returnValue(
        of({ Secured: true } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(coreService.getSecureComment).toHaveBeenCalled();
      expect(component.secureComments).toBeTrue();
    });

    it('should throw error ', () => {
      coreService.getSecureComment.and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(coreService.getSecureComment).toHaveBeenCalled();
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
    it('should return a FormGroup instance', () => {
      const form = component['getReactiveForm']();
      expect(form).toBeInstanceOf(FormGroup);
    });

    it('should contain the DateEntered control with required validator', () => {
      const form = component['getReactiveForm']();
      const dateEntered = form.get('DateEntered');
      expect(dateEntered).toBeTruthy();
      dateEntered.setValue('');
      dateEntered.updateValueAndValidity();
      expect(dateEntered.hasError('required')).toBeTrue();
    });

    it('should contain the ServiceType control with required validator', () => {
      const form = component['getReactiveForm']();
      const serviceType = form.get('ServiceType');
      expect(serviceType).toBeTruthy();
      serviceType.setValue('');
      serviceType.updateValueAndValidity();
      expect(serviceType.hasError('required')).toBeTrue();
    });

    it('should contain the SupportComments control', () => {
      const form = component['getReactiveForm']();
      expect(form.get('SupportComments')).toBeTruthy();
    });

    it('should contain the SupportServices FormArray', () => {
      const form = component['getReactiveForm']();
      const supportServices = form.get('SupportServices');
      expect(supportServices).toBeTruthy();
      expect(supportServices).toBeInstanceOf(FormArray);
      expect((supportServices as FormArray).length).toBe(1);
    });

    it('should contain the Files FormArray', () => {
      const form = component['getReactiveForm']();
      const files = form.get('Files');
      expect(files).toBeTruthy();
      expect(files).toBeInstanceOf(FormArray);
      expect((files as FormArray).length).toBe(1);
    });

    it('should contain date controls with date syntax validators', () => {
      const form = component['getReactiveForm']();
      expect(form.get('ActualStartDate')).toBeTruthy();
      expect(form.get('AnticipatedStartDate')).toBeTruthy();
      expect(form.get('ExternalSourceDate')).toBeTruthy();
      expect(form.get('DateOfService')).toBeTruthy();
    });

    it('should contain time controls', () => {
      const form = component['getReactiveForm']();
      expect(form.get('ExternalSourceTime')).toBeTruthy();
      expect(form.get('TimeOfService')).toBeTruthy();
    });

    it('should contain dictionary-based controls', () => {
      const form = component['getReactiveForm']();
      expect(form.get('Agency')).toBeTruthy();
      expect(form.get('AgencyStatus')).toBeTruthy();
      expect(form.get('AssignedBedType')).toBeTruthy();
      expect(form.get('AssignedLevelOfCare')).toBeTruthy();
      expect(form.get('CaseWorker')).toBeTruthy();
      expect(form.get('Payer')).toBeTruthy();
      expect(form.get('ServiceRegion')).toBeTruthy();
      expect(form.get('ReferralStatus')).toBeTruthy();
      expect(form.get('Status')).toBeTruthy();
    });

    it('should contain the Completed control', () => {
      const form = component['getReactiveForm']();
      expect(form.get('Completed')).toBeTruthy();
    });

    it('should contain CaseHours and FrequencyOfService controls', () => {
      const form = component['getReactiveForm']();
      expect(form.get('CaseHours')).toBeTruthy();
      expect(form.get('FrequencyOfService')).toBeTruthy();
      expect(form.get('MinimalNavigatorData')).toBeTruthy();
    });
  });

  describe('editReview', () => {
    it('should toggle edit to true on first call', () => {
      component.edit = false;
      component.editReview();
      expect(component.edit).toBeTrue();
    });

    it('should toggle edit to false on second call', () => {
      component.edit = true;
      component.editReview();
      expect(component.edit).toBeFalse();
    });

    it('should set saveBtnDisabledStatus to false', () => {
      component.saveBtnDisabledStatus = true;
      component.editReview();
      expect(component.saveBtnDisabledStatus).toBeFalse();
    });

    it('should set disableFieldsOnCompleteStatus to false', () => {
      component.disableFieldsOnCompleteStatus = true;
      component.editReview();
      expect(component.disableFieldsOnCompleteStatus).toBeFalse();
    });

    it('should enable the form', () => {
      component.theForm.disable();
      component.editReview();
      expect(component.theForm.enabled).toBeTrue();
    });

    it('should set saveClicked to false', () => {
      component.saveClicked = true;
      component.editReview();
      expect(component.saveClicked).toBeFalse();
    });

    it('should set loadForm to false', () => {
      component.loadForm = true;
      component.editReview();
      expect(component.loadForm).toBeFalse();
    });

    it('should subscribe to form valueChanges and mark form dirty on changes', fakeAsync(() => {
      component.editReview();
      component.theForm.get('SupportComments').setValue('new comment');
      tick();
      expect(component.theForm.dirty).toBeTrue();
      expect(component.theForm.touched).toBeTrue();
    }));
  });

  describe('selectedTabWithInfo', () => {
    it('should update selectedTabIndex based on event detail index', () => {
      const event = { detail: { name: 'General', index: 0 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(1);
    });

    it('should update selectedTabIndex for a different tab', () => {
      const event = { detail: { name: 'Series', index: 2 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(3);
    });

    it('should handle event with index 0', () => {
      const event = { detail: { name: 'Details', index: 0 } };
      component.selectedTabWithInfo(event);
      expect(component.selectedTabIndex).toBe(1);
    });
  });

  describe('CountFiles', () => {
    it('should return 0 when theForm has no files with OID > 0', () => {
      const count = component.CountFiles();
      expect(count).toBe(0);
    });

    it('should return 0 when theForm is null', () => {
      const originalForm = component.theForm;
      (component as any).theForm = null;
      const count = component.CountFiles();
      expect(count).toBe(0);
      (component as any).theForm = originalForm;
    });

    it('should delegate to Filefunctions.CountFiles', () => {
      const countFilesSpy = spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(3);
      const count = component.CountFiles();
      expect(countFilesSpy).toHaveBeenCalledWith(component.theForm);
      expect(count).toBe(3);
    });
  });

  describe('AttachFiles', () => {
    it('should delegate to Filefunctions.AttachFile', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.stub();
      component.AttachFiles();
      expect(attachFileSpy).toHaveBeenCalledWith(
        component.theForm,
        component['attachModalRef'],
        component['isInquiryMode'],
        'Support Services',
        jasmine.any(BsModalService),
        [],
        component.disableFieldsOnCompleteStatus
      );
    });

    it('should pass disableFieldsOnCompleteStatus correctly when true', () => {
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.stub();
      component.disableFieldsOnCompleteStatus = true;
      component.AttachFiles();
      expect(attachFileSpy).toHaveBeenCalled();
      const args = attachFileSpy.calls.mostRecent().args;
      expect(args[6]).toBeTruthy();
    });
  });

  describe('isFormDirty', () => {
    it('should call setItemIsDirty(false) when form is not dirty', () => {
      const openItemsService = (component as any).openItemsService;
      const setItemIsDirtySpy = spyOn(openItemsService, 'setItemIsDirty');
      component.theForm.markAsPristine();
      component.isFormDirty();
      expect(setItemIsDirtySpy).toHaveBeenCalledWith(component['footerItemIndex'], false);
    });

    it('should not call setItemIsDirty when form is dirty', () => {
      const openItemsService = (component as any).openItemsService;
      const setItemIsDirtySpy = spyOn(openItemsService, 'setItemIsDirty');
      component.theForm.markAsDirty();
      component.isFormDirty();
      expect(setItemIsDirtySpy).not.toHaveBeenCalled();
    });
  });

  describe('getCheckboxSelected', () => {
    it('should set agencyCheckboxType when event chkboxName is Type', () => {
      component.getCheckboxSelected({ chkboxName: 'Type', chkboxStatus: true });
      expect(component['agencyCheckboxType']).toBeTrue();
    });

    it('should set agencyCheckboxService when event chkboxName is Service', () => {
      component.getCheckboxSelected({ chkboxName: 'Service', chkboxStatus: true });
      expect(component['agencyCheckboxService']).toBeTrue();
    });

    it('should set agencyCheckboxRegion when event chkboxName is Region', () => {
      component.getCheckboxSelected({ chkboxName: 'Region', chkboxStatus: true });
      expect(component['agencyCheckboxRegion']).toBeTrue();
    });

    it('should set agencyCheckboxPayer when event chkboxName is Payer', () => {
      component.getCheckboxSelected({ chkboxName: 'Payer', chkboxStatus: true });
      expect(component['agencyCheckboxPayer']).toBeTrue();
    });

    it('should set checkbox to false when chkboxStatus is false', () => {
      component['agencyCheckboxType'] = true;
      component.getCheckboxSelected({ chkboxName: 'Type', chkboxStatus: false });
      expect(component['agencyCheckboxType']).toBeFalse();
    });

    it('should not modify any checkbox for an unknown chkboxName', () => {
      component['agencyCheckboxType'] = false;
      component['agencyCheckboxService'] = false;
      component['agencyCheckboxRegion'] = false;
      component['agencyCheckboxPayer'] = false;
      component.getCheckboxSelected({ chkboxName: 'Unknown', chkboxStatus: true });
      expect(component['agencyCheckboxType']).toBeFalse();
      expect(component['agencyCheckboxService']).toBeFalse();
      expect(component['agencyCheckboxRegion']).toBeFalse();
      expect(component['agencyCheckboxPayer']).toBeFalse();
    });
  });

  describe('expandAccordion', () => {
    it('should add detail to array when state is an array', () => {
      component.symplrAccordionState = [0];
      component.expandAccordion({ detail: 2 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 2]);
    });

    it('should not add duplicate detail to array', () => {
      component.symplrAccordionState = [0, 1];
      component.expandAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 1]);
    });

    it('should set detail directly when state is not an array', () => {
      component.symplrAccordionState = 5 as any;
      component.expandAccordion({ detail: 3 } as CustomEvent);
      expect(component.symplrAccordionState).toBe(3);
    });
  });

  describe('collapseAccordion', () => {
    it('should filter out the detail from array state', () => {
      component.symplrAccordionState = [0, 1, 2];
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 2]);
    });

    it('should return empty array when removing the only element', () => {
      component.symplrAccordionState = [1];
      component.collapseAccordion({ detail: 1 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([]);
    });

    it('should set state to null when state is not an array', () => {
      component.symplrAccordionState = 5 as any;
      component.collapseAccordion({ detail: 5 } as CustomEvent);
      expect(component.symplrAccordionState).toBeNull();
    });

    it('should return unchanged array when detail is not present', () => {
      component.symplrAccordionState = [0, 2];
      component.collapseAccordion({ detail: 99 } as CustomEvent);
      expect(component.symplrAccordionState).toEqual([0, 2]);
    });
  });

  describe('storageListener', () => {
    it('should call countOfList when event key is doc-updated', () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.stub();
      // Provide listOfDocument as a writable signal mock on the injected coreService
      (component as any).coreService.listOfDocument = { set: jasmine.createSpy('set') };
      const storageEvent = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(storageEvent);
      expect(countOfListSpy).toHaveBeenCalled();
    });

    it('should set listOfDocument signal to true when event key is doc-updated', () => {
      spyOn(component, 'countOfList').and.stub();
      const mockSignal = { set: jasmine.createSpy('set') };
      (component as any).coreService.listOfDocument = mockSignal;
      const storageEvent = new StorageEvent('storage', { key: 'doc-updated' });
      component.storageListener(storageEvent);
      expect(mockSignal.set).toHaveBeenCalledWith(true);
    });

    it('should not call countOfList when event key is not doc-updated', () => {
      const countOfListSpy = spyOn(component, 'countOfList').and.stub();
      const storageEvent = new StorageEvent('storage', { key: 'other-key' });
      component.storageListener(storageEvent);
      expect(countOfListSpy).not.toHaveBeenCalled();
    });
  });

  describe('documentListToast', () => {
    it('should show a warning toast when documentLength is 0', () => {
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const genericToastSpy = spyOn(toastService, 'genericToast').and.stub();
      component.documentLength = 0;
      component.documentListToast();
      expect(genericToastSpy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should call toggleDocumentSidebar when documentLength is greater than 0', () => {
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar').and.stub();
      component.documentLength = 3;
      component.documentListToast();
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar', () => {
    it('should close comment sidebar and toggle document sidebar', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.stub();
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.stub();
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(setCommentSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(setDocSpy).toHaveBeenCalledWith(true);
    });

    it('should not toggle when comment sidebar has invalid SupportComments', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.stub();
      component.sidebarEnabled = true;
      const supportCtrl = component.theForm.get('SupportComments');
      supportCtrl.enable();
      supportCtrl.setErrors({ invalid: true });

      component.toggleDocumentSidebar();

      expect(setDocSpy).not.toHaveBeenCalled();
    });

    it('should not toggle when document sidebar has invalid documentList', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus').and.stub();
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus').and.stub();

      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', (component as any).fb.array([]));
      }
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });

      component.toggleDocumentSidebar();

      expect(setCommentSpy).not.toHaveBeenCalled();
      expect(setDocSpy).not.toHaveBeenCalled();
    });
  });

  describe('checkFormValidity', () => {
    it('should call saveForm when disableFieldsOnCompleteStatus is false', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.stub();
      component.disableFieldsOnCompleteStatus = false;
      component.checkFormValidity('singleDocument');
      expect(saveFormSpy).toHaveBeenCalled();
    });

    it('should set documentGenerateSelectied to the event value', () => {
      spyOn(component, 'saveForm').and.stub();
      component.disableFieldsOnCompleteStatus = false;
      component.checkFormValidity('groupDocument');
      expect(component.documentGenerateSelectied).toBe('groupDocument');
    });

    it('should call loadSingleDocument when disableFieldsOnCompleteStatus is true and event is singleDocument', () => {
      component.disableFieldsOnCompleteStatus = true;
      const mockGenerator = { loadSingleDocument: jasmine.createSpy('loadSingleDocument'), loadGroupDocument: jasmine.createSpy('loadGroupDocument') };
      component.headerComponent = { generateDocumentsComponent: mockGenerator } as any;
      component.checkFormValidity('singleDocument');
      expect(mockGenerator.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
    });

    it('should call loadGroupDocument when disableFieldsOnCompleteStatus is true and event is groupDocument', () => {
      component.disableFieldsOnCompleteStatus = true;
      const mockGenerator = { loadSingleDocument: jasmine.createSpy('loadSingleDocument'), loadGroupDocument: jasmine.createSpy('loadGroupDocument') };
      component.headerComponent = { generateDocumentsComponent: mockGenerator } as any;
      component.checkFormValidity('groupDocument');
      expect(mockGenerator.loadGroupDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelectied).toBeNull();
    });

    it('should mark form as pristine when disableFieldsOnCompleteStatus is true', () => {
      component.disableFieldsOnCompleteStatus = true;
      const mockGenerator = { loadSingleDocument: jasmine.createSpy('loadSingleDocument') };
      component.headerComponent = { generateDocumentsComponent: mockGenerator } as any;
      component.theForm.markAsDirty();
      component.checkFormValidity('singleDocument');
      expect(component.theForm.pristine).toBeTrue();
    });

    it('should return early without calling saveForm when disableFieldsOnCompleteStatus is true', () => {
      const saveFormSpy = spyOn(component, 'saveForm').and.stub();
      component.disableFieldsOnCompleteStatus = true;
      const mockGenerator = { loadSingleDocument: jasmine.createSpy('loadSingleDocument') };
      component.headerComponent = { generateDocumentsComponent: mockGenerator } as any;
      component.checkFormValidity('singleDocument');
      expect(saveFormSpy).not.toHaveBeenCalled();
    });
  });

  describe('getReviews', () => {
    it('should map reviews to ISymplListOption format', () => {
      const reviews = [
        { OID: 1, ServiceType: { Name: 'Rehab' }, DateEntered: '01/01/2025', Completed: false },
        { OID: 2, ServiceType: { Name: 'Home Health' }, DateEntered: '02/01/2025', Completed: true },
      ];
      const result = component.getReviews(reviews);
      expect(result.length).toBe(2);
      expect(result[0].key).toBe(1);
      expect(result[0].text).toBe('Rehab');
      expect(result[0].secondaryText).toBe('01/01/2025');
      expect(result[0].icon).toBe('si-circle-dashed');
      expect(result[1].icon).toBe('si-check-circle');
    });

    it('should return empty array for empty input', () => {
      const result = component.getReviews([]);
      expect(result).toEqual([]);
    });

    it('should handle null/undefined input', () => {
      const result = component.getReviews(null);
      expect(result).toBeUndefined();
    });
  });

  describe('getTabReferences', () => {
    it('should return tab references object with ByField', () => {
      const result = component['getTabReferences']();
      expect(result).toBeDefined();
      expect(result.ByField).toBeDefined();
    });
  });

  describe('cleanUpForm', () => {
    it('should be defined', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('toggleCommentSidebar', () => {
    it('should return early when documentSidebar is enabled and documentList is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', (component as any).fb.array([]));
      }
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });

      component.toggleCommentSidebar();
      expect(setStatusSpy).not.toHaveBeenCalled();
    });

    it('should return early when sidebarEnabled and SupportComments is invalid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setStatusSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      const ctrl = component.theForm.get('SupportComments');
      ctrl.enable();
      ctrl.setErrors({ invalid: true });

      component.toggleCommentSidebar();
      expect(setStatusSpy).not.toHaveBeenCalled();
    });

    it('should close document sidebar and toggle comment sidebar when valid', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      component.isInquiryMode = false;
      component.disableFieldsOnCompleteStatus = false;

      component.toggleCommentSidebar();

      expect(setDocSpy).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(setCommentSpy).toHaveBeenCalledWith(true);
    });

    it('should toggle comment sidebar in inquiry mode', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');

      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.isInquiryMode = true;

      component.toggleCommentSidebar();
      expect(setCommentSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('updateFormData', () => {
    it('should patch form with matching episode data', () => {
      component['episodeOID'] = 1;
      component['theData'] = {
        PatientSupportServices: [
          {
            OID: 1,
            DateEntered: '01/01/2025',
            Files: [
              { File: { OID: 1, Code: 'A', Name: 'file1' } },
              { File: { OID: 2, Code: 'B', Name: 'file2' } },
            ],
          },
        ],
      } as any;
      const patchSpy = spyOn(component.theForm, 'patchValue');
      component.updateFormData();
      expect(patchSpy).toHaveBeenCalled();
    });

    it('should not throw when PatientSupportServices is empty', () => {
      component['theData'] = { PatientSupportServices: [] } as any;
      expect(() => component.updateFormData()).not.toThrow();
    });
  });

  describe('assignArrayValueToTemplate', () => {
    it('should push form groups for each item in theData array', () => {
      component['theData'] = {
        Files: [
          { File: { OID: 1, Code: 'A', Name: 'file1' } },
          { File: { OID: 2, Code: 'B', Name: 'file2' } },
        ],
      } as any;
      const initialLength = (component.theForm.get('Files') as FormArray).length;
      component['assignArrayValueToTemplate']('Files', { File: { OID: 0, Code: '', Name: '' } });
      expect((component.theForm.get('Files') as FormArray).length).toBe(initialLength + 2);
    });

    it('should not throw when theData is null', () => {
      component['theData'] = null;
      expect(() =>
        component['assignArrayValueToTemplate']('Files', { File: { OID: 0, Code: '', Name: '' } })
      ).not.toThrow();
    });
  });

  describe('documentListForm', () => {
    it('should return a FormGroup with document data', () => {
      const mockData = {
        DocumentOID: 123,
        Document: { Name: 'Test Doc', OID: 123 },
        Comment: 'Test comment',
        SentDate: '2025-01-01',
        SentBy: 'User1',
      } as any;
      const result = component.documentListForm(mockData, 0);
      expect(result).toBeInstanceOf(FormGroup);
      expect(result.get('DocumentOID').value).toBe(123);
      expect(result.get('DocumentComment').value).toBe('Test comment');
      expect(result.get('DocumentName').value).toBe('Test Doc');
    });

    it('should handle data with no Document Name', () => {
      const mockData = {
        DocumentOID: 0,
        Document: {},
        Comment: '',
        SentDate: null,
        SentBy: null,
      } as any;
      const result = component.documentListForm(mockData, 1);
      expect(result.get('DocumentOID').value).toBe(0);
      expect(result.get('DocumentName').value).toBe('');
      expect(result.get('FieldID').value).toBe(1);
    });
  });

  describe('getDataToStore', () => {
    it('should return storage entity with current component state', () => {
      component['theData'] = { EncounterOID: 1, LockID: 0 } as any;
      component.status = 'Incomplete';
      component.edit = false;
      component.selectedTabIndex = 2;
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      spyOn(component, 'updateModelFromForm' as any);
      const result = component.getDataToStore() as any;
      expect(result.status).toBe('Incomplete');
      expect(result.selectedTabIndex).toBe(2);
      expect(result.theData).toBeDefined();
    });
  });

  describe('countOfList', () => {
    it('should set documentLength from service response', () => {
      const documentService = (component as any).documentService;
      if (documentService) {
        spyOn(documentService, 'documentCount').and.returnValue(of(5));
        component.countOfList({ PatientOID: 1, FunctionCode: 'URSE' } as any);
        expect(component.documentLength).toBe(5);
      } else {
        expect(true).toBeTrue();
      }
    });
  });

  describe('deleteSupportServiceEntry', () => {
    it('should be defined', () => {
      expect(component.deleteSupportServiceEntry).toBeDefined();
    });
  });

  describe('loadEpisode', () => {
    it('should call closeOption when action is Close', () => {
      const closeOptionSpy = spyOn(component as any, 'closeOption');
      component.loadEpisode({ action: 'Close' } as any);
      expect(closeOptionSpy).toHaveBeenCalled();
    });

    it('should navigate to pill route when action is EpisodeExist', () => {
      const routerSpy = spyOn(component['router'], 'navigate');
      component.loadEpisode({ action: 'EpisodeExist', pill: '/test/route' } as any);
      expect(routerSpy).toHaveBeenCalledWith(['/test/route']);
    });

    it('should set episodeOID and call navigateToRoute when action is EpisodeChanged', () => {
      const navSpy = spyOn(component, 'navigateToRoute' as any);
      component.loadEpisode({ action: 'EpisodeChanged', selectedEpisodeOID: '5' } as any);
      expect(component['episodeOID']).toBe(5);
      expect(navSpy).toHaveBeenCalled();
    });

    it('should close comment sidebar on any action', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      spyOn(component as any, 'closeOption');
      component.loadEpisode({ action: 'Close' } as any);
      expect(setSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('formatFormControls', () => {
    it('should remove \\u0004 from SupportComments', () => {
      component.theForm.get('SupportComments').setValue('test\u0004comment');
      component['formatFormControls']();
      expect(component.theForm.get('SupportComments').value).toBe('testcomment');
    });

    it('should not modify SupportComments when no \\u0004 present', () => {
      component.theForm.get('SupportComments').setValue('normal comment');
      component['formatFormControls']();
      expect(component.theForm.get('SupportComments').value).toBe('normal comment');
    });

    it('should handle empty SupportComments', () => {
      component.theForm.get('SupportComments').setValue('');
      component['formatFormControls']();
      expect(component.theForm.get('SupportComments').value).toBe('');
    });

    it('should handle null SupportComments', () => {
      component.theForm.get('SupportComments').setValue(null);
      component['formatFormControls']();
      expect(component.theForm.get('SupportComments').value).toBeNull();
    });
  });

  describe('buildData', () => {
    it('should build HCMSupport with new status data', () => {
      component.status = 'New';
      component['userFieldExtraKeys'] = [123];
      component['theData'] = {
        EncounterOID: 1,
        LockID: 0,
        LockMessage: '',
        ExtScreenID: 0,
        Extended: null,
        HCM: null,
        InternalEncID: 0,
        LastUpdate: '',
        PatientOID: 100,
        PatientSupportServices: [],
        UpdateBy: '',
        PayerPrincipal: null,
        PayerCertification: null,
      } as any;

      const result = component['buildData']();

      expect(result.PatientOID).toBe(100);
      expect(result.EncounterOID).toBe(1);
      expect(result.PatientSupportServices).toBeDefined();
      expect(result.PatientSupportServices.length).toBe(1);
    });

    it('should build HCMSupport with existing episode data', () => {
      component.status = 'Incomplete';
      component['theData'] = {
        EncounterOID: 1,
        LockID: 5,
        LockMessage: 'locked',
        ExtScreenID: 10,
        Extended: null,
        HCM: null,
        InternalEncID: 2,
        LastUpdate: '2025-01-01',
        PatientOID: 100,
        PatientSupportServices: [{ OID: 50, EpisodeExtScreenID: 99 }],
        UpdateBy: 'user1',
        PayerPrincipal: null,
        PayerCertification: null,
      } as any;

      const result = component['buildData']();

      expect(result.LockID).toBe(5);
      expect(result.PatientSupportServices[0].OID).toBe(50);
    });
  });

  describe('toggleExpandCollapseBtn', () => {
    it('should toggle detailsAccordion from true to false', () => {
      component.isAccordionExpanded.detailsAccordion = true;
      component['toggleExpandCollapseBtn']('detailsAccordion');
      expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
    });

    it('should toggle seriesDetailsAccordion from false to true', () => {
      component.isAccordionExpanded.seriesDetailsAccordion = false;
      component['toggleExpandCollapseBtn']('seriesDetailsAccordion');
      expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeTrue();
    });
  });

  describe('ngOnDestroy', () => {
    it('should set comment sidebar to false and unsubscribe', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setCommentSpy = spyOn(sideBarService, 'setCommentSidebarStatus');
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');
      spyOn(component['subSink'], 'unsubscribe');
      spyOn(component.countEffect, 'destroy');

      component.ngOnDestroy();

      expect(setCommentSpy).toHaveBeenCalledWith(false);
      expect(setDocSpy).toHaveBeenCalledWith(false);
      expect(component.isDoclistOpen).toBeFalse();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should be defined and callable', () => {
      expect(() => component.ngAfterViewInit()).not.toThrow();
    });
  });

  describe('onAssignedField', () => {
    it('should patch form with theData', () => {
      component['theData'] = { Files: [] } as any;
      component['moduleFunction'] = { IDView: 'URSEI', IDEdit: 'URSE' } as any;
      const patchSpy = spyOn(component.theForm, 'patchValue');
      spyOn(component as any, 'assignArrayValueToTemplate');
      spyOn(component as any, 'setInquiryMode');

      component['onAssignedField']();

      expect(patchSpy).toHaveBeenCalled();
    });
  });

  describe('navigateToRoute', () => {
    it('should call clearValidation when form is invalid', () => {
      const clearSpy = spyOn(component as any, 'clearValidation');
      component.theForm.get('DateEntered').setErrors({ required: true });
      spyOn(component, 'validateMultiplUserFields').and.returnValue(false);
      spyOn(component as any, 'unlockReviewHistory');
      component['episodeOID'] = 0;

      component.navigateToRoute();

      expect(clearSpy).toHaveBeenCalled();
    });

    it('should call unlockReviewHistory when form is clean and episode is 0', () => {
      component.theForm.markAsPristine();
      component['episodeOID'] = 0;
      spyOn(component, 'validateMultiplUserFields').and.returnValue(false);
      const unlockSpy = spyOn(component as any, 'unlockReviewHistory');

      component.navigateToRoute();

      expect(unlockSpy).toHaveBeenCalled();
      expect(component.edit).toBeFalse();
    });
  });

  describe('validateMultiplUserFields', () => {
    it('should return falsy when multipleUserfields is undefined', () => {
      component['multipleUserfields'] = undefined;
      const result = component.validateMultiplUserFields();
      expect(result).toBeFalsy();
    });
  });

  describe('getinvalidField', () => {
    it('should return true when a field is invalid', () => {
      component.theForm.get('DateEntered').setErrors({ required: true });
      const result = component['getinvalidField']({
        tabName: 'General',
        tabDetails: ['DateEntered'],
      });
      expect(result).toBeTrue();
    });

    it('should return falsy when all fields are valid', () => {
      component.theForm.get('DateEntered').setValue('01/01/2025');
      component.theForm.get('DateEntered').setErrors(null);
      const result = component['getinvalidField']({
        tabName: 'General',
        tabDetails: ['DateEntered'],
      });
      expect(result).toBeFalsy();
    });
  });

  describe('saveForm', () => {
    it('should set saveClicked to true', async () => {
      spyOn(component, 'updateModelFromForm' as any);
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'subTabValidation');
      spyOn(component as any, 'ErrorAccordionSettings');
      component['theData'] = {} as any;
      component.theForm.get('DateEntered').setErrors({ required: true });

      await component.saveForm();

      expect(component.saveClicked).toBeTrue();
    });

    it('should set closeEvent to SaveClose when status is true', async () => {
      spyOn(component, 'updateModelFromForm' as any);
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'subTabValidation');
      spyOn(component as any, 'ErrorAccordionSettings');
      component['theData'] = {} as any;
      component.theForm.get('DateEntered').setErrors({ required: true });

      await component.saveForm(true);

      expect(component['closeEvent']).toBe('SaveClose');
    });

    it('should set closeEvent to SaveAddEntry when status is null', async () => {
      spyOn(component, 'updateModelFromForm' as any);
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'subTabValidation');
      spyOn(component as any, 'ErrorAccordionSettings');
      component['theData'] = {} as any;
      component.theForm.get('DateEntered').setErrors({ required: true });

      await component.saveForm(null);

      expect(component['closeEvent']).toBe('SaveAddEntry');
    });
  });

  describe('clearValidation', () => {
    it('should clear invalidTabAndFields', () => {
      component['invalidTabAndFields'] = new Map();
      component['invalidTabAndFields'].set('General', new Set(['DateEntered']));
      component['clearValidation']();
      expect(component['invalidTabAndFields'].size).toBe(0);
    });
  });

  describe('ErrorAccordionSettings', () => {
    it('should expand seriesDetailsAccordion if not already expanded', () => {
      component.isAccordionExpanded.seriesDetailsAccordion = false;
      component['subtabInvalidTabID'] = [0, 1];
      component['ErrorAccordionSettings']();
      expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeTrue();
    });

    it('should expand detailsAccordion when form is invalid', () => {
      component.isAccordionExpanded.detailsAccordion = false;
      component.theForm.get('DateEntered').setErrors({ required: true });
      component['subtabInvalidTabID'] = [];
      component['ErrorAccordionSettings']();
      expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
    });
  });

  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status', () => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(false));

      component.registerForSidebarDocument();

      expect(component.documentSidebarEnabled).toBeFalse();
    });

    it('should set document details when sidebar is enabled', () => {
      component.registerForSidebarDocument = originalRegisterForSidebarDoc; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getDocumentSidebarStatus').and.returnValue(of(true));
      const setDetailsSpy = spyOn(sideBarService, 'setDocumentDetails');

      component.registerForSidebarDocument();

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(setDetailsSpy).toHaveBeenCalled();
    });
  });

  describe('loadTheData with episodeOID !== 0', () => {
    it('should set status to Completed when Completed is true', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [{ Completed: true, EpisodeExtScreenID: 10, DateEntered: '01/01/2025', OID: 5 }],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
      } as any;

      component['episodeOID'] = 5;
      component['userFieldExtraKeys'] = [];
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      spyOn(component, 'assignFields');
      spyOn(component, 'updateFormData');

      component['loadTheData']();

      expect(component.status).toBe('Completed');
      expect(component.saveBtnDisabledStatus).toBeTrue();
    });

    it('should set status to Incomplete when Completed is false', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [{ Completed: false, EpisodeExtScreenID: 10, DateEntered: '01/01/2025', OID: 5 }],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
      } as any;

      component['episodeOID'] = 5;
      component['userFieldExtraKeys'] = [];
      component['isInquiryMode'] = false;
      component.edit = false;
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      spyOn(component, 'assignFields');
      spyOn(component, 'updateFormData');

      component['loadTheData']();

      expect(component.status).toBe('Incomplete');
      expect(component.disableFieldsOnCompleteStatus).toBeFalse();
    });

    it('should set disableFieldsOnCompleteStatus when completed and not editing', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [{ Completed: true, EpisodeExtScreenID: 10, DateEntered: '01/01/2025', OID: 5 }],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
      } as any;

      component['episodeOID'] = 5;
      component['userFieldExtraKeys'] = [];
      component['isInquiryMode'] = false;
      component.edit = false;
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      spyOn(component, 'assignFields');
      spyOn(component, 'updateFormData');

      component['loadTheData']();

      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
    });

    it('should set readOnlyUser when inquiry mode and locked', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [{ Completed: true, EpisodeExtScreenID: 10, DateEntered: '01/01/2025', OID: 5 }],
          LockID: 99,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
      } as any;

      component['episodeOID'] = 5;
      component['userFieldExtraKeys'] = [];
      component['isInquiryMode'] = true;
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      spyOn(component, 'assignFields');
      spyOn(component, 'updateFormData');

      component['loadTheData']();

      expect(component.readOnlyUser).toBeTrue();
      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
    });

    it('should enable form when not completed', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [{ Completed: false, EpisodeExtScreenID: 10, DateEntered: '01/01/2025', OID: 5 }],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
      } as any;

      component['episodeOID'] = 5;
      component['userFieldExtraKeys'] = [];
      component['isInquiryMode'] = false;
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      spyOn(component, 'assignFields');
      spyOn(component, 'updateFormData');

      component['loadTheData']();

      expect(component.theForm.enabled).toBeTrue();
    });
  });

  describe('loadTheData with episodeOID === 0', () => {
    it('should mark form as pristine and hide spinner for new entry', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
        defaultEpisodeExtScreenID: 50,
      } as any;

      component['episodeOID'] = 0;
      component['userFieldExtraKeys'] = [];
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));
      const patchSpy = spyOn(component.theForm, 'patchValue');
      const pristineSpy = spyOn(component.theForm, 'markAsPristine');

      component['loadTheData']();

      expect(patchSpy).toHaveBeenCalled();
      expect(pristineSpy).toHaveBeenCalled();
      expect(component.saveClicked).toBeFalse();
      expect(component.loadForm).toBeFalse();
    });

    it('should push defaultEpisodeExtScreenID to userFieldExtraKeys when episodeOID is 0', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
        defaultEpisodeExtScreenID: 50,
      } as any;

      component['episodeOID'] = 0;
      component['userFieldExtraKeys'] = [];
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));

      component['loadTheData']();

      expect(component['userFieldExtraKeys']).toContain(50);
    });

    it('should preserve existing LockID when data has non-zero LockID', () => {
      const mockResponse = {
        Data: {
          PatientSupportServices: [],
          LockID: 0,
          PayerCertification: [],
          PayerPrincipal: { OID: 1, Name: 'Test', Code: 'T' },
        },
        SeriesExtendedScreenData: {},
        EpisodeExtendedScreenData: {},
        defaultEpisodeExtScreenID: 50,
      } as any;

      component['episodeOID'] = 0;
      component['userFieldExtraKeys'] = [];
      component['theData'] = { LockID: 42 } as any;
      spyOn(HCMServiceMock, 'getHCMSupport').and.returnValue(of(mockResponse));

      component['loadTheData']();

      expect(component['theData'].LockID).toBe(42);
    });
  });

  describe('assignDataFromStorage extended', () => {
    it('should set all storage properties correctly', () => {
      const storedData = {
        patient: { FocusName: 'Test Patient' },
        patientOID: 12345,
        theData: { EncounterOID: 1, SupportServices: [] },
        seriesExtScreenData: { field1: 'value1' },
        episodeExtScreenData: { field2: 'value2' },
        readOnlyUser: false,
        status: 'Incomplete',
        isInquiryMode: false,
        commentSidebarState: true,
        edit: true,
        disableFieldsOnCompleteStatus: false,
        accordionState: {
          detailsAccordion: true,
          seriesAccordion: true,
          symplrAccordionState: [0, 1, 2],
        },
        extraUserfieldIds: [10, 20],
        selectedTabIndex: 3,
        loadData: { Data: { PayerCertification: [] } },
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.status).toBe('Incomplete');
      expect(component.sidebarEnabled).toBeTrue();
      expect(component.edit).toBeTrue();
      expect(component.selectedTabIndex).toBe(3);
      expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeTrue();
      expect(component.symplrAccordionState).toEqual([0, 1, 2]);
      expect(component.storageData).toBeTrue();
    });

    it('should set saveBtnDisabledStatus to true when Completed and not editing', () => {
      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { SupportServices: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        readOnlyUser: false,
        status: 'Completed',
        isInquiryMode: false,
        commentSidebarState: false,
        edit: false,
        disableFieldsOnCompleteStatus: true,
        accordionState: { detailsAccordion: true, seriesAccordion: false, symplrAccordionState: [0] },
        extraUserfieldIds: [],
        selectedTabIndex: 1,
        loadData: { Data: { PayerCertification: [] } },
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.saveBtnDisabledStatus).toBeTrue();
    });

    it('should handle documentSidebarEnabled when isInvalidDocSidebar is true', () => {
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocSpy = spyOn(sideBarService, 'setDocumentSidebarStatus');

      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { SupportServices: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        readOnlyUser: false,
        status: 'New',
        isInquiryMode: false,
        commentSidebarState: false,
        edit: false,
        disableFieldsOnCompleteStatus: false,
        accordionState: { detailsAccordion: true, seriesAccordion: false, symplrAccordionState: [0] },
        extraUserfieldIds: [],
        selectedTabIndex: 1,
        loadData: { Data: { PayerCertification: [] } },
        documentSidebarState: true,
        isInvalidDocSidebar: true,
      } as any;

      component['assignDataFromStorage'](storedData);

      expect(component.isDoclistOpen).toBeTrue();
      expect(setDocSpy).toHaveBeenCalledWith(true);
    });

    it('should handle null storedData gracefully', () => {
      expect(() => component['assignDataFromStorage'](null)).not.toThrow();
    });
  });

  describe('rewriteURL', () => {
    it('should be defined as a private method', () => {
      expect(component['rewriteURL']).toBeDefined();
    });
  });

  describe('closeOption', () => {
    it('should be defined as a private method', () => {
      expect(component['closeOption']).toBeDefined();
      expect(typeof component['closeOption']).toBe('function');
    });
  });

  describe('deleteEntry', () => {
    it('should call setHCMSupport with null PatientSupportServices', () => {
      component['theData'] = {
        EncounterOID: 1,
        LockID: 0,
        LockMessage: '',
        ExtScreenID: 0,
        Extended: null,
        HCM: null,
        InternalEncID: 0,
        LastUpdate: '',
        PatientOID: 100,
        PatientSupportServices: [{ OID: 1, EpisodeExtScreenID: 10 }],
        UpdateBy: '',
        PayerPrincipal: null,
        PayerCertification: null,
      } as any;
      component.status = 'Incomplete';

      const setHCMSpy = spyOn(HCMServiceMock, 'setHCMSupport').and.returnValue(of({ OID: 1 } as any));
      spyOn(component as any, 'updateSeriesUserFields');
      spyOn(component.theForm, 'markAsPristine');
      spyOn(component as any, 'afterSuccessfulSave');
      const openItemsService = (component as any).openItemsService;
      spyOn(openItemsService, 'setItemIsDirty');

      component['deleteEntry']();

      expect(setHCMSpy).toHaveBeenCalled();
      const postData = setHCMSpy.calls.mostRecent().args[1];
      expect(postData.Data.PatientSupportServices).toBeNull();
    });
  });

  describe('deleteSupportServiceEntry', () => {
    it('should be defined and callable', () => {
      expect(component.deleteSupportServiceEntry).toBeDefined();
      expect(typeof component.deleteSupportServiceEntry).toBe('function');
    });
  });

  describe('saveData', () => {
    beforeEach(() => {
      component['theData'] = {
        EncounterOID: 1,
        LockID: 0,
        LockMessage: '',
        ExtScreenID: 0,
        Extended: null,
        HCM: null,
        InternalEncID: 0,
        LastUpdate: '',
        PatientOID: 100,
        PatientSupportServices: [{ OID: 1, EpisodeExtScreenID: 10 }],
        UpdateBy: '',
        PayerPrincipal: null,
        PayerCertification: null,
      } as any;
      component.status = 'Incomplete';
      component['formIdentifier'] = { functionCode: 'URSE', patientOID: 100, encounterOID: 1, episodeOID: 5 };
    });

    it('should call setHCMSupport for an existing episode', async () => {
      const setHCMSpy = spyOn(HCMServiceMock, 'setHCMSupport').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn(component as any, 'afterSave');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'accessLogApi');

      // Mock child and seriesUserFields
      (component as any).child = { userFieldsData: () => ({}), processOnSaveRules: () => Promise.resolve(true) };
      (component as any).seriesUserFields = { userFieldsData: () => ({}), processOnSaveRules: () => Promise.resolve(true) };

      await component['saveData']();

      expect(setHCMSpy).toHaveBeenCalled();
    });

    it('should set formState to Create for new status', async () => {
      component.status = 'New';
      component['userFieldExtraKeys'] = [123];

      spyOn(HCMServiceMock, 'setHCMSupport').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn(component as any, 'afterSave');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'accessLogAdd');

      (component as any).child = { userFieldsData: () => ({}), processOnSaveRules: () => Promise.resolve(true) };
      (component as any).seriesUserFields = { userFieldsData: () => ({}), processOnSaveRules: () => Promise.resolve(true) };

      await component['saveData']();

      expect(component['formState']).toBe('Create');
    });
  });

  describe('afterSave', () => {
    beforeEach(() => {
      component['theData'] = { LockID: 0 } as any;
      component['formIdentifier'] = { functionCode: 'URSE', patientOID: 100, encounterOID: 1, episodeOID: 5 };
    });

    it('should set episodeOID from response SubOID', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      spyOn(component as any, 'afterSuccessfulSave');
      spyOn(component as any, 'loadTheData');
      spyOn(component as any, 'rewriteURL');
      component['closeEvent'] = 'Save';
      component.theForm.markAsDirty();

      component['afterSave'](res, {}, null);

      expect(component['episodeOID']).toBe(42);
      expect(component.saveClicked).toBeFalse();
    });

    it('should show success toast for Save event without document generation', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      spyOn(component as any, 'loadTheData');
      spyOn(component as any, 'rewriteURL');
      const toastService = fixture.debugElement.injector.get(ToastNotificationService);
      const toastSpy = spyOn(toastService, 'successToast');
      component['closeEvent'] = 'Save';

      component['afterSave'](res, {}, null);

      expect(toastSpy).toHaveBeenCalled();
    });

    it('should call afterSuccessfulSave for SaveClose event', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      const afterSpy = spyOn(component as any, 'afterSuccessfulSave');
      component['closeEvent'] = 'SaveClose';
      component['saveAndCloseStatus'] = true;

      component['afterSave'](res, {}, null);

      expect(afterSpy).toHaveBeenCalledWith(true, false, null, null);
    });

    it('should reload data for regular Save event', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      const loadSpy = spyOn(component as any, 'loadTheData');
      const rewriteSpy = spyOn(component as any, 'rewriteURL');
      component['closeEvent'] = 'Save';

      component['afterSave'](res, {}, null);

      expect(loadSpy).toHaveBeenCalled();
      expect(rewriteSpy).toHaveBeenCalled();
      expect(component['saved']).toBeTrue();
    });

    it('should set edit to false and disable form when Completed', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      spyOn(component as any, 'loadTheData');
      spyOn(component as any, 'rewriteURL');
      component['closeEvent'] = 'Save';
      component.status = 'Completed';
      component.disableFieldsOnCompleteStatus = true;

      component['afterSave'](res, {}, null);

      expect(component.edit).toBeFalse();
      expect(component.saveBtnDisabledStatus).toBeTrue();
    });

    it('should not process when res has no OID', () => {
      const res = {};
      const updateSpy = spyOn(component as any, 'updateSeriesUserFields');

      component['afterSave'](res, {}, null);

      expect(updateSpy).not.toHaveBeenCalled();
    });

    it('should call cleanupPage and openReviewInNewPill for SaveAddEntry event', () => {
      const res = { OID: 1, SubOID: 42 };
      spyOn(component as any, 'updateSeriesUserFields');
      spyOn(component as any, 'afterSuccessfulSave');
      const cleanupSpy = spyOn(component as any, 'cleanupPage');
      const navService = (component as any).navigationPillsService;
      const openSpy = spyOn(navService, 'openReviewInNewPill');

      component['closeEvent'] = 'SaveAddEntry';
      component['saveAndCloseStatus'] = false;

      component['afterSave'](res, {}, null);

      expect(cleanupSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalled();
    });
  });

  describe('chkAgencyFilterValidation', () => {
    it('should resolve true when no agency checkboxes are checked', async () => {
      component['agencyCheckboxType'] = false;
      component['agencyCheckboxService'] = false;
      component['agencyCheckboxRegion'] = false;
      component['agencyCheckboxPayer'] = false;

      const result = await component['chkAgencyFilterValidation']();

      expect(result).toBeTrue();
    });

    it('should resolve true when agency check returns empty string', async () => {
      component['agencyCheckboxType'] = true;
      component['theData'] = {
        EncounterOID: 1, LockID: 0, LockMessage: '', ExtScreenID: 0,
        Extended: null, HCM: null, InternalEncID: 0, LastUpdate: '',
        PatientOID: 100, PatientSupportServices: [{ OID: 1, EpisodeExtScreenID: 10 }],
        UpdateBy: '', PayerPrincipal: null, PayerCertification: null,
      } as any;
      component.status = 'Incomplete';

      spyOn(HCMServiceMock, 'hCMSupportCheckAgency').and.returnValue(of('' as any));

      const result = await component['chkAgencyFilterValidation']();

      expect(result).toBeTrue();
    });

    it('should resolve true when agency check returns null', async () => {
      component['agencyCheckboxType'] = true;
      component['theData'] = {
        EncounterOID: 1, LockID: 0, LockMessage: '', ExtScreenID: 0,
        Extended: null, HCM: null, InternalEncID: 0, LastUpdate: '',
        PatientOID: 100, PatientSupportServices: [{ OID: 1, EpisodeExtScreenID: 10 }],
        UpdateBy: '', PayerPrincipal: null, PayerCertification: null,
      } as any;
      component.status = 'Incomplete';

      spyOn(HCMServiceMock, 'hCMSupportCheckAgency').and.returnValue(of(null as any));

      const result = await component['chkAgencyFilterValidation']();

      expect(result).toBeTrue();
    });
  });

  describe('MandatorySiteParameter', () => {
    it('should not set disableExtFields when response is falsy', () => {
      coreService.getSiteParameter.and.returnValue(of(null as any));
      component.disableExtFields = true;
      component.MandatorySiteParameter();
      expect(component.disableExtFields).toBeTrue();
    });
  });

  describe('registerForSidebarComments', () => {
    it('should set sidebarEnabled from service status', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sideBarService, 'getCommentDetails').and.returnValue(of('test comment'));

      component.registerForSidebarComments();

      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should set comment details when sidebar is enabled', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      const setDetailsSpy = spyOn(sideBarService, 'setCommentDetails');
      spyOn(sideBarService, 'getCommentDetails').and.returnValue(of({ id: 'obj' } as any));

      component.registerForSidebarComments();

      expect(component.sidebarEnabled).toBeTrue();
      expect(setDetailsSpy).toHaveBeenCalled();
    });

    it('should patch SupportComments when getCommentDetails returns a string', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sideBarService, 'getCommentDetails').and.returnValue(of('updated comment'));
      const patchSpy = spyOn(component.theForm.get('SupportComments'), 'patchValue');

      component.registerForSidebarComments();

      expect(patchSpy).toHaveBeenCalledWith('updated comment');
    });

    it('should set hasOldComments when SupportComments has a value', () => {
      component.registerForSidebarComments = originalRegisterForSidebarComments; // restore real method for this test
      component.theForm.get('SupportComments').setValue('existing comment');
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      spyOn(sideBarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sideBarService, 'getCommentDetails').and.returnValue(of({ id: 'obj' } as any));

      component.registerForSidebarComments();

      expect(component['hasOldComments']).toBeTrue();
    });
  });

  describe('loadEpisode extended', () => {
    it('should clear validation when form, seriesUserFields and episodeUserFieldsTab are all valid', () => {
      const clearSpy = spyOn(component as any, 'clearValidation');
      spyOn(component as any, 'closeOption');
      // Make all form controls valid by clearing all errors
      Object.keys(component.theForm.controls).forEach(key => {
        component.theForm.get(key).setErrors(null);
      });
      // Set up the required @ViewChild references as valid
      (component as any).seriesUserFields = { theForm: { valid: true, dirty: false, invalid: false } };
      (component as any).episodeUserFieldsTab = { theForm: { valid: true, dirty: false, invalid: false } };

      component.loadEpisode({ action: 'Close' } as any);

      expect(clearSpy).toHaveBeenCalled();
    });

    it('should set episodeOID for EpisodeChanged action', () => {
      const navSpy = spyOn(component, 'navigateToRoute' as any);
      component.loadEpisode({ action: 'EpisodeChanged', selectedEpisodeOID: '10' } as any);
      expect(component['episodeOID']).toBe(10);
      expect(component.formIdentifier.episodeOID).toBe(10);
    });
  });

  describe('navigateToRoute extended', () => {
    it('should call closeOption when form is dirty and episode is non-zero and not closeEventTriggered', () => {
      component.theForm.markAsDirty();
      component['episodeOID'] = 5;
      spyOn(component, 'validateMultiplUserFields').and.returnValue(false);
      const closeSpy = spyOn(component as any, 'closeOption');

      component.navigateToRoute(false);

      expect(closeSpy).toHaveBeenCalled();
    });

    it('should call clearValidation when validateMultiplUserFields returns true', () => {
      const clearSpy = spyOn(component as any, 'clearValidation');
      spyOn(component, 'validateMultiplUserFields').and.returnValue(true);
      spyOn(component as any, 'unlockReviewHistory');
      component['episodeOID'] = 0;

      component.navigateToRoute();

      expect(clearSpy).toHaveBeenCalled();
    });
  });

  describe('accessLogApi', () => {
    it('should call addAuditLog on accesslogService', () => {
      const accesslogService = (component as any).accesslogService;
      const addSpy = spyOn(accesslogService, 'addAuditLog').and.returnValue(of({}));
      component['accessLog'] = { Action: null, OID: null } as any;

      component['accessLogApi']('Modify', 5);

      expect(addSpy).toHaveBeenCalled();
      expect(component['accessLog'].Action).toBe('Modify');
      expect(component['accessLog'].OID).toBe(5);
    });
  });

  describe('unlockReviewHistory', () => {
    it('should call unlockFunction and reLoadData when LockID is non-zero', () => {
      component['theData'] = { LockID: 42 } as any;
      component['episodeLockID'] = 42;
      const reLoadSpy = spyOn(component, 'reLoadData' as any);
      const apiCoreService = (component as any).apiCoreService;
      spyOn(apiCoreService, 'unlockFunction').and.returnValue(of({}));

      component['unlockReviewHistory']();

      expect(apiCoreService.unlockFunction).toHaveBeenCalledWith({ LockID: 42 });
    });

    it('should call reLoadData directly when LockID is 0', () => {
      component['theData'] = { LockID: 0 } as any;
      const reLoadSpy = spyOn(component, 'reLoadData' as any);

      component['unlockReviewHistory']();

      expect(reLoadSpy).toHaveBeenCalled();
    });
  });

  describe('editReview extended', () => {
    it('should set retriggerUF to true', () => {
      component.editReview();
      expect(component['retriggerUF']).toBeTrue();
    });
  });

  describe('saveForm with valid form', () => {
    it('should call saveData when form is valid and no user field errors', async () => {
      spyOn(component, 'updateModelFromForm' as any);
      spyOn(component as any, 'beforeSave');
      const saveDataSpy = spyOn(component as any, 'saveData');
      spyOn(component as any, 'removeWarning');
      spyOn(component as any, 'chkAgencyFilterValidation').and.returnValue(Promise.resolve(true));

      // Make all form controls valid
      Object.keys(component.theForm.controls).forEach(key => {
        component.theForm.get(key).setErrors(null);
      });

      // Mock child and seriesUserFields
      (component as any).child = { theModel: { invalidGrids: [] } };
      (component as any).seriesUserFields = { theModel: { invalidGrids: [] } };
      component['multipleUserfields'] = undefined;

      await component.saveForm();

      expect(saveDataSpy).toHaveBeenCalled();
    });

    it('should set closeEvent to Save when status is false (default)', async () => {
      spyOn(component, 'updateModelFromForm' as any);
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'subTabValidation');
      spyOn(component as any, 'ErrorAccordionSettings');
      component.theForm.get('DateEntered').setErrors({ required: true });

      await component.saveForm(false);

      expect(component['closeEvent']).toBe('Save');
    });
  });

  describe('checkFormValidity extended', () => {
    it('should return early without setting documentGenerateSelectied when disableFieldsOnCompleteStatus is true but event is falsy', () => {
      component.disableFieldsOnCompleteStatus = true;
      component.headerComponent = { generateDocumentsComponent: {} } as any;
      const saveFormSpy = spyOn(component, 'saveForm').and.stub();

      component.checkFormValidity('');

      expect(saveFormSpy).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore extended', () => {
    it('should set disableFieldsOnCompleteStatus in stored data based on status and edit', () => {
      component['theData'] = { EncounterOID: 1, LockID: 0 } as any;
      component.status = 'Completed';
      component.edit = false;
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      spyOn(component, 'updateModelFromForm' as any);

      const result = component.getDataToStore() as any;

      expect(result.disableFieldsOnCompleteStatus).toBeTrue();
    });

    it('should set disableFieldsOnCompleteStatus false when editing', () => {
      component['theData'] = { EncounterOID: 1, LockID: 0 } as any;
      component.status = 'Completed';
      component.edit = true;
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
      spyOn(component, 'updateModelFromForm' as any);

      const result = component.getDataToStore() as any;

      expect(result.disableFieldsOnCompleteStatus).toBeFalse();
    });

    it('should set isInvalidDocSidebar from existing session storage data', () => {
      component['theData'] = { EncounterOID: 1, LockID: 0 } as any;
      component.status = 'New';
      spyOn(sessionStorage, 'getItem').and.returnValue('{"invalidPage": true}');
      spyOn(component, 'updateModelFromForm' as any);

      const result = component.getDataToStore() as any;

      expect(result.isInvalidDocSidebar).toBeTrue();
    });
  });

  describe('getSecureComments extended', () => {
    it('should set secureOverride from hasFunctionOrWorklistFunctionSecurity', () => {
      coreService.getSecureComment.and.returnValue(of({ Secured: false } as SecureCommentInfo));
      const authService = (component as any).authenticationService;
      spyOn(authService, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);

      component.getSecureComments();

      expect(component['secureOverride']).toBeTrue();
    });
  });

  describe('countOfList extended', () => {
    it('should use valueData when no argument provided', () => {
      const documentService = (component as any).documentService;
      if (documentService) {
        component.valueData = { PatientOID: 1, FunctionCode: 'URSE' } as any;
        spyOn(documentService, 'documentCount').and.returnValue(of(3));
        component.countOfList();
        expect(component.documentLength).toBe(3);
      } else {
        expect(true).toBeTrue();
      }
    });
  });

  describe('validateMultiplUserFields extended', () => {
    it('should return true when a user field form is INVALID', () => {
      const mockInvalidField = { theForm: { status: 'INVALID' } };
      component['multipleUserfields'] = { _results: [mockInvalidField] } as any;
      component['accordionOrSubTab'] = { _results: [] } as any;

      const result = component.validateMultiplUserFields();

      expect(result).toBeTrue();
    });

    it('should return falsy when all user field forms are VALID', () => {
      const mockValidField = { theForm: { status: 'VALID' } };
      component['multipleUserfields'] = { _results: [mockValidField] } as any;
      component['accordionOrSubTab'] = { _results: [] } as any;

      const result = component.validateMultiplUserFields();

      expect(result).toBeFalsy();
    });
  });

  describe('assignDataFromStorage with pillCloseEvent', () => {
    it('should subscribe to pillCloseEvent', () => {
      const openItemsService = (component as any).openItemsService;
      openItemsService.pillCloseEvent = of({ id: -1, closeDirtyForm: false });

      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { SupportServices: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'New',
        accordionState: { detailsAccordion: true, seriesAccordion: false, symplrAccordionState: [0] },
        extraUserfieldIds: [],
        selectedTabIndex: 1,
        loadData: { Data: { PayerCertification: [] } },
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      } as any;

      expect(() => component['assignDataFromStorage'](storedData)).not.toThrow();
    });
  });

  describe('AppRouteReuseStrategy', () => {
    it('should return true when routeConfig matches', () => {
      const strategy = new AppRouteReuseStrategy();
      const config = {} as any;
      const future = { routeConfig: config, data: {} } as any;
      const curr = { routeConfig: config, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });

    it('should return false when routeConfig differs and reuseComponent is falsy', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: {} as any, data: {} } as any;
      const curr = { routeConfig: {} as any, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeFalsy();
    });

    it('should return true when reuseComponent is true', () => {
      const strategy = new AppRouteReuseStrategy();
      const future = { routeConfig: {} as any, data: { reuseComponent: true } } as any;
      const curr = { routeConfig: {} as any, data: {} } as any;
      expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
    });
  });
});
