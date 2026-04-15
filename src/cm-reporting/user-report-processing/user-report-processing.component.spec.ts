/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserReportProcessComponent } from './user-report-processing.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions } from 'projects/cm-midas-api';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { ReportService } from 'src/cm-services/reporting/report.service';
import { ParameterProcessorService } from 'src/cm-services/reporting/parameter-processor.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { NgxSpinnerService } from 'ngx-spinner';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

// ── Shared subjects ──────────────────────────────────────────────────────────
const pillCloseSubject = new Subject<any>();
const onHideSubject = new Subject<any>();

// ── Mock definitions ──────────────────────────────────────────────────────────
const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
  loggedIn: false,
  loggingOut: false,
};

const mockPatientService = {
  clearPatient: jasmine.createSpy('clearPatient'),
};

const mockOpenItemsService = {
  getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(null),
  pillCloseEvent: pillCloseSubject.asObservable(),
  setItemRoute: jasmine.createSpy('setItemRoute'),
  updateItem: jasmine.createSpy('updateItem'),
};

const mockModalService = {
  show: jasmine.createSpy('show').and.returnValue({ content: {} }),
  onHide: onHideSubject,
};

const mockToastrService = {
  success: jasmine.createSpy('success'),
  error: jasmine.createSpy('error'),
};

const mockHelpService = {
  loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
};

const mockLockingService = {
  removeLock: jasmine.createSpy('removeLock'),
  lockCheck: jasmine.createSpy('lockCheck').and.returnValue(of({ Result: 'Not Locked' })),
};

const mockParameterProcessor = {
  hasVisibleParameters: jasmine.createSpy('hasVisibleParameters').and.returnValue(false),
  processParameters: jasmine.createSpy('processParameters').and.returnValue([]),
};

const mockReportService = {
  getReportList: jasmine.createSpy('getReportList').and.returnValue(of({ Reports: [] })),
  getReportDefinition: jasmine.createSpy('getReportDefinition').and.returnValue(
    of({ ReportStyle: 0, Parameters: [] })
  ),
};

const mockSpinner = {
  show: jasmine.createSpy('show'),
  hide: jasmine.createSpy('hide'),
};

// ─────────────────────────────────────────────────────────────────────────────

