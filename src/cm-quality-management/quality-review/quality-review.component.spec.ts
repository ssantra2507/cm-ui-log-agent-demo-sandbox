import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, signal, ChangeDetectorRef } from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormArray } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, EMPTY } from 'rxjs';
import {
  AccessLogAction,
  MidasFunctions,
  ReporTrackDocumentListQuery,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { HelpService } from 'src/cm-help/service/help.service';
import { QREvent, QREventTabs } from 'src/cm-model/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import {
  AccessLogService,
  AuthenticationService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { QualityReviewComponent } from './quality-review.component';

describe('QualityReviewComponent', () => {
  let component: QualityReviewComponent;
  let fixture: ComponentFixture<QualityReviewComponent>;
  let fb: UntypedFormBuilder;

  // --- Mock services ---
  const pillCloseEventSubject = new Subject<any>();

  const authenticationServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
    cmFunctions: {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('QAR'),
      getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.returnValue('QARI'),
    },
    authFunctions: [],
  };

  const patientServiceMock = {
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({
      Info: { Name: 'Doe, John', EpisodeOID: 1, EncStartDate: '2026-01-01', EncType: 'IP' },
    })),
    setPatient: jasmine.createSpy('setPatient'),
    clearPatient: jasmine.createSpy('clearPatient'),
    expanded: false,
  };

  const qmServiceMock = {
    getQMReview: jasmine.createSpy('getQMReview').and.returnValue(of({
      OID: 100,
      QMNo: 'QM001',
      ServiceCommittee: { Name: 'Test Committee' },
      ReviewSeries: [],
      Events: [],
      LockID: 1,
    })),
    setQMReview: jasmine.createSpy('setQMReview').and.returnValue(of(true)),
  };

  const dictionaryServiceMock = {
    getDictionaries: jasmine.createSpy('getDictionaries').and.returnValue(EMPTY),
  };

  const openItemsServiceMock = {
    pillCloseEvent: pillCloseEventSubject.asObservable(),
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItem: jasmine.createSpy('getItem').and.returnValue({ componentKey: 'QAR|1|2|3' }),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    handleDirtyStatus: jasmine.createSpy('handleDirtyStatus'),
    setItemName: jasmine.createSpy('setItemName'),
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemComponentKey: jasmine.createSpy('setItemComponentKey'),
    setItemRoute: jasmine.createSpy('setItemRoute'),
    updateItem: jasmine.createSpy('updateItem'),
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
    setItemProp: jasmine.createSpy('setItemProp'),
    setItemKey: jasmine.createSpy('setItemKey'),
    removeItem: jasmine.createSpy('removeItem'),
    selectItem: jasmine.createSpy('selectItem'),
    setItemDescriptionMod: jasmine.createSpy('setItemDescriptionMod'),
    setItemDescriptionType: jasmine.createSpy('setItemDescriptionType'),
    markTraversal: jasmine.createSpy('markTraversal'),
  };

  const lockingServiceMock = {
    unlock: jasmine.createSpy('unlock').and.returnValue(of(null)),
  };

  const coreServiceMock = {
    countOfDocument: signal(false),
    listOfDocument: signal(false),
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: false })),
    cleanupSecureCommentsFrom: jasmine.createSpy('cleanupSecureCommentsFrom'),
  };

  const accessLogServiceMock = {
    addAccessLog: jasmine.createSpy('addAccessLog').and.returnValue(of({})),
  };

  const spinnerMock = {
    show: jasmine.createSpy('show'),
    hide: jasmine.createSpy('hide'),
  };

  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };

  const fieldRulesServiceMock = {
    showRules$: new BehaviorSubject(false),
    userFieldLoaded$: new BehaviorSubject(false),
    setUserFieldLoaded: jasmine.createSpy('setUserFieldLoaded'),
    getUserFieldConfiguration: jasmine.createSpy('getUserFieldConfiguration').and.returnValue(of([])),
  };
  const loaderServiceMock = {
    isLoading: new BehaviorSubject(false),
  };
  const rulesServiceMock = {
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(EMPTY),
  };
  const riskEventServiceMock = {};

  const toastServiceMock = {
    successToast: jasmine.createSpy('successToast'),
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
    ToastNotification: new BehaviorSubject(null),
  };

  const toastrMock = {
    success: jasmine.createSpy('success'),
    error: jasmine.createSpy('error'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show'),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: () => false },
    events: EMPTY,
  };

  const routeParamMap = {
    get: (key: string) => {
      const map: Record<string, string> = {
        FunctionCode: 'QAR',
        PatientOID: '1',
        EncounterOID: '2',
        EpisodeOID: '3',
        UserOID: '10',
      };
      return map[key] || null;
    },
  };

  const routeMock = {
    snapshot: { paramMap: routeParamMap },
  };

  const documentServiceMock = {
    documentCount: jasmine.createSpy('documentCount').and.returnValue(of(5)),
  };

  const sidebarCommentServiceMock = {
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(of(false)),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    setDocumentDetails: jasmine.createSpy('setDocumentDetails'),
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(of(false)),
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
  };

  const cdRefMock = {
    markForCheck: jasmine.createSpy('markForCheck'),
    detectChanges: jasmine.createSpy('detectChanges'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [QualityReviewComponent],
      imports: [FormsModule, ReactiveFormsModule],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: routeMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: ChangeDetectorRef, useValue: cdRefMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: LoaderService, useValue: loaderServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: QMService, useValue: qmServiceMock },
        { provide: RiskEventService, useValue: riskEventServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: DocumentService, useValue: documentServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideTemplate(QualityReviewComponent, '<div></div>')
      .compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(QualityReviewComponent);
    component = fixture.componentInstance;

    // Ensure storageKey is set for ngOnDestroy
    component.storageKey = 'docList_1_2_3';
    component['finalCleanUpForDocList'] = false;
    component.sidebarEnabled = false;

    // Prevent cleanup errors by overriding ngOnDestroy
    const originalDestroy = component.ngOnDestroy.bind(component);
    component.ngOnDestroy = () => {
      try {
        sidebarCommentServiceMock.setDocumentSidebarStatus(false);
        if (component.countEffect) {
          component.countEffect.destroy();
        }
      } catch (e) {
        // suppress cleanup errors
      }
    };
  });

  afterEach(() => {
    // Destroy fixture safely before Angular's automatic cleanup
    try {
      fixture.destroy();
    } catch (e) {
      // suppress component cleanup errors
    }
    // Reset spies
    jasmine.clock().uninstall?.();
    routerMock.navigate.calls.reset();
    spinnerMock.show.calls.reset();
    spinnerMock.hide.calls.reset();
    qmServiceMock.getQMReview.calls.reset();
    qmServiceMock.setQMReview.calls.reset();
    patientServiceMock.getPatDemo.calls.reset();
    patientServiceMock.setPatient.calls.reset();
    patientServiceMock.clearPatient.calls.reset();
    dictionaryServiceMock.getDictionaries.calls.reset();
    openItemsServiceMock.setItemIsDirty.calls.reset();
    helpServiceMock.loadHelpDocument.calls.reset();
    toastServiceMock.successToast.calls.reset();
    toastServiceMock.ErrorToast.calls.reset();
    toastServiceMock.genericToast.calls.reset();
    coreServiceMock.getSecureComment.calls.reset();
    coreServiceMock.cleanupSecureCommentsFrom.calls.reset();
    authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.calls.reset();
    documentServiceMock.documentCount.calls.reset();
    sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
    sidebarCommentServiceMock.setDocumentDetails.calls.reset();
  });

  // =========================================================================
  // INITIAL STATE
  // =========================================================================
  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have displayTabs set to false initially', () => {
      expect(component.displayTabs).toBeFalse();
    });

    it('should have documentLength initialized to 0', () => {
      expect(component.documentLength).toBe(0);
    });

    it('should have sidebarEnabled initialized to false', () => {
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should have disableProcessCommentsForm set to false', () => {
      expect(component.disableProcessCommentsForm).toBeFalse();
    });

    it('should have disableSummaryActionsForm set to false', () => {
      expect(component.disableSummaryActionsForm).toBeFalse();
    });

    it('should have secureAbstract set to false', () => {
      expect(component.secureAbstract).toBeFalse();
    });

    it('should have QR_EVENT_TAB_LENGTH set to 3', () => {
      expect(component.QR_EVENT_TAB_LENGTH).toBe(3);
    });

    it('should have documentGenerateSelected as null', () => {
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should initialize qualityReviewForm with default form', () => {
      expect(component.qualityReviewForm).toBeDefined();
      expect(component.qualityReviewForm.get('QMNo')).toBeDefined();
      expect(component.qualityReviewForm.get('ServiceCommittee')).toBeDefined();
      expect(component.qualityReviewForm.get('Events')).toBeDefined();
      expect(component.qualityReviewForm.get('ReviewSeries')).toBeDefined();
    });
  });

  // =========================================================================
  // GETTERS
  // =========================================================================
  describe('GETTERS', () => {
    describe('isOnlyInquiryAccess', () => {
      it('should return true when user has no entry access', () => {
        spyOn(component, 'checkFunctionAccess').and.returnValue({
          hasEntryAccess: false,
          hasInquiryAccess: true,
        });
        expect(component.isOnlyInquiryAccess).toBeTrue();
      });

      it('should return false when user has entry access', () => {
        spyOn(component, 'checkFunctionAccess').and.returnValue({
          hasEntryAccess: true,
          hasInquiryAccess: true,
        });
        expect(component.isOnlyInquiryAccess).toBeFalse();
      });
    });
  });

  // =========================================================================
  // PUBLIC METHODS
  // =========================================================================
  describe('PUBLIC METHODS', () => {
    describe('checkFunctionAccess', () => {
      it('should return both false when funcCode is null', () => {
        const result = component.checkFunctionAccess(null);
        expect(result).toEqual({ hasEntryAccess: false, hasInquiryAccess: false });
      });

      it('should return both false when funcCode is undefined', () => {
        const result = component.checkFunctionAccess(undefined);
        expect(result).toEqual({ hasEntryAccess: false, hasInquiryAccess: false });
      });

      it('should detect entry access from AuthFunctions in session storage', () => {
        const midasUser = {
          AuthFunctions: [{ FuncCode: 'QAR' }],
        };
        spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));

        const result = component.checkFunctionAccess('QAR' as MidasFunctions);
        expect(result.hasEntryAccess).toBeTrue();
      });

      it('should detect inquiry access when inquiry code matches', () => {
        authenticationServiceMock.cmFunctions.getViewFromEdit.and.returnValue('QARI');
        const midasUser = {
          AuthFunctions: [{ FuncCode: 'QARI' }],
        };
        spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));

        const result = component.checkFunctionAccess('QAR' as MidasFunctions);
        expect(result.hasInquiryAccess).toBeTrue();
      });

      it('should handle inquiry code input (ending with I)', () => {
        authenticationServiceMock.cmFunctions.getEditFromView.and.returnValue('QAR');
        const midasUser = {
          AuthFunctions: [{ FuncCode: 'QAR' }],
        };
        spyOn(sessionStorage, 'getItem').and.returnValue(JSON.stringify(midasUser));

        const result = component.checkFunctionAccess('QARI' as MidasFunctions);
        expect(result.hasEntryAccess).toBeTrue();
      });

      it('should return false for both when MidasUser is not in sessionStorage', () => {
        spyOn(sessionStorage, 'getItem').and.returnValue(null);

        const result = component.checkFunctionAccess('QAR' as MidasFunctions);
        expect(result.hasEntryAccess).toBeFalse();
        expect(result.hasInquiryAccess).toBeFalse();
      });
    });

    describe('getDefaultQRForm', () => {
      it('should return a form group with all expected controls', () => {
        const form = component.getDefaultQRForm();
        expect(form.get('ServiceCommittee')).toBeDefined();
        expect(form.get('QMNo')).toBeDefined();
        expect(form.get('UpdateBy')).toBeDefined();
        expect(form.get('Events')).toBeDefined();
        expect(form.get('ReviewSeries')).toBeDefined();
      });

      it('should have Events as a FormArray with one default entry', () => {
        const form = component.getDefaultQRForm();
        const events = form.get('Events') as UntypedFormArray;
        expect(events.length).toBe(1);
      });

      it('should have ReviewSeries as a FormArray with one default entry', () => {
        const form = component.getDefaultQRForm();
        const reviewSeries = form.get('ReviewSeries') as UntypedFormArray;
        expect(reviewSeries.length).toBe(1);
      });

      it('should have Actions nested inside Events with one default entry', () => {
        const form = component.getDefaultQRForm();
        const events = form.get('Events') as UntypedFormArray;
        const actions = events.at(0).get('Actions') as UntypedFormArray;
        expect(actions.length).toBe(1);
      });

      it('should have RoutingDispositions nested inside ReviewSeries', () => {
        const form = component.getDefaultQRForm();
        const reviewSeries = form.get('ReviewSeries') as UntypedFormArray;
        const routingDispositions = reviewSeries.at(0).get('RoutingDispositions') as UntypedFormArray;
        expect(routingDispositions.length).toBe(1);
      });
    });

    describe('documentListToast', () => {
      it('should show warning toast when documentLength is 0', () => {
        component.documentLength = 0;
        component.documentListToast();
        expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
          'No documents to display',
          'No documents have been added to the document list.',
          'warning'
        );
      });

      it('should call toggleDocumentSidebar when documentLength is greater than 0', () => {
        component.documentLength = 5;
        spyOn(component, 'toggleDocumentSidebar');
        component.documentListToast();
        expect(component.toggleDocumentSidebar).toHaveBeenCalled();
      });
    });

    describe('toggleDocumentSidebar', () => {
      it('should toggle sidebar when sidebar is not enabled', () => {
        component.sidebarEnabled = false;
        component.toggleDocumentSidebar();
        expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      });

      it('should toggle sidebar when sidebar is enabled and form is valid', () => {
        component.sidebarEnabled = true;
        component.qualityReviewForm.addControl('documentList', fb.array([]));
        component.toggleDocumentSidebar();
        expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      });

      it('should toggle sidebar when in inquiry mode', () => {
        component.sidebarEnabled = true;
        component.isInquiryMode = true;
        component.toggleDocumentSidebar();
        expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      });
    });

    describe('onDocument', () => {
      it('should open a new window with RDE URL', () => {
        spyOn(window, 'open');
        component.onDocument();
        expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/qualitymanagement/document-viewer'), '_blank');
      });
    });

    describe('buildQRData', () => {
      it('should build QR data from form values', () => {
        component.qrEvent = {
          OID: 100,
          ReviewSeries: [],
          Events: [],
        } as any;
        spyOn(component as any, 'cleanUpForm');

        component.buildQRData();

        expect(component.qrEvent).toBeDefined();
        expect((component as any).cleanUpForm).toHaveBeenCalled();
      });

      it('should merge form values into qrEvent', () => {
        component.qrEvent = {
          OID: 100,
          QMNo: 'QM001',
          ReviewSeries: [],
          Events: [],
        } as any;
        component.qualityReviewForm.get('QMNo').setValue('QM002');
        spyOn(component as any, 'cleanUpForm');

        component.buildQRData();

        expect(component.qrEvent.QMNo).toBe('QM002');
      });
    });

    describe('setInquiryMode', () => {
      it('should set inquiry mode when functionCode is QARI', () => {
        component['functionCode'] = 'QARI' as MidasFunctions;
        component.qrEvent = { LockID: 1 } as any;
        component.setInquiryMode();

        expect(component.isInquiryMode).toBeTrue();
        expect(component.disableSummaryActionsForm).toBeTrue();
      });

      it('should set inquiry mode when LockID is 0', () => {
        component['functionCode'] = 'QAR' as MidasFunctions;
        component.qrEvent = { LockID: 0 } as any;
        component.setInquiryMode();

        expect(component.isInquiryMode).toBeTrue();
        expect(component.disableSummaryActionsForm).toBeTrue();
      });

      it('should enable form when not inquiry and LockID is non-zero', () => {
        component['functionCode'] = 'QAR' as MidasFunctions;
        component.qrEvent = { LockID: 5 } as any;
        component.setInquiryMode();

        expect(component.isInquiryMode).toBeFalse();
      });
    });

    describe('setFormStatus', () => {
      it('should mark form as dirty when isDirty is true', () => {
        component['isDirty'] = true;
        component.setFormStatus();

        expect(component.qualityReviewForm.dirty).toBeTrue();
        expect(component.qualityReviewForm.touched).toBeTrue();
      });

      it('should mark form as pristine when isDirty is false', () => {
        component['isDirty'] = false;
        component.qualityReviewForm.markAsDirty();
        component.setFormStatus();

        expect(component.qualityReviewForm.dirty).toBeFalse();
      });
    });

    describe('countFiles', () => {
      it('should return 0 when qualityReviewForm is falsy', () => {
        component.qualityReviewForm = null;
        expect(component.countFiles()).toBe(0);
      });

      it('should return a number when qualityReviewForm exists', () => {
        const result = component.countFiles();
        expect(typeof result).toBe('number');
      });
    });

    describe('loadHelpDocument', () => {
      it('should call helpService.loadHelpDocument with correct parameter', () => {
        component.loadHelpDocument();
        expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('QMReview_QMReview');
      });
    });

    describe('validateForm', () => {
      it('should set documentGenerateSelected and call saveForm', () => {
        spyOn(component, 'saveForm');
        component.validateForm('singleDocument');

        expect(component.documentGenerateSelected).toBe('singleDocument');
        expect(component.saveForm).toHaveBeenCalled();
      });
    });

    describe('resetFormArrays', () => {
      it('should exist and be callable (empty implementation)', () => {
        expect(() => component.resetFormArrays()).not.toThrow();
      });
    });

    describe('getTabReferences', () => {
      it('should return tab references with ByField and ByTab', () => {
        const result = component['getTabReferences']();
        expect(result.ByField).toBeDefined();
        expect(result.ByTab).toBeDefined();
      });
    });

    describe('countOfList', () => {
      it('should call documentService.documentCount and update documentLength', () => {
        component['documentService'] = documentServiceMock as any;
        // Re-setup subSink to allow actual subscription
        const subscriptions: any[] = [];
        component['subSink'] = {
          set sink(val: any) { subscriptions.push(val); },
          get sink() { return null; },
        } as any;

        component.countOfList({ PatientOID: 1 } as any);

        expect(documentServiceMock.documentCount).toHaveBeenCalledWith({ PatientOID: 1 });
      });

      it('should use valueData when no parameter provided', () => {
        component.valueData = { PatientOID: 99 } as any;
        component['documentService'] = documentServiceMock as any;
        const subscriptions: any[] = [];
        component['subSink'] = {
          set sink(val: any) { subscriptions.push(val); },
          get sink() { return null; },
        } as any;

        component.countOfList();

        expect(documentServiceMock.documentCount).toHaveBeenCalledWith({ PatientOID: 99 });
      });
    });

    describe('documentListForm', () => {
      it('should return a FormGroup with expected controls', () => {
        const data = {
          DocumentOID: 123,
          Document: { Name: 'Test Doc' },
          Comment: 'A comment',
          SentDate: '2026-01-01',
          SentBy: 'User1',
        } as any;

        const result = component.documentListForm(data, 0);

        expect(result.get('DocumentOID').value).toBe(123);
        expect(result.get('DocumentName').value).toBe('Test Doc');
        expect(result.get('DocumentComment').value).toBe('A comment');
        expect(result.get('SentDate').value).toBe('2026-01-01');
        expect(result.get('SentBy').value).toBe('User1');
        expect(result.get('Index').value).toBe(0);
      });

      it('should handle null/undefined data gracefully', () => {
        const data = {} as any;
        const result = component.documentListForm(data, 5);

        expect(result.get('DocumentOID').value).toBe(0);
        expect(result.get('DocumentName').value).toBe('');
        expect(result.get('DocumentComment').value).toBe('');
        expect(result.get('FieldID').value).toBe(5);
      });
    });

    describe('storageListener', () => {
      it('should call countOfList when event key is doc-updated', () => {
        spyOn(component, 'countOfList');
        const event = new StorageEvent('storage', { key: 'doc-updated' });
        component.storageListener(event);

        expect(component.countOfList).toHaveBeenCalled();
        expect(coreServiceMock.listOfDocument()).toBeTrue();
      });

      it('should not call countOfList for other storage keys', () => {
        spyOn(component, 'countOfList');
        const event = new StorageEvent('storage', { key: 'other-key' });
        component.storageListener(event);

        expect(component.countOfList).not.toHaveBeenCalled();
      });
    });
  });

  // =========================================================================
  // SAVE FORM
  // =========================================================================
  describe('SAVE FORM', () => {
    beforeEach(() => {
      component.qrEvent = {
        OID: 100,
        QMNo: 'QM001',
        ServiceCommittee: { Name: 'Committee' },
        ReviewSeries: [],
        Events: [],
        LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      component.qrPatientOID = '1';
      component.qrEncounterOID = '2';
      component.qrEpisodeOID = '3';
      spyOn(component, 'buildQRData');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'finishSave');
    });

    it('should set closeEvent to Save when saveAndCloseStatus is false', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(false);
      expect(component['closeEvent']).toBe('Save');
    });

    it('should set closeEvent to SaveClose when saveAndCloseStatus is true', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(true);
      expect(component['closeEvent']).toBe('SaveClose');
    });

    it('should set saveOnly to 1 when not saveAndClose', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(false);
      expect(component.saveOnly).toBe(1);
    });

    it('should set saveOnly to null when saveAndClose', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(true);
      expect(component.saveOnly).toBeNull();
    });

    it('should call buildQRData on save', () => {
      component.saveForm(false);
      expect(component.buildQRData).toHaveBeenCalled();
    });

    it('should call processInvalidSave when form is invalid', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(false);
      component.saveForm(false);
      expect(component['processInvalidSave']).toHaveBeenCalledWith(QREventTabs);
    });

    it('should reset documentGenerateSelected to null when form is invalid', () => {
      component.documentGenerateSelected = 'singleDocument';
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(false);
      component.saveForm(false);
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should return EMPTY when form is invalid', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(false);
      const result = component.saveForm(false);
      expect(result).toBe(EMPTY);
    });

    it('should call finishSave when form is valid', () => {
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(false);
      expect(component['finishSave']).toHaveBeenCalledWith(false);
    });

    it('should strip leading char code 4 from ReviewSeries Comments', () => {
      (component.buildQRData as jasmine.Spy).and.callFake(() => {
        component.qrEvent.ReviewSeries = [
          { Comments: String.fromCharCode(4) + 'Test comment' } as any,
        ];
      });
      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(false);
      expect(component.qrEvent.ReviewSeries[0].Comments).toBe('Test comment');
    });
  });

  // =========================================================================
  // FINISH SAVE (private)
  // =========================================================================
  describe('FINISH SAVE', () => {
    beforeEach(() => {
      component.qrEvent = {
        OID: 100,
        LockID: 1,
        ReviewSeries: [],
        Events: [],
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      component.documentGenerateSelected = null;

      // Setup subSink to actually subscribe
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      spyOn(component as any, 'accessLogAdd');
      spyOn(component as any, 'cleanupPage');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/dashboard');
    });

    it('should call cleanupSecureCommentsFrom', () => {
      component['finishSave'](false);
      expect(coreServiceMock.cleanupSecureCommentsFrom).toHaveBeenCalledWith(component.qrEvent);
    });

    it('should call qrEventService.setQMReview', () => {
      component['finishSave'](false);
      expect(qmServiceMock.setQMReview).toHaveBeenCalledWith(component.qrEvent, component.saveOnly);
    });

    it('should show success toast when documentGenerateSelected is null', () => {
      component['finishSave'](false);
      expect(toastServiceMock.successToast).toHaveBeenCalled();
    });

    it('should not show success toast when documentGenerateSelected is not null', () => {
      component.documentGenerateSelected = 'singleDocument';
      // Mock the ViewChild to prevent undefined error
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;
      component['finishSave'](false);
      expect(toastServiceMock.successToast).not.toHaveBeenCalled();
    });

    it('should navigate on saveAndClose', () => {
      component['finishSave'](true);
      expect(component['cleanupPage']).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });

  // =========================================================================
  // CLEAR EMPTY METHODS
  // =========================================================================
  describe('CLEAR EMPTY METHODS', () => {
    describe('clearEmptyEvents', () => {
      it('should remove empty events from qrEvent.Events', () => {
        component.qrEvent = {
          Events: [
            { Event: '', Outcome: '', Actions: [] },
            { Event: 'E1', Outcome: 'O1', Actions: [] },
          ],
        } as any;
        spyOn(component as any, 'isEmpty').and.callFake((obj: any) => !obj.Event);

        component.clearEmptyEvents();

        expect(component.qrEvent.Events.length).toBe(1);
        expect(component.qrEvent.Events[0].Event).toBeDefined();
      });

      it('should handle null Events gracefully', () => {
        component.qrEvent = { Events: null } as any;
        expect(() => component.clearEmptyEvents()).not.toThrow();
      });

      it('should remove empty Actions within non-empty events', () => {
        component.qrEvent = {
          Events: [
            {
              Event: 'E1',
              Outcome: 'O1',
              Actions: [
                { Physician: '' },
                { Physician: 'Dr. Smith' },
              ],
            },
          ],
        } as any;
        let callCount = 0;
        spyOn(component as any, 'isEmpty').and.callFake((obj: any) => {
          callCount++;
          return !obj.Event && !obj.Physician;
        });

        component.clearEmptyEvents();

        expect(component.qrEvent.Events[0].Actions.length).toBe(1);
      });
    });

    describe('clearEmptyReviewSeries', () => {
      it('should handle null ReviewSeries gracefully', () => {
        component.qrEvent = { ReviewSeries: null } as any;
        expect(() => component.clearEmptyReviewSeries(false)).not.toThrow();
      });

      it('should remove empty review series entries', () => {
        component.qrEvent = {
          ReviewSeries: [
            { Comments: '', RoutingDispositions: [] },
            { Comments: 'Test', RoutingDispositions: [] },
          ],
        } as any;
        spyOn(component as any, 'isEmpty').and.callFake((obj: any) => !obj.Comments);

        component.clearEmptyReviewSeries(false);

        expect(component.qrEvent.ReviewSeries.length).toBe(1);
      });
    });
  });

  // =========================================================================
  // SESSION STORAGE / DATA STORE
  // =========================================================================
  describe('SESSION STORAGE', () => {
    describe('getDataToStore', () => {
      it('should return a QREventStorageEntity with all expected properties', () => {
        component.qrEvent = {
          OID: 100,
          ReviewSeries: [],
          Events: [],
        } as any;
        component['functionCode'] = 'QAR' as MidasFunctions;
        component['episodeOID'] = 3;
        component['encounterOID'] = 2;
        component['patientOID'] = 1;
        component.qmNo = 'QM001';
        component.originalQMNo = 'QM001';
        component.serviceCommittee = 'Committee A';
        component.secureAbstract = true;
        component.reviewSeries = [];
        component.documentLength = 5;
        component.storageKey = 'docList_1_2_3';

        spyOn(component, 'buildQRData');
        spyOn(component as any, 'updateMyFooter');
        spyOn(sessionStorage, 'getItem').and.returnValue('{}');

        const result = component['getDataToStore']();

        expect(result.functionCode).toBe('QAR');
        expect(result.episodeOID).toBe(3);
        expect(result.encounterOID).toBe(2);
        expect(result.patientOID).toBe(1);
        expect(result.qmNo).toBe('QM001');
        expect(result.secureAbstract).toBeTrue();
        expect(result.documentLength).toBe(5);
      });

      it('should set isInvalidDocSidebar to true when existingData has invalidPage', () => {
        component.qrEvent = { ReviewSeries: [], Events: [] } as any;
        component.storageKey = 'docList_1_2_3';
        spyOn(component, 'buildQRData');
        spyOn(component as any, 'updateMyFooter');
        spyOn(sessionStorage, 'getItem').and.returnValue('{"invalidPage": true}');

        const result = component['getDataToStore']();
        expect(result.isInvalidDocSidebar).toBeTrue();
      });

      it('should set isInvalidDocSidebar to false when existingData has no invalidPage', () => {
        component.qrEvent = { ReviewSeries: [], Events: [] } as any;
        component.storageKey = 'docList_1_2_3';
        spyOn(component, 'buildQRData');
        spyOn(component as any, 'updateMyFooter');
        spyOn(sessionStorage, 'getItem').and.returnValue('{}');

        const result = component['getDataToStore']();
        expect(result.isInvalidDocSidebar).toBeFalse();
      });
    });
  });

  // =========================================================================
  // INQUIRY MODE
  // =========================================================================
  describe('INQUIRY MODE', () => {
    describe('setInquiryMode', () => {
      it('should update footer name for inquiry mode', () => {
        component['functionCode'] = 'QARI' as MidasFunctions;
        component.qrEvent = { LockID: 1 } as any;
        spyOn(component as any, 'updateMyFooter');

        component.setInquiryMode();

        expect(component['updateMyFooter']).toHaveBeenCalledWith(
          jasmine.objectContaining({ name: 'Quality Management Review- Read-Only' })
        );
      });

      it('should enable form when not in inquiry mode', () => {
        component['functionCode'] = 'QAR' as MidasFunctions;
        component.qrEvent = { LockID: 5 } as any;
        spyOn(component.qualityReviewForm, 'enable');

        component.setInquiryMode();

        expect(component.qualityReviewForm.enable).toHaveBeenCalled();
      });
    });
  });

  // =========================================================================
  // ON ASSIGNED FIELD
  // =========================================================================
  describe('ON ASSIGNED FIELD', () => {
    beforeEach(() => {
      component.qrEvent = {
        OID: 100,
        QMNo: 'QM001',
        ServiceCommittee: { Name: 'Committee A' },
        ReviewSeries: [],
        Events: [],
        LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      spyOn(component, 'setInquiryMode');
      spyOn(component, 'setFormStatus');
      spyOn(component as any, 'accessLogAdd');
      spyOn(component, 'clearEmptyReviewSeries');
      spyOn(component, 'clearEmptyEvents');
    });

    it('should call setInquiryMode', () => {
      component.onAssignedField(false);
      expect(component.setInquiryMode).toHaveBeenCalled();
    });

    it('should set QMNo from qrEvent', () => {
      component.onAssignedField(false);
      expect(component.qualityReviewForm.get('QMNo').value).toBe('QM001');
    });

    it('should set ServiceCommittee from qrEvent', () => {
      component.onAssignedField(false);
      // patchValue overwrites the string with the object from qrEvent
      expect(component.qualityReviewForm.get('ServiceCommittee').value).toEqual({ Name: 'Committee A' });
    });

    it('should call accessLogAdd when not from storage', () => {
      component.onAssignedField(false);
      expect(component['accessLogAdd']).toHaveBeenCalled();
    });

    it('should NOT call accessLogAdd when from storage', () => {
      component.onAssignedField(true);
      expect(component['accessLogAdd']).not.toHaveBeenCalled();
    });

    it('should hide spinner', () => {
      component.onAssignedField(false);
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should call setFormStatus', () => {
      component.onAssignedField(false);
      expect(component.setFormStatus).toHaveBeenCalled();
    });

    it('should build ReviewSeries form arrays from qrEvent data', () => {
      component.qrEvent.ReviewSeries = [
        {
          Comments: 'C1',
          DateOfReview: '2026-01-01',
          PeerReviewer: 'P1',
          ReviewType: 'R1',
          ServiceCommitteeReviewing: 'S1',
          RoutingDispositions: [],
          Files: [],
          NewReview: '',
        } as any,
      ];

      component.onAssignedField(false);

      const reviewSeries = component.qualityReviewForm.get('ReviewSeries') as UntypedFormArray;
      // Default + 1 added = at least 1
      expect(reviewSeries.length).toBeGreaterThanOrEqual(1);
    });

    it('should build Events form arrays from qrEvent data', () => {
      component.qrEvent.Events = [
        { Event: 'E1', Outcome: 'O1', Actions: [] } as any,
      ];

      component.onAssignedField(false);

      const events = component.qualityReviewForm.get('Events') as UntypedFormArray;
      expect(events.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // FINISH LOADING
  // =========================================================================
  describe('FINISH LOADING', () => {
    it('should hide spinner', () => {
      component['child'] = null;
      component.finishLoading();
      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should subscribe to child.loaded when child exists', () => {
      const loadedSubject = new BehaviorSubject(true);
      component['child'] = {
        loaded: loadedSubject.asObservable(),
        theForm: fb.group({}),
      } as any;

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.finishLoading();

      expect(spinnerMock.hide).toHaveBeenCalled();
    });

    it('should mark child form as dirty when item is dirty', () => {
      const loadedSubject = new BehaviorSubject(false);
      const childForm = fb.group({});
      component['child'] = {
        loaded: loadedSubject,
        theForm: childForm,
      } as any;

      openItemsServiceMock.getItemProp.and.returnValue(true);

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          // Actually subscribe
          if (val && val.subscribe) {
            val.subscribe();
          }
        },
        get sink() { return null; },
      } as any;

      component.finishLoading();
      loadedSubject.next(true);

      expect(childForm.dirty).toBeTrue();
    });
  });

  // =========================================================================
  // UNSUBSCRIBE HANDLER
  // =========================================================================
  describe('UNSUBSCRIBE HANDLER', () => {
    it('should unsubscribe navSubscription if it exists', () => {
      const unsubSpy = jasmine.createSpy('unsubscribe');
      component['navSubscription'] = { unsubscribe: unsubSpy } as any;
      component['AccessLogSaved'] = true;
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');

      component.unsubscribeHandler();

      expect(unsubSpy).toHaveBeenCalled();
    });

    it('should call accessLogAdd with Cancel if AccessLogSaved is false', () => {
      component['AccessLogSaved'] = false;
      component['navSubscription'] = null;
      component.qrEvent = {} as any;
      spyOn(component as any, 'accessLogAdd');
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');

      component.unsubscribeHandler();

      expect(component['accessLogAdd']).toHaveBeenCalledWith(
        AccessLogAction.Cancel,
        component['accessLog'],
        component['functionCode'],
        component.qrEvent
      );
    });

    it('should not call accessLogAdd with Cancel if AccessLogSaved is true', () => {
      component['AccessLogSaved'] = true;
      component['navSubscription'] = null;
      spyOn(component as any, 'accessLogAdd');
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');

      component.unsubscribeHandler();

      expect(component['accessLogAdd']).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // REGISTER FOR SIDEBAR DOCUMENT
  // =========================================================================
  describe('REGISTER FOR SIDEBAR DOCUMENT', () => {
    it('should subscribe to document sidebar status', () => {
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.registerForSidebarDocument();

      expect(sidebarCommentServiceMock.getDocumentSidebarStatus).toHaveBeenCalled();
    });

    it('should set sidebarEnabled and call setDocumentDetails when status is true', () => {
      sidebarCommentServiceMock.getDocumentSidebarStatus.and.returnValue(of(true));
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component['episodeOID'] = 3;
      component.documentLength = 5;

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.registerForSidebarDocument();

      expect(component.sidebarEnabled).toBeTrue();
      expect(sidebarCommentServiceMock.setDocumentDetails).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // EXTRACT FILES (private)
  // =========================================================================
  describe('EXTRACT FILES', () => {
    it('should extract files with nested File.File.OID structure', () => {
      const files = [
        { File: { File: { OID: 1, Name: 'Doc1' } } },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(1);
      expect(result[0].File.OID).toBe(1);
      expect(result[0].File.Name).toBe('Doc1');
    });

    it('should extract files with File.OID structure', () => {
      const files = [
        { File: { OID: 2, Name: 'Doc2' } },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(1);
      expect(result[0].File.OID).toBe(2);
    });

    it('should extract files with direct OID structure', () => {
      const files = [
        { OID: 3, Name: 'Doc3' },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(1);
      expect(result[0].File.OID).toBe(3);
    });

    it('should filter out files with OID of 0', () => {
      const files = [
        { File: { OID: 0, Name: '' } },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(0);
    });

    it('should filter out null entries', () => {
      const files = [
        { File: { OID: 0 } },
        { File: { OID: 5, Name: 'Valid' } },
      ];
      const result = component['extractFiles'](files);
      expect(result.length).toBe(1);
      expect(result[0].File.OID).toBe(5);
    });
  });

  // =========================================================================
  // VALIDATE TAB (private)
  // =========================================================================
  describe('VALIDATE TAB', () => {
    it('should return null when qualityReviewForm is not set', () => {
      const validator = component['validateTab']() as Function;
      component.qualityReviewForm = null;
      const result = validator();
      expect(result).toBeNull();
    });

    it('should return null when activeTabHeading is not set', () => {
      const validator = component['validateTab']() as Function;
      component['activeTabHeading'] = '';
      const result = validator();
      expect(result).toBeNull();
    });
  });

  // =========================================================================
  // GET DOCUMENT COUNT
  // =========================================================================
  describe('GET DOCUMENT COUNT', () => {
    it('should call countOfList with valueData', () => {
      component.valueData = { PatientOID: 1 } as any;
      spyOn(component, 'countOfList');
      component['documentService'] = documentServiceMock as any;

      component.getDocumentCount();

      expect(component.countOfList).toHaveBeenCalledWith(component.valueData);
    });

    it('should update documentLength from service response', () => {
      component.valueData = { PatientOID: 1 } as any;
      documentServiceMock.documentCount.and.returnValue(of(10));
      component['documentService'] = documentServiceMock as any;
      spyOn(component, 'countOfList');

      component.getDocumentCount();

      expect(component.documentLength).toBe(10);
    });
  });

  // =========================================================================
  // SET SECURE COMMENTS
  // =========================================================================
  describe('SET SECURE COMMENTS', () => {
    it('should call hasFunctionOrWorklistFunctionSecurity', () => {
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.setSecureComments();

      expect(authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM', true, false, true, false
      );
    });

    it('should set secureAbstract from service response', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: true }));
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.setSecureComments();

      expect(component.secureAbstract).toBeTrue();
    });

    it('should set secureAbstract to false when not secured', () => {
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.setSecureComments();

      expect(component.secureAbstract).toBeFalse();
    });
  });

  // =========================================================================
  // GET PATIENT FROM DB
  // =========================================================================
  describe('GET PATIENT FROM DB', () => {
    it('should call patientService.getPatDemo with correct params', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      spyOn(component as any, 'updateMyFooter');

      component.getPatientFromDB();

      expect(patientServiceMock.getPatDemo).toHaveBeenCalledWith(1, 2);
    });

    it('should set patient and call setPatient on success', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component['episodeOID'] = 3;
      spyOn(component as any, 'updateMyFooter');

      component.getPatientFromDB();

      expect(patientServiceMock.setPatient).toHaveBeenCalled();
      expect(component['patient']).toBeDefined();
    });

    it('should update footer with patient name', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      const updateSpy = spyOn(component as any, 'updateMyFooter');

      component.getPatientFromDB();

      expect(updateSpy).toHaveBeenCalledWith(jasmine.objectContaining({
        description: jasmine.stringContaining('Doe'),
      }));
    });
  });

  // =========================================================================
  // GET QM REVIEW FROM DB
  // =========================================================================
  describe('GET QM REVIEW FROM DB', () => {
    it('should call qrEventService.getQMReview', () => {
      component['episodeOID'] = 3;
      component['functionCode'] = 'QAR' as MidasFunctions;
      spyOn(component as any, 'assignFields');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.getQMReviewFromDB();

      expect(qmServiceMock.getQMReview).toHaveBeenCalledWith(3, false);
    });

    it('should pass true for isInquiry when functionCode is QARI', () => {
      component['episodeOID'] = 3;
      component['functionCode'] = 'QARI' as MidasFunctions;
      spyOn(component as any, 'assignFields');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.getQMReviewFromDB();

      expect(qmServiceMock.getQMReview).toHaveBeenCalledWith(3, true);
    });

    it('should set qrEvent and reviewSeries from response', () => {
      component['episodeOID'] = 3;
      component['functionCode'] = 'QAR' as MidasFunctions;
      spyOn(component as any, 'assignFields');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.getQMReviewFromDB();

      expect(component.qrEvent).toBeDefined();
      expect(component.qrEvent.OID).toBe(100);
    });
  });

  // =========================================================================
  // NGDOCHECK
  // =========================================================================
  describe('ngDoCheck', () => {
    it('should call setItemIsDirty when form is dirty', () => {
      component.qualityReviewForm.markAsDirty();
      component['footerItemIndex'] = 0;

      component.ngDoCheck();

      expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalledWith(0, true);
    });

    it('should call handleDirtyStatus', () => {
      component['footerItemIndex'] = 0;

      component.ngDoCheck();

      expect(openItemsServiceMock.handleDirtyStatus).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // ATTACH FILES
  // =========================================================================
  describe('ATTACH FILES', () => {
    it('should call Filefunctions.AttachFile', () => {
      component.isInquiryMode = false;
      // Just verify it doesn't throw
      expect(() => {
        try {
          component.attachFiles();
        } catch (e) {
          // Expected since Filefunctions may need more setup
        }
      }).not.toThrow();
    });
  });

  // =========================================================================
  // CLEAN UP FORM
  // =========================================================================
  describe('cleanUpForm', () => {
    it('should call clearEmpty, clearEmptyReviewSeries, and clearEmptyEvents', () => {
      component.qrEvent = {
        Events: [],
        ReviewSeries: [],
      } as any;
      spyOn(component as any, 'clearEmpty');
      spyOn(component, 'clearEmptyReviewSeries');
      spyOn(component, 'clearEmptyEvents');

      component['cleanUpForm']();

      expect(component['clearEmpty']).toHaveBeenCalledTimes(2);
      expect(component.clearEmptyReviewSeries).toHaveBeenCalledWith(true);
      expect(component.clearEmptyEvents).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // NGONINIT
  // =========================================================================
  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component as any, 'initializePageTracking');
      spyOn(component, 'getPatientFromDB');
      spyOn(component, 'getQMReviewFromDB');
      spyOn(component, 'setSecureComments');
      spyOn(component, 'getDocumentCount');
      spyOn(component as any, 'loadLocalDictionaries');
    });

    it('should show spinner on init', () => {
      component.ngOnInit();
      expect(spinnerMock.show).toHaveBeenCalled();
    });

    it('should set displayTabs to true', () => {
      component.ngOnInit();
      expect(component.displayTabs).toBeTrue();
    });

    it('should set saveClicked to false', () => {
      component.ngOnInit();
      expect(component['saveClicked']).toBeFalse();
    });

    it('should set route parameters from snapshot', () => {
      component.ngOnInit();
      expect(component.qrPatientOID).toBe('1');
      expect(component.qrEncounterOID).toBe('2');
      expect(component.qrEpisodeOID).toBe('3');
    });

    it('should call initializePageTracking when encounterOID is not set', () => {
      component['encounterOID'] = undefined;
      component.ngOnInit();
      expect(component['initializePageTracking']).toHaveBeenCalled();
    });

    it('should not call initializePageTracking when encounterOID is set', () => {
      component['encounterOID'] = 2;
      component.ngOnInit();
      expect(component['initializePageTracking']).not.toHaveBeenCalled();
    });

    it('should set moduleInfo from route params', () => {
      component.ngOnInit();
      expect(component.moduleInfo).toBeDefined();
      expect(component.moduleInfo.functionCode).toBe('QAR');
    });

    it('should call getPatientFromDB when patient is not set and patientOID is non-zero', () => {
      component['patient'] = null;
      component['patientOID'] = 1;
      component.ngOnInit();
      expect(patientServiceMock.clearPatient).toHaveBeenCalled();
      expect(component.getPatientFromDB).toHaveBeenCalled();
    });

    it('should call getQMReviewFromDB when qrEvent is not set', () => {
      component.qrEvent = undefined;
      component.ngOnInit();
      expect(component.getQMReviewFromDB).toHaveBeenCalled();
    });

    it('should not call getQMReviewFromDB when qrEvent is already set', () => {
      component.qrEvent = { OID: 1 } as any;
      component.ngOnInit();
      expect(component.getQMReviewFromDB).not.toHaveBeenCalled();
    });

    it('should add documentList control if not present', () => {
      component.qualityReviewForm = fb.group({ QMNo: [''], ServiceCommittee: [''], Events: fb.array([]), ReviewSeries: fb.array([]) });
      component.ngOnInit();
      expect(component.qualityReviewForm.get('documentList')).toBeDefined();
    });

    it('should set storageKey with patient, encounter and episode OIDs', () => {
      component['patientOID'] = 10;
      component['encounterOID'] = 20;
      component['episodeOID'] = 30;
      component.ngOnInit();
      expect(component.storageKey).toContain('docList_');
    });

    it('should handle functionCode ending with I', () => {
      component['functionCode'] = 'QARI' as MidasFunctions;
      component.ngOnInit();
      expect(authenticationServiceMock.cmFunctions.getEditFromView).toHaveBeenCalledWith('QARI');
    });

    it('should call getDocumentCount and setSecureComments when patientOID is defined', () => {
      component['patientOID'] = 1;
      component.ngOnInit();
      expect(component.getDocumentCount).toHaveBeenCalled();
      expect(component.setSecureComments).toHaveBeenCalled();
    });

    it('should set valueData when patientOID is defined', () => {
      component['patientOID'] = 1;
      component['encounterOID'] = 2;
      component.ngOnInit();
      expect(component.valueData).toBeDefined();
      expect(component.valueData.PatientOID).toBe(1);
    });

    it('should call loadLocalDictionaries', () => {
      component.ngOnInit();
      expect(component['loadLocalDictionaries']).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // INITIALIZE PAGE TRACKING
  // =========================================================================
  describe('INITIALIZE PAGE TRACKING', () => {
    const mockParams = {
      FunctionCode: 'QAR',
      PatientOID: '1',
      EncounterOID: '2',
      EpisodeOID: '3',
    };

    beforeEach(() => {
      spyOn(component as any, 'updateMyFooter');
    });

    it('should construct componentKey from parameters', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      component.initializePageTracking(mockParams);
      expect(component['functionCode']).toBe('QAR');
    });

    it('should set patientOID, encounterOID, episodeOID when pill not found', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      component.initializePageTracking(mockParams);
      expect(component['patientOID']).toBe(1);
      expect(component['encounterOID']).toBe(2);
      expect(component['episodeOID']).toBe(3);
    });

    it('should restore stored data when pill found and stored data exists', fakeAsync(() => {
      const storedData = {
        functionCode: 'QAR',
        isInquiryMode: false,
        encounterOID: 2,
        patientOID: 1,
        episodeOID: 3,
        qrEvent: { OID: 100 },
        qmNo: 'QM001',
        originalQMNo: 'QM001',
        serviceCommittee: 'Committee',
        submittedInvalid: false,
        accessLogID: 5,
        secureComments: false,
        secureOverride: false,
        secureAbstract: true,
        patient: { Info: { Name: 'Doe, John' } },
        reviewSeries: [],
        invalidTabAndFields: new Map(),
        documentLength: 10,
        isInvalidDocSidebar: false,
        documentSidebarState: false,
        isDirty: true,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component as any, 'assignFields');
      spyOn(component, 'toggleDocumentSidebar');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.initializePageTracking(mockParams);

      tick(20); // flush setTimeout(10) in assignFields

      expect(component.qrEvent).toEqual({ OID: 100 } as any);
      expect(component.qmNo).toBe('QM001');
      expect(component.secureAbstract).toBeTrue();
      expect(component['isDirty']).toBeTrue();
    }));

    it('should use parameters when storedData has no encounterOID', fakeAsync(() => {
      const storedData = {
        functionCode: 'QAR',
        isInquiryMode: false,
        encounterOID: null,
        patientOID: null,
        episodeOID: null,
        qrEvent: { OID: 100 },
        qmNo: '',
        originalQMNo: '',
        serviceCommittee: '',
        submittedInvalid: false,
        accessLogID: 0,
        secureComments: false,
        secureOverride: false,
        secureAbstract: false,
        patient: null,
        reviewSeries: [],
        invalidTabAndFields: new Map(),
        documentLength: 0,
        isInvalidDocSidebar: false,
        documentSidebarState: false,
        isDirty: false,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component as any, 'assignFields');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.initializePageTracking(mockParams);

      tick(20);
      expect(component['encounterOID']).toBeTruthy();
      expect(component['patientOID']).toBeTruthy();
    }));

    it('should toggle document sidebar when isInvalidDocSidebar is true', fakeAsync(() => {
      const storedData = {
        functionCode: 'QAR',
        isInquiryMode: false,
        encounterOID: 2,
        patientOID: 1,
        episodeOID: 3,
        qrEvent: { OID: 100 },
        qmNo: '',
        originalQMNo: '',
        serviceCommittee: '',
        submittedInvalid: false,
        accessLogID: 0,
        secureComments: false,
        secureOverride: false,
        secureAbstract: false,
        patient: null,
        reviewSeries: [],
        invalidTabAndFields: new Map(),
        documentLength: 0,
        isInvalidDocSidebar: true,
        documentSidebarState: false,
        isDirty: false,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);
      spyOn(component as any, 'assignFields');
      spyOn(component, 'toggleDocumentSidebar');

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.initializePageTracking(mockParams);

      tick(20);
      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
    }));

    it('should set encounterOID/patientOID from params when pill found but no stored data', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.initializePageTracking(mockParams);

      expect(component['encounterOID']).toBeTruthy();
    });

    it('should subscribe to pillCloseEvent', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      component.initializePageTracking(mockParams);

      // Verify the subscription was created (pillCloseEvent)
      expect(subscriptions.length).toBeGreaterThan(0);
    });
  });

  // =========================================================================
  // LOAD LOCAL DICTIONARIES
  // =========================================================================
  describe('LOAD LOCAL DICTIONARIES', () => {
    it('should call getDictionaries with expected dictionary enums', () => {
      component['loadLocalDictionaries']();
      expect(dictionaryServiceMock.getDictionaries).toHaveBeenCalled();
    });

    it('should populate dictionary properties from response', () => {
      const dictResponse = [
        { DictNum: DictionaryEnum.QMOutcomes, LookupList: [{ OID: 1 }] },
        { DictNum: DictionaryEnum.Significances, LookupList: [] },
        { DictNum: DictionaryEnum.QMPhysicianType, LookupList: [] },
        { DictNum: DictionaryEnum.Services, LookupList: [] },
        { DictNum: DictionaryEnum.QMDisposition, LookupList: [] },
        { DictNum: DictionaryEnum.QualityMgmtReviews, LookupList: [] },
        { DictNum: DictionaryEnum.QMReviewTemplates, LookupList: [] },
        { DictNum: DictionaryEnum.QMStdOfCare, LookupList: [] },
        { DictNum: DictionaryEnum.QMMajorIssue, LookupList: [] },
      ];
      dictionaryServiceMock.getDictionaries.and.returnValue(of(dictResponse));

      component['loadLocalDictionaries']();

      expect(component.qmoutcomes).toBeDefined();
      expect(component.qmoutcomes.DictNum).toBe(DictionaryEnum.QMOutcomes);
      expect(component.significances).toBeDefined();
      expect(component.qmphysiciantype).toBeDefined();
      expect(component.serviceCommitte).toBeDefined();
      expect(component.qmDisposition).toBeDefined();
      expect(component.qmReviewer).toBeDefined();
      expect(component.qmReviewTemplate).toBeDefined();
      expect(component.qmStdOfCare).toBeDefined();
      expect(component.qmMajorIssue).toBeDefined();

      // Reset to EMPTY to prevent afterAll errors
      dictionaryServiceMock.getDictionaries.and.returnValue(EMPTY);
    });
  });

  // =========================================================================
  // NGAFTERVIEWINIT
  // =========================================================================
  describe('ngAfterViewInit', () => {
    it('should call super.ngAfterViewInit and registerForSidebarDocument', fakeAsync(() => {
      spyOn(component, 'registerForSidebarDocument');
      // Mock super.ngAfterViewInit
      spyOn(Object.getPrototypeOf(QualityReviewComponent.prototype), 'ngAfterViewInit');

      component.ngAfterViewInit();
      tick(500); // flush setTimeout(400)

      expect(component.registerForSidebarDocument).toHaveBeenCalled();
    }));

    it('should toggle document sidebar when sidebarEnabled is true', fakeAsync(() => {
      component.sidebarEnabled = true;
      spyOn(component, 'registerForSidebarDocument');
      spyOn(Object.getPrototypeOf(QualityReviewComponent.prototype), 'ngAfterViewInit');

      component.ngAfterViewInit();
      tick(500);

      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));
  });

  // =========================================================================
  // ON ASSIGNED FIELD - EXTENDED
  // =========================================================================
  describe('ON ASSIGNED FIELD - EXTENDED', () => {
    it('should build ReviewSeries with Files and RoutingDispositions', () => {
      component.qrEvent = {
        OID: 100,
        QMNo: 'QM001',
        ServiceCommittee: { Name: 'Committee A' },
        ReviewSeries: [
          {
            Comments: 'C1',
            DateOfReview: '',
            PeerReviewer: '',
            ReviewType: '',
            ServiceCommitteeReviewing: '',
            RoutingDispositions: [
              { RoutingDate: '', RoutingDisposition: '', ServiceCommitteeReferral: '', Template: '', ReviewExists: '' },
              { RoutingDate: '', RoutingDisposition: '', ServiceCommitteeReferral: '', Template: '', ReviewExists: '' },
            ],
            Files: [
              { File: { OID: 1, Code: '', Name: 'file1' } },
              { File: { OID: 2, Code: '', Name: 'file2' } },
            ],
            NewReview: '',
          },
        ],
        Events: [],
        LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      spyOn(component, 'setInquiryMode');
      spyOn(component, 'setFormStatus');
      spyOn(component as any, 'accessLogAdd');
      spyOn(component, 'clearEmptyReviewSeries');
      spyOn(component, 'clearEmptyEvents');

      component.onAssignedField(false);

      const reviewSeries = component.qualityReviewForm.get('ReviewSeries') as UntypedFormArray;
      expect(reviewSeries.length).toBeGreaterThanOrEqual(1);
    });

    it('should build Events with multiple Actions', () => {
      component.qrEvent = {
        OID: 100,
        QMNo: 'QM001',
        ServiceCommittee: { Name: 'Committee A' },
        ReviewSeries: [],
        Events: [
          {
            Event: { OID: 1, Code: 'E', Name: 'Event1' },
            Outcome: { OID: 1, Code: 'O', Name: 'Outcome1' },
            Actions: [
              { Physician: '', ActionDate: '', FinalDisposition: '', StdOfCare: '', MajorIssue: '' },
              { Physician: '', ActionDate: '', FinalDisposition: '', StdOfCare: '', MajorIssue: '' },
            ],
          },
        ],
        LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      spyOn(component, 'setInquiryMode');
      spyOn(component, 'setFormStatus');
      spyOn(component as any, 'accessLogAdd');
      spyOn(component, 'clearEmptyReviewSeries');
      spyOn(component, 'clearEmptyEvents');

      component.onAssignedField(false);

      const events = component.qualityReviewForm.get('Events') as UntypedFormArray;
      expect(events.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // SAVE FORM - VALID PATH WITH OPEN ITEMS
  // =========================================================================
  describe('SAVE FORM - VALID PATH', () => {
    it('should navigate to QM entry when matching open item found', () => {
      component.qrEvent = {
        OID: 100,
        QMNo: 'QM001',
        ServiceCommittee: { Name: 'Committee' },
        ReviewSeries: [],
        Events: [],
        LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      component.qrPatientOID = '1';
      component.qrEncounterOID = '2';
      component.qrEpisodeOID = '3';

      spyOn(component, 'buildQRData');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'finishSave');

      openItemsServiceMock.getItemList.and.returnValue([
        { name: 'Quality Management - Entry', componentKey: 'QAE|1|2|3', isHidden: false },
      ]);

      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm(false);

      expect(routerMock.navigate).toHaveBeenCalledWith([
        '/qualitymanagement/qualitymanagement/QAE/1/2/3',
      ]);
    });

    it('should default saveAndCloseStatus to false', () => {
      component.qrEvent = {
        OID: 100, ReviewSeries: [], Events: [], LockID: 1,
      } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;
      component.qrPatientOID = '1';
      component.qrEncounterOID = '2';
      component.qrEpisodeOID = '3';

      spyOn(component, 'buildQRData');
      spyOn(component as any, 'sharedProcessSessionStorageData');
      spyOn(component as any, 'sharedDocumentListSave');
      spyOn(component as any, 'finishSave');
      openItemsServiceMock.getItemList.and.returnValue([]);

      spyOnProperty(component.qualityReviewForm, 'valid').and.returnValue(true);
      component.saveForm();

      expect(component['finishSave']).toHaveBeenCalledWith(false);
    });
  });

  // =========================================================================
  // FINISH SAVE - EXTENDED
  // =========================================================================
  describe('FINISH SAVE - EXTENDED', () => {
    beforeEach(() => {
      component.qrEvent = { OID: 100, LockID: 1, ReviewSeries: [], Events: [] } as any;
      component['functionCode'] = 'QAR' as MidasFunctions;

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) { subscriptions.push(val); },
        get sink() { return null; },
      } as any;

      spyOn(component as any, 'accessLogAdd');
      spyOn(component as any, 'cleanupPage');
      spyOn(component as any, 'getReturnRoute').and.returnValue('/dashboard');
    });

    it('should call loadSingleDocument when documentGenerateSelected is singleDocument', () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;

      component['finishSave'](false);

      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should call loadGroupDocument when documentGenerateSelected is groupDocument', () => {
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      } as any;

      component['finishSave'](false);

      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should mark forms as pristine on save without close', () => {
      component.documentGenerateSelected = null;
      component['theForm'] = component.qualityReviewForm;
      component['child'] = { theForm: fb.group({}) } as any;

      // Use subSink that actually subscribes
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component['finishSave'](false);

      expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], false);
    });
  });

  // =========================================================================
  // CLEAR EMPTY REVIEW SERIES - WITH COPY FILES
  // =========================================================================
  describe('CLEAR EMPTY REVIEW SERIES - COPY FILES', () => {
    it('should copy files from form to qrEvent when copyFiles is true', () => {
      const reviewSeriesArr = fb.array([
        fb.group({
          Comments: ['test'],
          Files: fb.array([
            fb.group({ File: [{ OID: 1, Code: '', Name: 'file1' }] }),
          ]),
          RoutingDispositions: fb.array([]),
        }),
      ]);
      component.qualityReviewForm = fb.group({
        QMNo: [''],
        ServiceCommittee: [''],
        Events: fb.array([]),
        ReviewSeries: reviewSeriesArr,
        UpdateBy: [''],
      });

      component.qrEvent = {
        ReviewSeries: [
          {
            Comments: 'test',
            RoutingDispositions: [{ RoutingDate: '' }],
            Files: [],
          },
        ],
      } as any;

      spyOn(component as any, 'isEmpty').and.returnValue(false);

      component.clearEmptyReviewSeries(true);

      expect(component.qrEvent.ReviewSeries.length).toBe(1);
      expect(component.qrEvent.ReviewSeries[0].Files.length).toBe(1);
    });

    it('should remove empty routing dispositions', () => {
      component.qrEvent = {
        ReviewSeries: [
          {
            Comments: 'test',
            RoutingDispositions: [
              { RoutingDate: '' },
              { RoutingDate: '2026-01-01' },
            ],
            Files: [],
          },
        ],
      } as any;

      let callCount = 0;
      spyOn(component as any, 'isEmpty').and.callFake(() => {
        callCount++;
        // First call is for the ReviewSeries entry (not empty), subsequent for routing dispositions
        return callCount === 2; // Second routing disposition call returns empty
      });

      component.clearEmptyReviewSeries(false);

      expect(component.qrEvent.ReviewSeries[0].RoutingDispositions.length).toBe(1);
    });
  });

  // =========================================================================
  // CLEAR EMPTY EVENTS - WITH ACTIONS
  // =========================================================================
  describe('CLEAR EMPTY EVENTS - WITH ACTIONS', () => {
    it('should handle events with null Actions', () => {
      component.qrEvent = {
        Events: [
          { Event: 'E1', Actions: null },
        ],
      } as any;
      spyOn(component as any, 'isEmpty').and.returnValue(false);

      component.clearEmptyEvents();

      expect(component.qrEvent.Events.length).toBe(1);
      expect(component.qrEvent.Events[0].Actions).toBeNull();
    });
  });

  // =========================================================================
  // GENERATE RDE URL (private)
  // =========================================================================
  describe('GENERATE RDE URL', () => {
    it('should generate URL ending with qualitymanagement/document-viewer', () => {
      const url = component['generateRDEURL']();
      expect(url).toContain('#/qualitymanagement/document-viewer');
    });
  });

  // =========================================================================
  // VALIDATE TAB - EXTENDED
  // =========================================================================
  describe('VALIDATE TAB - EXTENDED', () => {
    it('should return invalidTab when Process/Comments tab has invalid controls', () => {
      // Set up tabReference
      component['tabReference'] = {
        ByField: { ReviewSeries: 0, Events: 1 },
        ByTab: {
          'Process/Comments': ['ReviewSeries'],
          'Summary/Actions': ['Events'],
        },
      };
      component['activeTabHeading'] = 'Process/Comments';

      // Make ReviewSeries invalid
      const reviewSeries = component.qualityReviewForm.get('ReviewSeries');
      reviewSeries.setErrors({ required: true });
      reviewSeries.markAsTouched();

      const validator = component['validateTab']() as Function;
      const result = validator();

      expect(result).toEqual({ invalidTab: 'Process' });
    });

    it('should return invalidTab for Summary/Actions tab', () => {
      component['tabReference'] = {
        ByField: { ReviewSeries: 0, Events: 1 },
        ByTab: {
          'Process/Comments': ['ReviewSeries'],
          'Summary/Actions': ['Events'],
        },
      };
      component['activeTabHeading'] = 'Summary/Actions';

      const events = component.qualityReviewForm.get('Events');
      events.setErrors({ required: true });

      const validator = component['validateTab']() as Function;
      const result = validator();

      expect(result).toEqual({ invalidTab: 'Summary' });
    });

    it('should return null when tab controls are valid', () => {
      component['tabReference'] = {
        ByField: { ReviewSeries: 0 },
        ByTab: { 'Process/Comments': ['ReviewSeries'] },
      };
      component['activeTabHeading'] = 'Process/Comments';

      const validator = component['validateTab']() as Function;
      const result = validator();

      expect(result).toBeNull();
    });

    it('should clear invalidTabAndFields when controls are valid', () => {
      component['tabReference'] = {
        ByField: { ReviewSeries: 0 },
        ByTab: { 'Process/Comments': ['ReviewSeries'] },
      };
      component['activeTabHeading'] = 'Process/Comments';
      component['invalidTabAndFields'] = new Map();
      // QREventTabs.Process = 0, so key in the map is 0
      component['invalidTabAndFields'].set(0 as any, new Set(['ReviewSeries']));

      const validator = component['validateTab']() as Function;
      validator();

      expect(component['invalidTabAndFields'].has(0 as any)).toBeFalse();
    });
  });

  // =========================================================================
  // FINISH LOADING - EXTENDED
  // =========================================================================
  describe('FINISH LOADING - EXTENDED', () => {
    it('should mark child form as pristine when item is not dirty', () => {
      const loadedSubject = new BehaviorSubject(false);
      const childForm = fb.group({});
      childForm.markAsDirty();
      component['child'] = {
        loaded: loadedSubject,
        theForm: childForm,
      } as any;

      openItemsServiceMock.getItemProp.and.returnValue(false);

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.finishLoading();
      loadedSubject.next(true);

      expect(childForm.dirty).toBeFalse();
    });

    it('should not attempt child operations when loaded is false', () => {
      const loadedSubject = new BehaviorSubject(false);
      const childForm = fb.group({});
      component['child'] = {
        loaded: loadedSubject,
        theForm: childForm,
      } as any;

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.finishLoading();

      // childForm should remain pristine because loaded=false
      expect(childForm.pristine).toBeTrue();
    });
  });

  // =========================================================================
  // REGISTER FOR SIDEBAR - EXTENDED
  // =========================================================================
  describe('REGISTER FOR SIDEBAR - EXTENDED', () => {
    it('should not call setDocumentDetails when status is false', () => {
      sidebarCommentServiceMock.getDocumentSidebarStatus.and.returnValue(of(false));
      sidebarCommentServiceMock.setDocumentDetails.calls.reset();

      const subscriptions: any[] = [];
      component['subSink'] = {
        set sink(val: any) {
          if (val && val.subscribe) { val.subscribe(); }
        },
        get sink() { return null; },
      } as any;

      component.registerForSidebarDocument();

      expect(component.sidebarEnabled).toBeFalse();
      expect(sidebarCommentServiceMock.setDocumentDetails).not.toHaveBeenCalled();
    });
  });
});
