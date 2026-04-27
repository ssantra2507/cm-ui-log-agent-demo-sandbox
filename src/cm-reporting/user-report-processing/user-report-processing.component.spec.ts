/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserReportProcessComponent } from './user-report-processing.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { DocumentViewerService, MidasFunctions, ReporTrackService } from 'projects/cm-midas-api';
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
import { FormBuilder, FormControl } from '@angular/forms';

// ── Shared subjects ──────────────────────────────────────────────────────────
const pillCloseSubject = new Subject<any>();
const onHideSubject = new Subject<any>();
const patientLookupSubject = new BehaviorSubject<any>(null);

// ── Mock definitions ──────────────────────────────────────────────────────────
const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', name: 'Test User' }),
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
  loggedIn: false,
  loggingOut: false,
};

const mockPatientService = {
  clearPatient: jasmine.createSpy('clearPatient'),
  patientLookupDetails: patientLookupSubject,
};

const mockOpenItemsService = {
  getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(null),
  pillCloseEvent: pillCloseSubject.asObservable(),
  setItemRoute: jasmine.createSpy('setItemRoute'),
  updateItem: jasmine.createSpy('updateItem'),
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
};

const mockModalService = {
  show: jasmine.createSpy('show').and.returnValue({ content: {} }),
  onHide: onHideSubject,
  getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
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
  processParameters: jasmine.createSpy('processParameters').and.returnValue(of([])),
  isMultiTextParam: jasmine.createSpy('isMultiTextParam').and.returnValue(false),
};

const mockDocumentViewerService = {
  getDocument: jasmine.createSpy('getDocument').and.returnValue(of({ Functions: [] })),
};

const mockReportService = {
  getReportList: jasmine.createSpy('getReportList').and.returnValue(of({ Reports: [] })),
  getReportTypeDefinition: jasmine.createSpy('getReportTypeDefinition').and.returnValue(of({
    ReporTrackName: 'TestReport',
    ReportType: 'ReporTrack Document',
  })),
};

const mockReporTrackService = {
  reporTrackReportGetByName: jasmine.createSpy('reporTrackReportGetByName').and.returnValue(
    of({ ReportStyle: 0, Parameters: [] })
  ),
};

const mockSpinner = {
  show: jasmine.createSpy('show'),
  hide: jasmine.createSpy('hide'),
  getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ name: 'primary', show: false })),
};

const mockCoreService = {
  listOfDocument: Object.assign(jasmine.createSpy('listOfDocument').and.returnValue(false), { set: jasmine.createSpy('set') }),
  countOfDocument: Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(false), { set: jasmine.createSpy('set') }),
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

// ─────────────────────────────────────────────────────────────────────────────