describe('UserReportProcessComponent', () => {
  let component: UserReportProcessComponent;
  let fixture: ComponentFixture<UserReportProcessComponent>;
  let routerNavigateSpy: jasmine.Spy;

  // ── Additional mocks for ModuleComponent base-class dependencies ────────────
  const mockCoreService = {
    listOfDocument: { set: jasmine.createSpy('listOfDocument.set') },
    countOfDocument: Object.assign(
      jasmine.createSpy('countOfDocument').and.returnValue(false),
      { set: jasmine.createSpy('countOfDocument.set') }
    ),
    documentCMDocListSet: jasmine.createSpy('documentCMDocListSet').and.returnValue(of(null)),
    extendedScreenAppVarsGet: jasmine.createSpy('extendedScreenAppVarsGet').and.returnValue(of({ AppVars: [] })),
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    getFunctionDefn: jasmine.createSpy('getFunctionDefn').and.returnValue(of({})),
  };

  const mockAccessLogService = {
    setAccessLogAction: jasmine.createSpy('setAccessLogAction').and.returnValue({}),
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(null)),
  };

  const mockFieldRulesService = {
    setUserFieldLoaded: jasmine.createSpy('setUserFieldLoaded'),
    userFieldLoaded$: new BehaviorSubject(false).asObservable(),
    showRules$: new BehaviorSubject(false).asObservable(),
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setShowRules: jasmine.createSpy('setShowRules'),
  };

  const mockLoaderService = {
    isLoading: new BehaviorSubject(false).asObservable(),
  };

  const mockRulesService = {
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of(null)),
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
    setclickedcancelformStatus: jasmine.createSpy('setclickedcancelformStatus'),
  };

  const mockToastService = {
    ErrorToast: jasmine.createSpy('ErrorToast'),
    genericToast: jasmine.createSpy('genericToast'),
    successToast: jasmine.createSpy('successToast'),
  };

  const mockDocumentService = {
    documentCount: jasmine.createSpy('documentCount').and.returnValue(of(0)),
  };

  const mockSidebarCommentsService = {
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(of(false)),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    setDocumentDetails: jasmine.createSpy('setDocumentDetails'),
  };

  // Extend mockOpenItemsService with methods required by ModuleComponent lifecycle hooks
  Object.assign(mockOpenItemsService, {
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(null),
    setItemDescription: jasmine.createSpy('setItemDescription'),
    setItemName: jasmine.createSpy('setItemName'),
    setItemDescriptionMod: jasmine.createSpy('setItemDescriptionMod'),
    setItemDescriptionType: jasmine.createSpy('setItemDescriptionType'),
    selectItem: jasmine.createSpy('selectItem'),
    removeItem: jasmine.createSpy('removeItem'),
    getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
    setItemKey: jasmine.createSpy('setItemKey'),
    getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(-1),
    getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(-1),
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
    accessArray: [],
    markTraversal: jasmine.createSpy('markTraversal'),
  });

  beforeEach(async () => {
    // Reset spies between tests
    mockAuthService.getUser.and.returnValue({ SessionID: '123', name: 'Test User' });
    mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
    mockReportService.getReportDefinition.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
    mockParameterProcessor.hasVisibleParameters.and.returnValue(false);
    mockParameterProcessor.processParameters.and.returnValue([]);
    mockOpenItemsService.getOrInitializePill.and.returnValue(null);
    mockOpenItemsService.setItemRoute.calls.reset();
    mockOpenItemsService.updateItem.calls.reset();
    mockModalService.show.and.returnValue({ content: {} });
    mockModalService.show.calls.reset();
    mockHelpService.loadHelpDocument.calls.reset();
    mockSpinner.show.calls.reset();
    mockSpinner.hide.calls.reset();
    mockToastService.ErrorToast.calls.reset();
    mockToastService.genericToast.calls.reset();

    routerNavigateSpy = jasmine.createSpy('navigate');

    await TestBed.configureTestingModule({
      imports: [UserReportProcessComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: BsModalRef, useValue: {} },
        {
          provide: Router,
          useValue: {
            events: new Subject().asObservable(),
            navigate: routerNavigateSpy,
            url: '/user-reports',
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue('URPT') } },
          },
        },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: {} },
        { provide: LockingService, useValue: mockLockingService },
        { provide: ReportService, useValue: mockReportService },
        { provide: ParameterProcessorService, useValue: mockParameterProcessor },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
      ],
      teardown: { destroyAfterEach: true },
      schemas: [NO_ERRORS_SCHEMA],
    })
    // CmCoreModule (imported by the standalone component) provides its own BsModalService
    // at the component environment-injector level, which wins over the TestBed root mock.
    // Override at the component level so the mock always wins.
    .overrideComponent(UserReportProcessComponent, {
      add: { providers: [{ provide: BsModalService, useValue: mockModalService }] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserReportProcessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    spyOn(component, 'initializePageTracking');
  });

  // ── INITIAL STATE ───────────────────────────────────────────────────────────
  describe('Initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have outputList with 4 options', () => {
      expect(component.outputList.length).toBe(4);
    });

    it('should have delimiterOptions with 4 options', () => {
      expect(component.delimiterOptions.length).toBe(4);
    });

    it('should initialize showDelimiterOptions to false', () => {
      expect(component.showDelimiterOptions).toBeFalse();
    });

    it('should initialize showCustomDelimiter to false', () => {
      expect(component.showCustomDelimiter).toBeFalse();
    });

    it('should initialize showSelectionCriteria to false', () => {
      expect(component.showSelectionCriteria).toBeFalse();
    });

    it('should initialize selectionCriteriaFields as empty array', () => {
      expect(component.selectionCriteriaFields).toEqual([]);
    });
  });

  // ── ngOnInit ────────────────────────────────────────────────────────────────
  describe('ngOnInit', () => {
    it('should call getUser and set midasUser', () => {
      component.ngOnInit();
      expect(mockAuthService.getUser).toHaveBeenCalled();
      expect(component['midasUser']).toEqual(jasmine.objectContaining({ SessionID: '123' }));
    });

    it('should call initializePageTracking when SessionID is truthy', () => {
      component.ngOnInit();
      expect(component.initializePageTracking).toHaveBeenCalled();
    });

    it('should NOT call initializePageTracking when SessionID is falsy', () => {
      mockAuthService.getUser.and.returnValue({ SessionID: null });
      (component.initializePageTracking as jasmine.Spy).calls.reset();
      component.ngOnInit();
      expect(component.initializePageTracking).not.toHaveBeenCalled();
    });

    it('should call clearPatient on init', () => {
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should create userReportForm on init', () => {
      component.ngOnInit();
      expect(component.userReportForm).toBeTruthy();
    });

    it('should build reportList when Reports array is present', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ Code: 'RPT001', OID: 1, Name: 'Report One' }] })
      );
      component.ngOnInit();
      expect(component.reportList.length).toBe(1);
      expect(component.reportList[0]).toEqual({ key: 'RPT001', text: 'Report One' });
    });

    it('should use OID as key when Code is absent', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ Code: null, OID: 42, Name: 'OID Report' }] })
      );
      component.ngOnInit();
      expect(component.reportList[0].key).toBe('42');
    });

    it('should use empty string as key when both Code and OID are absent', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ Code: null, OID: null, Name: 'No Key' }] })
      );
      component.ngOnInit();
      expect(component.reportList[0].key).toBe('');
    });

    it('should use "Unknown Report" as text when Name is absent', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ Code: 'X', OID: 1, Name: null }] })
      );
      component.ngOnInit();
      expect(component.reportList[0].text).toBe('Unknown Report');
    });

    it('should NOT set reportList when Reports is null', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: null }));
      component.reportList = [];
      component.ngOnInit();
      expect(component.reportList.length).toBe(0);
    });

    it('should call ErrorToast when getReportList fails', () => {
      mockReportService.getReportList.and.returnValue(throwError(() => new Error('Network error')));
      mockToastService.ErrorToast.calls.reset();
      component.ngOnInit();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Failed to load available reports');
    });
  });

  // ── report valueChanges (switchMap) ─────────────────────────────────────────
  describe('report valueChanges subscription', () => {
    it('should call getReportDefinition when a report key is selected', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(mockReportService.getReportDefinition).toHaveBeenCalledWith('RPT001');
    });

    it('should call spinner.show when a report key is selected', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(mockSpinner.show).toHaveBeenCalled();
    });

    it('should call spinner.hide after report definition is received', () => {
      mockReportService.getReportDefinition.and.returnValue(
        of({ ReportStyle: 0, Parameters: [] } as any)
      );
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should set currentReportDefinition when reportDef is returned', () => {
      const mockDef = { ReportStyle: 0, Parameters: [] } as any;
      mockReportService.getReportDefinition.and.returnValue(of(mockDef));
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(component['currentReportDefinition']).toBe(mockDef);
    });

    it('should set reportType to "ReportTrack Document" when reportDef is present', () => {
      mockReportService.getReportDefinition.and.returnValue(
        of({ ReportStyle: 0, Parameters: [] } as any)
      );
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(component.userReportForm.get('ReportCreteria.reportType').value).toBe('ReportTrack Document');
    });

    it('should call clearSelectionCriteria when reportKey is set to null', () => {
      component.showSelectionCriteria = true;
      component.userReportForm.get('ReportCreteria.report').setValue(null);
      expect(component.showSelectionCriteria).toBeFalse();
    });

    it('should call ErrorToast and spinner.hide when getReportDefinition fails', () => {
      mockReportService.getReportDefinition.and.returnValue(throwError(() => new Error('err')));
      mockToastService.ErrorToast.calls.reset();
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Failed to load report definition');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });
  });

  // ── output valueChanges ──────────────────────────────────────────────────────
  describe('output valueChanges subscription', () => {
    it('should set showDelimiterOptions to true when output is "text"', () => {
      component.userReportForm.get('ReportCreteria.output').setValue('text');
      expect(component.showDelimiterOptions).toBeTrue();
    });

    it('should set showDelimiterOptions to false when output is not "text"', () => {
      component.showDelimiterOptions = true;
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      expect(component.showDelimiterOptions).toBeFalse();
    });

    it('should add required validator to delimiter when output is "text"', () => {
      component.userReportForm.get('ReportCreteria.output').setValue('text');
      const ctrl = component.userReportForm.get('ReportCreteria.delimiter');
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear delimiter validators, value and showCustomDelimiter when output is not "text"', () => {
      component.userReportForm.get('ReportCreteria.output').setValue('text');
      component.userReportForm.get('ReportCreteria.delimiter').setValue('comma');
      component.showCustomDelimiter = true;
      component.userReportForm.get('ReportCreteria.output').setValue('pdf');
      expect(component.userReportForm.get('ReportCreteria.delimiter').value).toBe('');
      expect(component.showCustomDelimiter).toBeFalse();
    });
  });

  // ── delimiter valueChanges ───────────────────────────────────────────────────
  describe('delimiter valueChanges subscription', () => {
    it('should set showCustomDelimiter to true when delimiter is "other"', () => {
      component.userReportForm.get('ReportCreteria.delimiter').setValue('other');
      expect(component.showCustomDelimiter).toBeTrue();
    });

    it('should set showCustomDelimiter to false when delimiter is not "other"', () => {
      component.showCustomDelimiter = true;
      component.userReportForm.get('ReportCreteria.delimiter').setValue('comma');
      expect(component.showCustomDelimiter).toBeFalse();
    });

    it('should add required validator to customDelimiter when delimiter is "other"', () => {
      component.userReportForm.get('ReportCreteria.delimiter').setValue('other');
      const ctrl = component.userReportForm.get('ReportCreteria.customDelimiter');
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear customDelimiter validators and value when delimiter is not "other"', () => {
      component.userReportForm.get('ReportCreteria.delimiter').setValue('other');
      component.userReportForm.get('ReportCreteria.customDelimiter').setValue(';');
      component.userReportForm.get('ReportCreteria.delimiter').setValue('tab');
      expect(component.userReportForm.get('ReportCreteria.customDelimiter').value).toBe('');
    });
  });

  // ── getDefaultForm ───────────────────────────────────────────────────────────
  describe('getDefaultForm', () => {
    it('should create form with all required controls inside ReportCreteria', () => {
      const form = component.getDefaultForm();
      expect(form.get('ReportCreteria')).toBeTruthy();
      expect(form.get('ReportCreteria.report')).toBeTruthy();
      expect(form.get('ReportCreteria.reportType')).toBeTruthy();
      expect(form.get('ReportCreteria.output')).toBeTruthy();
      expect(form.get('ReportCreteria.delimiter')).toBeTruthy();
      expect(form.get('ReportCreteria.customDelimiter')).toBeTruthy();
      expect(form.get('ReportCreteria.recordSelection')).toBeTruthy();
    });

    it('should mark report, reportType, and output as required', () => {
      const form = component.getDefaultForm();
      form.get('ReportCreteria.report').setValue('');
      form.get('ReportCreteria.reportType').setValue('');
      form.get('ReportCreteria.output').setValue('');
      expect(form.get('ReportCreteria.report').hasError('required')).toBeTrue();
      expect(form.get('ReportCreteria.reportType').hasError('required')).toBeTrue();
      expect(form.get('ReportCreteria.output').hasError('required')).toBeTrue();
    });

    it('should default recordSelection to false', () => {
      const form = component.getDefaultForm();
      expect(form.get('ReportCreteria.recordSelection').value).toBeFalse();
    });
  });

  // ── initializePageTracking ───────────────────────────────────────────────────
  describe('initializePageTracking', () => {
    beforeEach(() => {
      (component.initializePageTracking as jasmine.Spy).and.callThrough();
    });

    it('should call setItemRoute when getOrInitializePill returns truthy', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue({ key: 'stored' } as any);
      spyOn(component, 'updateMyFooter');
      mockOpenItemsService.setItemRoute.calls.reset();
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      expect(mockOpenItemsService.setItemRoute).toHaveBeenCalled();
    });

    it('should NOT call setItemRoute when getOrInitializePill returns null', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      mockOpenItemsService.setItemRoute.calls.reset();
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      expect(mockOpenItemsService.setItemRoute).not.toHaveBeenCalled();
    });

    it('should call closeForm when pillCloseEvent fires with matching footerItemIndex', () => {
      component['footerItemIndex'] = 7;
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'closeForm');
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      pillCloseSubject.next({ id: 7 });
      expect(component.closeForm).toHaveBeenCalled();
    });

    it('should NOT call closeForm when pillCloseEvent fires with different id', () => {
      component['footerItemIndex'] = 7;
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'closeForm');
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      pillCloseSubject.next({ id: 9999 });
      expect(component.closeForm).not.toHaveBeenCalled();
    });

    it('should call updateMyFooter with description "User reports"', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      expect(component.updateMyFooter).toHaveBeenCalledWith({ description: 'User reports' });
    });
  });

  // ── closeForm ────────────────────────────────────────────────────────────────
  describe('closeForm', () => {
    it('should call purgeSelf and navigate to return route', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      component.closeForm();
      expect(component.purgeSelf).toHaveBeenCalled();
      expect(routerNavigateSpy).toHaveBeenCalledWith(['/home']);
    });
  });

  // ── getDataToStore ───────────────────────────────────────────────────────────
  describe('getDataToStore', () => {
    it('should return object containing functionCode', () => {
      component['functionCode'] = 'URPT' as MidasFunctions;
      const result = component['getDataToStore']();
      expect(result).toEqual(jasmine.objectContaining({ functionCode: 'URPT' as MidasFunctions }));
    });

    it('should include encounterOID and patientOID in result', () => {
      component['encounterOID'] = 55;
      component['patientOID'] = 77;
      const result = component['getDataToStore']();
      expect(result.encounterOID).toBe(55);
      expect(result.patientOID).toBe(77);
    });
  });

  // ── getTabReferences ─────────────────────────────────────────────────────────
  describe('getTabReferences', () => {
    it('should return { ByField: null }', () => {
      expect(component['getTabReferences']()).toEqual({ ByField: null });
    });
  });

  // ── cleanUpForm ──────────────────────────────────────────────────────────────
  describe('cleanUpForm', () => {
    it('should not throw when called', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  // ── onOutputChange ───────────────────────────────────────────────────────────
  describe('onOutputChange', () => {
    it('should set the output form control value', () => {
      component.onOutputChange('excel', 'output');
      expect(component.userReportForm.get('ReportCreteria.output').value).toBe('excel');
    });

    it('should set the report form control value', () => {
      component.onOutputChange('RPT002', 'report');
      expect(component.userReportForm.get('ReportCreteria.report').value).toBe('RPT002');
    });
  });

  // ── onDelimiterChange ────────────────────────────────────────────────────────
  describe('onDelimiterChange', () => {
    it('should update delimiter control with event.detail value', () => {
      component.onDelimiterChange({ detail: 'comma' } as any);
      expect(component.userReportForm.get('ReportCreteria.delimiter').value).toBe('comma');
    });

    it('should update delimiter to "other"', () => {
      component.onDelimiterChange({ detail: 'other' } as any);
      expect(component.userReportForm.get('ReportCreteria.delimiter').value).toBe('other');
    });
  });

  // ── openDocumentDetail ───────────────────────────────────────────────────────
  describe('openDocumentDetail', () => {
    it('should call ErrorToast and return early when currentReportDefinition is null', () => {
      mockToastService.ErrorToast.calls.reset();
      component['currentReportDefinition'] = null;
      component.openDocumentDetail();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('No report selected');
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open DocumentDetailsComponent modal when report is selected', () => {
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component.openDocumentDetail();
      expect(mockModalService.show).toHaveBeenCalledWith(
        DocumentDetailsComponent,
        jasmine.anything()
      );
    });

    it('should subscribe to onHide and unsubscribe after it fires', () => {
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component.openDocumentDetail();
      // Should not throw when the modal hides
      expect(() => onHideSubject.next(null)).not.toThrow();
    });
  });

  // ── getReportTypeName (all switch cases) ─────────────────────────────────────
  describe('getReportTypeName (private)', () => {
    it('should return "Tabular" for ReportType 0', () => {
      expect(component['getReportTypeName'](0)).toBe('Tabular');
    });

    it('should return "Work Sheet" for ReportType 1', () => {
      expect(component['getReportTypeName'](1)).toBe('Work Sheet');
    });

    it('should return "Word Document" for ReportType 2', () => {
      expect(component['getReportTypeName'](2)).toBe('Word Document');
    });

    it('should return "Word Envelope" for ReportType 3', () => {
      expect(component['getReportTypeName'](3)).toBe('Word Envelope');
    });

    it('should return "Word Labels" for ReportType 4', () => {
      expect(component['getReportTypeName'](4)).toBe('Word Labels');
    });

    it('should return "Word Listing" for ReportType 5', () => {
      expect(component['getReportTypeName'](5)).toBe('Word Listing');
    });

    it('should return "ReportTrack Document" for unknown type (default)', () => {
      expect(component['getReportTypeName'](99)).toBe('ReportTrack Document');
    });
  });

  // ── loadHelpDocument ─────────────────────────────────────────────────────────
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with "User_Reports"', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('User_Reports');
    });
  });

  // ── saveForm ─────────────────────────────────────────────────────────────────
  describe('saveForm', () => {
    it('should resolve without throwing', async () => {
      await expectAsync(component.saveForm()).toBeResolved();
    });
  });

  // ── compileReport ────────────────────────────────────────────────────────────
  describe('compileReport', () => {
    it('should call ErrorToast and markAllAsTouched when form is invalid', () => {
      mockToastService.ErrorToast.calls.reset();
      spyOn(component.userReportForm, 'markAllAsTouched');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Please fill all required fields'
      );
      expect(component.userReportForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should not log when form is invalid (early return)', () => {
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).not.toHaveBeenCalled();
    });

    it('should include delimiter:null when showDelimiterOptions is false', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.showDelimiterOptions = false;
      component.showCustomDelimiter = false;
      component.showSelectionCriteria = false;
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ delimiter: null })
      );
    });

    it('should include delimiter value when showDelimiterOptions is true', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.userReportForm.get('ReportCreteria.delimiter').setValue('comma');
      component.showDelimiterOptions = true;
      component.showCustomDelimiter = false;
      component.showSelectionCriteria = false;
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ delimiter: 'comma' })
      );
    });

    it('should include customDelimiter value when showCustomDelimiter is true', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.userReportForm.get('ReportCreteria.customDelimiter').setValue(';');
      component.showDelimiterOptions = false;
      component.showCustomDelimiter = true;
      component.showSelectionCriteria = false;
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ customDelimiter: ';' })
      );
    });

    it('should include customDelimiter:null when showCustomDelimiter is false', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.showDelimiterOptions = false;
      component.showCustomDelimiter = false;
      component.showSelectionCriteria = false;
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ customDelimiter: null })
      );
    });

    it('should include selectionCriteria when showSelectionCriteria is true', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.showDelimiterOptions = false;
      component.showCustomDelimiter = false;
      component.showSelectionCriteria = true;
      component.selectionCriteriaModel = { param1: 'value1' };
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ selectionCriteria: { param1: 'value1' } })
      );
    });

    it('should include selectionCriteria:null when showSelectionCriteria is false', () => {
      component.userReportForm.get('ReportCreteria.report').setValue('RPT001');
      component.userReportForm.get('ReportCreteria.reportType').setValue('Tabular');
      component.userReportForm.get('ReportCreteria.output').setValue('tab');
      component.showDelimiterOptions = false;
      component.showCustomDelimiter = false;
      component.showSelectionCriteria = false;
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ selectionCriteria: null })
      );
    });
  });

  // ── loadSelectionCriteria (private) ──────────────────────────────────────────
  describe('loadSelectionCriteria (private)', () => {
    it('should set showSelectionCriteria to true when hasVisibleParameters returns true', () => {
      mockParameterProcessor.hasVisibleParameters.and.returnValue(true);
      mockParameterProcessor.processParameters.and.returnValue([]);
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect(component.showSelectionCriteria).toBeTrue();
    });

    it('should call processParameters when hasVisibleParameters is true', () => {
      mockParameterProcessor.hasVisibleParameters.and.returnValue(true);
      mockParameterProcessor.processParameters.and.returnValue([{ key: 'field1' }]);
      component['loadSelectionCriteria']({ Parameters: [] } as any);
      expect(mockParameterProcessor.processParameters).toHaveBeenCalled();
    });

    it('should reset selectionCriteriaModel to {} when hasVisibleParameters is true', () => {
      mockParameterProcessor.hasVisibleParameters.and.returnValue(true);
      mockParameterProcessor.processParameters.and.returnValue([]);
      component.selectionCriteriaModel = { old: 'data' };
      component['loadSelectionCriteria']({ Parameters: [] } as any);
      expect(component.selectionCriteriaModel).toEqual({});
    });

    it('should set showSelectionCriteria to false when hasVisibleParameters is false', () => {
      mockParameterProcessor.hasVisibleParameters.and.returnValue(false);
      component.showSelectionCriteria = true;
      component['loadSelectionCriteria']({ Parameters: [] } as any);
      expect(component.showSelectionCriteria).toBeFalse();
    });

    it('should handle null Parameters without throwing (uses [] fallback)', () => {
      mockParameterProcessor.hasVisibleParameters.and.returnValue(false);
      expect(() =>
        component['loadSelectionCriteria']({ Parameters: null } as any)
      ).not.toThrow();
    });
  });

  // ── clearSelectionCriteria (private) ─────────────────────────────────────────
  describe('clearSelectionCriteria (private)', () => {
    it('should reset showSelectionCriteria, fields, and model', () => {
      component.showSelectionCriteria = true;
      component.selectionCriteriaFields = [{ key: 'f1' }] as any;
      component.selectionCriteriaModel = { f1: 'val' };
      component['clearSelectionCriteria']();
      expect(component.showSelectionCriteria).toBeFalse();
      expect(component.selectionCriteriaFields).toEqual([]);
      expect(component.selectionCriteriaModel).toEqual({});
    });
  });

  // ── addSelectionCriteriaControls (private) ───────────────────────────────────
  describe('addSelectionCriteriaControls (private)', () => {
    it('should add a required control when field.props.required is true', () => {
      component.selectionCriteriaFields = [
        { key: 'param1', props: { required: true } },
      ] as any;
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param1');
      expect(ctrl).toBeTruthy();
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should add a required control when field.templateOptions.required is true', () => {
      component.selectionCriteriaFields = [
        { key: 'param2', props: {}, templateOptions: { required: true } },
      ] as any;
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param2');
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should add a non-required control when field is not required', () => {
      component.selectionCriteriaFields = [
        { key: 'param3', props: { required: false } },
      ] as any;
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param3');
      expect(ctrl).toBeTruthy();
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should skip fields without a key', () => {
      const criteriaGroup = component.userReportForm.get('ReportCreteria') as any;
      const before = Object.keys(criteriaGroup.controls).length;
      component.selectionCriteriaFields = [{ key: null, props: {} }] as any;
      component['addSelectionCriteriaControls']();
      expect(Object.keys(criteriaGroup.controls).length).toBe(before);
    });
  });

  // ── removeSelectionCriteriaControls (private) ────────────────────────────────
  describe('removeSelectionCriteriaControls (private)', () => {
    it('should remove extra parameter controls added by addSelectionCriteriaControls', () => {
      component.selectionCriteriaFields = [
        { key: 'extraParam', props: { required: false } },
      ] as any;
      component['addSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.extraParam')).toBeTruthy();
      component['removeSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.extraParam')).toBeNull();
    });

    it('should preserve all six base controls after removal', () => {
      component['removeSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.report')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.reportType')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.output')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.delimiter')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.customDelimiter')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.recordSelection')).toBeTruthy();
    });
  });
});
