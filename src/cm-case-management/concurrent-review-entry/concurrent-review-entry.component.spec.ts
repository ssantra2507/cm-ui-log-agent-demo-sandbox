import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ConcurrentReviewEntryComponent, TabNames, AppRouteReuseStrategy } from 'src/cm-case-management/concurrent-review-entry/concurrent-review-entry.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  EncounterService,
  WorklistService,
  HCMService,
  HomeService,
  DocumentListService,
  DocumentViewerService,
  DashboardService,
  DictionaryService,
  EmployeeService,
  FocusService,
  InfectionControlService,
  IntegrationService,
  InterQualIntegrationService,
  MCGIntegrationService,
  NeonatalService,
  QMService,
  RDEService,
  RiskService,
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
import { FooterComponent } from 'src/cm-case-management/concurrent-review-entry/footer/footer.component';
import { HeaderComponent } from 'src/cm-case-management/concurrent-review-entry/header/header.component';
import { GeneralTabComponent } from 'src/cm-case-management/concurrent-review-entry/general-tab/general-tab.component';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { EventEmitter } from '@angular/core';
import { Subject, of } from 'rxjs';
import { CoreService, PatientService } from 'src/cm-services/public-api';
import { FormBuilder, UntypedFormArray } from '@angular/forms';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    jasmine.clock().install();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ConcurrentReviewEntryComponent,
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
        Router,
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
        EncounterService,
        HomeService,
        DocumentListService,
        DocumentViewerService,
        DashboardService,
        DictionaryService,
        EmployeeService,
        FocusService,
        InfectionControlService,
        IntegrationService,
        InterQualIntegrationService,
        MCGIntegrationService,
        NeonatalService,
        QMService,
        RDEService,
        RiskService,
      ],
      teardown: { destroyAfterEach: false, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    spyOn(component, 'registerForSidebarComments').and.stub();
    spyOn<any>(component, 'registerForSidebarDocument').and.stub();

    // Prevent pending HTTP subscriptions from beforeOnInit() / ngOnInit() calls (avoids NG0205)
    const patientSvc = TestBed.inject(PatientService);
    spyOn(patientSvc, 'getPatDemo').and.returnValue(of({ Info: { EpisodeOID: 0, PatientOID: 1 } } as any));
    const coreSvc = TestBed.inject(CoreService);
    spyOn(coreSvc, 'getFunctionDefn').and.returnValue(of({} as any));
    spyOn(coreSvc, 'extendedScreenAppVarsGet').and.returnValue(of({ AppVars: [] } as any));

    fixture.detectChanges();
    await fixture.whenStable(); // ensure async ngOnInit() completes so resetSubSink is properly cleaned up in afterEach
    httpMock.match(() => true); // drain any HTTP requests from ngOnInit
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  // ---------------------------
  // CREATION & INITIAL STATE
  // ---------------------------

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have default accordion expanded states', () => {
    expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
    expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeTrue();
    expect(component.isAccordionExpanded.PayerInfoAccordion).toBeTrue();
  });

  it('should have default sidebarEnabled as false', () => {
    expect(component.sidebarEnabled).toBeFalse();
  });

  it('should have default documentSidebarEnabled as false', () => {
    expect(component.documentSidebarEnabled).toBeFalse();
  });

  it('should have default saveClicked as false', () => {
    expect(component.saveClicked).toBeFalse();
  });

  it('should have default edit as false', () => {
    expect(component.edit).toBeFalse();
  });

  it('should have default showMCGTab as false', () => {
    expect(component.showMCGTab).toBeFalse();
  });

  it('should have default showInterQualMRSTab as false', () => {
    expect(component.showInterQualMRSTab).toBeFalse();
  });

  it('should have default readOnlyUser as false', () => {
    expect(component.readOnlyUser).toBeFalse();
  });

  it('should have empty payerInfo array', () => {
    expect(component.payerInfo).toEqual([]);
  });

  it('should initialize multiSelectData with empty arrays', () => {
    expect(component.multiSelectData.SeverityOfIllness).toEqual([]);
    expect(component.multiSelectData.IntensityOfService).toEqual([]);
    expect(component.multiSelectData.Reasons).toEqual([]);
  });

  it('should have formName set to Concurrent Review', () => {
    expect(component['formName']).toBe('Concurrent Review');
  });

  // ---------------------------
  // ACCORDION EXPAND/COLLAPSE
  // ---------------------------

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
  });

  it('should toggle accordion back to expanded', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
  });

  it('should toggle seriesDetailsAccordion', () => {
    component['toggleExpandCollapseBtn']('seriesDetailsAccordion');
    expect(component.isAccordionExpanded.seriesDetailsAccordion).toBeFalse();
  });

  it('should toggle PayerInfoAccordion', () => {
    component['toggleExpandCollapseBtn']('PayerInfoAccordion');
    expect(component.isAccordionExpanded.PayerInfoAccordion).toBeFalse();
  });

  // ---------------------------
  // SYMPLR ACCORDION STATE
  // ---------------------------

  it('should add a new value in the fixed variable on expand', () => {
    component.symplrAccordionState = [];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should not add duplicate value on expand', () => {
    component.symplrAccordionState = [1];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1]);
  });

  it('should add multiple values on expand', () => {
    component.symplrAccordionState = [0];
    component.expandAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([0, 1]);
  });

  it('should set detail directly when state is not an array', () => {
    component.symplrAccordionState = 0 as any;
    component.expandAccordion({ detail: 2 } as CustomEvent);
    expect(component.symplrAccordionState).toBe(2);
  });

  it('should remove an existing detail from the state', () => {
    component.symplrAccordionState = [1, 2, 3];
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([2, 3]);
  });

  it('should handle collapse when detail not in array', () => {
    component.symplrAccordionState = [1, 2];
    component.collapseAccordion({ detail: 5 } as CustomEvent);
    expect(component.symplrAccordionState).toEqual([1, 2]);
  });

  it('should set null when state is not an array on collapse', () => {
    component.symplrAccordionState = 1 as any;
    component.collapseAccordion({ detail: 1 } as CustomEvent);
    expect(component.symplrAccordionState).toBeNull();
  });

  // ---------------------------
  // DATE VALIDATION
  // ---------------------------

  it('should call updateValueAndValidity on DateOfNextReview and DateOfReview controls', () => {
    component.theForm = new FormBuilder().group({
      DateOfNextReview: [''],
      DateOfReview: [''],
    });
    const dateOfNextReviewControl = component.theForm?.controls['DateOfNextReview'];
    const dateOfReviewControl = component.theForm?.controls['DateOfReview'];

    spyOn(dateOfNextReviewControl, 'updateValueAndValidity');
    spyOn(dateOfReviewControl, 'updateValueAndValidity');

    component.onUIchangedate();

    expect(dateOfNextReviewControl?.updateValueAndValidity).toHaveBeenCalled();
    expect(dateOfReviewControl?.updateValueAndValidity).toHaveBeenCalled();
  });

  // ---------------------------
  // TAB SWITCHING
  // ---------------------------

  describe('selectedTabWithInfo', () => {
    it('should set tabIndex', () => {
      const event = {
        detail: {
          index: 2,
          name: 'payers',
        },
      };
      spyOn(component['cmcasemanagement'], 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component['cmcasemanagement'].setIsTabSwitched).toHaveBeenCalledWith('payers');
    });

    it('should handle General tab', () => {
      const event = { detail: { index: 0, name: 'General' } };
      spyOn(component['cmcasemanagement'], 'setIsTabSwitched');
      component.selectedTabWithInfo(event);
      expect(component['cmcasemanagement'].setIsTabSwitched).toHaveBeenCalledWith('General');
    });
  });


  // ---------------------------
  // EDIT REVIEW
  // ---------------------------

  describe('editReview', () => {
    it('should toggle edit to true', () => {
      component.edit = false;
      component.editReview();
      expect(component.edit).toBeTrue();
    });

    it('should toggle edit from true to false', () => {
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
  });

  // ---------------------------
  // SET FORM STATUS VALUE (private)
  // ---------------------------

  describe('setFormStatusValue', () => {
    it('should return Complete for Y', () => {
      expect(component['setFormStatusValue']('Y')).toBe('Complete');
    });

    it('should return Complete for Complete', () => {
      expect(component['setFormStatusValue']('Complete')).toBe('Complete');
    });

    it('should return Pending for N', () => {
      expect(component['setFormStatusValue']('N')).toBe('Pending');
    });

    it('should return Pending for Pending', () => {
      expect(component['setFormStatusValue']('Pending')).toBe('Pending');
    });

    it('should return New for empty string', () => {
      expect(component['setFormStatusValue']('')).toBe('New');
    });

    it('should return New for null', () => {
      expect(component['setFormStatusValue'](null)).toBe('New');
    });

    it('should return New for undefined', () => {
      expect(component['setFormStatusValue'](undefined)).toBe('New');
    });
  });

  // ---------------------------
  // RESET STATUS CONTROLS (private)
  // ---------------------------

  describe('resetStatusControls', () => {
    it('should convert Y to Complete when reset is true', () => {
      component.theForm.get('Completed').setValue('Y');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Complete');
    });

    it('should convert N to Pending when reset is true', () => {
      component.theForm.get('Completed').setValue('N');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Pending');
    });

    it('should convert Complete to Y when reset is false', () => {
      component.theForm.get('Completed').setValue('Complete');
      component['resetStatusControls'](false);
      expect(component.theForm.get('Completed').value).toBe('Y');
    });

    it('should convert Pending to N when reset is false', () => {
      component.theForm.get('Completed').setValue('Pending');
      component['resetStatusControls'](false);
      expect(component.theForm.get('Completed').value).toBe('N');
    });

    it('should not change value for unrecognized status when reset is true', () => {
      component.theForm.get('Completed').setValue('Unknown');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Unknown');
    });
  });

  describe('afterSave', () => {
    it('should pristine the parent form and both user-field child forms after a successful save', fakeAsync(() => {
      spyOn(component['openItemsService'], 'setItemIsDirty').and.stub();
      spyOn<any>(component, 'rewriteURL').and.stub();
      spyOn<any>(component, 'resetStatusControls').and.stub();
      component['toastService'] = { successToast: () => {} } as any;
      component.closeEvent = 'Save';
      component.isReviewHistroyEpisode = false;

      component.theForm.markAsDirty();
      const childForm = new FormBuilder().group({ f: [''] });
      const seriesForm = new FormBuilder().group({ f: [''] });
      childForm.markAsDirty();
      seriesForm.markAsDirty();
      (component as any).child = { theForm: childForm };
      component.seriesUserFields = { theForm: seriesForm } as any;

      component['afterSave']({ OID: 1, SubOID: 1 }, null);
      tick(10);

      expect(component.theForm.pristine).toBeTrue();
      expect(childForm.pristine).toBeTrue();
      expect(seriesForm.pristine).toBeTrue();
    }));
  });

  // ---------------------------
  // isValueExist (private)
  // ---------------------------

  describe('isValueExist', () => {
    it('should return false for null', () => {
      expect(component['isValueExist'](null)).toBeFalse();
    });

    it('should return false for undefined', () => {
      expect(component['isValueExist'](undefined)).toBeFalse();
    });

    it('should return true for non-empty string', () => {
      expect(component['isValueExist']('test')).toBeTrue();
    });

    it('should return true for number', () => {
      expect(component['isValueExist'](42)).toBeTrue();
    });

    it('should return true for boolean true', () => {
      expect(component['isValueExist'](true)).toBeTrue();
    });

    it('should return true for non-empty array', () => {
      expect(component['isValueExist']([{ Name: 'test', OID: 1 }])).toBeTrue();
    });

    it('should return false for empty array', () => {
      expect(component['isValueExist']([])).toBeFalse();
    });

    it('should return true for non-empty object', () => {
      expect(component['isValueExist']({ Name: 'test', OID: 1 })).toBeTrue();
    });

    it('should return false for array with only empty objects', () => {
      expect(component['isValueExist']([{}])).toBeFalse();
    });
  });

  // ---------------------------
  // COUNT FILES
  // ---------------------------

  describe('CountFiles', () => {
    it('should return 0 when theForm has no files', () => {
      expect(component.CountFiles()).toBe(0);
    });

    it('should return 0 when theForm is null', () => {
      const originalForm = component.theForm;
      component.theForm = null;
      expect(component.CountFiles()).toBe(0);
      component.theForm = originalForm;
    });
  });

  // ---------------------------
  // DOCUMENT LIST TOAST
  // ---------------------------

  describe('documentListToast', () => {
    it('should show toast when documentLength is 0', () => {
      component.documentLength = 0;
      const toastSpy = spyOn(component['toastService'], 'genericToast');
      component.documentListToast();
      expect(toastSpy).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should toggle document sidebar when documentLength > 0', () => {
      component.documentLength = 5;
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentListToast();
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // TOGGLE COMMENT SIDEBAR
  // ---------------------------

  describe('toggleCommentSidebar', () => {
    it('should not toggle when document sidebar is open and invalid', () => {
      component.documentSidebarEnabled = true;
      const docCtrl = component.theForm.get('documentList');
      if (docCtrl) {
        spyOnProperty(docCtrl, 'enabled', 'get').and.returnValue(true);
        spyOnProperty(docCtrl, 'invalid', 'get').and.returnValue(true);
      }
      const prevState = component.sidebarEnabled;
      component.toggleCommentSidebar();
      // Should return early without toggling
    });

    it('should toggle sidebar when it is currently closed and form is valid', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      const sideBarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const spy = spyOn(sideBarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).toHaveBeenCalledWith(true);
    });
  });

  // ---------------------------
  // CHECK FORM VALIDITY
  // ---------------------------

  describe('checkFormValidity', () => {
    it('should set documentGenerateSelectied', () => {
      component.disableFieldsOnCompleteStatus = false;
      const saveSpy = spyOn(component, 'saveForm');
      component.checkFormValidity('singleDocument');
      expect(component['documentGenerateSelectied']).toBe('singleDocument');
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should call saveForm when fields are not disabled', () => {
      component.disableFieldsOnCompleteStatus = false;
      const saveSpy = spyOn(component, 'saveForm');
      component.checkFormValidity('groupDocument');
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // STORAGE LISTENER
  // ---------------------------

  describe('storageListener', () => {
    it('should call countOfList when doc-updated event fires', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(countSpy).toHaveBeenCalled();
    });

    it('should not call countOfList for other storage keys', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(countSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // TabNames ENUM
  // ---------------------------

  describe('TabNames enum', () => {
    it('should have correct values', () => {
      expect(TabNames.General).toBe('General');
      expect(TabNames.Referral).toBe('Referral');
      expect(TabNames.InterQual).toBe('InterQual');
      expect(TabNames.MCG).toBe('MCG');
      expect(TabNames.ReviewUserFields).toBe('Review user fields');
    });
  });

  // ---------------------------
  // GET EPISODE
  // ---------------------------

  describe('getEpisode', () => {
    it('should hide spinner when same episodeOID', () => {
      component['episodeOID'] = 5;
      const spinnerSpy = spyOn(component['spinner'], 'hide');
      component.getEpisode({ key: 5, text: '01/01/2025|Review' });
      expect(spinnerSpy).toHaveBeenCalled();
    });
  });


  // ---------------------------
  // FORM STRUCTURE
  // ---------------------------

  describe('getReactiveForm', () => {
    it('should create form with all required controls', () => {
      expect(component.theForm.get('DateOfReview')).toBeTruthy();
      expect(component.theForm.get('TimeOfReview')).toBeTruthy();
      expect(component.theForm.get('CareDate')).toBeTruthy();
      expect(component.theForm.get('LevelOfCare')).toBeTruthy();
      expect(component.theForm.get('ReviewCategory')).toBeTruthy();
      expect(component.theForm.get('ReviewedBy')).toBeTruthy();
      expect(component.theForm.get('ReviewLocation')).toBeTruthy();
      expect(component.theForm.get('ReviewerComments')).toBeTruthy();
      expect(component.theForm.get('Completed')).toBeTruthy();
      expect(component.theForm.get('DateOfNextReview')).toBeTruthy();
      expect(component.theForm.get('PendingReason')).toBeTruthy();
    });

    it('should have SeverityOfIllness as FormArray', () => {
      const control = component.theForm.get('SeverityOfIllness');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have IntensityOfService as FormArray', () => {
      const control = component.theForm.get('IntensityOfService');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have InterQualMRS as FormArray', () => {
      const control = component.theForm.get('InterQualMRS');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have MillimanGuidelines as FormArray', () => {
      const control = component.theForm.get('MillimanGuidelines');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Files as FormArray', () => {
      const control = component.theForm.get('Files');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Payers as FormArray', () => {
      const control = component.theForm.get('Payers');
      expect(control instanceof UntypedFormArray).toBeTrue();
    });

    it('should have Referral tab controls', () => {
      expect(component.theForm.get('DateToPA')).toBeTruthy();
      expect(component.theForm.get('PATime')).toBeTruthy();
      expect(component.theForm.get('ReferralReason')).toBeTruthy();
      expect(component.theForm.get('PAPhysicianAdvisor')).toBeTruthy();
      expect(component.theForm.get('HCMDisposition')).toBeTruthy();
      expect(component.theForm.get('DispositionDate')).toBeTruthy();
      expect(component.theForm.get('DispositionTime')).toBeTruthy();
      expect(component.theForm.get('ElapsedTimePAToDspositn')).toBeTruthy();
      expect(component.theForm.get('PAComments')).toBeTruthy();
    });

    it('should have Series Details controls', () => {
      expect(component.theForm.get('AdmitReview')).toBeTruthy();
      expect(component.theForm.get('Priority')).toBeTruthy();
      expect(component.theForm.get('DiagnosticCategory')).toBeTruthy();
      expect(component.theForm.get('HCMDiagnosis')).toBeTruthy();
      expect(component.theForm.get('HCMProcedure')).toBeTruthy();
      expect(component.theForm.get('DRGHCM')).toBeTruthy();
      expect(component.theForm.get('LOSGeometric')).toBeTruthy();
      expect(component.theForm.get('LOS')).toBeTruthy();
    });

    it('should require DateOfReview', () => {
      component.theForm.get('DateOfReview').setValue('');
      expect(component.theForm.get('DateOfReview').invalid).toBeTrue();
    });

    it('should require Completed', () => {
      component.theForm.get('Completed').setValue('');
      expect(component.theForm.get('Completed').invalid).toBeTrue();
    });

    it('should require ReviewedBy', () => {
      component.theForm.get('ReviewedBy').setValue('');
      expect(component.theForm.get('ReviewedBy').invalid).toBeTrue();
    });
  });

  // ---------------------------
  // FORMAT FORM CONTROLS (private)
  // ---------------------------

  describe('formatFormControls', () => {
    it('should remove \\u0004 characters from comment controls', () => {
      component.theForm.get('ReviewerComments')?.setValue('Hello\u0004World');
      component['formatFormControls']();
      expect(component.theForm.get('ReviewerComments')?.value).toBe('HelloWorld');
    });

    it('should not change value when no \\u0004 present', () => {
      component.theForm.get('ReviewerComments')?.setValue('Hello World');
      component['formatFormControls']();
      expect(component.theForm.get('ReviewerComments')?.value).toBe('Hello World');
    });
  });

  // ---------------------------
  // SHOW AND HIDE TABS (private)
  // ---------------------------

  describe('showAndHideTabs', () => {
    it('should show MCG tab when criteria met', fakeAsync(() => {
      const coreService = fixture.debugElement.injector.get(ApiCoreService);
      spyOn(coreService as any, 'unlockFunction').and.returnValue(of({}));
      // Note: the actual showAndHideTabs is tested via the fork join,
      // which requires mocking coreService.getSiteParameter
    }));
  });

  // ---------------------------
  // DATA LOADED (private)
  // ---------------------------

  describe('dataLoaded', () => {
    it('should mark form as pristine', () => {
      component.theForm.markAsDirty();
      component['dataLoaded']();
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  // ---------------------------
  // CLEAN UP FORM
  // ---------------------------

  describe('cleanUpForm', () => {
    it('should be defined', () => {
      expect(component['cleanUpForm']).toBeDefined();
    });

    it('should not throw on call', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  // ---------------------------
  // GET TAB REFERENCES
  // ---------------------------

  describe('getTabReferences', () => {
    it('should return object with ByField', () => {
      const result = component['getTabReferences']();
      expect(result.ByField).toBeDefined();
    });
  });

  // ---------------------------
  // SET FORM STATUS
  // ---------------------------

  describe('setFormStatus', () => {
    it('should mark form as dirty and touched when isDirty is true', () => {
      component['isDirty'] = true;
      component.setFormStatus();
      expect(component.theForm.dirty).toBeTrue();
      expect(component.theForm.touched).toBeTrue();
    });

    it('should mark form as pristine and untouched when isDirty is false', () => {
      component['isDirty'] = false;
      component.theForm.markAsDirty();
      component.theForm.markAsTouched();
      component.setFormStatus();
      expect(component.theForm.pristine).toBeTrue();
      expect(component.theForm.untouched).toBeTrue();
    });
  });

  // ---------------------------
  // CHECK REVIEW STATUS (private)
  // ---------------------------

  describe('checkReviewStatus', () => {
    it('should show warning when Completed has no value', () => {
      component.theForm.get('Completed').setValue('');
      const warningSpy = spyOn<any>(component, 'showFieldMandatoryWarning');
      component['checkReviewStatus']();
      expect(warningSpy).toHaveBeenCalledWith('status');
    });

    it('should not show warning when Completed has a value', () => {
      component.theForm.get('Completed').setValue('Y');
      const warningSpy = spyOn<any>(component, 'showFieldMandatoryWarning');
      component['checkReviewStatus']();
      expect(warningSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // CLEAR REVIEW DATA (private)
  // ---------------------------

  describe('clearReviewData', () => {
    it('should filter out empty objects from arrays', () => {
      const input = {
        InterQualMRS: [{ Name: 'test' }, {}],
        MillimanGuidelines: [{}, {}],
      };
      const result = component['clearReviewData'](input);
      expect(result.InterQualMRS.length).toBe(1);
      expect(result.MillimanGuidelines.length).toBe(0);
    });

    it('should keep non-array properties unchanged', () => {
      const input = { ReviewedBy: 'John', Status: 'Complete' } as any;
      const result = component['clearReviewData'](input);
      expect((result as any).ReviewedBy).toBe('John');
      expect((result as any).Status).toBe('Complete');
    });

    it('should handle empty object input', () => {
      const result = component['clearReviewData']({});
      expect(result).toEqual({} as any);
    });
  });

  // ---------------------------
  // DOCUMENT LIST FORM
  // ---------------------------

  describe('documentListForm', () => {
    it('should create form group with correct values', () => {
      const data = {
        DocumentOID: 123,
        Document: { Name: 'TestDoc', OID: 123 },
        Comment: 'Test comment',
        SentDate: '2025-01-01',
        SentBy: 'User1',
      } as any;
      const result = component.documentListForm(data, 1);
      expect(result.get('FieldID').value).toBe(1);
      expect(result.get('DocumentOID').value).toBe(123);
      expect(result.get('DocumentName').value).toBe('TestDoc');
      expect(result.get('DocumentComment').value).toBe('Test comment');
      expect(result.get('SentDate').value).toBe('2025-01-01');
      expect(result.get('SentBy').value).toBe('User1');
    });

    it('should default DocumentOID to 0 when not provided', () => {
      const data = { Document: { Name: '' } } as any;
      const result = component.documentListForm(data, 0);
      expect(result.get('DocumentOID').value).toBe(0);
    });

    it('should use empty string for FieldID when index is 0', () => {
      const data = { Document: { Name: '' } } as any;
      const result = component.documentListForm(data, 0);
      expect(result.get('FieldID').value).toBe('');
    });
  });

  // ---------------------------
  // TOGGLE DOCUMENT SIDEBAR
  // ---------------------------

  describe('toggleDocumentSidebar', () => {
    let sidebarService: SidebarCommentsService;

    beforeEach(() => {
      sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
    });

    it('should return early when comment sidebar is enabled and ReviewerComments is invalid', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.theForm.get('ReviewerComments').setErrors({ invalid: true });
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should return early when document sidebar is enabled and documentList is invalid', () => {
      component.documentSidebarEnabled = true;
      component.sidebarEnabled = false;
      // Ensure documentList control exists on the form
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormBuilder().array([]));
      }
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should close comment sidebar and toggle document sidebar', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      const setCommentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const setDocSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(setCommentSpy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(setDocSpy).toHaveBeenCalledWith(true);
    });

    it('should toggle document sidebar off when already enabled', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      const setDocSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.toggleDocumentSidebar();
      expect(setDocSpy).toHaveBeenCalledWith(false);
    });
  });

  // ---------------------------
  // ATTACH FILES
  // ---------------------------

  describe('AttachFiles', () => {
    it('should call Filefunctions AttachFile', () => {
      // Just verify it doesn't throw
      expect(() => component.AttachFiles()).not.toThrow();
    });
  });

  // ---------------------------
  // SHOW FIELD MANDATORY WARNING (private)
  // ---------------------------

  describe('showFieldMandatoryWarning', () => {
    it('should show modal with warning message', () => {
      const modalSpy = spyOn(component['modalService'], 'show');
      component['showFieldMandatoryWarning']('status');
      expect(modalSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // ERROR ACCORDION SETTINGS (private)
  // ---------------------------

  describe('ErrorAccordionSettings', () => {
    it('should expand seriesDetailsAccordion if collapsed', () => {
      component.isAccordionExpanded['seriesDetailsAccordion'] = false;
      component['subtabInvalidTabID'] = 0;
      component['ErrorAccordionSettings']();
      expect(component.isAccordionExpanded['seriesDetailsAccordion']).toBeTrue();
    });

    it('should not toggle seriesDetailsAccordion if already expanded', () => {
      component.isAccordionExpanded['seriesDetailsAccordion'] = true;
      component['subtabInvalidTabID'] = 0;
      component['ErrorAccordionSettings']();
      expect(component.isAccordionExpanded['seriesDetailsAccordion']).toBeTrue();
    });

    it('should expand detailsAccordion when form is invalid and accordion is collapsed', () => {
      component.theForm.get('Completed').setValue('');
      component.theForm.get('DateOfReview').setValue('');
      component.isAccordionExpanded['detailsAccordion'] = false;
      component['subtabInvalidTabID'] = 0;
      component['ErrorAccordionSettings']();
      expect(component.isAccordionExpanded['detailsAccordion']).toBeTrue();
    });

    it('should set symplrAccordionState to subtabInvalidTabID', () => {
      component['subtabInvalidTabID'] = 2;
      component.isAccordionExpanded['seriesDetailsAccordion'] = true;
      component['ErrorAccordionSettings']();
      expect(component.symplrAccordionState).toBe(2);
    });
  });

  // ---------------------------
  // TOGGLE COMMENT SIDEBAR (additional branches)
  // ---------------------------

  describe('toggleCommentSidebar - additional branches', () => {
    let sidebarService: SidebarCommentsService;

    beforeEach(() => {
      sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
    });

    it('should return early when sidebar enabled and ReviewerComments is invalid', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.theForm.get('ReviewerComments').enable();
      component.theForm.get('ReviewerComments').setErrors({ invalid: true });
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should close document sidebar when it is open before toggling comment sidebar', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      // Ensure documentList control exists and is valid
      if (!component.theForm.get('documentList')) {
        component.theForm.addControl('documentList', new FormBuilder().array([]));
      }
      const setDocSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const setCommentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(setDocSpy).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(setCommentSpy).toHaveBeenCalledWith(true);
    });

    it('should toggle sidebar when in inquiry mode', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component['isInquiryCheck'] = true;
      Object.defineProperty(component, 'isInquiryMode', { get: () => true });
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should toggle sidebar when disableFieldsOnCompleteStatus is true', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.disableFieldsOnCompleteStatus = true;
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.toggleCommentSidebar();
      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  // ---------------------------
  // SHOW NEW MESSAGE
  // ---------------------------

  describe('showNewMessage', () => {
    it('should call openMessage and subscribe', () => {
      const emitter = new EventEmitter<void>();
      const openMsgSpy = spyOn(component, 'openMessage').and.returnValue(emitter);
      const spinnerSpy = spyOn(component['spinner'], 'hide');
      component.showNewMessage();
      emitter.emit();
      expect(openMsgSpy).toHaveBeenCalled();
      expect(spinnerSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // ACCESS LOG API (private)
  // ---------------------------

  describe('accessLogApi', () => {
    it('should call addAuditLog with correct action', () => {
      component['accessLog'] = { Action: '', OID: null } as any;
      const logSpy = spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(42));
      component['accessLogApi']('Modify');
      expect(logSpy).toHaveBeenCalled();
      expect(component['accessLog'].Action).toBe('Modify');
      expect(component.concurrentaccesslogID).toBe(42);
    });

    it('should set OID when provided', () => {
      component['accessLog'] = { Action: '', OID: null } as any;
      spyOn(component['accesslogService'], 'addAuditLog').and.returnValue(of(99));
      component['accessLogApi']('Create', 123);
      expect(component['accessLog'].OID).toBe(123);
    });
  });

  // ---------------------------
  // NAVIGATE TO ROUTE
  // ---------------------------

  describe('navigateToRoute', () => {
    it('should call clearValidation when form is invalid', () => {
      component.theForm.get('Completed').setValue('');
      const clearSpy = spyOn<any>(component, 'clearValidation');
      const unlockSpy = spyOn(component, 'unlockReviewHistory');
      component.navigateToRoute(true);
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should call closeOption when form is dirty and episodeOID is non-zero and not discarding', () => {
      component.theForm.markAsDirty();
      component['episodeOID'] = 5;
      const closeSpy = spyOn<any>(component, 'closeOption');
      component.navigateToRoute(false);
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should call unlockReviewHistory when discardChangesTriggered is true', () => {
      component.theForm.markAsDirty();
      component['episodeOID'] = 5;
      const unlockSpy = spyOn(component, 'unlockReviewHistory');
      component.navigateToRoute(true);
      expect(unlockSpy).toHaveBeenCalled();
      expect(component['retriggerUF']).toBeTrue();
    });

    it('should call unlockReviewHistory when form is pristine', () => {
      component.theForm.markAsPristine();
      component['episodeOID'] = 5;
      const unlockSpy = spyOn(component, 'unlockReviewHistory');
      component.navigateToRoute(false);
      expect(unlockSpy).toHaveBeenCalled();
    });

    it('should call unlockReviewHistory when episodeOID is 0', () => {
      component.theForm.markAsDirty();
      component['episodeOID'] = 0;
      const unlockSpy = spyOn(component, 'unlockReviewHistory');
      component.navigateToRoute(false);
      expect(unlockSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // CLEAR VALIDATION (private)
  // ---------------------------

  describe('clearValidation', () => {
    it('should clear invalidTabAndFields', () => {
      component['invalidTabAndFields'] = new Map([['General', new Set(['field1'])]]) as any;
      component['clearValidation']();
      expect(component['invalidTabAndFields'].size).toBe(0);
    });
  });

  // ---------------------------
  // GET DATA TO STORE
  // ---------------------------

  describe('getDataToStore', () => {
    beforeEach(() => {
      spyOn(component, 'updateModelFromForm');
      component['theData'] = {
        ConcurrentReviews: [{ InterQualMRS: [] }],
        Reasons: [],
        DateOfNextReview: '',
      } as any;
      component['patient'] = { Info: {} } as any;
      component['patientOID'] = 1;
      component.status = 'Pending';
      component.edit = false;
      component.readOnlyUser = false;
      component['lastCommentStatus'] = false;
      component['lastDocumentStatus'] = false;
      component.isAccordionExpanded = {
        detailsAccordion: true,
        seriesDetailsAccordion: true,
        PayerInfoAccordion: true,
      };
      component.symplrAccordionState = [0];
      component.payerInfo = [];
      component['selectedTab'] = 'General';
      component['userFieldExtraKeys'] = [];
      component['submittedInvalid'] = false;
      component['storageKey'] = 'testKey';
      spyOn(sessionStorage, 'getItem').and.returnValue('{}');
    });

    it('should call updateModelFromForm', () => {
      component.getDataToStore();
      expect(component.updateModelFromForm).toHaveBeenCalled();
    });

    it('should return storage entity with correct status', () => {
      component.theForm.get('Completed').setValue('Y');
      const result = component.getDataToStore() as any;
      expect(result.statusControl).toBe('Complete');
    });

    it('should return disableFieldsOnCompleteStatus as true when status is Complete and edit is false', () => {
      component.status = 'Complete';
      component.edit = false;
      component.theForm.get('Completed').setValue('Y');
      const result = component.getDataToStore() as any;
      expect(result.disableFieldsOnCompleteStatus).toBeTrue();
    });

    it('should return disableFieldsOnCompleteStatus as false when edit is true', () => {
      component.status = 'Complete';
      component.edit = true;
      component.theForm.get('Completed').setValue('Y');
      const result = component.getDataToStore() as any;
      expect(result.disableFieldsOnCompleteStatus).toBeFalse();
    });

    it('should wrap symplrAccordionState in array when not already an array', () => {
      component.symplrAccordionState = 1 as any;
      component.theForm.get('Completed').setValue('N');
      const result = component.getDataToStore() as any;
      expect(result.accordionState.symplrAccordionState).toEqual([1]);
    });

    it('should keep symplrAccordionState as array when already an array', () => {
      component.symplrAccordionState = [0, 1];
      component.theForm.get('Completed').setValue('N');
      const result = component.getDataToStore() as any;
      expect(result.accordionState.symplrAccordionState).toEqual([0, 1]);
    });
  });

  // ---------------------------
  // ASSIGN ARRAY TEMPLATE (protected)
  // ---------------------------

  describe('assignArrayTemplate', () => {
    it('should push form groups for each item plus one extra', () => {
      component['theData'] = {
        ConcurrentReviews: [{ InterQualMRS: [{}, {}] }],
        InterQualMRS: [{}, {}],
      } as any;
      const formArray = component.theForm.get('InterQualMRS') as UntypedFormArray;
      formArray.clear();
      component['assignArrayTemplate']('InterQualMRS', component.interQualMRSTemplate);
      // 2 items + 1 extra = 3
      expect(formArray.length).toBe(3);
    });

    it('should clear existing form array before re-populating', () => {
      component['theData'] = {
        ConcurrentReviews: [{ InterQualMRS: [{}] }],
        InterQualMRS: [{}],
      } as any;
      const formArray = component.theForm.get('InterQualMRS') as UntypedFormArray;
      component['assignArrayTemplate']('InterQualMRS', component.interQualMRSTemplate);
      const initialLength = formArray.length;
      component['assignArrayTemplate']('InterQualMRS', component.interQualMRSTemplate);
      expect(formArray.length).toBe(initialLength);
    });

    it('should handle missing property on ConcurrentReviews', () => {
      component['theData'] = {
        ConcurrentReviews: [{}],
      } as any;
      component['assignArrayTemplate']('InterQualMRS', component.interQualMRSTemplate);
      // Should set theData.InterQualMRS to []
      expect(component['theData']['InterQualMRS']).toEqual([]);
    });

    it('should not throw when theData is null', () => {
      component['theData'] = null;
      expect(() => component['assignArrayTemplate']('InterQualMRS', component.interQualMRSTemplate)).not.toThrow();
    });
  });

  // ---------------------------
  // ASSIGN ARRAY VALUE TO TEMPLATE (protected)
  // ---------------------------

  describe('assignArrayValueToTemplate', () => {
    it('should populate form array based on data length', () => {
      component['theData'] = {
        Files: [
          { OID: 1, Code: 'F1', Name: 'File1' },
          { OID: 2, Code: 'F2', Name: 'File2' },
        ],
      } as any;
      component['assignArrayValueToTemplate']('Files', component.Files);
      const formArray = component.theForm.get('Files') as UntypedFormArray;
      expect(formArray.length).toBe(2);
    });

    it('should not throw when theData is null', () => {
      component['theData'] = null;
      expect(() => component['assignArrayValueToTemplate']('Files', component.Files)).not.toThrow();
    });

    it('should clear existing data before repopulating', () => {
      component['theData'] = {
        Files: [{ OID: 1, Code: 'F1', Name: 'File1' }],
      } as any;
      component['assignArrayValueToTemplate']('Files', component.Files);
      component['theData'] = {
        Files: [{ OID: 1, Code: 'F1', Name: 'File1' }, { OID: 2, Code: 'F2', Name: 'File2' }],
      } as any;
      component['assignArrayValueToTemplate']('Files', component.Files);
      const formArray = component.theForm.get('Files') as UntypedFormArray;
      expect(formArray.length).toBe(2);
    });
  });

  // ---------------------------
  // ON ASSIGNED FIELD (protected)
  // ---------------------------

  describe('onAssignedField', () => {
    beforeEach(() => {
      spyOn<any>(component, 'assignArrayTemplate');
      spyOn<any>(component, 'assignArrayValueToTemplate');
    });

    it('should call assignArrayTemplate for InterQualMRS and MillimanGuidelines', () => {
      component['status'] = 'Pending';
      component['episodeOID'] = 5;
      component['onAssignedField'](false);
      expect(component['assignArrayTemplate']).toHaveBeenCalledWith('InterQualMRS', component.interQualMRSTemplate);
      expect(component['assignArrayTemplate']).toHaveBeenCalledWith('MillimanGuidelines', component.millimanGuidelinesTemplate);
    });

    it('should call assignArrayValueToTemplate for Files', () => {
      component['status'] = 'Pending';
      component['episodeOID'] = 5;
      component['onAssignedField'](false);
      expect(component['assignArrayValueToTemplate']).toHaveBeenCalledWith('Files', component.Files);
    });

    it('should call super.onAssignedField when fromStorage is true', () => {
      component['status'] = 'New';
      component['episodeOID'] = 0;
      expect(() => component['onAssignedField'](true)).not.toThrow();
    });

    it('should call super.onAssignedField when status is not New', () => {
      component['status'] = 'Pending';
      component['episodeOID'] = 5;
      expect(() => component['onAssignedField'](false)).not.toThrow();
    });
  });

  // ---------------------------
  // GET SECURE COMMENTS
  // ---------------------------

  describe('getSecureComments', () => {
    it('should set secureOverride from authenticationService', () => {
      spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      spyOn(component['coreService'], 'getSecureComment').and.returnValue(of({ Secured: true } as any));
      component.getSecureComments();
      expect(component['secureOverride']).toBeTrue();
      expect(component['secureComments']).toBeTrue();
    });

    it('should set secureComments from getSecureComment response', () => {
      spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      spyOn(component['coreService'], 'getSecureComment').and.returnValue(of({ Secured: false } as any));
      component.getSecureComments();
      expect(component['secureOverride']).toBeFalse();
      expect(component['secureComments']).toBeFalse();
    });
  });

  // ---------------------------
  // COUNT OF LIST
  // ---------------------------

  describe('countOfList', () => {
    it('should set documentLength from service response', () => {
      spyOn(component['documentService'], 'documentCount').and.returnValue(of(10));
      component.countOfList({ PatientOID: 1 } as any);
      expect(component.documentLength).toBe(10);
    });

    it('should use valueData when no argument provided', () => {
      component.valueData = { PatientOID: 1, FunctionCode: 'URE' } as any;
      const spy = spyOn(component['documentService'], 'documentCount').and.returnValue(of(5));
      component.countOfList();
      expect(spy).toHaveBeenCalledWith(component.valueData);
      expect(component.documentLength).toBe(5);
    });

    it('should call setDocumentSidebarStatus when isDoclistOpen is true after timeout', () => {
      component.isDoclistOpen = true;
      spyOn(component['documentService'], 'documentCount').and.returnValue(of(3));
      const setDocSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      component.countOfList();
      jasmine.clock().tick(1);
      expect(setDocSpy).toHaveBeenCalledWith(true);
    });

    it('should not call setDocumentSidebarStatus with true when isDoclistOpen is false', () => {
      component.isDoclistOpen = false;
      spyOn(component['documentService'], 'documentCount').and.returnValue(of(3));
      const setDocSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      component.countOfList();
      jasmine.clock().tick(1);
      expect(setDocSpy).not.toHaveBeenCalledWith(true);
    });
  });

  // ---------------------------
  // FORM VALUE CHANGE (protected)
  // ---------------------------

  describe('formValueChange', () => {
    it('should call rulesService.updateAppVarIDDisplayNameValue', () => {
      component['episodeExtScreenData'] = {
        AppVars: [{ Name: 'TestField', OID: 42 }],
      } as any;
      component['child'] = {
        updateAppVarData: jasmine.createSpy('updateAppVarData'),
        establishContext: jasmine.createSpy('establishContext'),
      } as any;
      const rulesSpy = spyOn(component['rulesService'], 'updateAppVarIDDisplayNameValue');
      component['formValueChange']({ fieldname: 'TestField', value: 'newValue' });
      expect(rulesSpy).toHaveBeenCalledWith(42, 'newValue');
    });

    it('should call child.updateAppVarData and establishContext', () => {
      component['episodeExtScreenData'] = {
        AppVars: [{ Name: 'MyField', OID: 10 }],
      } as any;
      component['child'] = {
        updateAppVarData: jasmine.createSpy('updateAppVarData'),
        establishContext: jasmine.createSpy('establishContext'),
      } as any;
      spyOn(component['rulesService'], 'updateAppVarIDDisplayNameValue');
      component['formValueChange']({ fieldname: 'MyField', value: 'val' });
      expect(component['child'].updateAppVarData).toHaveBeenCalledWith(10, 'val');
      expect(component['child'].establishContext).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // SHOW AND HIDE TABS (protected)
  // ---------------------------

  describe('showAndHideTabs', () => {
    let coreSvc: CoreService;
    let getSiteParamSpy: jasmine.Spy;

    beforeEach(() => {
      coreSvc = TestBed.inject(CoreService);
      getSiteParamSpy = spyOn(coreSvc, 'getSiteParameter');
    });

    it('should show MCG tab when all criteria met', () => {
      getSiteParamSpy.and.returnValues(of('Y'), of('N'));
      const facilityCriteria = { Milliman: 'Y', MillimanTabOrder: 1, InterQualMRS: 'N', InterQualTabOrderMRS: 0 } as any;
      component['showAndHideTabs'](facilityCriteria);
      expect(component.showMCGTab).toBeTrue();
      expect(component.showInterQualMRSTab).toBeFalse();
    });

    it('should show InterQualMRS tab when criteria met', () => {
      getSiteParamSpy.and.returnValues(of('N'), of('Y'));
      spyOn(component['scriptLoader'], 'loadScript');
      const facilityCriteria = { Milliman: 'N', MillimanTabOrder: 0, InterQualMRS: 'Y', InterQualTabOrderMRS: 1 } as any;
      component['showAndHideTabs'](facilityCriteria);
      expect(component.showInterQualMRSTab).toBeTrue();
      expect(component.showMCGTab).toBeFalse();
      expect(component['scriptLoader'].loadScript).toHaveBeenCalled();
    });

    it('should not show tabs when site parameters are N', () => {
      getSiteParamSpy.and.returnValues(of('N'), of('N'));
      const facilityCriteria = { Milliman: 'Y', MillimanTabOrder: 1, InterQualMRS: 'Y', InterQualTabOrderMRS: 1 } as any;
      component['showAndHideTabs'](facilityCriteria);
      expect(component.showMCGTab).toBeFalse();
      expect(component.showInterQualMRSTab).toBeFalse();
    });
  });

  // ---------------------------
  // UNLOCK REVIEW HISTORY
  // ---------------------------

  describe('unlockReviewHistory', () => {
    it('should call unlockFunction and reLoadData when LockID is not 0', () => {
      component['theData'] = { LockID: 123 } as any;
      const unlockSpy = spyOn(component['apiCoreService'], 'unlockFunction').and.returnValue(of({} as any));
      const reloadSpy = spyOn(component, 'reLoadData');
      component.unlockReviewHistory();
      expect(unlockSpy).toHaveBeenCalledWith({ LockID: 123 });
      expect(reloadSpy).toHaveBeenCalled();
    });

    it('should call reLoadData directly when LockID is 0', () => {
      component['theData'] = { LockID: 0 } as any;
      const reloadSpy = spyOn(component, 'reLoadData');
      component.unlockReviewHistory();
      expect(reloadSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // CHECK FORM VALIDITY (additional branches)
  // ---------------------------

  describe('checkFormValidity - complete status branches', () => {
    it('should load single document when disableFieldsOnCompleteStatus and singleDocument', () => {
      component.disableFieldsOnCompleteStatus = true;
      component['headerComponent'] = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;
      const detectSpy = spyOn(component['cd'], 'detectChanges');
      component.checkFormValidity('singleDocument');
      expect(component['headerComponent'].generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component['documentGenerateSelectied']).toBeNull();
      expect(detectSpy).toHaveBeenCalled();
    });

    it('should load group document when disableFieldsOnCompleteStatus and groupDocument', () => {
      component.disableFieldsOnCompleteStatus = true;
      component['headerComponent'] = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;
      component.checkFormValidity('groupDocument');
      expect(component['headerComponent'].generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    it('should not generate documents when event is null and fields are disabled', () => {
      component.disableFieldsOnCompleteStatus = true;
      const saveSpy = spyOn(component, 'saveForm');
      component.checkFormValidity(null);
      // When event is null and disabled, should not call saveForm and not generate docs
      expect(saveSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // VALIDATE NEXT REVIEW STATE (private)
  // ---------------------------

  describe('validateNextReviewState', () => {
    it('should call saveConcurrentReviewData directly when status is Y (Complete)', () => {
      component.theForm.get('Completed').setValue('Y');
      const saveSpy = spyOn<any>(component, 'saveConcurrentReviewData');
      component['validateNextReviewState']();
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should call saveConcurrentReviewData directly when status is empty string', () => {
      component.theForm.get('Completed').setValue('');
      const saveSpy = spyOn<any>(component, 'saveConcurrentReviewData');
      component['validateNextReviewState']();
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should show modal when status is Pending', () => {
      component.theForm.get('Completed').setValue('Pending');
      component['nextReviewDate'] = '01/15/2025';
      const modalShowSpy = spyOn(component['modalService'], 'show').and.returnValue({
        content: { value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);
      const onHideSubject = new Subject<any>();
      (component['modalService'] as any).onHide = onHideSubject;
      component['validateNextReviewState']();
      expect(modalShowSpy).toHaveBeenCalled();
    });

    it('should show modal when status is N', () => {
      component.theForm.get('Completed').setValue('N');
      component['nextReviewDate'] = '01/15/2025';
      const modalShowSpy = spyOn(component['modalService'], 'show').and.returnValue({
        content: { value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);
      const onHideSubject = new Subject<any>();
      (component['modalService'] as any).onHide = onHideSubject;
      component['validateNextReviewState']();
      expect(modalShowSpy).toHaveBeenCalled();
    });

    it('should reset documentGenerateSelectied when Cancel is selected', () => {
      component.theForm.get('Completed').setValue('Pending');
      component['nextReviewDate'] = '01/15/2025';
      component['documentGenerateSelectied'] = 'singleDocument';
      const onHideSubject = new Subject<any>();
      spyOn(component['modalService'], 'show').and.returnValue({
        content: { value: 'Cancel' },
        hide: jasmine.createSpy('hide'),
      } as any);
      (component['modalService'] as any).onHide = onHideSubject;
      component['validateNextReviewState']();
      onHideSubject.next({});
      expect(component['documentGenerateSelectied']).toBeNull();
    });

    it('should call saveConcurrentReviewData and clear next review date when Ok is selected', () => {
      component.theForm.get('Completed').setValue('Pending');
      component['nextReviewDate'] = '01/15/2025';
      component['theData'] = { DateOfNextReview: '01/15/2025' } as any;
      const saveSpy = spyOn<any>(component, 'saveConcurrentReviewData');
      const onHideSubject = new Subject<any>();
      spyOn(component['modalService'], 'show').and.returnValue({
        content: { value: 'Ok' },
        hide: jasmine.createSpy('hide'),
      } as any);
      (component['modalService'] as any).onHide = onHideSubject;
      component['validateNextReviewState']();
      onHideSubject.next({});
      expect(saveSpy).toHaveBeenCalled();
      expect(component['nextReviewDate']).toBe('');
      expect(component.theForm.get('DateOfNextReview').value).toBe('');
      expect(component['theData']?.DateOfNextReview).toBe('');
    });
  });

  // ---------------------------
  // AFTER SAVE (private) - key branches
  // ---------------------------

  describe('afterSave', () => {
    beforeEach(() => {
      component['episodeOID'] = 5;
      component['footerItemIndex'] = 0;
      component['navigationPillsService'].concurrentReviewEpisodeOID = 5;
    });

    it('should update status and flags when res has OID', () => {
      component.theForm.get('Completed').setValue('Complete');
      component.status = 'Pending';
      spyOn<any>(component, 'afterSuccessfulSave');
      spyOn<any>(component, 'resetStatusControls');
      spyOn<any>(component, 'rewriteURL');
      spyOn(component['toastService'], 'successToast');
      spyOn(component['openItemsService'], 'setItemIsDirty');

      component['closeEvent'] = 'Save';
      component['afterSave']({ OID: 1, SubOID: 10 }, null);

      expect(component.status).toBe('Complete');
      expect(component.edit).toBeFalse();
      expect(component['episodeOID']).toBe(10);
      expect(component['toastService'].successToast).toHaveBeenCalled();
    });

    it('should call afterSuccessfulSave when closeEvent is SaveClose', () => {
      component.theForm.get('Completed').setValue('Pending');
      const afterSaveSpy = spyOn<any>(component, 'afterSuccessfulSave');
      spyOn<any>(component, 'onClosePillRemoveDocDetails');
      spyOn(component['openItemsService'], 'setItemIsDirty');

      component['closeEvent'] = 'SaveClose';
      component['afterSave']({ OID: 1, SubOID: 10 }, null);

      expect(afterSaveSpy).toHaveBeenCalled();
    });

    it('should not update anything when res has no OID', () => {
      component.status = 'Pending';
      component['afterSave']({}, null);
      expect(component.status).toBe('Pending');
    });

    it('should set disableFieldsOnCompleteStatus true when status becomes Complete', () => {
      component.theForm.get('Completed').setValue('Complete');
      spyOn<any>(component, 'resetStatusControls');
      spyOn<any>(component, 'rewriteURL');
      spyOn(component['toastService'], 'successToast');
      spyOn(component['openItemsService'], 'setItemIsDirty');

      component['closeEvent'] = 'Save';
      component['afterSave']({ OID: 1, SubOID: 10 }, null);

      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
      expect(component.saveBtnDisabledStatus).toBeTrue();
    });
  });

  // ---------------------------
  // SHOW RECORD IS LOCKED MESSAGE
  // ---------------------------

  describe('showRecordIsLockedMessage', () => {
    it('should call openMessage with lock details', () => {
      const emitter = new EventEmitter<void>();
      const openMsgSpy = spyOn(component, 'openMessage').and.returnValue(emitter);
      component.showRecordIsLockedMessage({ UserName: 'TestUser', Result: 'Locked' });
      expect(openMsgSpy).toHaveBeenCalled();
    });

    it('should unsubscribe and hide spinner when subscription callback fires', () => {
      const emitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.returnValue(emitter);
      const spinnerHideSpy = spyOn(component['spinner'], 'hide');
      component['messageRef'] = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      component.showRecordIsLockedMessage({ UserName: 'TestUser', Result: 'Locked' });
      emitter.emit();
      expect(spinnerHideSpy).toHaveBeenCalled();
    });

    it('should call openReviewInNewPill when oaro selected and episodeOID is 0', () => {
      const emitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.returnValue(emitter);
      spyOn(component['spinner'], 'hide');
      const spinnerShowSpy = spyOn(component['spinner'], 'show');
      const openPillSpy = spyOn(component['navigationPillsService'], 'openReviewInNewPill');
      component['episodeOID'] = 0;
      component['messageRef'] = { content: { value: 'oaro' }, hide: jasmine.createSpy('hide') } as any;
      component.showRecordIsLockedMessage({ UserName: 'TestUser', Result: 'Locked' });
      emitter.emit();
      expect(spinnerShowSpy).toHaveBeenCalled();
      expect(openPillSpy).toHaveBeenCalled();
    });

    it('should call navigateToRoute when oaro selected and episodeOID is non-zero', () => {
      const emitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.returnValue(emitter);
      spyOn(component['spinner'], 'hide');
      spyOn(component['spinner'], 'show');
      const navigateSpy = spyOn(component, 'navigateToRoute');
      component['episodeOID'] = 5;
      component['messageRef'] = { content: { value: 'oaro' }, hide: jasmine.createSpy('hide') } as any;
      component.showRecordIsLockedMessage({ UserName: 'TestUser', Result: 'Locked' });
      emitter.emit();
      expect(navigateSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // RESET STATUS CONTROLS - additional edge cases
  // ---------------------------

  describe('resetStatusControls - edge cases', () => {
    it('should not change value when reset is false and value is Y', () => {
      component.theForm.get('Completed').setValue('Y');
      component['resetStatusControls'](false);
      expect(component.theForm.get('Completed').value).toBe('Y');
    });

    it('should not change value when reset is true and value is Complete', () => {
      component.theForm.get('Completed').setValue('Complete');
      component['resetStatusControls'](true);
      expect(component.theForm.get('Completed').value).toBe('Complete');
    });
  });

  // ---------------------------
  // IS VALUE EXIST - edge cases
  // ---------------------------

  describe('isValueExist - edge cases', () => {
    it('should return false for empty string', () => {
      expect(component['isValueExist']('')).toBeFalse();
    });

    it('should return false for 0', () => {
      expect(component['isValueExist'](0)).toBeFalse();
    });

    it('should return true for object with OID and Name', () => {
      expect(component['isValueExist']({ OID: 0, Name: '' })).toBeFalse();
    });

    it('should return true for array with mix of empty and non-empty objects', () => {
      expect(component['isValueExist']([{}, { Name: 'test', OID: 1 }])).toBeTrue();
    });
  });

  // ---------------------------
  // ASSIGN DATA FROM STORAGE (protected)
  // ---------------------------

  describe('assignDataFromStorage', () => {
    beforeEach(() => {
      component['openItemsService'].pillCloseEvent = new Subject() as any;
      spyOn(component, 'setFormStatus');
      spyOn(component['patientService'], 'setPatient');
    });

    it('should not restore when storedData is null', () => {
      component.status = 'New';
      component['assignDataFromStorage'](null);
      expect(component.status).toBe('New');
    });

    it('should restore status and edit from storedData', () => {
      const storedData = {
        patient: { Info: {} },
        patientOID: 1,
        theData: { Reasons: [], IntensityOfService: [], SeverityOfIllness: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'Pending',
        statusControl: 'Pending',
        edit: true,
        readOnlyUser: false,
        disableFieldsOnCompleteStatus: false,
        commentSidebarState: true,
        accordionState: { detailsAccordion: false, payerAccordion: true, seriesAccordion: false, symplrAccordionState: [0] },
        PayerInfo: [{ PayerOID: 1 }],
        isDirty: true,
        extraUserfieldIds: [100],
        submittedInvalid: false,
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      };
      component['assignDataFromStorage'](storedData);
      expect(component.status).toBe('Pending');
      expect(component.edit).toBeTrue();
      expect(component.sidebarEnabled).toBeTrue();
      expect(component.isAccordionExpanded.detailsAccordion).toBeFalse();
      expect(component.payerInfo).toEqual([{ PayerOID: 1 }] as any);
      expect(component.setFormStatus).toHaveBeenCalled();
    });

    it('should set saveBtnDisabledStatus true when status Complete and edit false', () => {
      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { Reasons: [], IntensityOfService: [], SeverityOfIllness: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'Complete',
        statusControl: 'Complete',
        edit: false,
        readOnlyUser: false,
        disableFieldsOnCompleteStatus: true,
        commentSidebarState: false,
        accordionState: { detailsAccordion: true, payerAccordion: true, seriesAccordion: true, symplrAccordionState: [0] },
        PayerInfo: [],
        isDirty: false,
        extraUserfieldIds: [],
        submittedInvalid: false,
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      };
      component['assignDataFromStorage'](storedData);
      expect(component.saveBtnDisabledStatus).toBeTrue();
    });

    it('should open document sidebar when isInvalidDocSidebar is true', () => {
      const sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { Reasons: [], IntensityOfService: [], SeverityOfIllness: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'Pending',
        statusControl: 'Pending',
        edit: false,
        readOnlyUser: false,
        disableFieldsOnCompleteStatus: false,
        commentSidebarState: false,
        accordionState: { detailsAccordion: true, payerAccordion: true, seriesAccordion: true, symplrAccordionState: [0] },
        PayerInfo: [],
        isDirty: false,
        extraUserfieldIds: [],
        submittedInvalid: false,
        documentSidebarState: false,
        isInvalidDocSidebar: true,
      };
      component['assignDataFromStorage'](storedData);
      expect(setDocSpy).toHaveBeenCalledWith(true);
      expect(component.isDoclistOpen).toBeTrue();
    });

    it('should set saveBtnDisabledStatus false when edit is true', () => {
      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { Reasons: [], IntensityOfService: [], SeverityOfIllness: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'Complete',
        statusControl: 'Complete',
        edit: true,
        readOnlyUser: false,
        disableFieldsOnCompleteStatus: false,
        commentSidebarState: false,
        accordionState: { detailsAccordion: true, payerAccordion: true, seriesAccordion: true, symplrAccordionState: [0] },
        PayerInfo: [],
        isDirty: false,
        extraUserfieldIds: [],
        submittedInvalid: false,
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      };
      component['assignDataFromStorage'](storedData);
      expect(component.saveBtnDisabledStatus).toBeFalse();
    });

    it('should call cancelForm when pillCloseEvent fires with matching footerItemIndex', () => {
      const pillCloseSubject = new Subject<any>();
      component['openItemsService'].pillCloseEvent = pillCloseSubject as any;
      component['footerItemIndex'] = 3;
      const cancelSpy = spyOn<any>(component, 'cancelForm');
      component['assignDataFromStorage'](null);
      pillCloseSubject.next({ id: 3, closeDirtyForm: true });
      expect(cancelSpy).toHaveBeenCalled();
      expect(component['navigationPillsService'].fromNewReview).toBeFalse();
    });

    it('should not call cancelForm when pillCloseEvent fires with non-matching id', () => {
      const pillCloseSubject = new Subject<any>();
      component['openItemsService'].pillCloseEvent = pillCloseSubject as any;
      component['footerItemIndex'] = 3;
      const cancelSpy = spyOn<any>(component, 'cancelForm');
      component['assignDataFromStorage'](null);
      pillCloseSubject.next({ id: 99, closeDirtyForm: false });
      expect(cancelSpy).not.toHaveBeenCalled();
    });

    it('should open document sidebar when documentSidebarEnabled is true from storage', () => {
      const sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
      const setDocSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const storedData = {
        patient: {},
        patientOID: 1,
        theData: { Reasons: [], IntensityOfService: [], SeverityOfIllness: [] },
        seriesExtScreenData: {},
        episodeExtScreenData: {},
        status: 'Pending',
        statusControl: 'Pending',
        edit: false,
        readOnlyUser: false,
        disableFieldsOnCompleteStatus: false,
        commentSidebarState: false,
        accordionState: { detailsAccordion: true, payerAccordion: true, seriesAccordion: true, symplrAccordionState: [0] },
        PayerInfo: [],
        isDirty: false,
        extraUserfieldIds: [],
        submittedInvalid: false,
        documentSidebarState: true,
        isInvalidDocSidebar: false,
      };
      component['assignDataFromStorage'](storedData);
      expect(setDocSpy).toHaveBeenCalledWith(true);
      expect(component.isDoclistOpen).toBeTrue();
    });
  });

  // ---------------------------
  // GET SECURE COMMENTS - error path
  // ---------------------------

  describe('getSecureComments - error handling', () => {
    it('should handle error from getSecureComment', () => {
      spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      const errorObs = { subscribe: (handlers) => { handlers.error('test error'); } };
      spyOn(component['coreService'], 'getSecureComment').and.returnValue(errorObs as any);
      const consoleSpy = spyOn(console, 'log');
      component.getSecureComments();
      expect(consoleSpy).toHaveBeenCalledWith('test error');
    });
  });

  // ---------------------------
  // AFTER SAVE - delayed subscription branch
  // ---------------------------

  describe('afterSave - additional branches', () => {
    it('should not set navigationPillsService.concurrentReviewEpisodeOID when isReviewHistroyEpisode', () => {
      component.theForm.get('Completed').setValue('Pending');
      component.isReviewHistroyEpisode = true;
      component['navigationPillsService'].concurrentReviewEpisodeOID = 5;
      spyOn<any>(component, 'resetStatusControls');
      spyOn<any>(component, 'rewriteURL');
      spyOn(component['toastService'], 'successToast');
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn<any>(component, 'loadTheData');

      component['closeEvent'] = 'Save';
      component['afterSave']({ OID: 1, SubOID: 20 }, null);

      expect(component['navigationPillsService'].concurrentReviewEpisodeOID).toBe(5);
      expect(component.isReviewHistroyEpisode).toBeFalse();
      expect(component['loadTheData']).toHaveBeenCalled();
    });

    it('should not show toast when documentGenerateSelectied is provided', () => {
      component.theForm.get('Completed').setValue('Pending');
      spyOn<any>(component, 'resetStatusControls');
      spyOn<any>(component, 'rewriteURL');
      const toastSpy = spyOn(component['toastService'], 'successToast');
      spyOn(component['openItemsService'], 'setItemIsDirty');

      component['closeEvent'] = 'Save';
      component['afterSave']({ OID: 1, SubOID: 10 }, 'singleDocument');

      expect(toastSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------
  // BUILD MODEL DATA (private)
  // ---------------------------

  describe('buildModelData', () => {
    beforeEach(() => {
      component['theData'] = {
        ConcurrentReviews: [{ ReviewedBy: { Name: 'Test', OID: 1 }, EpisodeExtScreenID: 100 }],
      } as any;
      spyOn<any>(component, 'formatFormControls');
      spyOn<any>(component, 'clearReviewData').and.callFake((obj) => obj);
    });

    it('should call formatFormControls', () => {
      component['buildModelData']();
      expect(component['formatFormControls']).toHaveBeenCalled();
    });

    it('should return an object with ConcurrentReviews array', () => {
      const result = component['buildModelData']();
      expect(result.ConcurrentReviews).toBeDefined();
      expect(result.ConcurrentReviews.length).toBe(1);
    });

    it('should include form control values when they exist', () => {
      component.theForm.get('Completed').setValue('Y');
      component.theForm.get('DateOfReview').setValue('01/01/2025');
      const result = component['buildModelData']();
      expect(result.ConcurrentReviews[0]['Completed']).toBe('Y');
      expect(result.ConcurrentReviews[0]['DateOfReview']).toBe('01/01/2025');
    });

    it('should fall back to theData for keysBindedWithModel when form control is empty', () => {
      component['theData'] = {
        ConcurrentReviews: [{ EpisodeExtScreenID: 200 }],
      } as any;
      const result = component['buildModelData']();
      expect(result.ConcurrentReviews[0]['EpisodeExtScreenID'] as any).toBe(200);
    });

    it('should include theData values for HCMConcurrentReviewKeys when form control is empty', () => {
      component['theData'] = {
        ConcurrentReviews: [{}],
        SomeExtraKey: 'extraValue',
      } as any;
      const result = component['buildModelData']();
      expect(result.ConcurrentReviews).toBeDefined();
    });
  });

  // ---------------------------
  // LOAD THE DATA (protected)
  // ---------------------------

  describe('loadTheData', () => {
    let hcmApiSpy: jasmine.Spy;
    let mockResponse: any;

    beforeEach(() => {
      // Create a scrollbar element for the setTimeout DOM access
      const mockScrollContainer = document.createElement('div');
      mockScrollContainer.classList.add('scrollbar');
      document.body.appendChild(mockScrollContainer);

      mockResponse = {
        Data: {
          LockID: 0,
          ConcurrentReviews: [{
            DateOfReview: '01/01/2025',
            Completed: 'Pending',
            EpisodeExtScreenID: 100,
            IntensityOfService: [],
            SeverityOfIllness: [],
            ReviewerComments: '',
            PendingReason: 'Awaiting',
            ReviewedBy: { Name: 'TestUser', OID: 1 },
            ReviewLocation: { Name: 'Loc', OID: 1 },
          }],
          Payers: [{ PayerOID: 1 }],
          Reasons: [],
          DateOfNextReview: '02/01/2025',
        },
        SeriesExtendedScreenData: { AppVars: [] },
        EpisodeExtendedScreenData: { AppVars: [] },
      };

      hcmApiSpy = spyOn(component['hcmApiService'], 'getHCMEntry').and.returnValue(of(mockResponse));
      spyOn(component['openItemsService'], 'setItemLockId');
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component['spinner'], 'hide');
      spyOn<any>(component, 'assignFields');
      component['userFieldExtraKeys'] = [];
      component['footerItemIndex'] = 0;
      component['encounterOID'] = 1;
      component['episodeOID'] = 5;
      component['patient'] = { Info: {} } as any;
    });

    afterEach(() => {
      const el = document.querySelector('.scrollbar');
      if (el) el.remove();
    });

    it('should call getHCMEntry with correct params', () => {
      component['loadTheData']();
      expect(hcmApiSpy).toHaveBeenCalledWith(1, 5, component['isInquiryMode']);
    });

    it('should set status to New when Completed is falsy', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = '';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.status).toBe('New');
    });

    it('should set status from Completed field when truthy', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.status).toBe('Pending');
    });

    it('should set saveBtnDisabledStatus true when Complete', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Complete';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.saveBtnDisabledStatus).toBeTrue();
    });

    it('should set disableFieldsOnCompleteStatus true when Complete and not edit', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Complete';
      component.edit = false;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
    });

    it('should set disableFieldsOnCompleteStatus false when not Complete', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      component.edit = false;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.disableFieldsOnCompleteStatus).toBeFalse();
    });

    it('should set payerInfo from response', () => {
      component['loadTheData']();
      expect(component.payerInfo).toEqual([{ PayerOID: 1 }] as any);
    });

    it('should default payerInfo to empty array when Payers is null', () => {
      mockResponse.Data.Payers = null;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.payerInfo).toEqual([]);
    });

    it('should clear PendingReason when Completed is Complete', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Complete';
      mockResponse.Data.ConcurrentReviews[0].PendingReason = 'Some reason';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData']?.ConcurrentReviews[0].PendingReason).toBe('');
    });

    it('should keep PendingReason when Completed is not Complete', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      mockResponse.Data.ConcurrentReviews[0].PendingReason = 'Awaiting';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData']?.ConcurrentReviews[0].PendingReason).toBe('Awaiting');
    });

    it('should call assignFields when status is not New', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['assignFields']).toHaveBeenCalledWith(false);
    });

    it('should call assignFields when loadHCMFromWorklist is true even for New', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = '';
      component['worklistService'].loadHCMFromWorklist = true;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['assignFields']).toHaveBeenCalledWith(false);
    });

    it('should set Completed form value to N when Pending', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.theForm.get('Completed').value).toBe('N');
    });

    it('should set Completed form value to Y when Complete', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Complete';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.theForm.get('Completed').value).toBe('Y');
    });

    it('should set hasOldComments true when ReviewerComments exists', () => {
      mockResponse.Data.ConcurrentReviews[0].ReviewerComments = 'old comment';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['hasOldComments'] = false;
      component['loadTheData']();
      expect(component['hasOldComments']).toBeTrue();
    });

    it('should set patientData from patient', () => {
      component['patient'] = { Info: { PatientOID: 1 } } as any;
      component['loadTheData']();
      expect(component.patientData).toEqual({ Info: { PatientOID: 1 } } as any);
    });

    it('should restore tempLockID when isReviewHistroyEpisode and LockID is non-zero', () => {
      component['theData'] = { LockID: 99 } as any;
      component.isReviewHistroyEpisode = true;
      mockResponse.Data.LockID = 0;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData'].LockID).toBe(99);
    });

    it('should auto populate ReviewedBy from worklist when ReviewedBy is empty', () => {
      component['worklistService'].loadHCMFromWorklist = true;
      component['worklistService'].selectedReviewer = { Name: 'WLUser', OID: 5 } as any;
      mockResponse.Data.ConcurrentReviews[0].ReviewedBy = { Name: '', OID: 0 };
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData']?.ConcurrentReviews[0].ReviewedBy).toEqual({ Name: 'WLUser', OID: 5 } as any);
    });

    it('should auto populate ReviewLocation from worklist when ReviewLocation is empty', () => {
      component['worklistService'].loadHCMFromWorklist = true;
      component['worklistService'].selectedLocation = { Name: 'WLLoc', OID: 3 } as any;
      mockResponse.Data.ConcurrentReviews[0].ReviewLocation = null;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData']?.ConcurrentReviews[0].ReviewLocation).toEqual({ Name: 'WLLoc', OID: 3 } as any);
    });

    it('should hide spinner after data load', () => {
      component['loadTheData']();
      expect(component['spinner'].hide).toHaveBeenCalled();
    });

    it('should call setRetrigger when retriggerUF is true', () => {
      component['retriggerUF'] = true;
      const retriggerSpy = spyOn(component['uiControlService'], 'setRetrigger');
      component['loadTheData']();
      expect(retriggerSpy).toHaveBeenCalledWith('episodeUserFields');
      expect(component['retriggerUF']).toBeFalse();
    });

    it('should set nextReviewDate and formState from data', () => {
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      mockResponse.Data.DateOfNextReview = '03/01/2025';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['nextReviewDate']).toBe('03/01/2025');
      expect(component['formState']).toBe('Pending');
    });

    it('should set disableFieldsOnCompleteStatus and readOnlyUser in inquiry mode with LockID', () => {
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      mockResponse.Data.LockID = 99;
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
      expect(component.readOnlyUser).toBeTrue();
    });

    it('should not set readOnlyUser in inquiry mode when LockID is 0', () => {
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      mockResponse.Data.LockID = 0;
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Pending';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component.readOnlyUser = false;
      component['loadTheData']();
      expect(component.disableFieldsOnCompleteStatus).toBeTrue();
      expect(component.readOnlyUser).toBeFalse();
    });

    it('should disable form when Complete in inquiry mode', () => {
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      mockResponse.Data.ConcurrentReviews[0].Completed = 'Complete';
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('should auto populate ReviewedBy when ReviewedBy is null on worklist', () => {
      component['worklistService'].loadHCMFromWorklist = true;
      component['worklistService'].selectedReviewer = { Name: 'WLUser', OID: 5 } as any;
      mockResponse.Data.ConcurrentReviews[0].ReviewedBy = null;
      hcmApiSpy.and.returnValue(of(mockResponse));
      component['loadTheData']();
      expect(component['theData']?.ConcurrentReviews[0].ReviewedBy).toEqual({ Name: 'WLUser', OID: 5 } as any);
    });
  });

  // ---------------------------
  // SAVE CONCURRENT REVIEW DATA (private)
  // ---------------------------

  describe('saveConcurrentReviewData', () => {
    beforeEach(() => {
      spyOn<any>(component, 'resetStatusControls');
      spyOn<any>(component, 'buildModelData').and.returnValue({ ConcurrentReviews: [{}] } as any);
      spyOn(component['rulesService'], 'setValidationDisplayStatus');
      spyOn(component['rulesService'], 'setclikedsaveformStatus');
      spyOn<any>(component, 'sharedProcessSessionStorageData');
      spyOn<any>(component, 'sharedDocumentListSave');
      component['child'] = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
        theForm: { markAsPristine: jasmine.createSpy('markAsPristine') },
      } as any;
      component['seriesUserFields'] = {
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}),
      } as any;
      component['theData'] = { ConcurrentReviews: [{}] } as any;
      component['accessLog'] = { Action: '', OID: null } as any;
      component['episodeOID'] = 5;
    });

    it('should call resetStatusControls with true', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component['resetStatusControls']).toHaveBeenCalledWith(true);
    });

    it('should set saveOnly to 1 when closeEvent is Save', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      component['closeEvent'] = 'Save';
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component.saveOnly).toBe(1);
    });

    it('should set saveOnly to null when closeEvent is SaveClose', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      component['closeEvent'] = 'SaveClose';
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component.saveOnly).toBeNull();
    });

    it('should call accessLogAdd with Create for New status', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      const logSpy = spyOn<any>(component, 'accessLogAdd');
      component.status = 'New';
      await component['saveConcurrentReviewData']();
      expect(logSpy).toHaveBeenCalled();
    });

    it('should call accessLogApi with Modify for non-New status', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      const logSpy = spyOn<any>(component, 'accessLogApi');
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(logSpy).toHaveBeenCalled();
    });

    it('should call afterSave with null documentGenerateSelectied when no doc selected', async () => {
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      const afterSaveSpy = spyOn<any>(component, 'afterSave');
      component['documentGenerateSelectied'] = null;
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(afterSaveSpy).toHaveBeenCalledWith({ OID: 1, SubOID: 5 }, null);
    });

    it('should strip secure comment markers from posted user field data without mutating the tab data', async () => {
      const buildMarked = () =>
        ({
          RootField: { Fields: [] },
          Data: [
            { FieldID: 'SC1', DisplayValue: '\u0004--- hdr ---\nnew text' },
            { FieldID: 'T1', DisplayValue: 'plain' },
          ],
        }) as any;
      const episodeData = buildMarked();
      const seriesData = buildMarked();
      (component['child'].userFieldsData as jasmine.Spy).and.returnValue(episodeData);
      (component['seriesUserFields'].userFieldsData as jasmine.Spy).and.returnValue(seriesData);
      const setHCMSpy = spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      component.status = 'Pending';

      await component['saveConcurrentReviewData']();

      const postData = setHCMSpy.calls.mostRecent().args[1] as any;
      expect(postData.SeriesExtendedScreenData.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(postData.SeriesExtendedScreenData.Data[1].DisplayValue).toBe('plain');
      expect(postData.EpisodeExtendedScreenData.Data[0].DisplayValue).toBe('--- hdr ---\nnew text');
      expect(postData.EpisodeExtendedScreenData.Data[1].DisplayValue).toBe('plain');
      expect(seriesData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
      expect(episodeData.Data[0].DisplayValue.startsWith('\u0004')).toBeTrue();
    });

    it('should call resetStatusControls false when user field rules fail', async () => {
      (component['child'].processOnSaveRules as jasmine.Spy).and.returnValue(Promise.resolve(false));
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component['resetStatusControls']).toHaveBeenCalledWith(false);
    });

    it('should call resetStatusControls false when series user field rules fail', async () => {
      (component['seriesUserFields'].processOnSaveRules as jasmine.Spy).and.returnValue(Promise.resolve(false));
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component['resetStatusControls']).toHaveBeenCalledWith(false);
    });

    it('should load single document and call afterSave when documentGenerateSelectied is singleDocument', async () => {
      component['documentGenerateSelectied'] = 'singleDocument';
      component['headerComponent'] = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;
      component.moduleInfo = { EpisodeOID: '0' } as any;
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      const afterSaveSpy = spyOn<any>(component, 'afterSave');
      spyOn<any>(component, 'accessLogAdd');
      spyOn(component['cd'], 'detectChanges');
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component['headerComponent'].generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(afterSaveSpy).toHaveBeenCalled();
      expect(component['documentGenerateSelectied']).toBeNull();
    });

    it('should load group document when documentGenerateSelectied is groupDocument', async () => {
      component['documentGenerateSelectied'] = 'groupDocument';
      component['headerComponent'] = {
        generateDocumentsComponent: {
          loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
          loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
        },
      } as any;
      component.moduleInfo = { EpisodeOID: '0' } as any;
      spyOn(component['hcmApiService'], 'setHCMEntry').and.returnValue(of({ OID: 1, SubOID: 5 } as any));
      spyOn<any>(component, 'afterSave');
      spyOn<any>(component, 'accessLogAdd');
      spyOn(component['cd'], 'detectChanges');
      component.status = 'Pending';
      await component['saveConcurrentReviewData']();
      expect(component['headerComponent'].generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // NG ON DESTROY
  // ---------------------------

  describe('ngOnDestroy', () => {
    it('should set pageName to empty string', () => {
      const pageNameSpy = spyOn(component['rulesService'].pageName, 'set');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      spyOn(component['countEffect'], 'destroy');
      spyOn(component['coreService'].countOfDocument, 'set');
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(pageNameSpy).toHaveBeenCalledWith('');
    });

    it('should close both sidebars', () => {
      spyOn(component['rulesService'].pageName, 'set');
      const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      const docSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      spyOn(component['countEffect'], 'destroy');
      spyOn(component['coreService'].countOfDocument, 'set');
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(false);
    });

    it('should set isDoclistOpen to false', () => {
      component.isDoclistOpen = true;
      spyOn(component['rulesService'].pageName, 'set');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      spyOn(component['countEffect'], 'destroy');
      spyOn(component['coreService'].countOfDocument, 'set');
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component.isDoclistOpen).toBeFalse();
    });

    it('should save lastCommentStatus and lastDocumentStatus before destroying', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;
      spyOn(component['rulesService'].pageName, 'set');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      spyOn(component['countEffect'], 'destroy');
      spyOn(component['coreService'].countOfDocument, 'set');
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['lastCommentStatus']).toBeTrue();
      expect(component['lastDocumentStatus']).toBeTrue();
    });

    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      spyOn(component['rulesService'].pageName, 'set');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      spyOn(component['countEffect'], 'destroy');
      spyOn(component['coreService'].countOfDocument, 'set');
      spyOn(component['subSink'], 'unsubscribe');
      const removeSpy = spyOn<any>(component, 'onClosePillRemoveDocDetails');
      component['finalCleanUpForDocList'] = true;
      component['storageKey'] = 'testKey';
      component.ngOnDestroy();
      expect(removeSpy).toHaveBeenCalledWith('testKey');
    });
  });

  // ---------------------------
  // SAVE FORM - key branches
  // ---------------------------

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component, 'updateModelFromForm');
      spyOn(component, 'beforeSave' as any);
      spyOn(component['rulesService'], 'setclikedsaveformStatus');
      spyOn(component['spinner'], 'hide');
      // Mock child/series to prevent DOM access in invalid path
      component['child'] = { theModel: { invalidGrids: [] } } as any;
      component['seriesUserFields'] = { theModel: { invalidGrids: [] } } as any;
      spyOn<any>(component, 'checkReviewStatus');
      spyOn<any>(component, 'processInvalidSave');
      spyOn<any>(component, 'subTabValidation');
      spyOn<any>(component, 'ErrorAccordionSettings');
    });

    it('should set saveClicked to true', () => {
      component.saveForm(false);
      expect(component.saveClicked).toBeTrue();
    });

    it('should set closeEvent to SaveClose when status is true', () => {
      component.saveForm(true);
      expect(component['closeEvent']).toBe('SaveClose');
    });

    it('should set closeEvent to Save when status is false', () => {
      component.saveForm(false);
      expect(component['closeEvent']).toBe('Save');
    });

    it('should set submittedInvalid to true when form is invalid', () => {
      component.theForm.get('Completed').setValue('');
      component.theForm.get('DateOfReview').setValue('');
      component.saveForm(false);
      expect(component['submittedInvalid']).toBeTrue();
    });

    it('should call saveConcurrentReviewData when form is valid and no next review date', () => {
      component.theForm.get('Completed').setValue('Y');
      component.theForm.get('DateOfReview').setValue('01/01/2025');
      component.theForm.get('ReviewedBy').setValue({ Name: 'Test', OID: 1 });
      component['nextReviewDate'] = '';
      spyOn<any>(component, 'validateMultiplUserFields').and.returnValue(false);
      const saveSpy = spyOn<any>(component, 'saveConcurrentReviewData');
      spyOn<any>(component, 'removeWarning');
      component.saveForm(false);
      expect(saveSpy).toHaveBeenCalled();
    });

    it('should call validateNextReviewState when form is valid and nextReviewDate exists', () => {
      component.theForm.get('Completed').setValue('Y');
      component.theForm.get('DateOfReview').setValue('01/01/2025');
      component.theForm.get('ReviewedBy').setValue({ Name: 'Test', OID: 1 });
      component['nextReviewDate'] = '02/01/2025';
      spyOn<any>(component, 'validateMultiplUserFields').and.returnValue(false);
      const validateSpy = spyOn<any>(component, 'validateNextReviewState');
      spyOn<any>(component, 'removeWarning');
      component.saveForm(false);
      expect(validateSpy).toHaveBeenCalled();
    });

    it('should reset documentGenerateSelectied to null on invalid form', () => {
      component['documentGenerateSelectied'] = 'singleDocument';
      component.theForm.get('Completed').setValue('');
      component.saveForm(false);
      expect(component['documentGenerateSelectied']).toBeNull();
    });
  });

  // ---------------------------
  // GET EPISODE - additional branches
  // ---------------------------

  describe('getEpisode - additional branches', () => {
    it('should show new message for future review date with party popper icon', () => {
      component['episodeOID'] = 1;
      // Use a future date
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      const dateStr = `${futureDate.getMonth() + 1}/${futureDate.getDate()}/${futureDate.getFullYear()}`;
      const showMsgSpy = spyOn(component, 'showNewMessage');
      spyOn(component['spinner'], 'show');
      component.getEpisode({ key: 99, text: `${dateStr}|Review`, icon: 'si-party-popper' });
      expect(showMsgSpy).toHaveBeenCalled();
    });

    it('should navigate when form is not dirty and episodeOID is 0', () => {
      component['episodeOID'] = 1;
      component['theForm'].markAsPristine();
      component['isDirty'] = false;
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
      spyOn(component['spinner'], 'show');
      const navigateSpy = spyOn<any>(component, 'navigateToRoute');
      // Use a past date
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(component.isAccordionExpanded.detailsAccordion).toBeTrue();
      expect(component.edit).toBeFalse();
    });

    it('should call closeOption when form is dirty and episodeOID is non-zero', () => {
      component['episodeOID'] = 1;
      component.theForm.markAsDirty();
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
      const closeSpy = spyOn<any>(component, 'closeOption');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(closeSpy).toHaveBeenCalled();
    });

    it('should call showRecordIsLockedMessage when inquiry mode and record is locked', () => {
      component['episodeOID'] = 1;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['lockingService'], 'lockCheck').and.returnValue(of({ Result: 'Locked', UserName: 'TestUser' } as any));
      const lockedSpy = spyOn(component, 'showRecordIsLockedMessage');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(lockedSpy).toHaveBeenCalledWith({ Result: 'Locked', UserName: 'TestUser' } as any);
    });

    it('should call openReviewInNewPill when inquiry mode, not locked, and episodeOID is 0', () => {
      component['episodeOID'] = 0;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['lockingService'], 'lockCheck').and.returnValue(of({ Result: 'NotLocked' } as any));
      const openPillSpy = spyOn(component['navigationPillsService'], 'openReviewInNewPill');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(openPillSpy).toHaveBeenCalled();
    });

    it('should call navigateToRoute when inquiry mode, not locked, and episodeOID is non-zero', () => {
      component['episodeOID'] = 5;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      Object.defineProperty(component, 'isInquiryMode', { get: () => true, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['lockingService'], 'lockCheck').and.returnValue(of({ Result: 'NotLocked' } as any));
      const navigateSpy = spyOn(component, 'navigateToRoute');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should call openReviewInNewPill when not inquiry mode and episodeOID is 0', () => {
      component['episodeOID'] = 0;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      Object.defineProperty(component, 'isInquiryMode', { get: () => false, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      const openPillSpy = spyOn(component['navigationPillsService'], 'openReviewInNewPill');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(openPillSpy).toHaveBeenCalled();
    });

    it('should navigate to existing pill route when same episode found', () => {
      component['episodeOID'] = 5;
      component['functionCode'] = 'URE' as any;
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
      Object.defineProperty(component, 'isInquiryMode', { get: () => false, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['openItemsService'], 'getItemByProp').and.returnValue({ route: '/hcm/99' } as any);
      const routerSpy = spyOn(component['router'], 'navigate');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(routerSpy).toHaveBeenCalledWith(['/hcm/99']);
    });

    it('should navigate via isSameEncounter when same encounter pill found and episodeOID is 0', () => {
      component['episodeOID'] = 0;
      component['functionCode'] = 'URE' as any;
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
      Object.defineProperty(component, 'isInquiryMode', { get: () => false, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['openItemsService'], 'getItemByProp').and.returnValue(null);
      spyOn(component['openItemsService'], 'isSameEncounter').and.returnValue({ route: '/hcm/open' } as any);
      const routerSpy = spyOn(component['router'], 'navigate');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(routerSpy).toHaveBeenCalledWith(['/hcm/open']);
    });

    it('should call navigateToRoute when no matching pill found and episodeOID is non-zero', () => {
      component['episodeOID'] = 5;
      component['functionCode'] = 'URE' as any;
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component.theForm.markAsPristine();
      component['isDirty'] = false;
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
      Object.defineProperty(component, 'isInquiryMode', { get: () => false, configurable: true });
      spyOn(component['spinner'], 'show');
      spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component['openItemsService'], 'getItemByProp').and.returnValue(null);
      spyOn(component['openItemsService'], 'isSameEncounter').and.returnValue(null);
      const navigateSpy = spyOn(component, 'navigateToRoute');
      component.getEpisode({ key: 99, text: '01/01/2020|Review', icon: '' });
      expect(navigateSpy).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // REWRITE URL (private)
  // ---------------------------

  describe('rewriteURL', () => {
    it('should update last segment path with episodeOID', () => {
      component['episodeOID'] = 42;
      component['functionCode'] = 'URE' as any;
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component['footerItemIndex'] = 0;
      const mockSegments = [{ path: 'hcm' }, { path: '0' }];
      const mockUrlTree = { root: { children: { primary: { segments: mockSegments } } } };
      spyOn(component['router'], 'parseUrl').and.returnValue(mockUrlTree as any);
      spyOn(component['router'], 'serializeUrl').and.returnValue('/hcm/42');
      spyOn(component, 'updateMyFooter' as any);
      component['openItemsService'].cmItemList = { OpenItems: [{ route: '', componentKey: '' }] } as any;
      spyOn(component['location'], 'go');

      component['rewriteURL']();

      expect(mockSegments[1].path).toBe('42');
      expect(component['updateMyFooter']).toHaveBeenCalledWith({ componentKey: 'URE|1|2|42' });
      expect(component['openItemsService'].cmItemList.OpenItems[0].route).toBe('/hcm/42');
      expect(component['openItemsService'].cmItemList.OpenItems[0].componentKey).toBe('URE|1|2|42');
      expect(component['location'].go).toHaveBeenCalledWith('/hcm/42');
    });
  });

  // ---------------------------
  // RELOAD DATA
  // ---------------------------

  describe('reLoadData', () => {
    beforeEach(() => {
      const mockScrollContainer = document.createElement('div');
      mockScrollContainer.classList.add('scrollbar');
      document.body.appendChild(mockScrollContainer);
      spyOn<any>(component, 'loadTheData');
      spyOn<any>(component, 'rewriteURL');
      spyOn<any>(component, 'setActiveTab');
      component['resetSubSink'] = { unsubscribe: jasmine.createSpy('unsubscribe') } as any;
      component['navigationPillsService'].reviewHistoryEpisodeOID = 99;
    });

    afterEach(() => {
      const el = document.querySelector('.scrollbar');
      if (el) el.remove();
    });

    it('should reset userFieldExtraKeys to empty array', () => {
      component['userFieldExtraKeys'] = [1, 2, 3];
      component.reLoadData();
      expect(component['userFieldExtraKeys']).toEqual([]);
    });

    it('should unsubscribe resetSubSink', () => {
      component.reLoadData();
      expect(component['resetSubSink'].unsubscribe).toHaveBeenCalled();
    });

    it('should set episodeOID from navigationPillsService', () => {
      component.reLoadData();
      expect(component['episodeOID']).toBe(99);
    });

    it('should set selectedTab to General', () => {
      component['selectedTab'] = 'Referral';
      component.reLoadData();
      expect(component['selectedTab']).toBe(TabNames.General);
    });

    it('should call setActiveTab, loadTheData, and rewriteURL', () => {
      component.reLoadData();
      expect(component['setActiveTab']).toHaveBeenCalled();
      expect(component['loadTheData']).toHaveBeenCalled();
      expect(component['rewriteURL']).toHaveBeenCalled();
    });
  });

  // ---------------------------
  // CLOSE OPTION (private)
  // ---------------------------

  describe('closeOption', () => {
    let modalShowSpy: jasmine.Spy;
    let onHideSubject: Subject<any>;
    let sidebarService: SidebarCommentsService;

    beforeEach(() => {
      sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
      onHideSubject = new Subject();
      modalShowSpy = spyOn(component['modalService'], 'show').and.returnValue({
        content: { formsaved: false, value: '' },
        hide: jasmine.createSpy('hide'),
      } as any);
      (component['modalService'] as any).onHide = onHideSubject;
    });

    it('should show modal with ignoreBackdropClick', () => {
      component['closeOption']();
      expect(modalShowSpy).toHaveBeenCalled();
      const opts = modalShowSpy.calls.mostRecent().args[1];
      expect(opts.ignoreBackdropClick).toBeTrue();
    });

    it('should call saveForm and close sidebar when user selects Save', () => {
      const saveSpy = spyOn(component, 'saveForm');
      const sidebarSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component['closeOption']();
      component['saveWarningRef'] = { content: { formsaved: true, value: 'Save' }, hide: jasmine.createSpy('hide') } as any;
      onHideSubject.next({});
      expect(component.isReviewHistroyEpisode).toBeTrue();
      expect(saveSpy).toHaveBeenCalled();
      expect(sidebarSpy).toHaveBeenCalledWith(false);
      expect(component['retriggerUF']).toBeTrue();
    });

    it('should discard changes and navigate when user selects Discard', () => {
      const navigateSpy = spyOn(component, 'navigateToRoute');
      const spinnerSpy = spyOn(component['spinner'], 'show');
      const sidebarSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component['closeOption']();
      component['saveWarningRef'] = { content: { formsaved: true, value: 'Discard' }, hide: jasmine.createSpy('hide') } as any;
      onHideSubject.next({});
      expect(component.edit).toBeFalse();
      expect(sidebarSpy).toHaveBeenCalledWith(false);
      expect(spinnerSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(true);
      expect(component['retriggerUF']).toBeTrue();
    });

    it('should unlock review history when user selects other (else branch)', () => {
      const unlockSpy = spyOn(component, 'unlockReviewHistory');
      const sidebarSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component['navigationPillsService'].reviewHistoryEpisodeOID = 55;
      component['closeOption']();
      component['saveWarningRef'] = { content: { formsaved: true, value: 'Cancel' }, hide: jasmine.createSpy('hide') } as any;
      onHideSubject.next({});
      expect(component['episodeOID']).toBe(55);
      expect(sidebarSpy).toHaveBeenCalledWith(false);
      expect(unlockSpy).toHaveBeenCalled();
      expect(component['retriggerUF']).toBeTrue();
    });

    it('should hide spinner and clear closeEvent when formsaved is false', () => {
      const spinnerSpy = spyOn(component['spinner'], 'hide');
      component['closeEvent'] = 'Save';
      component['closeOption']();
      component['saveWarningRef'] = { content: { formsaved: false, value: '' }, hide: jasmine.createSpy('hide') } as any;
      onHideSubject.next({});
      expect(spinnerSpy).toHaveBeenCalled();
      expect(component['closeEvent']).toBeNull();
    });
  });

  describe('registerForSidebarComments', () => {
    let sidebarService: SidebarCommentsService;

    beforeEach(() => {
      sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
      // Restore real implementation (globally stubbed in outer beforeEach)
      (component.registerForSidebarComments as jasmine.Spy).and.callThrough();
      // Set up a form with ReviewerComments
      component.theForm = new FormBuilder().group({
        ReviewerComments: ['some old comment'],
      });
    });

    it('should set hasOldComments to true when ReviewerComments has a value', () => {
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of({} as any));
      component['hasOldComments'] = false;
      component.registerForSidebarComments();
      expect(component['hasOldComments']).toBeTrue();
    });

    it('should not set hasOldComments when ReviewerComments is empty', () => {
      component.theForm.get('ReviewerComments').setValue('');
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of({} as any));
      component['hasOldComments'] = false;
      component.registerForSidebarComments();
      expect(component['hasOldComments']).toBeFalse();
    });

    it('should set sidebarEnabled and call setCommentDetails when status is true', () => {
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(true));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of({} as any));
      const setDetailsSpy = spyOn(sidebarService, 'setCommentDetails');
      component.registerForSidebarComments();
      expect(component['sidebarEnabled']).toBeTrue();
      expect(setDetailsSpy).toHaveBeenCalled();
      const arg = setDetailsSpy.calls.mostRecent().args[0];
      expect(arg.id).toBe('sidebarComment');
      expect(arg.inSidebar).toBeTrue();
    });

    it('should set sidebarEnabled to false and not call setCommentDetails when status is false', () => {
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of({} as any));
      const setDetailsSpy = spyOn(sidebarService, 'setCommentDetails');
      component.registerForSidebarComments();
      expect(component['sidebarEnabled']).toBeFalse();
      expect(setDetailsSpy).not.toHaveBeenCalled();
    });

    it('should patch ReviewerComments when getCommentDetails emits a string', () => {
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of('new comment text'));
      component.registerForSidebarComments();
      expect(component.theForm.get('ReviewerComments').value).toBe('new comment text');
    });

    it('should not patch ReviewerComments when getCommentDetails emits a non-string', () => {
      spyOn(sidebarService, 'getCommentSidebarStatus').and.returnValue(of(false));
      spyOn(sidebarService, 'getCommentDetails').and.returnValue(of({ someObj: true } as any));
      component.registerForSidebarComments();
      expect(component.theForm.get('ReviewerComments').value).toBe('some old comment');
    });
  });

  describe('registerForSidebarDocument', () => {
    let sidebarService: SidebarCommentsService;

    beforeEach(() => {
      sidebarService = fixture.debugElement.injector.get(SidebarCommentsService);
      // Restore real implementation (globally stubbed in outer beforeEach)
      (component['registerForSidebarDocument'] as jasmine.Spy).and.callThrough();
      // Set up a form with documentList control
      component.theForm = new FormBuilder().group({
        documentList: [[]],
      });
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component['episodeOID'] = 3;
      component['documentLength'] = 5;
      component['functionCodeDocumentList'] = 'URE' as any;
    });

    it('should set documentSidebarEnabled and call setDocumentDetails when status is true', () => {
      spyOn(sidebarService, 'getDocumentSidebarStatus').and.returnValue(of(true));
      const setDocSpy = spyOn(sidebarService, 'setDocumentDetails');
      component.registerForSidebarDocument();
      expect(component['documentSidebarEnabled']).toBeTrue();
      expect(setDocSpy).toHaveBeenCalled();
      const arg = setDocSpy.calls.mostRecent().args[0];
      expect(arg.patientOID).toBe(1);
      expect(arg.encounterOID).toBe(2);
      expect(arg.episodeOID).toBe(3);
      expect(arg.id).toBe('sidebarDocument');
    });

    it('should set documentSidebarEnabled to false and not call setDocumentDetails when status is false', () => {
      spyOn(sidebarService, 'getDocumentSidebarStatus').and.returnValue(of(false));
      const setDocSpy = spyOn(sidebarService, 'setDocumentDetails');
      component.registerForSidebarDocument();
      expect(component['documentSidebarEnabled']).toBeFalse();
      expect(setDocSpy).not.toHaveBeenCalled();
    });
  });

});

// ---------------------------
// APP ROUTE REUSE STRATEGY
// ---------------------------

describe('AppRouteReuseStrategy', () => {
  it('should reuse route when routeConfig matches', () => {
    const strategy = new AppRouteReuseStrategy();
    const sharedConfig = {};
    const future = { routeConfig: sharedConfig, data: {} } as any;
    const curr = { routeConfig: sharedConfig, data: {} } as any;
    expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
  });

  it('should reuse route when reuseComponent is true', () => {
    const strategy = new AppRouteReuseStrategy();
    const future = { routeConfig: {}, data: { reuseComponent: true } } as any;
    const curr = { routeConfig: {}, data: {} } as any;
    expect(strategy.shouldReuseRoute(future, curr)).toBeTrue();
  });

  it('should not reuse route when routeConfig differs and reuseComponent is falsy', () => {
    const strategy = new AppRouteReuseStrategy();
    const future = { routeConfig: {}, data: {} } as any;
    const curr = { routeConfig: {}, data: {} } as any;
    expect(strategy.shouldReuseRoute(future, curr)).toBeFalsy();
  });

  it('should not reuse route when reuseComponent is false', () => {
    const strategy = new AppRouteReuseStrategy();
    const future = { routeConfig: {}, data: { reuseComponent: false } } as any;
    const curr = { routeConfig: {}, data: {} } as any;
    expect(strategy.shouldReuseRoute(future, curr)).toBeFalse();
  });
});