describe('UserReportProcessComponent', () => {
  let component: UserReportProcessComponent;
  let fixture: ComponentFixture<UserReportProcessComponent>;
  let routerNavigateSpy: jasmine.Spy;

  beforeEach(async () => {
    mockAuthService.getUser.and.returnValue({ SessionID: '123', name: 'Test User' });
    mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
    mockReportService.getReportTypeDefinition.and.returnValue(of({
      ReporTrackName: 'TestReport',
      ReportType: 'ReporTrack Document',
    }));
    mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
    mockParameterProcessor.processParameters.and.returnValue(of([]));
    mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    mockDocumentViewerService.getDocument.and.returnValue(of({ Functions: [] }));
    mockOpenItemsService.getOrInitializePill.and.returnValue(null);
    patientLookupSubject.next(null);
    mockOpenItemsService.setItemRoute.calls.reset();
    mockOpenItemsService.updateItem.calls.reset();
    mockModalService.show.and.returnValue({ content: {} });
    mockModalService.show.calls.reset();
    mockHelpService.loadHelpDocument.calls.reset();
    mockSpinner.show.calls.reset();
    mockSpinner.hide.calls.reset();
    mockToastService.ErrorToast.calls.reset();

    routerNavigateSpy = jasmine.createSpy('navigate');

    await TestBed.configureTestingModule({
      imports: [UserReportProcessComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: BsModalRef, useValue: {} },
        { provide: Router, useValue: { events: new Subject().asObservable(), navigate: routerNavigateSpy, url: '/user-reports' } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue('URPT') } } } },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CMValidators, useValue: {} },
        { provide: LockingService, useValue: mockLockingService },
        { provide: ReportService, useValue: mockReportService },
        { provide: ReporTrackService, useValue: mockReporTrackService },
        { provide: ParameterProcessorService, useValue: mockParameterProcessor },
        { provide: DocumentViewerService, useValue: mockDocumentViewerService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
        FormBuilder,
      ],
      teardown: { destroyAfterEach: true },
      schemas: [NO_ERRORS_SCHEMA],
    })
    .overrideComponent(UserReportProcessComponent, {
      add: { providers: [{ provide: BsModalService, useValue: mockModalService }] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserReportProcessComponent);
    component = fixture.componentInstance;
    spyOn(component, 'initializePageTracking');
    fixture.detectChanges();
  });

  // ── INITIAL STATE ───────────────────────────────────────────────────────────
  describe('Initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should have outputList signal with 5 options', () => {
      expect(component.outputList().length).toBe(5);
    });

    it('should have delimiterOptions with 4 options', () => {
      expect(component.delimiterOptions.length).toBe(4);
    });

    it('should initialize showDelimiterOptions signal to false', () => {
      expect(component.showDelimiterOptions()).toBeFalse();
    });

    it('should initialize showCustomDelimiter signal to false', () => {
      expect(component.showCustomDelimiter()).toBeFalse();
    });

    it('should initialize showSelectionCriteria signal to false', () => {
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should initialize selectionCriteriaFields signal as empty array', () => {
      expect(component.selectionCriteriaFields()).toEqual([]);
    });

    it('should have userReportForm with ReportCreteria group', () => {
      expect(component.userReportForm.controls.ReportCreteria).toBeTruthy();
    });

    it('should have report, reportType, output as required controls', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('');
      controls.reportType.setValue('');
      controls.output.setValue('');
      expect(controls.report.hasError('required')).toBeTrue();
      expect(controls.reportType.hasError('required')).toBeTrue();
      expect(controls.output.hasError('required')).toBeTrue();
    });

    it('should default recordSelection to false', () => {
      expect(component.userReportForm.controls.ReportCreteria.controls.recordSelection.value).toBeFalse();
    });

    it('should initialize multiTextEntries as empty object', () => {
      expect(component.multiTextEntries).toEqual({});
    });

    it('should initialize selectedEpisodeDisplay signal as empty string', () => {
      expect(component.selectedEpisodeDisplay()).toBe('');
    });

    it('should initialize selectionCriteriaModel as empty object', () => {
      expect(component.selectionCriteriaModel).toEqual({});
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
      (component.initializePageTracking as jasmine.Spy).calls.reset();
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
      mockPatientService.clearPatient.calls.reset();
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should build reportList signal when Reports array is present', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ OID: 1, Name: 'Report One' }] })
      );
      component.ngOnInit();
      expect(component.reportList().length).toBe(1);
      expect(component.reportList()[0]).toEqual({ key: '1', text: 'Report One' });
    });

    it('should use "Unknown Report" as text when Name is absent', () => {
      mockReportService.getReportList.and.returnValue(
        of({ Reports: [{ OID: 1, Name: null }] })
      );
      component.ngOnInit();
      expect(component.reportList()[0].text).toBe('Unknown Report');
    });

    it('should NOT set reportList when Reports is null', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: null }));
      component.ngOnInit();
      expect(component.reportList().length).toBe(0);
    });

    it('should call ErrorToast when getReportList fails', () => {
      mockReportService.getReportList.and.returnValue(throwError(() => new Error('Network error')));
      component.ngOnInit();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Failed to load available reports');
    });
  });

  // ── report valueChanges (switchMap chain) ──────────────────────────────────
  describe('report valueChanges subscription', () => {
    it('should call getReportTypeDefinition when a report key is selected', () => {
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockReportService.getReportTypeDefinition).toHaveBeenCalledWith('RPT001');
    });

    it('should call spinner.show when a report key is selected', () => {
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockSpinner.show).toHaveBeenCalled();
    });

    it('should call spinner.hide after report definition is received', () => {
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should set reportType from typeInfo.ReportType', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: 'Test', ReportType: 'Tabular',
      }));
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('Tabular');
    });

    it('should call clearSelectionCriteria when reportKey is cleared', () => {
      component.showSelectionCriteria.set(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('');
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should clear reportType when reportKey is cleared', () => {
      component.userReportForm.controls.ReportCreteria.controls.reportType.setValue('Tabular');
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('');
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('');
    });

    it('should handle typeInfo without ReporTrackName (EMPTY path)', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: null, ReportType: 'Custom Type',
      }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('Custom Type');
    });

    it('should call ErrorToast and spinner.hide when the chain errors', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(throwError(() => new Error('err')));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Failed to load report definition');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should set currentReportTypeInfo to null on error', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(throwError(() => new Error('err')));
      component['currentReportTypeInfo'] = { ReportType: 'X' } as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component['currentReportTypeInfo']).toBeNull();
    });

    it('should set currentReportDefinition when definition is returned', () => {
      const mockDef = { ReportStyle: 1, Parameters: [] } as any;
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of(mockDef));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component['currentReportDefinition']).toBe(mockDef);
    });

    it('should call clearSelectionCriteria when definition is falsy', () => {
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of(null));
      component.showSelectionCriteria.set(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showSelectionCriteria()).toBeFalse();
    });
  });

  // ── output valueChanges ──────────────────────────────────────────────────────
  describe('output valueChanges subscription', () => {
    it('should set showDelimiterOptions to true when output is "text"', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('text');
      expect(component.showDelimiterOptions()).toBeTrue();
    });

    it('should set showDelimiterOptions to false when output is not "text"', () => {
      component.showDelimiterOptions.set(true);
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('pdf');
      expect(component.showDelimiterOptions()).toBeFalse();
    });

    it('should add required validator to delimiter when output is "text"', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('text');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.delimiter;
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear delimiter value and showCustomDelimiter when output is not "text"', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('text');
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('comma');
      component.showCustomDelimiter.set(true);
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('pdf');
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('');
      expect(component.showCustomDelimiter()).toBeFalse();
    });

    it('should clear customDelimiter validators and value when output is not "text"', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('text');
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.setValue(';');
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('excel');
      expect(component.userReportForm.controls.ReportCreteria.controls.customDelimiter.value).toBe('');
    });
  });

  // ── delimiter valueChanges ───────────────────────────────────────────────────
  describe('delimiter valueChanges subscription', () => {
    it('should set showCustomDelimiter to true when delimiter is "other"', () => {
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('other');
      expect(component.showCustomDelimiter()).toBeTrue();
    });

    it('should set showCustomDelimiter to false when delimiter is not "other"', () => {
      component.showCustomDelimiter.set(true);
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('comma');
      expect(component.showCustomDelimiter()).toBeFalse();
    });

    it('should add required validator to customDelimiter when delimiter is "other"', () => {
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('other');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.customDelimiter;
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear customDelimiter value when delimiter is not "other"', () => {
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('other');
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.setValue(';');
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('tab');
      expect(component.userReportForm.controls.ReportCreteria.controls.customDelimiter.value).toBe('');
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
    it('should return object containing functionCode, encounterOID, patientOID', () => {
      component['functionCode'] = 'URPT' as MidasFunctions;
      component['encounterOID'] = 55;
      component['patientOID'] = 77;
      const result = component['getDataToStore']();
      expect(result).toEqual(jasmine.objectContaining({
        functionCode: 'URPT' as MidasFunctions,
        encounterOID: 55,
        patientOID: 77,
      }));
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
      expect(component.userReportForm.controls.ReportCreteria.controls.output.value).toBe('excel');
    });

    it('should set the report form control value', () => {
      component.onOutputChange('RPT002', 'report');
      expect(component.userReportForm.controls.ReportCreteria.controls.report.value).toBe('RPT002');
    });

    it('should set the delimiter form control value', () => {
      component.onOutputChange('comma', 'delimiter');
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('comma');
    });
  });

  // ── onDelimiterChange ────────────────────────────────────────────────────────
  describe('onDelimiterChange', () => {
    it('should update delimiter control with event.detail value', () => {
      component.onDelimiterChange({ detail: 'comma' } as any);
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('comma');
    });

    it('should update delimiter to "other"', () => {
      component.onDelimiterChange({ detail: 'other' } as any);
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('other');
    });
  });

  // ── openDocumentDetail ───────────────────────────────────────────────────────
  describe('openDocumentDetail', () => {
    it('should call ErrorToast and return early when currentReportDefinition is null', () => {
      component['currentReportDefinition'] = null;
      component.openDocumentDetail();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('No report selected');
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open DocumentDetailsComponent modal when report is selected', () => {
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component['currentReportTypeInfo'] = { ReportType: 'Tabular' } as any;
      component.openDocumentDetail();
      expect(mockModalService.show).toHaveBeenCalledWith(DocumentDetailsComponent, jasmine.anything());
    });

    it('should use getReportTypeName fallback when currentReportTypeInfo has no ReportType', () => {
      component['currentReportDefinition'] = { ReportStyle: 1, Parameters: [] } as any;
      component['currentReportTypeInfo'] = { ReportType: '' } as any;
      component.openDocumentDetail();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should subscribe to onHide and unsubscribe after it fires', () => {
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component.openDocumentDetail();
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
      spyOn(component.userReportForm, 'markAllAsTouched');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(component.userReportForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should not log when form is invalid (early return)', () => {
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).not.toHaveBeenCalled();
    });

    it('should include delimiter:null when showDelimiterOptions is false', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('Tabular');
      controls.output.setValue('excel');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component.showDelimiterOptions.set(false);
      component.showCustomDelimiter.set(false);
      component.showSelectionCriteria.set(false);
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ delimiter: null, customDelimiter: null, selectionCriteria: null })
      );
    });

    it('should include delimiter value when showDelimiterOptions is true', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('Tabular');
      controls.output.setValue('text');
      controls.delimiter.setValue('comma');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component.showDelimiterOptions.set(true);
      component.showCustomDelimiter.set(false);
      component.showSelectionCriteria.set(false);
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ delimiter: 'comma' })
      );
    });

    it('should include customDelimiter value when showCustomDelimiter is true', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('Tabular');
      controls.output.setValue('text');
      controls.delimiter.setValue('other');
      controls.customDelimiter.setValue('|');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component.showDelimiterOptions.set(true);
      component.showCustomDelimiter.set(true);
      component.showSelectionCriteria.set(false);
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ customDelimiter: '|' })
      );
    });

    it('should include selectionCriteria when showSelectionCriteria is true', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('Tabular');
      controls.output.setValue('excel');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component.showDelimiterOptions.set(false);
      component.showCustomDelimiter.set(false);
      component.showSelectionCriteria.set(true);
      component['currentParameters'] = [];
      spyOn(console, 'log');
      component.compileReport();
      expect(console.log).toHaveBeenCalledWith(
        'Compiling report with data:',
        jasmine.objectContaining({ selectionCriteria: { Parameters: [] } })
      );
    });
  });

  // ── loadSelectionCriteria (private) ──────────────────────────────────────────
  describe('loadSelectionCriteria (private)', () => {
    it('should set showSelectionCriteria to true when parameters have PromptForValues', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'f1' }]));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect(component.showSelectionCriteria()).toBeTrue();
    });

    it('should call processParameters with filtered parameters', () => {
      mockParameterProcessor.processParameters.calls.reset();
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      component['loadSelectionCriteria']({
        Parameters: [{ PromptForValues: true }, { PromptForValues: false }],
      } as any);
      expect(mockParameterProcessor.processParameters).toHaveBeenCalledWith(
        [jasmine.objectContaining({ PromptForValues: true })]
      );
    });

    it('should reset selectionCriteriaModel to {} on success', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      component.selectionCriteriaModel = { old: 'data' };
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect(component.selectionCriteriaModel).toEqual({});
    });

    it('should clearSelectionCriteria when no parameters have PromptForValues', () => {
      component.showSelectionCriteria.set(true);
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: false }] } as any);
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should clearSelectionCriteria when Parameters is null', () => {
      component.showSelectionCriteria.set(true);
      component['loadSelectionCriteria']({ Parameters: null } as any);
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should clearSelectionCriteria on processParameters error', () => {
      mockParameterProcessor.processParameters.and.returnValue(throwError(() => new Error('fail')));
      component.showSelectionCriteria.set(true);
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect(component.showSelectionCriteria()).toBeFalse();
    });
  });

  // ── clearSelectionCriteria (private) ─────────────────────────────────────────
  describe('clearSelectionCriteria (private)', () => {
    it('should reset all selection criteria state', () => {
      component.showSelectionCriteria.set(true);
      component.selectionCriteriaFields.set([{ key: 'f1' }] as any);
      component.selectionCriteriaModel = { f1: 'val' };
      component['currentReportTypeInfo'] = { ReportType: 'X' } as any;
      component['clearSelectionCriteria']();
      expect(component.showSelectionCriteria()).toBeFalse();
      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.selectionCriteriaModel).toEqual({});
      expect(component['currentReportTypeInfo']).toBeNull();
    });
  });

  // ── addSelectionCriteriaControls (private) ───────────────────────────────────
  describe('addSelectionCriteriaControls (private)', () => {
    it('should add a required control when field.props.required is true', () => {
      component.selectionCriteriaFields.set([{ key: 'param1', props: { required: true } }] as any);
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      expect(ctrl).toBeTruthy();
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should add a required control when field.templateOptions.required is true', () => {
      component.selectionCriteriaFields.set([{ key: 'param2', props: {}, templateOptions: { required: true } }] as any);
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param2') as unknown as FormControl;
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should add a non-required control when field is not required', () => {
      component.selectionCriteriaFields.set([{ key: 'param3', props: { required: false } }] as any);
      component['addSelectionCriteriaControls']();
      const ctrl = component.userReportForm.get('ReportCreteria.param3') as unknown as FormControl;
      expect(ctrl).toBeTruthy();
      ctrl.setValue('');
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should skip fields without a key', () => {
      const before = Object.keys((component.userReportForm.get('ReportCreteria') as any).controls).length;
      component.selectionCriteriaFields.set([{ key: null, props: {} }] as any);
      component['addSelectionCriteriaControls']();
      expect(Object.keys((component.userReportForm.get('ReportCreteria') as any).controls).length).toBe(before);
    });

    it('should handle nested fieldGroup children', () => {
      component.selectionCriteriaFields.set([{
        fieldGroup: [
          { key: 'nested1', props: { required: true } },
          { key: 'nested2', props: { required: false } },
        ],
      }] as any);
      component['addSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.nested1')).toBeTruthy();
      expect(component.userReportForm.get('ReportCreteria.nested2')).toBeTruthy();
    });
  });

  // ── removeSelectionCriteriaControls (private) ────────────────────────────────
  describe('removeSelectionCriteriaControls (private)', () => {
    it('should remove extra parameter controls', () => {
      component.selectionCriteriaFields.set([{ key: 'extraParam', props: { required: false } }] as any);
      component['addSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.extraParam')).toBeTruthy();
      component['removeSelectionCriteriaControls']();
      expect(component.userReportForm.get('ReportCreteria.extraParam')).toBeNull();
    });

    it('should preserve all seven base controls after removal', () => {
      component['removeSelectionCriteriaControls']();
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      expect(controls.report).toBeTruthy();
      expect(controls.reportType).toBeTruthy();
      expect(controls.output).toBeTruthy();
      expect(controls.delimiter).toBeTruthy();
      expect(controls.customDelimiter).toBeTruthy();
      expect(controls.recordSelection).toBeTruthy();
      expect(controls.episodeEntry).toBeTruthy();
    });
  });

  // ── filterOutputOptions (private) ────────────────────────────────────────────
  describe('filterOutputOptions (private)', () => {
    it('should show all options when reportType is undefined', () => {
      component['filterOutputOptions'](undefined);
      expect(component.outputList().length).toBe(5);
    });

    it('should show all options when reportType is empty string', () => {
      component['filterOutputOptions']('');
      expect(component.outputList().length).toBe(5);
    });

    it('should filter to [gen, pdf] for "reportrack document"', () => {
      component['filterOutputOptions']('ReporTrack Document');
      const keys = component.outputList().map(o => o.key);
      expect(keys).toEqual(['gen', 'pdf']);
    });

    it('should filter to [gen] for "reportrack group"', () => {
      component['filterOutputOptions']('ReporTrack Group');
      const keys = component.outputList().map(o => o.key);
      expect(keys).toEqual(['gen']);
    });

    it('should filter to [excel, pdf, text, standard] for "reportrack report"', () => {
      component['filterOutputOptions']('ReporTrack Report');
      const keys = component.outputList().map(o => o.key);
      expect(keys).toEqual(['standard', 'excel', 'pdf', 'text']);
    });

    it('should show all options for unknown report type', () => {
      component['filterOutputOptions']('Unknown Type XYZ');
      expect(component.outputList().length).toBe(5);
    });

    it('should clear output value if current selection is no longer valid', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('excel');
      component['filterOutputOptions']('ReporTrack Document');
      expect(component.userReportForm.controls.ReportCreteria.controls.output.value).toBe('');
    });

    it('should keep output value if current selection is still valid', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('pdf');
      component['filterOutputOptions']('ReporTrack Document');
      expect(component.userReportForm.controls.ReportCreteria.controls.output.value).toBe('pdf');
    });

    it('should use partial matching for report type variations', () => {
      component['filterOutputOptions']('reportrack document v2');
      const keys = component.outputList().map(o => o.key);
      expect(keys).toEqual(['gen', 'pdf']);
    });
  });

  // ── isMultiTextField ──────────────────────────────────────────────────────────
  describe('isMultiTextField', () => {
    it('should return true when field data fieldType is "MultiText"', () => {
      const field = { key: 'f1', data: { fieldType: 'MultiText' } } as any;
      expect(component.isMultiTextField(field)).toBeTrue();
    });

    it('should return false when field data fieldType is not "MultiText"', () => {
      const field = { key: 'f1', data: { fieldType: 'TextSingle' } } as any;
      expect(component.isMultiTextField(field)).toBeFalse();
    });

    it('should return false when field has no data property', () => {
      const field = { key: 'f1' } as any;
      expect(component.isMultiTextField(field)).toBeFalse();
    });

    it('should return false when field data has no fieldType', () => {
      const field = { key: 'f1', data: {} } as any;
      expect(component.isMultiTextField(field)).toBeFalse();
    });
  });

  // ── addMultiTextEntry ───────────────────────────────────────────────────────
  describe('addMultiTextEntry', () => {
    beforeEach(() => {
      component.selectionCriteriaFields.set([{ key: 'param1', props: { required: false } }] as any);
      component['addSelectionCriteriaControls']();
    });

    it('should return early when control value is empty', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toBeUndefined();
    });

    it('should return early when control value is only whitespace', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('   ');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toBeUndefined();
    });

    it('should return early when control is null (fieldKey not found)', () => {
      component.addMultiTextEntry('nonExistent');
      expect(component.multiTextEntries['nonExistent']).toBeUndefined();
    });

    it('should create new array and add entry when fieldKey has no existing entries', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('Value1');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toEqual(['Value1']);
    });

    it('should add entry to existing array', () => {
      component.multiTextEntries['param1'] = ['Existing'];
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('NewValue');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toEqual(['Existing', 'NewValue']);
    });

    it('should NOT add duplicate entry', () => {
      component.multiTextEntries['param1'] = ['AlreadyHere'];
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('AlreadyHere');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toEqual(['AlreadyHere']);
    });

    it('should clear control value after successful add', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('Value1');
      component.addMultiTextEntry('param1');
      expect(ctrl.value).toBe('');
    });

    it('should update selectionCriteriaModel with the entries array', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('Val1');
      component.addMultiTextEntry('param1');
      expect(component.selectionCriteriaModel['param1']).toEqual(['Val1']);
    });

    it('should trim whitespace from value before adding', () => {
      const ctrl = component.userReportForm.get('ReportCreteria.param1') as unknown as FormControl;
      ctrl.setValue('  Trimmed  ');
      component.addMultiTextEntry('param1');
      expect(component.multiTextEntries['param1']).toEqual(['Trimmed']);
    });
  });

  // ── removeMultiTextEntry ────────────────────────────────────────────────────
  describe('removeMultiTextEntry', () => {
    it('should remove entry at the given index', () => {
      component.multiTextEntries['param1'] = ['A', 'B', 'C'];
      component.removeMultiTextEntry('param1', 1);
      expect(component.multiTextEntries['param1']).toEqual(['A', 'C']);
    });

    it('should update selectionCriteriaModel after removal', () => {
      component.multiTextEntries['param1'] = ['A', 'B'];
      component.removeMultiTextEntry('param1', 0);
      expect(component.selectionCriteriaModel['param1']).toEqual(['B']);
    });

    it('should result in empty array when last entry is removed', () => {
      component.multiTextEntries['param1'] = ['Only'];
      component.removeMultiTextEntry('param1', 0);
      expect(component.multiTextEntries['param1']).toEqual([]);
      expect(component.selectionCriteriaModel['param1']).toEqual([]);
    });
  });

  // ── onOutputChange (customDelimiter) ────────────────────────────────────────
  describe('onOutputChange - customDelimiter', () => {
    it('should set the customDelimiter form control value', () => {
      component.onOutputChange('|', 'customDelimiter');
      expect(component.userReportForm.controls.ReportCreteria.controls.customDelimiter.value).toBe('|');
    });
  });

  // ── openDocumentDetail (null currentReportTypeInfo) ─────────────────────────
  describe('openDocumentDetail - null ReportTypeInfo', () => {
    it('should use getReportTypeName fallback when currentReportTypeInfo is null', () => {
      component['currentReportDefinition'] = { ReportStyle: 2, Parameters: [] } as any;
      component['currentReportTypeInfo'] = null;
      component.openDocumentDetail();
      expect(mockModalService.show).toHaveBeenCalledWith(DocumentDetailsComponent, jasmine.anything());
    });
  });

  // ── initializePageTracking (null event) ─────────────────────────────────────
  describe('initializePageTracking - null event', () => {
    beforeEach(() => {
      (component.initializePageTracking as jasmine.Spy).and.callThrough();
    });

    it('should NOT call closeForm when pillCloseEvent fires with null and footerItemIndex is set', () => {
      component['footerItemIndex'] = 7;
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'closeForm');
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      pillCloseSubject.next(null);
      expect(component.closeForm).not.toHaveBeenCalled();
    });
  });

  // ── filterOutputOptions (reverse partial match) ─────────────────────────────
  describe('filterOutputOptions - reverse partial match', () => {
    it('should match when outputMapping key includes the normalizedType', () => {
      component['filterOutputOptions']('document');
      const keys = component.outputList().map(o => o.key);
      expect(keys).toEqual(['gen', 'pdf']);
    });
  });

  // ── patientLookupDetails subscription ────────────────────────────────────────
  describe('patientLookupDetails subscription', () => {
    it('should set selectedEpisodeDisplay and episodeEntry when details are received', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
      });
      expect(component.selectedEpisodeDisplay()).toBe('Smith, John');
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toEqual({
        patientName: 'Smith, John',
        patientOID: 100,
        encounterOID: 200,
        encounterStartDate: '2026-01-01',
      });
    });

    it('should not update when details has no OID and no Name', () => {
      patientLookupSubject.next({ OID: null, Name: null });
      expect(component.selectedEpisodeDisplay()).toBe('');
    });

    it('should not update when details is null', () => {
      patientLookupSubject.next(null);
      expect(component.selectedEpisodeDisplay()).toBe('');
    });

    it('should handle details with OID but no SelectedEncounter', () => {
      patientLookupSubject.next({ OID: 50, Name: 'Doe, Jane' });
      expect(component.selectedEpisodeDisplay()).toBe('Doe, Jane');
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toEqual(
        jasmine.objectContaining({ patientOID: 50, encounterOID: undefined })
      );
    });
  });

  // ── report valueChanges - episode logic ────────────────────────────────────
  describe('report valueChanges - episode logic', () => {
    it('should set episodeEntry required when reportType is ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: 'TestDoc', ReportType: 'ReporTrack Document',
      }));
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValue(null);
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear episodeEntry validators when reportType is not ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: 'TestReport', ReportType: 'ReporTrack Report',
      }));
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValue(null);
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should call fetchDocumentFunctions when reportType is ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: 'MyDoc', ReportType: 'ReporTrack Document',
      }));
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
      mockDocumentViewerService.getDocument.calls.reset();
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockDocumentViewerService.getDocument).toHaveBeenCalled();
    });

    it('should set episodeEntry to null when reportType is not ReporTrack Document', () => {
      component.userReportForm.controls.ReportCreteria.controls.episodeEntry.setValue({ patientOID: 1 });
      mockReportService.getReportTypeDefinition.and.returnValue(of({
        ReporTrackName: 'TestReport', ReportType: 'Tabular',
      }));
      mockReporTrackService.reporTrackReportGetByName.and.returnValue(of({ ReportStyle: 0, Parameters: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toBeNull();
    });
  });

  // ── fetchDocumentFunctions (private) ───────────────────────────────────────
  describe('fetchDocumentFunctions (private)', () => {
    it('should return early when reporTrackName is undefined', () => {
      mockDocumentViewerService.getDocument.calls.reset();
      component['fetchDocumentFunctions'](undefined);
      expect(mockDocumentViewerService.getDocument).not.toHaveBeenCalled();
    });

    it('should call getDocument with correct request', () => {
      mockDocumentViewerService.getDocument.calls.reset();
      component['fetchDocumentFunctions']('MyReport');
      expect(mockDocumentViewerService.getDocument).toHaveBeenCalledWith(jasmine.objectContaining({
        Name: 'MyReport',
        InquiryMode: false,
        IncludeReport: true,
        ReportDisplayed: false,
      }));
    });

    it('should handle getDocument error without throwing', () => {
      mockDocumentViewerService.getDocument.and.returnValue(throwError(() => new Error('fail')));
      expect(() => component['fetchDocumentFunctions']('MyReport')).not.toThrow();
    });
  });

  // ── buildSelectionCriteriaPayload (private) ─────────────────────────────────
  describe('buildSelectionCriteriaPayload (private)', () => {
    it('should return empty Parameters when currentParameters is empty', () => {
      component['currentParameters'] = [];
      const result = component['buildSelectionCriteriaPayload']();
      expect(result).toEqual({ Parameters: [] });
    });

    it('should build dictionary PredicateValues with OID and Name from model', () => {
      component['currentParameters'] = [{
        OID: 1, DisplayName: 'Facility', Operator: 'InList',
        DataSourceFields: ['A', 'B'], PredicateValues: [],
      }] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component.selectionCriteriaModel = { '1': [{ OID: 133, Name: 'Hospital A', Code: 'HA' }] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 133, Name: 'Hospital A', Code: 'HA' },
      ]);
    });

    it('should strip PredicateValues for dictionary param when model value is falsy', () => {
      component['currentParameters'] = [{
        OID: 1, DisplayName: 'Facility', Operator: 'InList',
        DataSourceFields: ['A', 'B'], PredicateValues: [{ OID: 99, Name: 'Old' }],
      }] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toBeUndefined();
    });

    it('should build Between PredicateValues from _start and _end model values', () => {
      component['currentParameters'] = [{
        OID: 3, DisplayName: 'Event Date', Operator: 'Between',
        PredicateValues: [{ OID: 0, Name: '' }, { OID: 0, Name: '' }],
      }] as any;
      component.selectionCriteriaModel = { '3_start': '3/23/2025', '3_end': '4/27/2026' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: '3/23/2025' },
        { OID: 0, Name: '4/27/2026' },
      ]);
    });

    it('should default Between values to empty string when model is empty', () => {
      component['currentParameters'] = [{
        OID: 3, DisplayName: 'Event Date', Operator: 'Between',
        PredicateValues: [],
      }] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: '' },
        { OID: 0, Name: '' },
      ]);
    });

    it('should build Select PredicateValues from original options by OID', () => {
      component['currentParameters'] = [{
        OID: 5, DisplayName: 'Status', Operator: 'InList',
        DataSourceFields: ['A'],
        PredicateValues: [{ OID: 10, Name: 'Open' }, { OID: 20, Name: 'Closed' }],
      }] as any;
      component.selectionCriteriaModel = { '5': [10] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Open' }]);
    });

    it('should strip PredicateValues for select param when model value is falsy', () => {
      component['currentParameters'] = [{
        OID: 5, DisplayName: 'Status', Operator: 'InList',
        DataSourceFields: ['A'],
        PredicateValues: [{ OID: 10, Name: 'Open' }],
      }] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toBeUndefined();
    });

    it('should build multi-text PredicateValues as comma-separated Name', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      component['currentParameters'] = [{
        OID: 4, DisplayName: 'Patient Name', Operator: 'InList',
        DataSourceFields: ['A', 'B', 'C'], PredicateValues: [],
      }] as any;
      component.multiTextEntries = { '4': ['Test,Deepak', 'Test,test'] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: 'Test,Deepak,Test,test' },
      ]);
    });

    it('should strip PredicateValues for multi-text param when entries are empty', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      component['currentParameters'] = [{
        OID: 4, DisplayName: 'Patient Name', Operator: 'InList',
        DataSourceFields: ['A', 'B', 'C'], PredicateValues: [],
      }] as any;
      component.multiTextEntries = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toBeUndefined();
    });

    it('should build single text PredicateValues with OID 0', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [{
        OID: 6, DisplayName: 'Code', Operator: 'EqualTo',
        PredicateValues: [],
      }] as any;
      component.selectionCriteriaModel = { '6': 'ABC123' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'ABC123' }]);
    });

    it('should strip PredicateValues for single text param when model value is falsy', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [{
        OID: 6, DisplayName: 'Code', Operator: 'EqualTo',
        PredicateValues: [{ OID: 0, Name: 'old' }],
      }] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toBeUndefined();
    });

    it('should always strip original PredicateValues from non-dictionary params', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [{
        OID: 7, DisplayName: 'Something', Operator: 'IsNotEntered',
        PredicateValues: [{ OID: 99, Name: 'ShouldBeGone' }],
      }] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toBeUndefined();
    });
  });

  // ── loadSelectionCriteria - resolvedDictionaryKeys ──────────────────────────
  describe('loadSelectionCriteria - resolvedDictionaryKeys', () => {
    it('should populate resolvedDictionaryKeys from dictionary fields', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([
        { key: '1', type: 'cm-formly-dictionary' },
        { key: '2', type: 'cm-formly-text' },
        { key: '3', type: 'cm-formly-dictionary' },
      ]));
      component['loadSelectionCriteria']({
        Parameters: [{ PromptForValues: true }, { PromptForValues: true }, { PromptForValues: true }],
      } as any);
      expect(component['resolvedDictionaryKeys'].has('1')).toBeTrue();
      expect(component['resolvedDictionaryKeys'].has('2')).toBeFalse();
      expect(component['resolvedDictionaryKeys'].has('3')).toBeTrue();
    });

    it('should store currentParameters from filtered parameters', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      const params = [{ PromptForValues: true, OID: 1 }, { PromptForValues: false, OID: 2 }];
      component['loadSelectionCriteria']({ Parameters: params } as any);
      expect(component['currentParameters'].length).toBe(1);
      expect(component['currentParameters'][0].OID).toBe(1);
    });
  });

  // ── clearSelectionCriteria - new fields ─────────────────────────────────────
  describe('clearSelectionCriteria - new fields', () => {
    it('should clear currentParameters and resolvedDictionaryKeys', () => {
      component['currentParameters'] = [{ OID: 1 }] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component['clearSelectionCriteria']();
      expect(component['currentParameters']).toEqual([]);
      expect(component['resolvedDictionaryKeys'].size).toBe(0);
    });
  });

  // ── copyright signal ─────────────────────────────────────────────────────────
  describe('copyright', () => {
    it('should have initial value of empty string', () => {
      expect(component.copyright()).toBe('');
    });
  });

  // ── getDelimiterValue (private) ──────────────────────────────────────────────
  describe('getDelimiterValue (private)', () => {
    it('should return comma "," when delimiter is "comma"', () => {
      expect(component['getDelimiterValue']('comma', '')).toBe(',');
    });

    it('should return tab "\\t" when delimiter is "tab"', () => {
      expect(component['getDelimiterValue']('tab', '')).toBe('\t');
    });

    it('should return space " " when delimiter is "space"', () => {
      expect(component['getDelimiterValue']('space', '')).toBe(' ');
    });

    it('should return customDelimiter value when delimiter is "other"', () => {
      expect(component['getDelimiterValue']('other', '|')).toBe('|');
    });

    it('should return customDelimiter with semicolon when delimiter is "other"', () => {
      expect(component['getDelimiterValue']('other', ';')).toBe(';');
    });

    it('should return customDelimiter with pipe when delimiter is "other"', () => {
      expect(component['getDelimiterValue']('other', '||')).toBe('||');
    });

    it('should return tab "\\t" (default) for unknown delimiter', () => {
      expect(component['getDelimiterValue']('unknown', '')).toBe('\t');
    });

    it('should return tab "\\t" (default) for empty string delimiter', () => {
      expect(component['getDelimiterValue']('', '')).toBe('\t');
    });

    it('should return tab "\\t" (default) for null delimiter', () => {
      expect(component['getDelimiterValue'](null as any, '')).toBe('\t');
    });

    it('should return tab "\\t" (default) for undefined delimiter', () => {
      expect(component['getDelimiterValue'](undefined as any, '')).toBe('\t');
    });

    it('should ignore customDelimiter when delimiter is "comma"', () => {
      expect(component['getDelimiterValue']('comma', '|')).toBe(',');
    });

    it('should ignore customDelimiter when delimiter is "tab"', () => {
      expect(component['getDelimiterValue']('tab', ';')).toBe('\t');
    });

    it('should ignore customDelimiter when delimiter is "space"', () => {
      expect(component['getDelimiterValue']('space', '|')).toBe(' ');
    });

    it('should handle empty customDelimiter when delimiter is "other"', () => {
      expect(component['getDelimiterValue']('other', '')).toBe('');
    });

    it('should handle special characters in customDelimiter', () => {
      expect(component['getDelimiterValue']('other', '\n')).toBe('\n');
    });

    it('should be case sensitive for delimiter values', () => {
      expect(component['getDelimiterValue']('Comma', '')).toBe('\t');
    });

    it('should be case sensitive for "TAB"', () => {
      expect(component['getDelimiterValue']('TAB', '')).toBe('\t');
    });

    it('should be case sensitive for "SPACE"', () => {
      expect(component['getDelimiterValue']('SPACE', '')).toBe('\t');
    });

    it('should be case sensitive for "OTHER"', () => {
      expect(component['getDelimiterValue']('OTHER', '|')).toBe('\t');
    });
  });
});
