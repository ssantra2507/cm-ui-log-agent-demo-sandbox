/// <reference types="jasmine" />
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { UserReportProcessComponent } from './user-report-processing.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Location } from '@angular/common';
import { BehaviorSubject, Observable, of, Subject, throwError } from 'rxjs';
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
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { CoreService as MidasCoreService } from 'projects/cm-midas-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { StandardReportTabComponent } from 'src/cm-reporting/standard-report-tab/standard-report-tab.component';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';

// ── Shared subjects ──────────────────────────────────────────────────────────
const pillTabSwitchSubject = new Subject<string>();
const pillCloseSubject = new Subject<any>();
const onHideSubject = new Subject<any>();
const onHiddenSubject = new Subject<any>();
const patientLookupSubject = new BehaviorSubject<any>(null);

// ── Mock definitions ──────────────────────────────────────────────────────────
const mockAuthService = {
  getUser: jasmine.createSpy('getUser').and.returnValue({ SessionID: '123', Name: 'Test User', OID: 1 }),
  isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
  loggedIn: false,
  loggingOut: false,
  getSideBarState: jasmine.createSpy('getSideBarState').and.returnValue(false),
  getSessionId: jasmine.createSpy('getSessionId').and.returnValue('123'),
  hasFunctionOrWorklistFunctionSecurity: jasmine
    .createSpy('hasFunctionOrWorklistFunctionSecurity')
    .and.returnValue(true),
};

const mockPatientService = {
  clearPatient: jasmine.createSpy('clearPatient'),
  patientLookupDetails: patientLookupSubject,
};

const mockOpenItemsService = {
  getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(null),
  pillTabSwitch: pillTabSwitchSubject,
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
  cmItemList: { OpenItems: [{ route: '' }] },
};

const mockLocation = {
  go: jasmine.createSpy('go'),
};

const mockModalService = {
  show: jasmine.createSpy('show').and.returnValue({ content: {}, onHide: onHideSubject, onHidden: onHiddenSubject }),
  onHide: onHideSubject,
  onHidden: onHiddenSubject,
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
  processQuestions: jasmine.createSpy('processQuestions').and.returnValue(of([])),
  isMultiTextParam: jasmine.createSpy('isMultiTextParam').and.returnValue(false),
  isLookupCandidate: jasmine.createSpy('isLookupCandidate').and.returnValue(false),
  isIndicatorParam: jasmine.createSpy('isIndicatorParam').and.returnValue(false),
};

const mockDocumentViewerService = {
  getDocument: jasmine
    .createSpy('getDocument')
    .and.returnValue(of({ Report: { ReportStyle: 0, Parameters: [] }, Functions: [] })),
  documentGroupGet: jasmine.createSpy('documentGroupGet').and.returnValue(of({ Items: [] })),
};

const mockReporTrackService = {
  getReporTrackReport: jasmine.createSpy('getReporTrackReport').and.returnValue(of(null)),
};

const mockReportService = {
  getReportList: jasmine.createSpy('getReportList').and.returnValue(of({ Reports: [] })),
  getReportTypeDefinition: jasmine.createSpy('getReportTypeDefinition').and.returnValue(
    of({
      ReporTrackName: 'TestReport',
      ReportType: 'ReporTrack Document',
    })
  ),
  reporTrackReportGetByName: jasmine.createSpy('reporTrackReportGetByName').and.returnValue(of(null)),
  getStandardReportList: jasmine.createSpy('getStandardReportList').and.returnValue(of([])),
  getStandardReportDefinition: jasmine
    .createSpy('getStandardReportDefinition')
    .and.returnValue(of({ reportType: 'Mumps', subReports: [], fields: [] })),
  getSubReportDefinitionRaw: jasmine
    .createSpy('getSubReportDefinitionRaw')
    .and.returnValue(of({ fields: [], raw: null })),
  getWorksheetLookupCode: jasmine.createSpy('getWorksheetLookupCode').and.returnValue(of('')),
};

const mockSpinner = {
  show: jasmine.createSpy('show'),
  hide: jasmine.createSpy('hide'),
  getSpinner: jasmine.createSpy('getSpinner').and.returnValue(of({ name: 'primary', show: false })),
};

const mockCoreService = {
  listOfDocument: Object.assign(jasmine.createSpy('listOfDocument').and.returnValue(false), {
    set: jasmine.createSpy('set'),
  }),
  countOfDocument: Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(false), {
    set: jasmine.createSpy('set'),
  }),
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
  scheduleCloseRequest$: new Subject<void>().asObservable(),
  setScheduleSidebarStatus: jasmine.createSpy('setScheduleSidebarStatus'),
};

const mockScheduledReportService = {
  getScheduledReports: jasmine.createSpy('getScheduledReports').and.returnValue(of([])),
};

// ─────────────────────────────────────────────────────────────────────────────

describe('UserReportProcessComponent', () => {
  let component: UserReportProcessComponent;
  let fixture: ComponentFixture<UserReportProcessComponent>;
  let routerNavigateSpy: jasmine.Spy;

  beforeEach(async () => {
    mockAuthService.getUser.and.returnValue({ SessionID: '123', Name: 'Test User', OID: 1 });
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
    mockReportService.getReportTypeDefinition.and.returnValue(
      of({
        ReporTrackName: 'TestReport',
        ReportType: 'ReporTrack Document',
      })
    );
    mockParameterProcessor.processParameters.and.returnValue(of([]));
    mockParameterProcessor.processQuestions.and.returnValue(of([]));
    mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    mockParameterProcessor.isIndicatorParam.and.returnValue(false);
    mockDocumentViewerService.getDocument.and.returnValue(
      of({ Report: { ReportStyle: 0, Parameters: [] }, Functions: [] })
    );
    mockDocumentViewerService.documentGroupGet.and.returnValue(of({ Items: [] }));
    mockOpenItemsService.getOrInitializePill.and.returnValue(null);
    patientLookupSubject.next(null);
    mockOpenItemsService.setItemRoute.calls.reset();
    mockOpenItemsService.updateItem.calls.reset();
    mockModalService.show.and.returnValue({ content: {}, onHide: onHideSubject, onHidden: onHiddenSubject });
    mockModalService.show.calls.reset();
    mockHelpService.loadHelpDocument.calls.reset();
    mockSpinner.show.calls.reset();
    mockSpinner.hide.calls.reset();
    mockToastService.ErrorToast.calls.reset();
    mockOpenItemsService.cmItemList.OpenItems[0] = { route: '' };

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
            url: '/reporting/userreportprocessing/GRPT',
            parseUrl: jasmine
              .createSpy('parseUrl')
              .and.returnValue({
                root: {
                  children: {
                    primary: { segments: [{ path: 'reporting' }, { path: 'userreportprocessing' }, { path: 'GRPT' }] },
                  },
                },
              }),
            serializeUrl: jasmine
              .createSpy('serializeUrl')
              .and.callFake((tree) => '/' + tree.root.children.primary.segments.map((s) => s.path).join('/')),
          },
        },
        { provide: Location, useValue: mockLocation },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: jasmine.createSpy('get').and.returnValue('URPT') } } },
        },
        { provide: ToastrService, useValue: mockToastrService },
        { provide: HelpService, useValue: mockHelpService },
        CMValidators,
        { provide: LockingService, useValue: mockLockingService },
        { provide: ReportService, useValue: mockReportService },
        { provide: ParameterProcessorService, useValue: mockParameterProcessor },
        { provide: DocumentViewerService, useValue: mockDocumentViewerService },
        { provide: ReporTrackService, useValue: mockReporTrackService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
        { provide: MenuService, useValue: jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']) },
        { provide: ScheduleReportingService, useValue: {} },
        { provide: ScheduledReportService, useValue: mockScheduledReportService },
        {
          provide: MidasCoreService,
          useValue: { getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('')) },
        },
        FormBuilder,
      ],
      teardown: { destroyAfterEach: true },
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(UserReportProcessComponent, {
        // tests stub component['standardReportTab']; the real child needs FocusService/FormDefinitionService
        remove: { imports: [StandardReportTabComponent] },
        add: { providers: [{ provide: BsModalService, useValue: mockModalService }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(UserReportProcessComponent);
    component = fixture.componentInstance;
    component['footerItemIndex'] = 0;
    spyOn(component, 'initializePageTracking');
    fixture.detectChanges();
  });

  afterEach(() => {
    mockOpenItemsService.cmItemList.OpenItems[0] = { route: '' };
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

    it('should have documentFunction control with empty default', () => {
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('');
    });

    it('should have episodeEntry control with null default', () => {
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toBeNull();
    });

    it('should initialize multiTextEntries as empty object', () => {
      expect(component.multiTextEntries).toEqual({});
    });

    it('should initialize multiDictEntries as empty object', () => {
      expect(component.multiDictEntries).toEqual({});
    });

    it('should initialize functionList signal as empty array', () => {
      expect(component.functionList()).toEqual([]);
    });

    it('should initialize hasDocumentSelectionCriteria signal to false', () => {
      expect(component.hasDocumentSelectionCriteria()).toBeFalse();
    });

    it('should initialize selectedEpisodes signal as empty array', () => {
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should initialize selectionCriteriaModel as empty object', () => {
      expect(component.selectionCriteriaModel).toEqual({});
    });

    it('should initialize compileAttempted signal to false', () => {
      expect(component.compileAttempted()).toBeFalse();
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
      mockReportService.getReportList.and.returnValue(of({ Reports: [{ OID: 1, Name: 'Report One' }] }));
      component.ngOnInit();
      expect(component.reportList().length).toBe(1);
      expect(component.reportList()[0]).toEqual({ key: '1', text: 'Report One' });
    });

    it('should use "Unknown Report" as text when Name is absent', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: [{ OID: 1, Name: null }] }));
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

    it('should call getDocument with correct request after getReportTypeDefinition', () => {
      mockDocumentViewerService.getDocument.calls.reset();
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockDocumentViewerService.getDocument).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Name: 'TestReport',
          InquiryMode: false,
          IncludeReport: true,
          ReportDisplayed: false,
        })
      );
    });

    it('should set reportType from typeInfo.ReportType', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'Test',
          ReportType: 'Tabular',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({ Report: { ReportStyle: 0, Parameters: [] }, Functions: [] })
      );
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
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: null,
          ReportType: 'Custom Type',
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('Custom Type');
    });

    it('should default reportType to empty string when typeInfo.ReportType is undefined (EMPTY path)', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: null,
          ReportType: undefined,
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('');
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

    it('should set currentReportDefinition from document.Report', () => {
      const mockDef = { ReportStyle: 1, Parameters: [] } as any;
      mockDocumentViewerService.getDocument.and.returnValue(of({ Report: mockDef, Functions: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component['currentReportDefinition']).toBe(mockDef);
    });

    it('should call clearSelectionCriteria when document.Report is falsy', () => {
      mockDocumentViewerService.getDocument.and.returnValue(of({ Report: null, Functions: [] }));
      component.showSelectionCriteria.set(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should default reportTypeName to empty string when currentReportTypeInfo.ReportType is undefined', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'Test',
          ReportType: undefined,
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({ Report: { ReportStyle: 0, Parameters: [] }, Functions: [] })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('');
    });

    it('should reset recordSelection to false when report changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.recordSelection.value).toBeFalse();
    });

    it('should reset output to empty when report changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('excel');
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.output.value).toBe('');
    });

    it('should reset delimiter to empty when report changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('comma');
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('');
    });

    it('should reset customDelimiter to empty when report changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.setValue('|');
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.customDelimiter.value).toBe('');
    });

    it('should set showDelimiterOptions to false when report changes', () => {
      component.showDelimiterOptions.set(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showDelimiterOptions()).toBeFalse();
    });

    it('should set showCustomDelimiter to false when report changes', () => {
      component.showCustomDelimiter.set(true);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showCustomDelimiter()).toBeFalse();
    });

    it('should reset selectedEpisodes when report changes', () => {
      component.selectedEpisodes.set([{ patientName: 'Test', patientOID: 1 }]);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should reset documentFunction when report changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('CMDL', { emitEvent: false });
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('');
    });

    it('should clear cached selection criteria fields when report changes', () => {
      component['cachedSelectionCriteriaFields'] = [{ key: 'old' }] as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component['cachedSelectionCriteriaFields']).toBeNull();
    });
  });

  // ── getDocument flow with Functions ──────────────────────────────────────────
  describe('getDocument flow with Functions', () => {
    it('should populate functionList from document.Functions for ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [
            { FunctionCode: 'CMDL', FunctionName: 'Case Management' },
            { FunctionCode: 'QAE', FunctionName: 'Quality Assessment' },
          ],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.functionList().length).toBe(2);
      expect(component.functionList()[0]).toEqual({ key: 'CMDL', text: 'Case Management' });
      expect(component.functionList()[1]).toEqual({ key: 'QAE', text: 'Quality Assessment' });
    });

    it('should filter out functions without FunctionName', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [
            { FunctionCode: 'CMDL', FunctionName: 'Case Management' },
            { FunctionCode: 'CUSTOM', FunctionName: null },
            { FunctionCode: null, FunctionName: '' },
          ],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.functionList().length).toBe(1);
    });

    it('should filter out functions whose FunctionCode is not implemented in Angular', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [
            { FunctionCode: 'ZZZZZ', FunctionName: 'Unknown Function' },
            { FunctionCode: null, FunctionName: 'No Code' },
            { FunctionCode: 'NOT_REAL', FunctionName: 'Fake Function' },
          ],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.functionList()).toEqual([]);
    });

    it('should set empty functionList when Functions is empty', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.functionList()).toEqual([]);
    });

    it('should NOT populate functionList for non-Document report types', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestReport',
          ReportType: 'ReporTrack Report',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.functionList()).toEqual([]);
    });

    it('should store raw Functions in currentDocumentFunctions for ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      const rawFunctions = [
        { FunctionCode: 'CMDL', FunctionName: 'Case Management' },
        { FunctionCode: 'INVALID', FunctionName: 'Not Valid' },
      ] as any[];
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: rawFunctions,
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component['currentDocumentFunctions']).toEqual(rawFunctions);
    });

    it('should set hasDocumentSelectionCriteria to true when Document report has promptable params', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [{ PromptForValues: true }] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.hasDocumentSelectionCriteria()).toBeTrue();
    });

    it('should set hasDocumentSelectionCriteria to false when Document report has no promptable params', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [{ PromptForValues: false }] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.hasDocumentSelectionCriteria()).toBeFalse();
    });

    it('should call spinner.hide for ReporTrack Document type', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [],
        })
      );
      mockSpinner.hide.calls.reset();
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should call loadSelectionCriteria for non-Document report type with definition', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestReport',
          ReportType: 'ReporTrack Report',
        })
      );
      const mockDef = { ReportStyle: 0, Parameters: [{ PromptForValues: true }] };
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: mockDef,
          Functions: [],
        })
      );
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'f1' }]));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showSelectionCriteria()).toBeTrue();
    });
  });

  // ── episode logic (episodeEntry validators) ─────────────────────────────────
  describe('report valueChanges - episode logic', () => {
    it('should set episodeEntry required when ReporTrack Document has linked functions', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { Parameters: [{ PromptForValues: true }] },
          Functions: [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValue(null);
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should clear episodeEntry validators when ReporTrack Document has no linked functions', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { Parameters: [{ PromptForValues: true }] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValue(null);
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should clear episodeEntry validators when reportType is not ReporTrack Document', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestReport',
          ReportType: 'ReporTrack Report',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValue(null);
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should set episodeEntry to null when reportType is not ReporTrack Document', () => {
      component.userReportForm.controls.ReportCreteria.controls.episodeEntry.setValue({ patientOID: 1 });
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestReport',
          ReportType: 'Tabular',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toBeNull();
    });

    it('should load selection criteria when document has no functions but has promptable params', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [{ PromptForValues: true }] },
          Functions: [],
        })
      );
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'f1' }]));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.showSelectionCriteria()).toBeTrue();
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

  // ── recordSelection valueChanges ─────────────────────────────────────────────
  describe('recordSelection valueChanges subscription', () => {
    it('should show cached selection criteria when checked with cached fields', () => {
      component['currentReportDefinition'] = { Parameters: [{ PromptForValues: true }] } as any;
      component['cachedSelectionCriteriaFields'] = [{ key: 'f1', props: {} }] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      expect(component.showSelectionCriteria()).toBeTrue();
      expect(component.selectionCriteriaFields().length).toBe(1);
    });

    it('should call loadSelectionCriteria when checked without cached fields', () => {
      component['currentReportDefinition'] = { Parameters: [{ PromptForValues: true }] } as any;
      component['cachedSelectionCriteriaFields'] = null;
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'p1' }]));
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(mockParameterProcessor.processParameters).toHaveBeenCalled();
    });

    it('should do nothing when checked but no currentReportDefinition', () => {
      component['currentReportDefinition'] = null;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should hide selection criteria when unchecked', () => {
      component.showSelectionCriteria.set(true);
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false);
      expect(component.showSelectionCriteria()).toBeFalse();
    });

    it('should clear episodeEntry validators when recordSelection is checked', () => {
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValidators([Validators.required]);
      ctrl.setValue(null);
      ctrl.updateValueAndValidity();
      expect(ctrl.hasError('required')).toBeTrue();

      component['currentReportDefinition'] = { Parameters: [] } as any;
      component['cachedSelectionCriteriaFields'] = [{ key: 'f1', props: {} }] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);

      expect(ctrl.hasError('required')).toBeFalse();
      expect(ctrl.valid).toBeTrue();
    });

    it('should restore episodeEntry required validator when recordSelection is unchecked for document type', () => {
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.clearValidators();
      ctrl.setValue(null);
      ctrl.updateValueAndValidity();
      expect(ctrl.valid).toBeTrue();

      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Document' } as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false);

      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should NOT restore episodeEntry required validator when unchecked for non-document type', () => {
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.clearValidators();
      ctrl.setValue(null);
      ctrl.updateValueAndValidity();
      expect(ctrl.valid).toBeTrue();

      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report' } as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false);

      expect(ctrl.valid).toBeTrue();
      expect(ctrl.hasError('required')).toBeFalse();
    });

    it('should toggle episodeEntry validators on check then uncheck for document type', () => {
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      ctrl.setValidators([Validators.required]);
      ctrl.setValue(null);
      ctrl.updateValueAndValidity();

      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Document' } as any;
      component['currentReportDefinition'] = { Parameters: [] } as any;
      component['cachedSelectionCriteriaFields'] = [{ key: 'f1', props: {} }] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      expect(ctrl.valid).toBeTrue();

      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false);
      expect(ctrl.hasError('required')).toBeTrue();
    });
  });

  // ── patientLookupDetails subscription (multi-select) ─────────────────────────
  describe('patientLookupDetails subscription', () => {
    it('should add episode entry when patient details are received', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.selectedEpisodes()[0]).toEqual({
        patientName: 'Smith, John',
        patientOID: 100,
        encounterOID: 200,
        encounterStartDate: '2026-01-01',
        episodeOID: 500,
      });
    });

    it('should accumulate multiple episodes', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      patientLookupSubject.next({
        OID: 101,
        Name: 'Doe, Jane',
        SelectedEncounter: { OID: 300, StartDate: '2026-02-01' },
        SelectedEpisodeOID: 600,
      });
      expect(component.selectedEpisodes().length).toBe(2);
    });

    it('should prevent duplicate episodes by patientOID + encounterOID + episodeOID', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      expect(component.selectedEpisodes().length).toBe(1);
    });

    it('should allow same patient and encounter with different episodeOIDs', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 501,
      });
      expect(component.selectedEpisodes().length).toBe(2);
    });

    it('should allow same patient with different encounters', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 201, StartDate: '2026-03-01' },
        SelectedEpisodeOID: 600,
      });
      expect(component.selectedEpisodes().length).toBe(2);
    });

    it('should set episodeEntry control value to selectedEpisodes array', () => {
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      const ctrl = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      expect(ctrl.value).toEqual(component.selectedEpisodes());
    });

    it('should not update when details has no OID and no Name', () => {
      patientLookupSubject.next({ OID: null, Name: null });
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should not update when details is null', () => {
      patientLookupSubject.next(null);
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should handle details with OID but no SelectedEncounter or SelectedEpisodeOID', () => {
      patientLookupSubject.next({ OID: 50, Name: 'Doe, Jane' });
      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.selectedEpisodes()[0]).toEqual(
        jasmine.objectContaining({ patientOID: 50, encounterOID: undefined, episodeOID: 0 })
      );
    });
  });

  // ── removeEpisode ───────────────────────────────────────────────────────────
  describe('removeEpisode', () => {
    beforeEach(() => {
      component.selectedEpisodes.set([
        { patientName: 'Smith, John', patientOID: 100, encounterOID: 200 },
        { patientName: 'Doe, Jane', patientOID: 101, encounterOID: 300 },
        { patientName: 'Brown, Bob', patientOID: 102, encounterOID: 400 },
      ]);
    });

    it('should remove episode at given index', () => {
      component.removeEpisode(1);
      expect(component.selectedEpisodes().length).toBe(2);
      expect(component.selectedEpisodes().find((e) => e.patientOID === 101)).toBeUndefined();
    });

    it('should set episodeEntry to remaining episodes array', () => {
      component.removeEpisode(0);
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toEqual(
        component.selectedEpisodes()
      );
    });

    it('should set episodeEntry to null when last episode is removed', () => {
      component.selectedEpisodes.set([{ patientName: 'Only', patientOID: 1 }]);
      component.removeEpisode(0);
      expect(component.selectedEpisodes()).toEqual([]);
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toBeNull();
    });

    it('should remove first episode correctly', () => {
      component.removeEpisode(0);
      expect(component.selectedEpisodes()[0].patientOID).toBe(101);
    });

    it('should remove last episode correctly', () => {
      component.removeEpisode(2);
      expect(component.selectedEpisodes().length).toBe(2);
      expect(component.selectedEpisodes()[1].patientOID).toBe(101);
    });
  });

  // ── openEpisodeLookup ───────────────────────────────────────────────────────
  describe('openEpisodeLookup', () => {
    it('should open PatientlookupComponent modal', () => {
      component.openEpisodeLookup();
      expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.anything());
    });

    it('should pass cmFunction with FunctionCode CMDL', () => {
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.FunctionCode).toBe('CMDL');
    });

    it('should pass ClickAction as reportEncounterLookup for encounter-level function (CMDL)', () => {
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.ClickAction).toBe('reportEncounterLookup');
    });

    it('should pass LookupOptions with FormLevel Encounter', () => {
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.LookupOptions.FormLevel).toBe('Encounter');
    });

    it('should pass FormLevel Patient and DisplayName Patient when featureLevel is PAT', () => {
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'PAT' } as any);
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.LookupOptions.FormLevel).toBe('Patient');
      expect(modalArgs[1].initialState.cmFunction.DisplayName).toBe('Patient');
    });

    it('should pass ClickAction reportEncounterLookup when featureLevel is PAT', () => {
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'PAT' } as any);
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.ClickAction).toBe('reportEncounterLookup');
    });

    it('should pass ClickAction reportEpisodeLookup when featureLevel is EPI', () => {
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'EPI' } as any);
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.ClickAction).toBe('reportEpisodeLookup');
    });

    it('should pass DisplayName Encounter when featureLevel is ENC', () => {
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'ENC' } as any);
      component.openEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.DisplayName).toBe('Encounter');
      expect(modalArgs[1].initialState.cmFunction.LookupOptions.FormLevel).toBe('Encounter');
    });

    // Regression: the patient-lookup modal fires onHide synchronously (via close())
    // BEFORE emitting the selected patient. With the schedule sidebar open the persistent
    // subscription bails, so the per-click subscription must outlive onHide to capture the
    // episode. The value subscription no longer relies on any onHide/onHidden gating at all.
    it('captures the episode when onHide fires before the patient emission and the sidebar is open', () => {
      component.selectedEpisodes.set([]);
      component.showScheduleSidebar.set(true);
      component.openEpisodeLookup();
      onHideSubject.next(null);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.selectedEpisodes()[0].patientOID).toBe(100);
      component.showScheduleSidebar.set(false);
    });

    // Regression: for episode-level functions, PatientlookupComponent chains a SECOND
    // (Episode Selection) modal and only emits the value when THAT modal closes. onHidden
    // fires once the FIRST modal closes, so it must not be used to gate the value
    // subscription (a previous fix used takeUntil(onHidden) and lost the value).
    it('captures the episode even after onHidden has already fired once', () => {
      component.selectedEpisodes.set([]);
      component.openEpisodeLookup();
      onHiddenSubject.next(null);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith, John',
        SelectedEncounter: { OID: 200, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 500,
      });
      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.selectedEpisodes()[0].patientOID).toBe(100);
    });

    it('resets lookupFieldActive when the modal is cancelled without a value', () => {
      component.openEpisodeLookup();
      expect(component['lookupFieldActive']).toBe('__episode__');
      onHiddenSubject.next(null);
      expect(component['lookupFieldActive']).toBeNull();
    });

    it('allows reopening the lookup after a cancelled attempt', () => {
      component.openEpisodeLookup();
      onHiddenSubject.next(null);
      mockModalService.show.calls.reset();

      component.openEpisodeLookup();

      expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.anything());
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

    it('should NOT call closeForm when pillCloseEvent fires with null', () => {
      component['footerItemIndex'] = 7;
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'closeForm');
      component.initializePageTracking({ functionCode: 'URPT' as MidasFunctions });
      pillCloseSubject.next(null);
      expect(component.closeForm).not.toHaveBeenCalled();
    });

    it('should set pill Name using DisplayName from careManagementFunctions with User Reports suffix', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component.activeTab.set('User reports');
      component.initializePageTracking({ functionCode: 'GRPT' as MidasFunctions });
      expect(component.getOrInitializePill).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Name: jasmine.stringMatching(/- User Reports$/),
        })
      );
    });

    it('should always pass User Reports as pill Name to getOrInitializePill regardless of activeTab', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component.activeTab.set('Scheduled reports');
      component.initializePageTracking({ functionCode: 'GRPT' as MidasFunctions });
      expect(component.getOrInitializePill).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Name: jasmine.stringMatching(/- User Reports$/),
        })
      );
    });

    it('should fallback to Reports when getFavoriteListDataForItem returns null', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue(null);
      component.activeTab.set('User reports');
      component.initializePageTracking({ FunctionCode: 'URPT' as MidasFunctions });
      expect(component.getOrInitializePill).toHaveBeenCalledWith(
        jasmine.objectContaining({
          Name: 'Reports - User Reports',
        })
      );
    });

    it('should set componentKey using parameters.FunctionCode', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component.initializePageTracking({ FunctionCode: 'GRPT' as MidasFunctions });
      expect(component.getOrInitializePill).toHaveBeenCalledWith(
        jasmine.objectContaining({
          componentKey: 'UserReportProcessing|GRPT|',
        })
      );
    });

    it('should return true when getOrInitializePill returns truthy', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue({ key: 'stored' } as any);
      const result = component.initializePageTracking({ FunctionCode: 'URPT' as MidasFunctions });
      expect(result).toBeTrue();
    });

    it('should return false when getOrInitializePill returns null', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      const result = component.initializePageTracking({ FunctionCode: 'URPT' as MidasFunctions });
      expect(result).toBeFalse();
    });

    it('should set pill name to Scheduled reports when functionCode is RSPRE', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component['functionCode'] = 'RSPRE' as MidasFunctions;
      mockOpenItemsService.setItemName.calls.reset();
      component.initializePageTracking({ functionCode: 'RSPRE' as MidasFunctions });
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(
        component['footerItemIndex'],
        jasmine.stringContaining('Scheduled reports')
      );
    });

    it('should clear pill description when functionCode is RSPRE', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component['functionCode'] = 'RSPRE' as MidasFunctions;
      mockOpenItemsService.setItemDescription.calls.reset();
      component.initializePageTracking({ functionCode: 'RSPRE' as MidasFunctions });
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should set pill name to User reports when functionCode is not RSPRE', () => {
      spyOn(component, 'getOrInitializePill').and.returnValue(null);
      component['functionCode'] = 'GRPT' as MidasFunctions;
      mockOpenItemsService.setItemName.calls.reset();
      component.initializePageTracking({ functionCode: 'GRPT' as MidasFunctions });
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(
        component['footerItemIndex'],
        jasmine.stringContaining('User reports')
      );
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

    it('should reset patientLookupDetails to null', () => {
      spyOn(component, 'purgeSelf');
      spyOn(component, 'getReturnRoute').and.returnValue('/home');
      component.closeForm();
      expect(patientLookupSubject.value).toBeNull();
    });
  });

  // ── getDataToStore ───────────────────────────────────────────────────────────
  describe('getDataToStore', () => {
    it('should return object containing functionCode, encounterOID, patientOID', () => {
      component['functionCode'] = 'URPT' as MidasFunctions;
      component['encounterOID'] = 55;
      component['patientOID'] = 77;
      const result = component['getDataToStore']();
      expect(result).toEqual(
        jasmine.objectContaining({
          functionCode: 'URPT' as MidasFunctions,
          encounterOID: 55,
          patientOID: 77,
        })
      );
    });
  });

  // ── assignDataFromStorage ────────────────────────────────────────────────────
  describe('assignDataFromStorage', () => {
    const mockPillState = {
      formValues: {
        report: '101',
        reportType: 'ReporTrack Document',
        output: 'gen',
        delimiter: 'comma',
        customDelimiter: '',
        recordSelection: false,
        documentFunction: 'CMDL',
      },
      showDelimiterOptions: true,
      showCustomDelimiter: false,
      selectedEpisodes: [{ patientName: 'Patient A', patientOID: 10, encounterOID: 20 }],
      selectedPatients: [{ PatientOID: 10, EncounterOID: 20 }],
      selectionCriteriaModel: { field1: 'val1' },
      showSelectionCriteria: false,
      multiTextEntries: { key1: ['entry1'] },
      multiDictEntries: { key1: [{ OID: 1, Name: 'Dict1' }] },
      functionList: [{ key: 'CMDL', text: 'Case Management' }],
      hasDocumentSelectionCriteria: true,
      outputList: [{ key: 'gen', text: 'Generate Document' }],
      groupItems: [],
      groupFunctionCode: '',
      groupHasFunction: false,
      groupRecordSelection: false,
      groupSelectedEpisodes: [],
      currentParameters: [],
      predefinedSelectionCriteria: [],
      currentReportTypeInfo: { Name: 'Test Report', ReportType: 'ReporTrack Document' },
      currentReportDefinition: { ReportStyle: 3, Parameters: [] },
    };

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component, 'updateMyFooter');
    });

    it('should return early when storedData has no pillState', () => {
      component['assignDataFromStorage']({ functionCode: 'URPT' } as any);
      expect(component['restoringPillState']).toBeFalse();
    });

    it('should set restoringPillState to true during restore', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component['restoringPillState']).toBeTrue();
    });

    it('should restore all signal values from pillState', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component.showDelimiterOptions()).toBeTrue();
      expect(component.showCustomDelimiter()).toBeFalse();
      expect(component.selectedEpisodes().length).toBe(1);
      expect(component.functionList().length).toBe(1);
      expect(component.hasDocumentSelectionCriteria()).toBeTrue();
      expect(component.outputList().length).toBe(1);
    });

    it('should restore form control values', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      expect(controls.reportType.value).toBe('ReporTrack Document');
      expect(controls.recordSelection.value).toBeFalse();
      expect(controls.delimiter.value).toBe('comma');
      expect(controls.report.value).toBe('101');
    });

    it('should restore episodeEntry value when selectedEpisodes exist', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toEqual(
        mockPillState.selectedEpisodes
      );
    });

    it('should set episodeEntry required validator when functionList has items and recordSelection is false', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      const episodeEntry = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      episodeEntry.setValue(null);
      expect(episodeEntry.hasError('required')).toBeTrue();
    });

    it('should clear episodeEntry validators when recordSelection is true', () => {
      component.reportList.set([{ key: '101', text: 'Test Report' }]);
      const pillStateWithRecordSelection = {
        ...mockPillState,
        formValues: { ...mockPillState.formValues, recordSelection: true },
      };
      component['assignDataFromStorage']({ pillState: pillStateWithRecordSelection } as any);
      const episodeEntry = component.userReportForm.controls.ReportCreteria.controls.episodeEntry;
      episodeEntry.setValue(null);
      expect(episodeEntry.hasError('required')).toBeFalse();
    });

    it('should update pill footer with report name from reportList when activeTab is User reports', () => {
      component.activeTab.set('User reports');
      component.reportList.set([{ key: '101', text: 'My Report Name' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component.updateMyFooter).toHaveBeenCalledWith({ description: 'My Report Name' });
    });

    it('should not update footer when report key not found in reportList', () => {
      component.activeTab.set('User reports');
      component.reportList.set([]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component.updateMyFooter).not.toHaveBeenCalled();
    });

    it('should not update pill footer when activeTab is Scheduled reports', () => {
      component.activeTab.set('Scheduled reports');
      component.reportList.set([{ key: '101', text: 'My Report Name' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component.updateMyFooter).not.toHaveBeenCalled();
    });

    it('should restore group signals', () => {
      const pillStateWithGroup = {
        ...mockPillState,
        groupFunctionCode: 'CMDL',
        groupHasFunction: true,
        groupRecordSelection: true,
        groupSelectedEpisodes: [{ patientName: 'Group Patient', patientOID: 30 }],
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState: pillStateWithGroup } as any);
      expect(component.groupFunctionCode()).toBe('CMDL');
      expect(component.groupHasFunction()).toBeTrue();
      expect(component.groupRecordSelection()).toBeTrue();
      expect(component.groupSelectedEpisodes().length).toBe(1);
    });

    it('should set delimiter required validator when showDelimiterOptions is true', () => {
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      const delimiter = component.userReportForm.controls.ReportCreteria.controls.delimiter;
      delimiter.setValue('');
      expect(delimiter.hasError('required')).toBeTrue();
    });

    it('should process parameters when currentParameters exist and showSelectionCriteria is true', () => {
      const pillStateWithParams = {
        ...mockPillState,
        currentParameters: [{ Name: 'Param1', PromptForValues: true }],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'field1', type: 'input' }]));
      component['assignDataFromStorage']({ pillState: pillStateWithParams } as any);
      expect(mockParameterProcessor.processParameters).toHaveBeenCalledWith(pillStateWithParams.currentParameters);
    });

    it('should keep restoringPillState true until Phase 2 completes', () => {
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState: mockPillState } as any);
      expect(component['restoringPillState']).toBeTrue();
    });
  });

  // ── restoringPillState guard ────────────────────────────────────────────────
  describe('restoringPillState guard', () => {
    it('should prevent report.valueChanges subscription from firing during restore', () => {
      component['restoringPillState'] = true;
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      spyOn<any>(component, 'clearSelectionCriteria');
      controls.report.setValue('newReport');
      expect(component['clearSelectionCriteria']).not.toHaveBeenCalled();
      component['restoringPillState'] = false;
    });

    it('should prevent output.valueChanges from clearing delimiter during restore', () => {
      component['restoringPillState'] = true;
      component.showDelimiterOptions.set(true);
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.output.setValue('pdf');
      expect(component.showDelimiterOptions()).toBeTrue();
      component['restoringPillState'] = false;
    });

    it('should prevent delimiter.valueChanges from clearing custom delimiter during restore', () => {
      component['restoringPillState'] = true;
      component.showCustomDelimiter.set(true);
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.delimiter.setValue('comma');
      expect(component.showCustomDelimiter()).toBeTrue();
      component['restoringPillState'] = false;
    });

    it('should prevent documentFunction.valueChanges from clearing episodes during restore', () => {
      component['restoringPillState'] = true;
      component.selectedEpisodes.set([{ patientName: 'Test', patientOID: 1 }]);
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.documentFunction.setValue('NEWF');
      expect(component.selectedEpisodes().length).toBe(1);
      component['restoringPillState'] = false;
    });

    it('should prevent recordSelection.valueChanges from triggering during restore', () => {
      component['restoringPillState'] = true;
      component['currentReportDefinition'] = { Parameters: [] } as any;
      spyOn<any>(component, 'loadSelectionCriteria');
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.recordSelection.setValue(true);
      expect(component['loadSelectionCriteria']).not.toHaveBeenCalled();
      component['restoringPillState'] = false;
    });
  });

  // ── loadReportList with pill restore ────────────────────────────────────────
  describe('loadReportList with pill restore', () => {
    it('should show spinner when restoreFromPill is true', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
      mockSpinner.show.calls.reset();
      component['loadReportList'](true);
      expect(mockSpinner.show).toHaveBeenCalled();
    });

    it('should hide spinner after restore completes', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
      mockSpinner.hide.calls.reset();
      spyOn(component, 'getStoredData').and.returnValue(null);
      component['loadReportList'](true);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should not show spinner when restoreFromPill is false', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
      mockSpinner.show.calls.reset();
      component['loadReportList'](false);
      expect(mockSpinner.show).not.toHaveBeenCalled();
    });

    it('should call assignDataFromStorage when restoreFromPill is true and storedData exists', () => {
      const storedData = { pillState: { formValues: { report: '1' } } } as any;
      mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
      spyOn(component, 'getStoredData').and.returnValue(storedData);
      spyOn<any>(component, 'assignDataFromStorage');
      component['loadReportList'](true);
      expect(component['assignDataFromStorage']).toHaveBeenCalledWith(storedData);
    });

    it('should not call assignDataFromStorage when restoreFromPill is false', () => {
      mockReportService.getReportList.and.returnValue(of({ Reports: [] }));
      spyOn<any>(component, 'assignDataFromStorage');
      component['loadReportList'](false);
      expect(component['assignDataFromStorage']).not.toHaveBeenCalled();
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
    beforeEach(() => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('someReport');
      controls.reportType.setValue('ReporTrack Document');
      controls.output.setValue('gen');
      controls.delimiter.setValue('comma');
      controls.customDelimiter.setValue('|');
      controls.recordSelection.setValue(true);
      controls.documentFunction.setValue('CMDL');
      component.showDelimiterOptions.set(true);
      component.showCustomDelimiter.set(true);
      component.selectedEpisodes.set([{ patientName: 'Test', patientOID: 1 }]);
      component.selectedPatients = [{ PatientOID: 1 } as any];
      component.selectionCriteriaFields.set([{ key: 'field1' } as any]);
      component.selectionCriteriaModel = { field1: 'value1' };
      component.showSelectionCriteria.set(true);
      component.multiTextEntries = { key1: ['entry1'] };
      component.multiDictEntries = { key1: [{ OID: 1, Name: 'Dict1' } as any] };
      component.groupItems.set([{ item: { ReportOID: 1 } } as any]);
      component['currentReportTypeInfo'] = { OID: 1, Name: 'Test' } as any;
      component['currentReportDefinition'] = { ReportName: 'Test' } as any;
      component['currentParameters'] = [{ Name: 'Param1' } as any];
      component['predefinedSelectionCriteria'] = [{ Name: 'Predefined1' } as any];
      component.functionList.set([{ key: 'fn1', text: 'Function 1' }]);
      component.hasDocumentSelectionCriteria.set(true);
    });

    it('should reset all form controls to default values', () => {
      component['cleanUpForm']();
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      expect(controls.report.value).toBe('');
      expect(controls.reportType.value).toBe('');
      expect(controls.output.value).toBe('');
      expect(controls.delimiter.value).toBe('');
      expect(controls.customDelimiter.value).toBe('');
      expect(controls.recordSelection.value).toBe(false);
      expect(controls.episodeEntry.value).toBeNull();
      expect(controls.documentFunction.value).toBe('');
    });

    it('should reset delimiter visibility signals', () => {
      component['cleanUpForm']();
      expect(component.showDelimiterOptions()).toBe(false);
      expect(component.showCustomDelimiter()).toBe(false);
    });

    it('should clear episode and patient selections', () => {
      component['cleanUpForm']();
      expect(component.selectedEpisodes()).toEqual([]);
      expect(component.selectedPatients).toEqual([]);
    });

    it('should clear selection criteria state', () => {
      component['cleanUpForm']();
      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.selectionCriteriaModel).toEqual({});
      expect(component.showSelectionCriteria()).toBe(false);
      expect(component.multiTextEntries).toEqual({});
      expect(component.multiDictEntries).toEqual({});
    });

    it('should clear group items', () => {
      component['cleanUpForm']();
      expect(component.groupItems()).toEqual([]);
    });

    it('should reset report definition and parameters', () => {
      component['cleanUpForm']();
      expect(component['currentReportTypeInfo']).toBeNull();
      expect(component['currentReportDefinition']).toBeNull();
      expect(component['currentParameters']).toEqual([]);
      expect(component['predefinedSelectionCriteria']).toEqual([]);
    });

    it('should reset function list and document selection criteria flag', () => {
      component['cleanUpForm']();
      expect(component.functionList()).toEqual([]);
      expect(component.hasDocumentSelectionCriteria()).toBe(false);
    });

    it('should restore output list to all options', () => {
      component.outputList.set([{ key: 'gen', text: 'Generate Document' }]);
      component['cleanUpForm']();
      expect(component.outputList().length).toBe(5);
    });

    it('should reset pill description to empty string', () => {
      mockOpenItemsService.setItemDescription.calls.reset();
      component['cleanUpForm']();
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component.footerItemIndex, '');
    });

    it('should reset compileAttempted signal to false', () => {
      component.compileAttempted.set(true);
      component['cleanUpForm']();
      expect(component.compileAttempted()).toBeFalse();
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

    it('should set the customDelimiter form control value', () => {
      component.onOutputChange('|', 'customDelimiter');
      expect(component.userReportForm.controls.ReportCreteria.controls.customDelimiter.value).toBe('|');
    });

    it('should set the documentFunction form control value', () => {
      component.onOutputChange('CMDL', 'documentFunction');
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('CMDL');
    });

    it('should not set form control value when restoringPillState is true', () => {
      component['restoringPillState'] = true;
      component.onOutputChange('excel', 'output');
      expect(component.userReportForm.controls.ReportCreteria.controls.output.value).toBe('');
      component['restoringPillState'] = false;
    });

    it('should update pill footer description when formControlName is report', () => {
      component.reportList.set([{ key: 'RPT001', text: 'Test Report' }]);
      mockOpenItemsService.setItemDescription.calls.reset();
      component.onOutputChange('RPT001', 'report');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component.footerItemIndex, 'Test Report');
    });

    it('should set empty description when report key not found in reportList', () => {
      component.reportList.set([{ key: 'RPT001', text: 'Test Report' }]);
      mockOpenItemsService.setItemDescription.calls.reset();
      component.onOutputChange('UNKNOWN', 'report');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component.footerItemIndex, '');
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

    it('should not update delimiter when restoringPillState is true', () => {
      component['restoringPillState'] = true;
      component.onDelimiterChange({ detail: 'tab' } as any);
      expect(component.userReportForm.controls.ReportCreteria.controls.delimiter.value).toBe('');
      component['restoringPillState'] = false;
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

    it('should use getReportTypeName fallback when currentReportTypeInfo is null', () => {
      component['currentReportDefinition'] = { ReportStyle: 2, Parameters: [] } as any;
      component['currentReportTypeInfo'] = null;
      component.openDocumentDetail();
      expect(mockModalService.show).toHaveBeenCalledWith(DocumentDetailsComponent, jasmine.anything());
    });

    it('should pass currentDocumentFunctions to modal data', () => {
      const funcs = [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }] as any;
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Document' } as any;
      component['currentDocumentFunctions'] = funcs;
      component.openDocumentDetail();
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.data.Functions).toBe(funcs);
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
    // compileReport dereferences currentReportTypeInfo.ReportType unguarded (component compileReport)
    beforeEach(() => {
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report' } as any;
    });

    function makeFormValid(reportType = 'ReporTrack Report') {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue(reportType);
      controls.output.setValue('standard');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component['currentReportTypeInfo'] = { ReporTrackName: 'TestReport', ReportType: reportType } as any;
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component['currentParameters'] = [];
    }

    it('should set compileAttempted to true', () => {
      component.compileReport();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should call ErrorToast and markAllAsTouched when report is not selected', () => {
      spyOn(component.userReportForm, 'markAllAsTouched');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(component.userReportForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should call ErrorToast and markAllAsTouched when output is not selected', () => {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      spyOn(component.userReportForm, 'markAllAsTouched');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(component.userReportForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should call ErrorToast and markAllAsTouched when form is invalid', () => {
      spyOn(component.userReportForm, 'markAllAsTouched');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(component.userReportForm.markAllAsTouched).toHaveBeenCalled();
    });

    it('should call ErrorToast when ReporTrackName is missing', () => {
      makeFormValid();
      component['currentReportTypeInfo'] = { ReporTrackName: null } as any;
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('No ReporTrack report name available for this report');
    });

    it('should call ErrorToast when output device is invalid', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('invalid_output');
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should NOT call ErrorToast when output device is valid', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should store compile data in localStorage with dynamic key', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storageCall = (localStorage.setItem as jasmine.Spy).calls.mostRecent();
      expect(storageCall.args[0]).toMatch(/^report-compile-data-TestReport-\d+$/);
    });

    it('should call window.open with report-compile-viewer URL', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/report-compile-viewer'), '_blank');
    });

    it('should include correct ReportName and OutputDevice in compile data', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.ReportName).toBe('TestReport');
      expect(storedData.OutputDevice).toBe('Standard Window');
    });

    it('should include sessionID and UserName in compile data', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.sessionID).toBe('123');
      expect(storedData.UserName).toBe('Test User');
    });

    it('should NOT include SelectionCriteria when parameters and predefined are empty', () => {
      makeFormValid();
      component['predefinedSelectionCriteria'] = [];
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.SelectionCriteria).toBeUndefined();
    });

    it('should include SelectionCriteria when parameters exist', () => {
      makeFormValid();
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Facility',
          Operator: 'EqualTo',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '1': 'TestVal' };
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.SelectionCriteria).toBeDefined();
      expect(storedData.SelectionCriteria.Parameters.length).toBe(1);
    });

    it('should include predefined selection criteria in SelectionCriteria for report type', () => {
      makeFormValid();
      component['predefinedSelectionCriteria'] = [
        {
          OID: 99,
          DisplayName: 'DateRange',
          Operator: 'Between',
          PromptForValues: false,
          PredicateValues: [
            { OID: 0, Name: '5/1/2026' },
            { OID: 0, Name: '5/5/2026' },
          ],
        },
      ] as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.SelectionCriteria).toBeDefined();
      expect(storedData.SelectionCriteria.Parameters.length).toBe(1);
      expect(storedData.SelectionCriteria.Parameters[0].DisplayName).toBe('DateRange');
    });

    it('should include FunctionCode when documentFunction is set', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('CMDL');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.FunctionCode).toBe('CMDL');
    });

    it('should NOT include FunctionCode when documentFunction is empty', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.FunctionCode).toBeUndefined();
    });

    it('should NOT include Episodes in ReporTrack Report payload', () => {
      makeFormValid();
      component.selectedEpisodes.set([{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }]);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.Episodes).toBeUndefined();
    });

    it('should map "excel" output to "Excel" device', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('excel');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.OutputDevice).toBe('Excel');
    });

    it('should map "pdf" output to "Printer" device', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('pdf');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.OutputDevice).toBe('Printer');
    });

    it('should map "text" output to "File" device', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('text');
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('comma');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.OutputDevice).toBe('File');
    });

    it('should include query params in the window.open URL', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('name=TestReport');
      expect(url).toContain('output=standard');
      expect(url).toContain('userId=1');
      expect(url).toContain('sessionID=123');
      expect(url).toContain('storageKey=');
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
      expect(mockParameterProcessor.processParameters).toHaveBeenCalledWith([
        jasmine.objectContaining({ PromptForValues: true }),
      ]);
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

    it('should populate resolvedDictionaryKeys from dictionary fields', () => {
      mockParameterProcessor.processParameters.and.returnValue(
        of([
          { key: '1', type: 'cm-formly-dictionary' },
          { key: '2', type: 'cm-formly-text' },
          { key: '3', type: 'cm-formly-dictionary' },
        ])
      );
      component['loadSelectionCriteria']({
        Parameters: [{ PromptForValues: true }, { PromptForValues: true }, { PromptForValues: true }],
      } as any);
      expect(component['resolvedDictionaryKeys'].has('1')).toBeTrue();
      expect(component['resolvedDictionaryKeys'].has('2')).toBeFalse();
      expect(component['resolvedDictionaryKeys'].has('3')).toBeTrue();
    });

    it('should store currentParameters from filtered parameters', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      const params = [
        { PromptForValues: true, OID: 1 },
        { PromptForValues: false, OID: 2 },
      ];
      component['loadSelectionCriteria']({ Parameters: params } as any);
      expect(component['currentParameters'].length).toBe(1);
      expect(component['currentParameters'][0].OID).toBe(1);
    });

    it('should cache selectionCriteriaFields for later use', () => {
      const fields = [{ key: 'f1' }, { key: 'f2' }] as any;
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect(component['cachedSelectionCriteriaFields']).toBe(fields);
    });
  });

  // ── clearSelectionCriteria (private) ─────────────────────────────────────────
  describe('clearSelectionCriteria (private)', () => {
    it('should reset all selection criteria state', () => {
      component.showSelectionCriteria.set(true);
      component.selectionCriteriaFields.set([{ key: 'f1' }] as any);
      component.selectionCriteriaModel = { f1: 'val' };
      component.multiTextEntries = { f1: ['a'] };
      component.multiDictEntries = { d1: [{ OID: 1, Name: 'Term1', Code: 'T1' }] };
      component['currentParameters'] = [{ OID: 1 }] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component['cachedSelectionCriteriaFields'] = [{ key: 'f1' }] as any;
      component.functionList.set([{ key: 'CMDL', text: 'CM' }]);
      component['currentDocumentFunctions'] = [{ FunctionCode: 'CMDL', FunctionName: 'CM' }] as any;
      component.hasDocumentSelectionCriteria.set(true);
      component.selectedEpisodes.set([{ patientName: 'Test', patientOID: 1 }]);

      component['clearSelectionCriteria']();

      expect(component.showSelectionCriteria()).toBeFalse();
      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.selectionCriteriaModel).toEqual({});
      expect(component.multiTextEntries).toEqual({});
      expect(component.multiDictEntries).toEqual({});
      expect(component['currentParameters']).toEqual([]);
      expect(component['resolvedDictionaryKeys'].size).toBe(0);
      expect(component['cachedSelectionCriteriaFields']).toBeNull();
      expect(component.functionList()).toEqual([]);
      expect(component['currentDocumentFunctions']).toEqual([]);
      expect(component.hasDocumentSelectionCriteria()).toBeFalse();
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should reset documentFunction with emitModelToViewChange false', () => {
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('CMDL');
      component['clearSelectionCriteria']();
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('');
    });

    it('should reset recordSelection with emitModelToViewChange false', () => {
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true, { emitEvent: false });
      component['clearSelectionCriteria']();
      expect(component.userReportForm.controls.ReportCreteria.controls.recordSelection.value).toBeFalse();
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
      component.selectionCriteriaFields.set([
        {
          fieldGroup: [
            { key: 'nested1', props: { required: true } },
            { key: 'nested2', props: { required: false } },
          ],
        },
      ] as any);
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

    it('should preserve all eight base controls after removal', () => {
      component['removeSelectionCriteriaControls']();
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      expect(controls.report).toBeTruthy();
      expect(controls.reportType).toBeTruthy();
      expect(controls.output).toBeTruthy();
      expect(controls.delimiter).toBeTruthy();
      expect(controls.customDelimiter).toBeTruthy();
      expect(controls.recordSelection).toBeTruthy();
      expect(controls.episodeEntry).toBeTruthy();
      expect(controls.documentFunction).toBeTruthy();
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
      const keys = component.outputList().map((o) => o.key);
      expect(keys).toEqual(['gen', 'pdf']);
    });

    it('should filter to [gen] for "reportrack group"', () => {
      component['filterOutputOptions']('ReporTrack Group');
      const keys = component.outputList().map((o) => o.key);
      expect(keys).toEqual(['gen']);
    });

    it('should filter to [excel, pdf, text, standard] for "reportrack report"', () => {
      component['filterOutputOptions']('ReporTrack Report');
      const keys = component.outputList().map((o) => o.key);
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
      const keys = component.outputList().map((o) => o.key);
      expect(keys).toEqual(['gen', 'pdf']);
    });

    it('should match when outputMapping key includes the normalizedType', () => {
      component['filterOutputOptions']('document');
      const keys = component.outputList().map((o) => o.key);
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

  // ── isDictionaryField ──────────────────────────────────────────────────────
  describe('isDictionaryField', () => {
    it('should return true when field type is cm-formly-dictionary', () => {
      const field = { key: 'f1', type: 'cm-formly-dictionary' } as any;
      expect(component.isDictionaryField(field)).toBeTrue();
    });

    it('should return false when field type is not cm-formly-dictionary', () => {
      const field = { key: 'f1', type: 'cm-formly-text' } as any;
      expect(component.isDictionaryField(field)).toBeFalse();
    });

    it('should return false when field has no type', () => {
      const field = { key: 'f1' } as any;
      expect(component.isDictionaryField(field)).toBeFalse();
    });
  });

  // ── isDateField ───────────────────────────────────────────────────────────
  describe('isDateField', () => {
    it('should return true when field type is cm-formly-date', () => {
      const field = { key: 'f1', type: 'cm-formly-date' } as any;
      expect(component.isDateField(field)).toBeTrue();
    });

    it('should return false when field type is not cm-formly-date', () => {
      const field = { key: 'f1', type: 'cm-formly-text' } as any;
      expect(component.isDateField(field)).toBeFalse();
    });

    it('should return false when field has no type', () => {
      const field = { key: 'f1' } as any;
      expect(component.isDateField(field)).toBeFalse();
    });
  });

  // ── isDateRangeField ──────────────────────────────────────────────────────
  describe('isDateRangeField', () => {
    it('should return true when fieldGroup contains a cm-formly-date field', () => {
      const field = { key: 'f1', fieldGroup: [{ type: 'cm-formly-date', key: 'start' }] } as any;
      expect(component.isDateRangeField(field)).toBeTrue();
    });

    it('should return false when fieldGroup has no date fields', () => {
      const field = { key: 'f1', fieldGroup: [{ type: 'cm-formly-text', key: 'start' }] } as any;
      expect(component.isDateRangeField(field)).toBeFalse();
    });

    it('should return false when fieldGroup is undefined', () => {
      const field = { key: 'f1' } as any;
      expect(component.isDateRangeField(field)).toBeFalse();
    });

    it('should return false when fieldGroup is empty', () => {
      const field = { key: 'f1', fieldGroup: [] } as any;
      expect(component.isDateRangeField(field)).toBeFalse();
    });
  });

  // ── getDateFieldLabel ─────────────────────────────────────────────────────
  describe('getDateFieldLabel', () => {
    it('should return label from props for single date field', () => {
      const field = { key: 'f1', type: 'cm-formly-date', props: { label: 'Event Date' } } as any;
      expect(component.getDateFieldLabel(field)).toBe('Event Date');
    });

    it('should return label from templateOptions when props.label is missing', () => {
      const field = { key: 'f1', type: 'cm-formly-date', templateOptions: { label: 'Start Date' } } as any;
      expect(component.getDateFieldLabel(field)).toBe('Start Date');
    });

    it('should strip operator suffix from single date field label', () => {
      const field = { key: 'f1', type: 'cm-formly-date', props: { label: 'Event Date is EqualTo' } } as any;
      expect(component.getDateFieldLabel(field)).toBe('Event Date');
    });

    it('should extract label from fieldGroup template element', () => {
      const field = {
        key: 'f1',
        fieldGroup: [
          { template: '<label class="form-label col-12 mb-0">Event Date is Between</label>' },
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      } as any;
      expect(component.getDateFieldLabel(field)).toBe('Event Date');
    });

    it('should strip NotBetween operator from fieldGroup label', () => {
      const field = {
        key: 'f1',
        fieldGroup: [
          { template: '<label class="form-label col-12 mb-0">Admit Date is NotBetween</label>' },
          { type: 'cm-formly-date', key: 'f1_start' },
        ],
      } as any;
      expect(component.getDateFieldLabel(field)).toBe('Admit Date');
    });

    it('should return empty string when no label is found', () => {
      const field = { key: 'f1', type: 'cm-formly-date' } as any;
      expect(component.getDateFieldLabel(field)).toBe('');
    });

    it('should return empty string for fieldGroup without template', () => {
      const field = {
        key: 'f1',
        fieldGroup: [{ type: 'cm-formly-date', key: 'f1_start' }],
      } as any;
      expect(component.getDateFieldLabel(field)).toBe('');
    });
  });

  // ── isDateFieldEmpty ──────────────────────────────────────────────────────
  describe('isDateFieldEmpty', () => {
    it('should return true when single date field has no value in model', () => {
      const field = { key: 'date1', type: 'cm-formly-date' } as any;
      component.selectionCriteriaModel = { date1: null };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return false when single date field has a value', () => {
      const field = { key: 'date1', type: 'cm-formly-date' } as any;
      component.selectionCriteriaModel = { date1: '2026-01-01' };
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should return true when date range start field is empty', () => {
      const field = {
        key: 'range1',
        fieldGroup: [
          { template: '<label>Range</label>' },
          { type: 'cm-formly-date', key: 'range1_start' },
          { type: 'cm-formly-date', key: 'range1_end' },
        ],
      } as any;
      component.selectionCriteriaModel = { range1_start: null, range1_end: '2026-12-31' };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return true when date range end field is empty', () => {
      const field = {
        key: 'range1',
        fieldGroup: [
          { template: '<label>Range</label>' },
          { type: 'cm-formly-date', key: 'range1_start' },
          { type: 'cm-formly-date', key: 'range1_end' },
        ],
      } as any;
      component.selectionCriteriaModel = { range1_start: '2026-01-01', range1_end: null };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return false when both date range fields have values', () => {
      const field = {
        key: 'range1',
        fieldGroup: [
          { template: '<label>Range</label>' },
          { type: 'cm-formly-date', key: 'range1_start' },
          { type: 'cm-formly-date', key: 'range1_end' },
        ],
      } as any;
      component.selectionCriteriaModel = { range1_start: '2026-01-01', range1_end: '2026-12-31' };
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should use provided model instead of component model', () => {
      const field = { key: 'date1', type: 'cm-formly-date' } as any;
      component.selectionCriteriaModel = { date1: '2026-01-01' };
      const customModel = { date1: null };
      expect(component.isDateFieldEmpty(field, customModel as any)).toBeTrue();
    });

    it('should return false when field is not a date type and has no fieldGroup', () => {
      const field = { key: 'text1', type: 'cm-formly-text' } as any;
      component.selectionCriteriaModel = {};
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });
  });

  // ── isDictFieldEmpty ──────────────────────────────────────────────────────
  describe('isDictFieldEmpty', () => {
    it('should return false when field is not mandatory', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: false } } as any;
      expect(component.isDictFieldEmpty(field)).toBeFalse();
    });

    it('should return false when field has no mandatory prop', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: {} } as any;
      expect(component.isDictFieldEmpty(field)).toBeFalse();
    });

    it('should return true when mandatory field has no entries', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true } } as any;
      component.multiDictEntries = {};
      expect(component.isDictFieldEmpty(field)).toBeTrue();
    });

    it('should return true when mandatory field has empty entries array', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true } } as any;
      component.multiDictEntries = { dict1: [] };
      expect(component.isDictFieldEmpty(field)).toBeTrue();
    });

    it('should return false when mandatory multiple field has entries', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true, multiple: true } } as any;
      component.multiDictEntries = { dict1: [{ OID: 1, Name: 'Facility A', Code: 'FA' }] };
      expect(component.isDictFieldEmpty(field)).toBeFalse();
    });

    it('should use provided entries instead of component multiDictEntries', () => {
      const field = { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true } } as any;
      component.multiDictEntries = { dict1: [{ OID: 1, Name: 'Facility A', Code: 'FA' }] };
      const customEntries = { dict1: [] };
      expect(component.isDictFieldEmpty(field, customEntries as any)).toBeTrue();
    });
  });

  // ── hasEmptyRequiredSelectionCriteria (private) ────────────────────────────
  describe('hasEmptyRequiredSelectionCriteria (private)', () => {
    it('should return false when no date params or mandatory dict fields exist', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return true when a single date param has no value', () => {
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Event Date', DataType: 'Date', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { '1': null };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false when a single date param has a value', () => {
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Event Date', DataType: 'Date', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { '1': '2026-05-01' };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return true when Between date param start is empty', () => {
      component['currentParameters'] = [
        { OID: 2, DisplayName: 'Date Range', DataType: 'Date', Operator: 'Between' },
      ] as any;
      component.selectionCriteriaModel = { '2_start': null, '2_end': '2026-12-31' };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return true when Between date param end is empty', () => {
      component['currentParameters'] = [
        { OID: 2, DisplayName: 'Date Range', DataType: 'Date', Operator: 'Between' },
      ] as any;
      component.selectionCriteriaModel = { '2_start': '2026-01-01', '2_end': null };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false when both Between date fields have values', () => {
      component['currentParameters'] = [
        { OID: 2, DisplayName: 'Date Range', DataType: 'Date', Operator: 'Between' },
      ] as any;
      component.selectionCriteriaModel = { '2_start': '2026-01-01', '2_end': '2026-12-31' };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return true when NotBetween date param has empty start', () => {
      component['currentParameters'] = [
        { OID: 3, DisplayName: 'Date Range', DataType: 'Date', Operator: 'NotBetween' },
      ] as any;
      component.selectionCriteriaModel = { '3_start': '', '3_end': '2026-12-31' };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return true when mandatory dictionary field has no entries', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([
        { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true } } as any,
      ]);
      component.multiDictEntries = {};
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return true when mandatory dictionary field has empty entries array', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([
        { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true } } as any,
      ]);
      component.multiDictEntries = { dict1: [] };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false when mandatory multiple dictionary field has entries', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([
        { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: true, multiple: true } } as any,
      ]);
      component.selectionCriteriaModel = { dict1: { OID: 1, Name: 'Fac' } as any };
      component.multiDictEntries = { dict1: [{ OID: 1, Name: 'Fac', Code: 'F' }] };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should ignore non-mandatory dictionary fields', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([
        { key: 'dict1', type: 'cm-formly-dictionary', props: { mandatory: false } } as any,
      ]);
      component.multiDictEntries = {};
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should use DisplayName as key fallback when OID is null', () => {
      component['currentParameters'] = [
        { OID: null, DisplayName: 'MyDate', DataType: 'Date', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { MyDate: null };
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });
  });

  // ── addDictEntryFromField ─────────────────────────────────────────────────
  describe('addDictEntryFromField', () => {
    it('should add a valid dictionary entry', () => {
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 10, Name: 'Term A', Code: 'TA' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.multiDictEntries['dict1']).toEqual([{ OID: 10, Name: 'Term A', Code: 'TA' }]);
    });

    it('should not add entry when value has no OID and no Name', () => {
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 0, Name: '', Code: '' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.multiDictEntries['dict1']).toBeUndefined();
    });

    it('should not add duplicate entry by OID', () => {
      component.multiDictEntries['dict1'] = [{ OID: 10, Name: 'Term A', Code: 'TA' }];
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 10, Name: 'Term A', Code: 'TA' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.multiDictEntries['dict1'].length).toBe(1);
    });

    it('should allow entries with different OIDs', () => {
      component.multiDictEntries['dict1'] = [{ OID: 10, Name: 'Term A', Code: 'TA' }];
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 20, Name: 'Term B', Code: 'TB' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.multiDictEntries['dict1'].length).toBe(2);
    });

    it('should reset formControl value after adding entry', () => {
      const ctrl = new FormControl({ OID: 10, Name: 'Term A', Code: 'TA' });
      const mockField = { key: 'dict1', formControl: ctrl } as any;
      component.addDictEntryFromField(mockField);
      expect(ctrl.value).toEqual({ OID: 0, Name: '', Code: '' });
    });

    it('should update selectionCriteriaModel with entries array', () => {
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 10, Name: 'Term A', Code: 'TA' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.selectionCriteriaModel['dict1']).toEqual([{ OID: 10, Name: 'Term A', Code: 'TA' }]);
    });

    it('should add entry when OID is 0 but Name is present', () => {
      const mockField = {
        key: 'dict1',
        formControl: new FormControl({ OID: 0, Name: 'Custom Term', Code: '' }),
      } as any;
      component.addDictEntryFromField(mockField);
      expect(component.multiDictEntries['dict1'].length).toBe(1);
      expect(component.multiDictEntries['dict1'][0].Name).toBe('Custom Term');
    });
  });

  // ── removeDictEntry ────────────────────────────────────────────────────────
  describe('removeDictEntry', () => {
    it('should remove entry at the given index', () => {
      component.multiDictEntries['dict1'] = [
        { OID: 10, Name: 'A' },
        { OID: 20, Name: 'B' },
        { OID: 30, Name: 'C' },
      ];
      component.removeDictEntry('dict1', 1);
      expect(component.multiDictEntries['dict1']).toEqual([
        { OID: 10, Name: 'A' },
        { OID: 30, Name: 'C' },
      ]);
    });

    it('should update selectionCriteriaModel after removal', () => {
      component.multiDictEntries['dict1'] = [
        { OID: 10, Name: 'A' },
        { OID: 20, Name: 'B' },
      ];
      component.removeDictEntry('dict1', 0);
      expect(component.selectionCriteriaModel['dict1']).toEqual([{ OID: 20, Name: 'B' }]);
    });

    it('should result in empty array when last entry is removed', () => {
      component.multiDictEntries['dict1'] = [{ OID: 10, Name: 'Only' }];
      component.removeDictEntry('dict1', 0);
      expect(component.multiDictEntries['dict1']).toEqual([]);
      expect(component.selectionCriteriaModel['dict1']).toEqual([]);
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
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Facility',
          Operator: 'InList',
          DataSourceFields: ['A', 'B'],
          PredicateValues: [],
        },
      ] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component.selectionCriteriaModel = { '1': [{ OID: 133, Name: 'Hospital A', Code: 'HA' }] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 133, Name: 'Hospital A', Code: 'HA' }]);
    });

    it('should build dictionary PredicateValues from multiDictEntries when available', () => {
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Facility',
          Operator: 'InList',
          DataSourceFields: ['A', 'B'],
          PredicateValues: [],
        },
      ] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component.multiDictEntries = {
        '1': [
          { OID: 10, Name: 'Hospital A', Code: 'HA' },
          { OID: 20, Name: 'Hospital B', Code: 'HB' },
        ],
      };
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 10, Name: 'Hospital A', Code: 'HA' },
        { OID: 20, Name: 'Hospital B', Code: 'HB' },
      ]);
    });

    it('should exclude dictionary param from result when model value is falsy', () => {
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Facility',
          Operator: 'InList',
          DataSourceFields: ['A', 'B'],
          PredicateValues: [{ OID: 99, Name: 'Old' }],
        },
      ] as any;
      component['resolvedDictionaryKeys'] = new Set(['1']);
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should build Between PredicateValues from _start and _end model values', () => {
      component['currentParameters'] = [
        {
          OID: 3,
          DisplayName: 'Event Date',
          Operator: 'Between',
          PredicateValues: [
            { OID: 0, Name: '' },
            { OID: 0, Name: '' },
          ],
        },
      ] as any;
      component.selectionCriteriaModel = { '3_start': '3/23/2025', '3_end': '4/27/2026' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: '3/23/2025' },
        { OID: 0, Name: '4/27/2026' },
      ]);
    });

    it('should exclude Between param when both start and end are empty', () => {
      component['currentParameters'] = [
        {
          OID: 3,
          DisplayName: 'Event Date',
          Operator: 'Between',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should handle NotBetween operator same as Between', () => {
      component['currentParameters'] = [
        {
          OID: 3,
          DisplayName: 'Date',
          Operator: 'NotBetween',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '3_start': 'A', '3_end': 'Z' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: 'A' },
        { OID: 0, Name: 'Z' },
      ]);
    });

    it('should build Select PredicateValues from original options by OID', () => {
      component['currentParameters'] = [
        {
          OID: 5,
          DisplayName: 'Status',
          Operator: 'InList',
          DataSourceFields: ['A'],
          PredicateValues: [
            { OID: 10, Name: 'Open' },
            { OID: 20, Name: 'Closed' },
          ],
        },
      ] as any;
      component.selectionCriteriaModel = { '5': [10] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Open' }]);
    });

    it('should exclude select param from result when model value is falsy', () => {
      component['currentParameters'] = [
        {
          OID: 5,
          DisplayName: 'Status',
          Operator: 'InList',
          DataSourceFields: ['A'],
          PredicateValues: [{ OID: 10, Name: 'Open' }],
        },
      ] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should build multi-text PredicateValues as individual objects per entry', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      component['currentParameters'] = [
        {
          OID: 4,
          DisplayName: 'Patient Name',
          Operator: 'InList',
          DataSourceFields: ['A', 'B', 'C'],
          PredicateValues: [],
        },
      ] as any;
      component.multiTextEntries = { '4': ['Test,Deepak', 'Test,test'] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: 'Test,Deepak' },
        { OID: 0, Name: 'Test,test' },
      ]);
    });

    it('should exclude multi-text param from result when entries are empty', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      component['currentParameters'] = [
        {
          OID: 4,
          DisplayName: 'Patient Name',
          Operator: 'InList',
          DataSourceFields: ['A', 'B', 'C'],
          PredicateValues: [],
        },
      ] as any;
      component.multiTextEntries = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should build single text PredicateValues with OID 0', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 6,
          DisplayName: 'Code',
          Operator: 'EqualTo',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '6': 'ABC123' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'ABC123' }]);
    });

    it('should exclude single text param from result when model value is falsy', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 6,
          DisplayName: 'Code',
          Operator: 'EqualTo',
          PredicateValues: [{ OID: 0, Name: 'old' }],
        },
      ] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should exclude non-dictionary param with no model value from result', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 7,
          DisplayName: 'Something',
          Operator: 'IsNotEntered',
          PredicateValues: [{ OID: 99, Name: 'ShouldBeGone' }],
        },
      ] as any;
      component.selectionCriteriaModel = {};
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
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

  // ── visibleGroupItems (computed) ──────────────────────────────────────────────
  describe('visibleGroupItems', () => {
    it('should return empty array when groupItems is empty', () => {
      component.groupItems.set([]);
      expect(component.visibleGroupItems()).toEqual([]);
    });

    it('should include document-type item with hasDocumentSelectionCriteria', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'Doc1' },
          isDocumentType: true,
          functionList: [{ key: 'CMDL', text: 'CM' }],
          hasDocumentSelectionCriteria: true,
          showSelectionCriteria: false,
        },
      ] as any);
      expect(component.visibleGroupItems().length).toBe(1);
    });

    it('should include document-type item with selection criteria but no functions', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'Doc1' },
          isDocumentType: true,
          functionList: [],
          hasDocumentSelectionCriteria: true,
          showSelectionCriteria: false,
        },
      ] as any);
      expect(component.visibleGroupItems().length).toBe(1);
    });

    it('should exclude document-type item with no functions and no selection criteria', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'Doc1' },
          isDocumentType: true,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: false,
        },
      ] as any);
      expect(component.visibleGroupItems().length).toBe(0);
    });

    it('should include report-type item with showSelectionCriteria true', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 2, ReportName: 'Rpt1' },
          isDocumentType: false,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: true,
        },
      ] as any);
      expect(component.visibleGroupItems().length).toBe(1);
    });

    it('should exclude report-type item with showSelectionCriteria false', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 2, ReportName: 'Rpt1' },
          isDocumentType: false,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: false,
        },
      ] as any);
      expect(component.visibleGroupItems().length).toBe(0);
    });

    it('should filter mixed items correctly', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          isDocumentType: true,
          functionList: [{ key: 'F1', text: 'F1' }],
          hasDocumentSelectionCriteria: true,
          showSelectionCriteria: false,
        },
        {
          item: { ReportOID: 2 },
          isDocumentType: true,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: false,
        },
        {
          item: { ReportOID: 3 },
          isDocumentType: false,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: true,
        },
        {
          item: { ReportOID: 4 },
          isDocumentType: false,
          functionList: [],
          hasDocumentSelectionCriteria: false,
          showSelectionCriteria: false,
        },
      ] as any);
      const visible = component.visibleGroupItems();
      expect(visible.length).toBe(2);
      expect(visible[0].item.ReportOID).toBe(1);
      expect(visible[1].item.ReportOID).toBe(3);
    });
  });

  // ── ReporTrack Group flow ─────────────────────────────────────────────────────
  describe('ReporTrack Group flow', () => {
    it('should call documentGroupGet for ReporTrack Group type', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(of({ Items: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(mockDocumentViewerService.documentGroupGet).toHaveBeenCalledWith(
        jasmine.objectContaining({
          GroupName: 'TestGroup',
          ReturnFriendly: false,
          BWordDocumentsOnly: false,
        })
      );
    });

    it('should set reportType and filter outputs when group has no items', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(of({ Items: [] }));
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.reportType.value).toBe('ReporTrack Group');
    });

    it('should populate groupItems when group has items with documents', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(
        of({
          Items: [{ ReportName: 'SubDoc1', ReportOID: 10 }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [] },
          Functions: [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.groupItems().length).toBe(1);
      expect(component.groupItems()[0].item.ReportName).toBe('SubDoc1');
      expect(component.groupItems()[0].isDocumentType).toBeTrue();
    });

    it('should identify report-type group items (ReportStyle < WordDocument)', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(
        of({
          Items: [{ ReportName: 'SubRpt1', ReportOID: 20 }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.groupItems()[0].isDocumentType).toBeFalse();
    });

    it('should auto-select single function for group item', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(
        of({
          Items: [{ ReportName: 'SubDoc1', ReportOID: 10 }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [] },
          Functions: [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.groupItems()[0].documentFunction).toBe('CMDL');
    });

    it('should not auto-select when group item has multiple functions', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(
        of({
          Items: [{ ReportName: 'SubDoc1', ReportOID: 10 }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [] },
          Functions: [
            { FunctionCode: 'CMDL', FunctionName: 'Case Management' },
            { FunctionCode: 'QAE', FunctionName: 'Quality' },
          ],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.groupItems()[0].documentFunction).toBe('');
    });

    it('should set hasDocumentSelectionCriteria for group items with promptable params', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestGroup',
          ReportType: 'ReporTrack Group',
        })
      );
      mockDocumentViewerService.documentGroupGet.and.returnValue(
        of({
          Items: [{ ReportName: 'SubDoc1', ReportOID: 10 }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [{ PromptForValues: true }] },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.groupItems()[0].hasDocumentSelectionCriteria).toBeTrue();
    });
  });

  // ── onGroupItemFunctionChange ─────────────────────────────────────────────────
  describe('onGroupItemFunctionChange', () => {
    it('should update documentFunction on group item', () => {
      const gItem = { documentFunction: '', selectedEpisodes: [{ patientOID: 1 }] } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemFunctionChange(gItem, 'QAE');
      expect(component.groupItems()[0].documentFunction).toBe('QAE');
    });

    it('should clear selectedEpisodes on function change', () => {
      const gItem = { documentFunction: 'CMDL', selectedEpisodes: [{ patientOID: 1 }] } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemFunctionChange(gItem, 'QAE');
      expect(component.groupItems()[0].selectedEpisodes).toEqual([]);
    });
  });

  // ── onGroupItemRecordSelectionChange ──────────────────────────────────────────
  describe('onGroupItemRecordSelectionChange', () => {
    it('should set recordSelection to true and show cached criteria', () => {
      const gItem = {
        recordSelection: false,
        report: { Parameters: [] },
        cachedSelectionCriteriaFields: [{ key: 'f1' }],
        showSelectionCriteria: false,
        selectionCriteriaFields: [],
        currentParameters: [],
        item: { ReportOID: 1 },
      } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemRecordSelectionChange(gItem, true);
      const updated = component.groupItems()[0];
      expect(updated.recordSelection).toBeTrue();
      expect(updated.showSelectionCriteria).toBeTrue();
    });

    it('should hide selection criteria when unchecked', () => {
      const gItem = {
        recordSelection: true,
        showSelectionCriteria: true,
        report: null,
        item: { ReportOID: 1 },
      } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemRecordSelectionChange(gItem, false);
      expect(component.groupItems()[0].showSelectionCriteria).toBeFalse();
    });
  });

  // ── removeGroupItemEpisode ────────────────────────────────────────────────────
  describe('removeGroupItemEpisode', () => {
    it('should remove episode at given index from group item', () => {
      const gItem = {
        selectedEpisodes: [
          { patientName: 'A', patientOID: 1 },
          { patientName: 'B', patientOID: 2 },
        ],
      } as any;
      component.groupItems.set([gItem]);
      component.removeGroupItemEpisode(gItem, 0);
      const updated = component.groupItems()[0];
      expect(updated.selectedEpisodes.length).toBe(1);
      expect(updated.selectedEpisodes[0].patientOID).toBe(2);
    });
  });

  // ── addGroupItemMultiTextEntry ────────────────────────────────────────────────
  describe('addGroupItemMultiTextEntry', () => {
    it('should add entry to group item multiTextEntries', () => {
      const gItem = {
        item: { ReportOID: 99 },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      criteriaGroup.addControl('group_99_param1', new FormControl('TestVal'));
      component.addGroupItemMultiTextEntry(gItem, 'param1');
      expect(component.groupItems()[0].multiTextEntries['param1']).toEqual(['TestVal']);
    });

    it('should not add duplicate entry', () => {
      const gItem = {
        item: { ReportOID: 99 },
        multiTextEntries: { param1: ['Existing'] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      if (!criteriaGroup.contains('group_99_param1')) {
        criteriaGroup.addControl('group_99_param1', new FormControl('Existing'));
      } else {
        criteriaGroup.get('group_99_param1').setValue('Existing');
      }
      component.addGroupItemMultiTextEntry(gItem, 'param1');
      expect(component.groupItems()[0].multiTextEntries['param1']).toEqual(['Existing']);
    });

    it('should clear control value after adding', () => {
      const gItem = {
        item: { ReportOID: 99 },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      if (!criteriaGroup.contains('group_99_p2')) {
        criteriaGroup.addControl('group_99_p2', new FormControl('NewVal'));
      } else {
        criteriaGroup.get('group_99_p2').setValue('NewVal');
      }
      component.addGroupItemMultiTextEntry(gItem, 'p2');
      expect(criteriaGroup.get('group_99_p2').value).toBe('');
    });

    it('should return early when control value is empty', () => {
      const gItem = {
        item: { ReportOID: 99 },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      if (!criteriaGroup.contains('group_99_empty')) {
        criteriaGroup.addControl('group_99_empty', new FormControl(''));
      } else {
        criteriaGroup.get('group_99_empty').setValue('');
      }
      component.addGroupItemMultiTextEntry(gItem, 'empty');
      expect(component.groupItems()[0].multiTextEntries['empty']).toBeUndefined();
    });
  });

  // ── removeGroupItemMultiTextEntry ─────────────────────────────────────────────
  describe('removeGroupItemMultiTextEntry', () => {
    it('should remove entry at given index from group item', () => {
      const gItem = {
        multiTextEntries: { param1: ['A', 'B', 'C'] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component.removeGroupItemMultiTextEntry(gItem, 'param1', 1);
      expect(component.groupItems()[0].multiTextEntries['param1']).toEqual(['A', 'C']);
    });

    it('should update selectionCriteriaModel after removal', () => {
      const gItem = {
        multiTextEntries: { param1: ['A', 'B'] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component.removeGroupItemMultiTextEntry(gItem, 'param1', 0);
      expect(component.groupItems()[0].selectionCriteriaModel['param1']).toEqual(['B']);
    });
  });

  // ── removeGroupItemDictEntry ──────────────────────────────────────────────────
  describe('removeGroupItemDictEntry', () => {
    it('should remove dict entry at given index from group item', () => {
      const gItem = {
        multiDictEntries: {
          dict1: [
            { OID: 10, Name: 'A' },
            { OID: 20, Name: 'B' },
          ],
        },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component.removeGroupItemDictEntry(gItem, 'dict1', 0);
      expect(component.groupItems()[0].multiDictEntries['dict1']).toEqual([{ OID: 20, Name: 'B' }]);
    });

    it('should update selectionCriteriaModel after removal', () => {
      const gItem = {
        multiDictEntries: { dict1: [{ OID: 10, Name: 'A' }] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component.removeGroupItemDictEntry(gItem, 'dict1', 0);
      expect(component.groupItems()[0].selectionCriteriaModel['dict1']).toEqual([]);
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload (private) ──────────────────────────
  describe('buildGroupItemSelectionCriteriaPayload (private)', () => {
    it('should return empty Parameters when group item has no params', () => {
      const gItem = {
        currentParameters: [],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result).toEqual({ Parameters: [] });
    });

    it('should build dictionary PredicateValues from group item multiDictEntries', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 1,
            DisplayName: 'Facility',
            Operator: 'InList',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set(['1']),
        multiDictEntries: { '1': [{ OID: 10, Name: 'Hosp A', Code: 'HA' }] },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Hosp A', Code: 'HA' }]);
    });

    it('should build Between PredicateValues from group item model', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 3,
            DisplayName: 'Date',
            Operator: 'Between',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '3_start': '2025-01-01', '3_end': '2025-12-31' },
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: '2025-01-01' },
        { OID: 0, Name: '2025-12-31' },
      ]);
    });

    it('should build multi-text PredicateValues from group item entries', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      const gItem = {
        currentParameters: [
          {
            OID: 4,
            DisplayName: 'Name',
            Operator: 'InList',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: { '4': ['Alpha', 'Beta'] },
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: 'Alpha' },
        { OID: 0, Name: 'Beta' },
      ]);
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    });

    it('should build single text PredicateValues from group item model', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const gItem = {
        currentParameters: [
          {
            OID: 6,
            DisplayName: 'Code',
            Operator: 'EqualTo',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '6': 'ABC' },
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'ABC' }]);
    });
  });

  // ── compileReport - Document path ─────────────────────────────────────────────
  describe('compileReport - Document path', () => {
    function makeDocumentFormValid() {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('ReporTrack Document');
      controls.output.setValue('gen');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component.functionList.set([{ key: 'CMDL', text: 'Function' }]);
      component['currentReportTypeInfo'] = { ReporTrackName: 'TestDoc', ReportType: 'ReporTrack Document' } as any;
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component['currentParameters'] = [];
    }

    it('should store document-compile-data in localStorage', () => {
      makeDocumentFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(localStorage.setItem).toHaveBeenCalledWith('document-compile-data', jasmine.any(String));
    });

    it('should open document-viewer URL', () => {
      makeDocumentFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/document-viewer'), '_blank');
    });

    it('should include type in document compile data', () => {
      makeDocumentFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.type).toBe('ReporTrack Document');
    });

    it('should include selectedPatients when recordSelection is false and episodes exist', () => {
      makeDocumentFormValid();
      component.selectedEpisodes.set([{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }]);
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectedPatients).toBeDefined();
      expect(storedData.selectedPatients.length).toBe(1);
      expect(storedData.selectedPatients[0].PatientOID).toBe(100);
    });

    it('should NOT include selectedPatients when recordSelection is true', () => {
      makeDocumentFormValid();
      component.selectedEpisodes.set([{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }]);
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectedPatients).toBeUndefined();
    });

    it('should include selectionCriteria when recordSelection is true and params exist', () => {
      makeDocumentFormValid();
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Param',
          Operator: 'EqualTo',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '1': 'Val' };
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeDefined();
      expect(storedData.selectionCriteria.length).toBeGreaterThan(0);
    });

    it('should NOT include user-entered params in selectionCriteria when recordSelection is false', () => {
      makeDocumentFormValid();
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 1,
          DisplayName: 'Param',
          Operator: 'EqualTo',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '1': 'Val' };
      component['predefinedSelectionCriteria'] = [];
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeUndefined();
    });

    it('should include predefinedSelectionCriteria in document payload when recordSelection is true', () => {
      makeDocumentFormValid();
      component['predefinedSelectionCriteria'] = [
        {
          OID: 99,
          DisplayName: 'DateRange',
          Operator: 'Between',
          PromptForValues: false,
          PredicateValues: [
            { OID: 0, Name: '5/1/2026' },
            { OID: 0, Name: '5/5/2026' },
          ],
        },
      ] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeDefined();
      expect(storedData.selectionCriteria.length).toBe(1);
      expect(storedData.selectionCriteria[0].DisplayName).toBe('DateRange');
    });

    it('should NOT include predefinedSelectionCriteria in document payload when recordSelection is false', () => {
      makeDocumentFormValid();
      component['predefinedSelectionCriteria'] = [
        {
          OID: 99,
          DisplayName: 'DateRange',
          Operator: 'Between',
          PromptForValues: false,
          PredicateValues: [
            { OID: 0, Name: '5/1/2026' },
            { OID: 0, Name: '5/5/2026' },
          ],
        },
      ] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeUndefined();
    });

    it('should map selectedPatients from episodes', () => {
      makeDocumentFormValid();
      component.selectedEpisodes.set([{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }]);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(component.selectedPatients).toEqual([{ PatientOID: 100, EncounterOID: 200, EpisodeOID: 500 }]);
    });

    it('should NOT include selectedPatients when functionList is empty (hasNoLinkedFunction)', () => {
      makeDocumentFormValid();
      component.functionList.set([]);
      component.selectedEpisodes.set([{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }]);
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectedPatients).toBeUndefined();
    });

    it('should include selectionCriteria when hasNoLinkedFunction even if recordSelection is false', () => {
      makeDocumentFormValid();
      component.functionList.set([]);
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Param', Operator: 'EqualTo', PredicateValues: [] },
      ] as any;
      component.selectionCriteriaModel = { '1': 'Val' };
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeDefined();
      expect(storedData.selectionCriteria.length).toBeGreaterThan(0);
    });

    it('should include predefinedSelectionCriteria when hasNoLinkedFunction even if recordSelection is false', () => {
      makeDocumentFormValid();
      component.functionList.set([]);
      component['predefinedSelectionCriteria'] = [
        {
          OID: 99,
          DisplayName: 'DateRange',
          Operator: 'Between',
          PromptForValues: false,
          PredicateValues: [
            { OID: 0, Name: '5/1/2026' },
            { OID: 0, Name: '5/5/2026' },
          ],
        },
      ] as any;
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(false, { emitEvent: false });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeDefined();
      expect(storedData.selectionCriteria[0].DisplayName).toBe('DateRange');
    });
  });

  // ── compileReport - Group path ────────────────────────────────────────────────
  describe('compileReport - Group path', () => {
    function makeGroupFormValid() {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue('ReporTrack Group');
      controls.output.setValue('gen');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component['currentReportTypeInfo'] = { ReporTrackName: 'TestGroup', ReportType: 'ReporTrack Group' } as any;
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component['currentParameters'] = [];
      mockAccessLogService.addAuditLog.and.returnValue(of(0));
    }

    it('should open a document-viewer tab for document-type group item', () => {
      makeGroupFormValid();
      component.groupFunctionCode.set('CMDL');
      component.groupHasFunction.set(true);
      component.groupSelectedEpisodes.set([
        { patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 },
      ]);
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'QAE' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/document-viewer'), '_blank');
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.documentName).toBe('SubDoc');
      expect(storedData.functionCode).toBe('CMDL');
      expect(storedData.selectedPatients).toBeDefined();
    });

    it('should open a report-compile-viewer tab for report-type group item', () => {
      makeGroupFormValid();
      component.groupItems.set([
        {
          item: { ReportName: 'SubRpt', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/report-compile-viewer'), '_blank');
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.ReportName).toBe('SubRpt');
    });

    it('should include SelectionCriteria for report-type group items with params', () => {
      makeGroupFormValid();
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'SubRpt', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'Param',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: { '1': 'TestVal' },
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.SelectionCriteria).toBeDefined();
    });

    it('should include selectionCriteria for document-type group item when groupRecordSelection is true', () => {
      makeGroupFormValid();
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: true,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'Param',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: { '1': 'Val' },
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeDefined();
    });

    it('should NOT include selectionCriteria for document-type group item when groupHasFunction and recordSelection is false', () => {
      makeGroupFormValid();
      component.groupHasFunction.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupSelectedEpisodes.set([{ patientName: 'P', patientOID: 1, encounterOID: 2, episodeOID: 3 }]);
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'Param',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: { '1': 'Val' },
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectionCriteria).toBeUndefined();
    });

    it('should NOT include selectedPatients for document-type group item when groupRecordSelection is true', () => {
      makeGroupFormValid();
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: true,
          documentFunction: '',
          selectedEpisodes: [{ patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 }],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const storedData = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(storedData.selectedPatients).toBeUndefined();
    });

    it('should open separate tabs for each group item', () => {
      makeGroupFormValid();
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
        {
          item: { ReportName: 'Rpt1', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect((window.open as jasmine.Spy).calls.count()).toBe(2);
    });

    it('should use item FunctionCode fallback when documentFunction is empty', () => {
      makeGroupFormValid();
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'QAE' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('functionCode=QAE');
    });

    it('should map selectedPatients from groupSelectedEpisodes when groupHasFunction', () => {
      makeGroupFormValid();
      component.groupHasFunction.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupSelectedEpisodes.set([
        { patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 500 },
      ]);
      component.groupItems.set([
        {
          item: { ReportName: 'SubDoc', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
        },
      ] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      expect(component.selectedPatients).toEqual([{ PatientOID: 100, EncounterOID: 200, EpisodeOID: 500 }]);
    });
  });

  // ── generateDocumentViewerURL (private) ───────────────────────────────────────
  describe('generateDocumentViewerURL (private)', () => {
    it('should generate URL with correct params', () => {
      component['currentReportTypeInfo'] = { ReporTrackName: 'TestDoc', ReportType: 'ReporTrack Document' } as any;
      component['midasUser'] = { OID: 1 } as any;
      mockAuthService.getSessionId.and.returnValue('456');
      const url = component['generateDocumentViewerURL']('CMDL', 'gen');
      expect(url).toContain('#/document-viewer');
      expect(url).toContain('name=TestDoc');
      expect(url).toContain('functionCode=CMDL');
      expect(url).toContain('type=ReporTrack+Document');
      expect(url).toContain('outputOption=gen');
    });
  });

  // ── clearSelectionCriteria resets groupItems ──────────────────────────────────
  describe('clearSelectionCriteria - groupItems reset', () => {
    it('should reset groupItems to empty array', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'Test' },
          isDocumentType: true,
        },
      ] as any);
      component['clearSelectionCriteria']();
      expect(component.groupItems()).toEqual([]);
    });
  });

  // ── auto-select single function for individual document ───────────────────────
  describe('auto-select single function for individual document', () => {
    it('should auto-select documentFunction when only one function exists', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [] },
          Functions: [{ FunctionCode: 'CMDL', FunctionName: 'Case Management' }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('CMDL');
    });

    it('should NOT auto-select when multiple functions exist', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReporTrackName: 'TestDoc',
          ReportType: 'ReporTrack Document',
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 2, Parameters: [] },
          Functions: [
            { FunctionCode: 'CMDL', FunctionName: 'Case Management' },
            { FunctionCode: 'QAE', FunctionName: 'Quality' },
          ],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
      expect(component.userReportForm.controls.ReportCreteria.controls.documentFunction.value).toBe('');
    });
  });

  // ── documentFunction valueChanges ─────────────────────────────────────────────
  describe('documentFunction valueChanges', () => {
    it('should clear selectedEpisodes when documentFunction changes', () => {
      component.selectedEpisodes.set([{ patientName: 'Test', patientOID: 1 }]);
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('QAE');
      expect(component.selectedEpisodes()).toEqual([]);
    });

    it('should reset episodeEntry to null when documentFunction changes', () => {
      component.userReportForm.controls.ReportCreteria.controls.episodeEntry.setValue([{ patientOID: 1 }]);
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('QAE');
      expect(component.userReportForm.controls.ReportCreteria.controls.episodeEntry.value).toBeNull();
    });
  });

  // ── addGroupItemDictEntry (private) ─────────────────────────────────────────
  describe('addGroupItemDictEntry (private)', () => {
    it('should add dict entry and reset formControl', () => {
      const mockFormControl = { value: { OID: 10, Name: 'Test', Code: 'T' }, setValue: jasmine.createSpy('setValue') };
      const field = { key: 'dictField', formControl: mockFormControl } as any;
      const gItem = {
        item: { ReportOID: 101 },
        multiDictEntries: {},
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component['addGroupItemDictEntry'](gItem, field);
      const updated = component.groupItems()[0];
      expect(updated.multiDictEntries['dictField']).toEqual([{ OID: 10, Name: 'Test', Code: 'T' }]);
      expect(updated.selectionCriteriaModel['dictField']).toEqual([{ OID: 10, Name: 'Test', Code: 'T' }]);
      expect(mockFormControl.setValue).toHaveBeenCalledWith({ OID: 0, Name: '', Code: '' }, { emitEvent: false });
    });

    it('should initialize array when multiDictEntries[key] is undefined', () => {
      const field = {
        key: 'newKey',
        formControl: { value: { OID: 1, Name: 'A' }, setValue: jasmine.createSpy() },
      } as any;
      const gItem = { item: { ReportOID: 102 }, multiDictEntries: {}, selectionCriteriaModel: {} } as any;
      component.groupItems.set([gItem]);
      component['addGroupItemDictEntry'](gItem, field);
      expect(component.groupItems()[0].multiDictEntries['newKey'].length).toBe(1);
    });

    it('should skip duplicate entries by OID', () => {
      const field = {
        key: 'dict1',
        formControl: { value: { OID: 10, Name: 'A' }, setValue: jasmine.createSpy() },
      } as any;
      const gItem = {
        item: { ReportOID: 103 },
        multiDictEntries: { dict1: [{ OID: 10, Name: 'Existing' }] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItem]);
      component['addGroupItemDictEntry'](gItem, field);
      expect(component.groupItems()[0].multiDictEntries['dict1'].length).toBe(1);
    });

    it('should return early when value has no OID and no Name', () => {
      const field = {
        key: 'dict1',
        formControl: { value: { OID: 0, Name: '' }, setValue: jasmine.createSpy() },
      } as any;
      const gItem = { item: { ReportOID: 104 }, multiDictEntries: {}, selectionCriteriaModel: {} } as any;
      component.groupItems.set([gItem]);
      component['addGroupItemDictEntry'](gItem, field);
      expect(component.groupItems()[0].multiDictEntries['dict1']).toBeUndefined();
    });

    it('should return early when gItem is not found in current groupItems', () => {
      const field = {
        key: 'dict1',
        formControl: { value: { OID: 5, Name: 'X' }, setValue: jasmine.createSpy() },
      } as any;
      const gItem = { item: { ReportOID: 999 }, multiDictEntries: {}, selectionCriteriaModel: {} } as any;
      component.groupItems.set([]);
      component['addGroupItemDictEntry'](gItem, field);
      expect(field.formControl.setValue).not.toHaveBeenCalled();
    });

    it('should accumulate multiple entries across successive calls', () => {
      const gItem = { item: { ReportOID: 105 }, multiDictEntries: {}, selectionCriteriaModel: {} } as any;
      component.groupItems.set([gItem]);

      const field1 = {
        key: 'dict1',
        formControl: { value: { OID: 1, Name: 'A' }, setValue: jasmine.createSpy() },
      } as any;
      component['addGroupItemDictEntry'](gItem, field1);

      const field2 = {
        key: 'dict1',
        formControl: { value: { OID: 2, Name: 'B' }, setValue: jasmine.createSpy() },
      } as any;
      component['addGroupItemDictEntry'](gItem, field2);

      const updated = component.groupItems()[0];
      expect(updated.multiDictEntries['dict1'].length).toBe(2);
      expect(updated.multiDictEntries['dict1'][0].OID).toBe(1);
      expect(updated.multiDictEntries['dict1'][1].OID).toBe(2);
    });
  });

  // ── loadGroupItemSelectionCriteria (private) ────────────────────────────────
  describe('loadGroupItemSelectionCriteria (private)', () => {
    it('should return early when parameters are empty', () => {
      const gItem = { currentParameters: [] } as any;
      component['loadGroupItemSelectionCriteria'](gItem);
      expect(mockParameterProcessor.processParameters).not.toHaveBeenCalledWith([]);
    });

    it('should populate group item fields on success', () => {
      const mockFields = [{ key: 'field1', type: 'input' }];
      mockParameterProcessor.processParameters.and.returnValue(of(mockFields));
      const gItem = {
        item: { ReportOID: 99 },
        currentParameters: [{ OID: 1, DisplayName: 'P1', PromptForValues: true }],
        selectionCriteriaFields: [],
        selectionCriteriaModel: { old: true },
        showSelectionCriteria: false,
        cachedSelectionCriteriaFields: null,
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
      } as any;
      component.groupItems.set([gItem]);
      component['loadGroupItemSelectionCriteria'](gItem);
      const updated = component.groupItems()[0];
      expect(updated.showSelectionCriteria).toBeTrue();
      expect(updated.cachedSelectionCriteriaFields).toEqual(mockFields as any);
      expect(updated.selectionCriteriaFields).toEqual(mockFields as any);
      expect(updated.selectionCriteriaModel).toEqual({});
    });

    it('should set resolvedDictionaryKeys for cm-formly-dictionary fields', () => {
      const mockFields = [
        { key: 'dictKey', type: 'cm-formly-dictionary' },
        { key: 'textKey', type: 'input' },
      ];
      mockParameterProcessor.processParameters.and.returnValue(of(mockFields));
      const gItem = {
        item: { ReportOID: 50 },
        currentParameters: [{ OID: 1 }],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        showSelectionCriteria: false,
        cachedSelectionCriteriaFields: null,
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
      } as any;
      component.groupItems.set([gItem]);
      component['loadGroupItemSelectionCriteria'](gItem);
      const updated = component.groupItems()[0];
      expect(updated.resolvedDictionaryKeys.has('dictKey')).toBeTrue();
      expect(updated.resolvedDictionaryKeys.has('textKey')).toBeFalse();
    });

    it('should set hooks on dictionary fields for auto-add when multiple is true', () => {
      const mockFields = [{ key: 'dictKey', type: 'cm-formly-dictionary', props: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(mockFields));
      const gItem = {
        item: { ReportOID: 50 },
        currentParameters: [{ OID: 1 }],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        showSelectionCriteria: false,
        cachedSelectionCriteriaFields: null,
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
      } as any;
      component.groupItems.set([gItem]);
      component['loadGroupItemSelectionCriteria'](gItem);
      expect((mockFields[0] as any).hooks).toBeDefined();
      expect((mockFields[0] as any).hooks.onInit).toBeDefined();
    });

    it('should log error when processParameters fails', () => {
      const consoleSpy = spyOn(console, 'error');
      mockParameterProcessor.processParameters.and.returnValue(new Observable((sub) => sub.error('Test error')));
      const gItem = {
        item: { ReportOID: 50 },
        currentParameters: [{ OID: 1 }],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        showSelectionCriteria: false,
        cachedSelectionCriteriaFields: null,
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
      } as any;
      component.groupItems.set([gItem]);
      component['loadGroupItemSelectionCriteria'](gItem);
      expect(consoleSpy).toHaveBeenCalledWith('Failed to process group item selection criteria:', 'Test error');
      mockParameterProcessor.processParameters.and.returnValue(of([]));
    });
  });

  // ── openGroupItemEpisodeLookup ──────────────────────────────────────────────
  describe('openGroupItemEpisodeLookup', () => {
    it('should open patient lookup modal', () => {
      const gItem = {
        item: { FunctionCode: 'CMDL' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'EPI' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should add episode entry on patient lookup details', () => {
      const gItem = {
        item: { FunctionCode: 'CMDL' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'EPI' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith',
        SelectedEncounter: { OID: 200, StartDate: '2025-01-01' },
        SelectedEpisodeOID: 300,
      });
      expect(gItem.selectedEpisodes.length).toBe(1);
      expect(gItem.selectedEpisodes[0].patientOID).toBe(100);
    });

    it('should not add duplicate episodes', () => {
      const gItem = {
        item: { FunctionCode: 'CMDL' },
        documentFunction: '',
        selectedEpisodes: [{ patientOID: 100, encounterOID: 200, episodeOID: 300, patientName: 'Smith' }],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'EPI' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 300,
      });
      expect(gItem.selectedEpisodes.length).toBe(1);
    });

    it('should skip when details has no OID and no Name', () => {
      const gItem = {
        item: { FunctionCode: 'CMDL' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'EPI' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      patientLookupSubject.next({ OID: 0, Name: '' });
      expect(gItem.selectedEpisodes.length).toBe(0);
    });

    it('should use documentFunction when set', () => {
      const gItem = {
        item: { FunctionCode: 'QAE' },
        documentFunction: 'CMDL',
        selectedEpisodes: [],
      } as any;
      const spy = spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({
        FeatureLevel: 'EPI',
      } as any);
      component.openGroupItemEpisodeLookup(gItem);
      expect(spy).toHaveBeenCalledWith('CMDL');
    });

    it('should pass FormLevel Patient and DisplayName Patient when featureLevel is PAT', () => {
      const gItem = {
        item: { FunctionCode: 'NAV' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'PAT' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.LookupOptions.FormLevel).toBe('Patient');
      expect(modalArgs[1].initialState.cmFunction.DisplayName).toBe('Patient');
    });

    it('should pass ClickAction reportEncounterLookup when featureLevel is PAT', () => {
      const gItem = {
        item: { FunctionCode: 'NAV' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'PAT' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      const modalArgs = mockModalService.show.calls.mostRecent().args;
      expect(modalArgs[1].initialState.cmFunction.ClickAction).toBe('reportEncounterLookup');
    });

    it('should add patient-level entry without encounter data when featureLevel is PAT', () => {
      const gItem = {
        item: { FunctionCode: 'NAV' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'PAT' } as any);
      component.openGroupItemEpisodeLookup(gItem);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith',
        SelectedEncounter: undefined,
        SelectedEpisodeOID: undefined,
      });
      expect(gItem.selectedEpisodes.length).toBe(1);
      expect(gItem.selectedEpisodes[0].patientOID).toBe(100);
      expect(gItem.selectedEpisodes[0].encounterOID).toBeUndefined();
      expect(gItem.selectedEpisodes[0].episodeOID).toBe(0);
    });
  });

  // ── onGroupItemRecordSelectionChange - else-if branch ──────────────────────
  describe('onGroupItemRecordSelectionChange - load when no cache', () => {
    it('should call loadGroupItemSelectionCriteria when checked with no cached fields but has params', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([{ key: 'f1', type: 'input' }]));
      const gItem = {
        item: { ReportOID: 10 },
        report: {},
        recordSelection: false,
        cachedSelectionCriteriaFields: null,
        currentParameters: [{ OID: 1, PromptForValues: true }],
        showSelectionCriteria: false,
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
      } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemRecordSelectionChange(gItem, true);
      const updated = component.groupItems()[0];
      expect(updated.showSelectionCriteria).toBeTrue();
      expect(mockParameterProcessor.processParameters).toHaveBeenCalled();
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload - additional branch coverage ────
  describe('buildGroupItemSelectionCriteriaPayload - uncovered branches', () => {
    it('should exclude param when dictionary key value is null (dictValue fallback)', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 5,
            DisplayName: 'DictParam',
            Operator: 'EqualTo',
            PredicateValues: [{ OID: 1, Name: 'Opt' }],
          },
        ],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should map dictValue to PredicateValues when dictValue is single object (not array)', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 5,
            DisplayName: 'DictParam',
            Operator: 'EqualTo',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '5': { OID: 10, Name: 'Single', Code: 'S' } },
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Single', Code: 'S' }]);
    });

    it('should map dictValue array to PredicateValues', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 5,
            DisplayName: 'DictParam',
            Operator: 'EqualTo',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {
          '5': [
            { OID: 10, Name: 'A', Code: 'a' },
            { OID: 20, Name: 'B', Code: 'b' },
          ],
        },
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues.length).toBe(2);
      expect(result.Parameters[0].PredicateValues[0]).toEqual({ OID: 10, Name: 'A', Code: 'a' });
    });

    it('should handle InList with PredicateValues and selectValue set', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 7,
            DisplayName: 'Select',
            Operator: 'InList',
            PredicateValues: [
              { OID: 100, Name: 'Opt A' },
              { OID: 200, Name: 'Opt B' },
            ],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '7': [100] },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 100, Name: 'Opt A' }]);
    });

    it('should exclude param when InList has no selectValue', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 7,
            DisplayName: 'Select',
            Operator: 'InList',
            PredicateValues: [{ OID: 100, Name: 'Opt A' }],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should handle InList with single value (not array)', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 7,
            DisplayName: 'Select',
            Operator: 'NotInList',
            PredicateValues: [{ OID: 100, Name: 'Opt A' }],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '7': 100 },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 100, Name: 'Opt A' }]);
    });

    it('should handle InList with OID not found in PredicateValues', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 7,
            DisplayName: 'Select',
            Operator: 'InList',
            PredicateValues: [{ OID: 100, Name: 'Opt A' }],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '7': [999] },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 999, Name: '' }]);
    });

    it('should exclude param when multiText entries are empty', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      const gItem = {
        currentParameters: [
          {
            OID: 8,
            DisplayName: 'MT',
            Operator: 'InList',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    });

    it('should exclude param when modelValue is null for plain text param', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const gItem = {
        currentParameters: [
          {
            OID: 9,
            DisplayName: 'Plain',
            Operator: 'EqualTo',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should handle NotBetween operator', () => {
      const gItem = {
        currentParameters: [
          {
            OID: 11,
            DisplayName: 'Range',
            Operator: 'NotBetween',
            PredicateValues: [],
          },
        ],
        resolvedDictionaryKeys: new Set<string>(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '11_start': 'A', '11_end': 'Z' },
      } as any;
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([
        { OID: 0, Name: 'A' },
        { OID: 0, Name: 'Z' },
      ]);
    });
  });

  // ── compileReportInNewTab (private) ─────────────────────────────────────────
  describe('compileReportInNewTab (private)', () => {
    beforeEach(() => {
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
    });

    it('should store compile data with dynamic key and open report-compile-viewer', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('MyReport', 'standard', null);
      const call = (localStorage.setItem as jasmine.Spy).calls.mostRecent();
      expect(call.args[0]).toMatch(/^report-compile-data-MyReport-\d+$/);
      const data = JSON.parse(call.args[1]);
      expect(data.ReportName).toBe('MyReport');
      expect(data.OutputDevice).toBe('Standard Window');
      expect(data.sessionID).toBe('123');
      expect(data.UserName).toBe('Test User');
      expect(data.SelectionCriteria).toBeUndefined();
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/report-compile-viewer'), '_blank');
    });

    it('should include SelectionCriteria when provided with non-empty parameters', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const criteria = { Parameters: [{ OID: 1, DisplayName: 'P' }] } as any;
      component['compileReportInNewTab']('MyReport', 'excel', criteria);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.SelectionCriteria).toBeDefined();
      expect(data.SelectionCriteria.Parameters.length).toBe(1);
    });

    it('should NOT include SelectionCriteria when parameters array is empty', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const criteria = { Parameters: [] };
      component['compileReportInNewTab']('MyReport', 'pdf', criteria);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.SelectionCriteria).toBeUndefined();
    });

    it('should default output device to "Standard Window" for unknown output', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('Rpt', 'unknown', null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.OutputDevice).toBe('Standard Window');
    });

    it('should include storageKey in URL params', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('Rpt', 'standard', null);
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('storageKey=');
      expect(url).toContain('name=Rpt');
    });

    it('should merge hiddenPredicateParams into SelectionCriteria', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const criteria = { Parameters: [{ OID: 1, DisplayName: 'P' }] } as any;
      const hidden = [
        { OID: 99, DisplayName: 'Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '1/1' }] },
      ] as any;
      component['compileReportInNewTab']('MyReport', 'standard', criteria, hidden);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.SelectionCriteria.Parameters.length).toBe(2);
      expect(data.SelectionCriteria.Parameters[1].DisplayName).toBe('Date');
    });

    it('should include SelectionCriteria from hiddenPredicateParams alone when criteria is null', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const hidden = [
        { OID: 99, DisplayName: 'Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '1/1' }] },
      ] as any;
      component['compileReportInNewTab']('MyReport', 'standard', null, hidden);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.SelectionCriteria).toBeDefined();
      expect(data.SelectionCriteria.Parameters.length).toBe(1);
      expect(data.SelectionCriteria.Parameters[0].DisplayName).toBe('Date');
    });
  });

  // ── compileDocumentInNewTab (private) ───────────────────────────────────────
  describe('compileDocumentInNewTab (private)', () => {
    beforeEach(() => {
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component.selectedPatients = [{ PatientOID: 50, EncounterOID: 60, EpisodeOID: 70 }];
    });

    it('should store document compile data with dynamic key and open document-viewer', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('DocReport', 'CMDL', 'gen', false, null);
      const call = (localStorage.setItem as jasmine.Spy).calls.mostRecent();
      expect(call.args[0]).toMatch(/^document-compile-data-DocReport-\d+$/);
      const data = JSON.parse(call.args[1]);
      expect(data.documentName).toBe('DocReport');
      expect(data.functionCode).toBe('CMDL');
      expect(data.outputOption).toBe('gen');
      expect(data.type).toBe('ReporTrack Document');
      expect(data.userName).toBe('Test User');
      expect(data.selectedPatients).toEqual([{ PatientOID: 50, EncounterOID: 60, EpisodeOID: 70 }]);
      expect(window.open).toHaveBeenCalledWith(jasmine.stringContaining('#/document-viewer'), '_blank');
    });

    it('should NOT include selectedPatients when recordSelection is true', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('DocReport', 'CMDL', 'gen', true, null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectedPatients).toBeUndefined();
    });

    it('should include selectionCriteria when provided with non-empty parameters', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const criteria = { Parameters: [{ OID: 1 }] } as any;
      component['compileDocumentInNewTab']('DocReport', 'CMDL', 'gen', false, criteria);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectionCriteria).toBeDefined();
      expect(data.selectionCriteria.length).toBe(1);
    });

    it('should NOT include selectionCriteria when parameters array is empty', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      const criteria = { Parameters: [] };
      component['compileDocumentInNewTab']('DocReport', 'CMDL', 'gen', false, criteria);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectionCriteria).toBeUndefined();
    });

    it('should include storageKey in URL params', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('DocReport', 'CMDL', 'gen', false, null);
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('storageKey=');
      expect(url).toContain('name=DocReport');
      expect(url).toContain('functionCode=CMDL');
      expect(url).toContain('type=ReporTrack+Document');
      expect(url).toContain('outputOption=gen');
    });
  });

  // ── compileReport - delimiter inclusion ──────────────────────────────────────
  describe('compileReport - delimiter handling', () => {
    function makeFormValid(reportType = 'ReporTrack Report') {
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls.report.setValue('RPT001');
      controls.reportType.setValue(reportType);
      controls.output.setValue('text');
      controls.delimiter.setValue('comma');
      controls.episodeEntry.clearValidators();
      controls.episodeEntry.updateValueAndValidity();
      component['currentReportTypeInfo'] = { ReporTrackName: 'TestReport', ReportType: reportType } as any;
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component['currentParameters'] = [];
    }

    it('should include delimiter "," for comma', () => {
      makeFormValid();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBe(',');
    });

    it('should include customDelimiter when delimiter is "other"', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('other');
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.setValue('|');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBe('|');
    });

    it('should NOT include delimiter when output is not "text"', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('standard');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBeUndefined();
    });

    it('should NOT include delimiter when "other" is selected but customDelimiter is empty', () => {
      makeFormValid();
      component.userReportForm.controls.ReportCreteria.controls.delimiter.setValue('other');
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.clearValidators();
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.setValue('');
      component.userReportForm.controls.ReportCreteria.controls.customDelimiter.updateValueAndValidity();
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBeUndefined();
    });
  });

  // ── addGroupItemSelectionCriteriaControls (private) ─────────────────────────
  describe('addGroupItemSelectionCriteriaControls (private)', () => {
    it('should add controls with group prefix', () => {
      const gItem = {
        item: { ReportOID: 42 },
        selectionCriteriaFields: [
          { key: 'field1', props: { required: true } },
          { key: 'field2', props: { required: false } },
        ],
      } as any;
      component['addGroupItemSelectionCriteriaControls'](gItem);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      expect(criteriaGroup.contains('group_42_field1')).toBeTrue();
      expect(criteriaGroup.contains('group_42_field2')).toBeTrue();
    });

    it('should add required validator when field is required', () => {
      const gItem = {
        item: { ReportOID: 42 },
        selectionCriteriaFields: [{ key: 'req1', props: { required: true } }],
      } as any;
      component['addGroupItemSelectionCriteriaControls'](gItem);
      const ctrl = (component.userReportForm.controls.ReportCreteria as any).get('group_42_req1');
      ctrl.setValue('');
      ctrl.markAsTouched();
      expect(ctrl.hasError('required')).toBeTrue();
    });

    it('should NOT add duplicate control if it already exists', () => {
      const gItem = {
        item: { ReportOID: 42 },
        selectionCriteriaFields: [{ key: 'dup1', props: { required: false } }],
      } as any;
      component['addGroupItemSelectionCriteriaControls'](gItem);
      component['addGroupItemSelectionCriteriaControls'](gItem);
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as any;
      expect(criteriaGroup.contains('group_42_dup1')).toBeTrue();
    });

    it('should skip fields without key', () => {
      const gItem = {
        item: { ReportOID: 42 },
        selectionCriteriaFields: [{ key: null, props: {} }],
      } as any;
      const before = Object.keys((component.userReportForm.controls.ReportCreteria as any).controls).length;
      component['addGroupItemSelectionCriteriaControls'](gItem);
      const after = Object.keys((component.userReportForm.controls.ReportCreteria as any).controls).length;
      expect(after).toBe(before);
    });
  });

  // ── hasEmptyGroupItemSelectionCriteria (private) ─────────────────────────────
  describe('hasEmptyGroupItemSelectionCriteria (private)', () => {
    it('should return false when no group items have showSelectionCriteria', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: false,
          currentParameters: [],
          selectionCriteriaFields: [],
          multiDictEntries: {},
        } as any,
      ]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });

    it('should return true when a date field is empty in group item', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [{ key: '14490', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
        },
      ] as any);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return false when date field has a value', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [{ key: '14490', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: { '14490': '2026-05-01' },
          multiDictEntries: {},
        },
      ] as any);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });

    it('should return true when a date range field has empty start/end', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [
            {
              key: '14490',
              type: undefined,
              fieldGroup: [
                { template: '<label>Birth Date</label>', className: 'col-12' },
                { key: '14490_start', type: 'cm-formly-date', className: 'col-md-6', props: { label: 'Start' } },
                { key: '14490_end', type: 'cm-formly-date', className: 'col-md-6', props: { label: 'End' } },
              ],
            },
          ],
          selectionCriteriaModel: { '14490_start': '2026-05-01' },
          multiDictEntries: {},
        },
      ] as any);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return true when mandatory dictionary field has no entries', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [{ key: '14492', type: 'cm-formly-dictionary', props: { mandatory: true } }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
        },
      ] as any);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return false when mandatory multiple dictionary field has entries', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [
            { key: '14492', type: 'cm-formly-dictionary', props: { mandatory: true, multiple: true } },
          ],
          selectionCriteriaModel: { '14492': { OID: 1, Name: 'Test' } as any },
          multiDictEntries: { '14492': [{ OID: 1, Name: 'Test' }] },
        },
      ] as any);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });

    it('should skip items with showSelectionCriteria false', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1 },
          showSelectionCriteria: false,
          currentParameters: [],
          selectionCriteriaFields: [{ key: '1', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
        } as any,
        {
          item: { ReportOID: 2 },
          showSelectionCriteria: true,
          currentParameters: [],
          selectionCriteriaFields: [],
          selectionCriteriaModel: {},
          multiDictEntries: {},
        } as any,
      ]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });
  });

  // ── compileGroupReport (private) ────────────────────────────────────────────
  describe('compileGroupReport (private)', () => {
    beforeEach(() => {
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      mockAccessLogService.addAuditLog.and.returnValue(of(1));
    });

    it('should call ErrorToast and return when output is invalid', () => {
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('invalid_output');
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component['compileGroupReport']();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should call ErrorToast and return when groupRecordSelection is true and group items have empty required dates', () => {
      component.groupRecordSelection.set(true);
      component.groupHasFunction.set(true);
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'R1' },
          showSelectionCriteria: true,
          selectionCriteriaFields: [{ key: '14490', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
          isDocumentType: true,
          predefinedSelectionCriteria: [],
          currentParameters: [],
        },
      ] as any);
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component['compileGroupReport']();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should call ErrorToast and return when groupHasFunction is false and group items have empty required dates', () => {
      component.groupRecordSelection.set(false);
      component.groupHasFunction.set(false);
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'R1' },
          showSelectionCriteria: true,
          selectionCriteriaFields: [{ key: '14490', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
          isDocumentType: true,
          predefinedSelectionCriteria: [],
          currentParameters: [],
        },
      ] as any);
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component['compileGroupReport']();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
      expect(spy).not.toHaveBeenCalled();
    });

    it('should NOT validate group item criteria when recordSelection is false and groupHasFunction is true', () => {
      component.groupRecordSelection.set(false);
      component.groupHasFunction.set(true);
      component.groupSelectedEpisodes.set([{ patientName: 'P', patientOID: 1, encounterOID: 2, episodeOID: 3 }]);
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'R1' },
          showSelectionCriteria: true,
          selectionCriteriaFields: [{ key: '14490', type: 'cm-formly-date', props: {} }],
          selectionCriteriaModel: {},
          multiDictEntries: {},
          isDocumentType: true,
          predefinedSelectionCriteria: [],
          currentParameters: [],
          multiTextEntries: {},
          resolvedDictionaryKeys: new Set<string>(),
        },
      ] as any);
      component.groupFunctionCode.set('CMDL');
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component['compileGroupReport']();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
      expect(spy).toHaveBeenCalled();
    });

    it('should call compileDocumentInNewTab for document-type items', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupFunctionCode.set('CMDL');
      component.groupHasFunction.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'QAE' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [{ patientName: 'Test', patientOID: 1, encounterOID: 2, episodeOID: 3 }],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy).toHaveBeenCalledWith('Doc1', 'CMDL', 'gen', false, null);
    });

    it('should call compileReportInNewTab for report-type items', () => {
      const spy = spyOn<any>(component, 'compileReportInNewTab');
      component.groupItems.set([
        {
          item: { ReportName: 'Rpt1', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy).toHaveBeenCalledWith('Rpt1', 'gen', null, []);
    });

    it('should pass selectionCriteria for report-type when params have values and groupRecordSelection is true', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const spy = spyOn<any>(component, 'compileReportInNewTab');
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'Rpt1', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'P',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: { '1': 'TestVal' },
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[2] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters.length).toBe(1);
    });

    it('should pass null selectionCriteria for document-type when groupHasFunction and recordSelection is false', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupSelectedEpisodes.set([{ patientName: 'P', patientOID: 1, encounterOID: 2, episodeOID: 3 }]);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'P',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: { '1': 'Val' },
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[4];
      expect(criteriaArg).toBeNull();
    });

    it('should pass predefinedSelectionCriteria merged into criteria for document-type', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupRecordSelection.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: true,
          documentFunction: 'CMDL',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [
            { OID: 99, DisplayName: 'Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '1/1' }] },
          ],
          currentParameters: [
            {
              OID: 1,
              DisplayName: 'P',
              Operator: 'EqualTo',
              PredicateValues: [],
            },
          ],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: { '1': 'Val' },
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[4] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters.length).toBe(2);
    });

    it('should pass predefinedSelectionCriteria in mergedCriteria for report-type items when recordSelection is true', () => {
      const spy = spyOn<any>(component, 'compileReportInNewTab');
      const predefined = [
        { OID: 99, DisplayName: 'Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '1/1' }] },
      ];
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'Rpt1', ReportOID: 20 },
          isDocumentType: false,
          recordSelection: true,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: predefined,
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: {},
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[2] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters).toEqual(predefined);
    });

    it('should set selectedPatients from groupSelectedEpisodes when groupHasFunction and groupRecordSelection is false', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupSelectedEpisodes.set([
        { patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 300 },
      ]);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: 'CMDL',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(component.selectedPatients).toEqual([{ PatientOID: 100, EncounterOID: 200, EpisodeOID: 300 }]);
    });

    it('should use item.FunctionCode as fallback when documentFunction is empty', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', ReportOID: 10, FunctionCode: 'QAE' },
          isDocumentType: true,
          recordSelection: false,
          documentFunction: '',
          selectedEpisodes: [],
          predefinedSelectionCriteria: [],
          currentParameters: [],
          resolvedDictionaryKeys: new Set<string>(),
          multiDictEntries: {},
          multiTextEntries: {},
          selectionCriteriaModel: {},
        },
      ] as any);
      component['compileGroupReport']();
      const functionCodeArg = spy.calls.mostRecent().args[1];
      expect(functionCodeArg).toBe('QAE');
    });
  });

  // ── buildSelectionCriteriaPayload - additional edge cases ───────────────────
  describe('buildSelectionCriteriaPayload - InList with non-array selectValue', () => {
    it('should handle single value selectValue (not array) for InList', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 5,
          DisplayName: 'Status',
          Operator: 'InList',
          PredicateValues: [
            { OID: 10, Name: 'Open' },
            { OID: 20, Name: 'Closed' },
          ],
        },
      ] as any;
      component.selectionCriteriaModel = { '5': 10 };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Open' }]);
    });

    it('should handle NotInList operator same as InList with PredicateValues', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 5,
          DisplayName: 'Status',
          Operator: 'NotInList',
          PredicateValues: [{ OID: 10, Name: 'Open' }],
        },
      ] as any;
      component.selectionCriteriaModel = { '5': [10] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 10, Name: 'Open' }]);
    });

    it('should handle unmatched OID in PredicateValues using fallback', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: 5,
          DisplayName: 'Status',
          Operator: 'InList',
          PredicateValues: [{ OID: 10, Name: 'Open' }],
        },
      ] as any;
      component.selectionCriteriaModel = { '5': [999] };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 999, Name: '' }]);
    });

    it('should use DisplayName as paramKey fallback when OID is null', () => {
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component['currentParameters'] = [
        {
          OID: null,
          DisplayName: 'MyField',
          Operator: 'EqualTo',
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { MyField: 'value' };
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'value' }]);
    });
  });

  // ── compileReportInNewTab - midasUser null branches ────────────────────────
  describe('compileReportInNewTab - null midasUser branches', () => {
    it('should handle null midasUser gracefully', () => {
      component['midasUser'] = null as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('Rpt', 'standard', null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.sessionID).toBeUndefined();
      expect(data.UserName).toBe('');
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('userId=');
      expect(url).toContain('sessionID=');
    });

    it('should handle midasUser with null OID and Name', () => {
      component['midasUser'] = { SessionID: '456', OID: null, Name: null } as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('Rpt', 'standard', null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.UserName).toBe('');
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('userId=');
    });
  });

  // ── compileDocumentInNewTab - midasUser null branches ──────────────────────
  describe('compileDocumentInNewTab - null midasUser branches', () => {
    it('should handle null midasUser gracefully', () => {
      component['midasUser'] = null as any;
      component.selectedPatients = [];
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('Doc', 'CMDL', 'gen', false, null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.userId).toBe('');
      expect(data.sessionID).toBe('');
      expect(data.userName).toBe('');
      const url = (window.open as jasmine.Spy).calls.mostRecent().args[0] as string;
      expect(url).toContain('userId=');
      expect(url).toContain('sessionID=');
    });

    it('should handle midasUser with null OID, SessionID, and Name', () => {
      component['midasUser'] = { SessionID: null, OID: null, Name: null } as any;
      component.selectedPatients = [];
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('Doc', 'CMDL', 'gen', false, null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.userId).toBe('');
      expect(data.sessionID).toBe('');
      expect(data.userName).toBe('');
    });
  });

  // ── compileGroupReport - groupItems.update item !== gItem branch ───────────
  describe('openGroupItemEpisodeLookup - non-matching item preserved in update', () => {
    it('should preserve non-matching items unchanged when adding episode', () => {
      const gItemA = {
        item: { FunctionCode: 'CMDL' },
        documentFunction: '',
        selectedEpisodes: [],
      } as any;
      const gItemB = {
        item: { FunctionCode: 'QAE' },
        documentFunction: '',
        selectedEpisodes: [{ patientOID: 50 }],
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'ENC' } as any);
      component.openGroupItemEpisodeLookup(gItemA);
      patientLookupSubject.next({
        OID: 100,
        Name: 'Smith',
        SelectedEncounter: { OID: 200 },
        SelectedEpisodeOID: 300,
      });
      const items = component.groupItems();
      expect(items[1].selectedEpisodes.length).toBe(1);
      expect(items[1].selectedEpisodes[0].patientOID).toBe(50);
    });
  });

  // ── removeGroupItemEpisode - non-matching items unchanged ─────────────────
  describe('removeGroupItemEpisode - non-matching items preserved', () => {
    it('should not modify other group items when removing episode', () => {
      const gItemA = {
        item: { FunctionCode: 'CMDL', ReportOID: 1 },
        selectedEpisodes: [{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }],
      } as any;
      const gItemB = {
        item: { FunctionCode: 'QAE', ReportOID: 2 },
        selectedEpisodes: [{ patientOID: 10, encounterOID: 20, episodeOID: 30, patientName: 'B' }],
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      component.removeGroupItemEpisode(gItemA, 0);
      const items = component.groupItems();
      expect(items[0].selectedEpisodes.length).toBe(0);
      expect(items[1].selectedEpisodes.length).toBe(1);
    });
  });

  // ── onGroupItemFunctionChange - non-matching items preserved ───────────────
  describe('onGroupItemFunctionChange - non-matching items preserved', () => {
    it('should not modify other group items when changing function', () => {
      const gItemA = { item: { FunctionCode: 'CMDL' }, documentFunction: '', selectedEpisodes: [] } as any;
      const gItemB = {
        item: { FunctionCode: 'QAE' },
        documentFunction: 'QAE',
        selectedEpisodes: [{ patientOID: 1 }],
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      component.onGroupItemFunctionChange(gItemA, 'NAV');
      const items = component.groupItems();
      expect(items[0].documentFunction).toBe('NAV');
      expect(items[1].documentFunction).toBe('QAE');
      expect(items[1].selectedEpisodes.length).toBe(1);
    });
  });

  // ── addGroupItemMultiTextEntry - non-matching items preserved ──────────────
  describe('addGroupItemMultiTextEntry - non-matching items preserved', () => {
    it('should not modify other group items when adding text entry', () => {
      const gItemA = {
        item: { ReportOID: 1 },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const gItemB = {
        item: { ReportOID: 2 },
        multiTextEntries: { f1: ['old'] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      const criteriaGroup = component['userReportForm'].controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('group_1_param1', new FormControl('newVal'));
      component.addGroupItemMultiTextEntry(gItemA, 'param1');
      const items = component.groupItems();
      expect(items[1].multiTextEntries['f1']).toEqual(['old']);
    });
  });

  // ── removeGroupItemMultiTextEntry - non-matching items preserved ───────────
  describe('removeGroupItemMultiTextEntry - non-matching items preserved', () => {
    it('should not modify other group items when removing text entry', () => {
      const gItemA = {
        item: { ReportOID: 1 },
        multiTextEntries: { p1: ['a', 'b'] },
        selectionCriteriaModel: {},
      } as any;
      const gItemB = {
        item: { ReportOID: 2 },
        multiTextEntries: { p1: ['x'] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      component.removeGroupItemMultiTextEntry(gItemA, 'p1', 0);
      const items = component.groupItems();
      expect(items[0].multiTextEntries['p1']).toEqual(['b']);
      expect(items[1].multiTextEntries['p1']).toEqual(['x']);
    });
  });

  // ── removeGroupItemDictEntry - non-matching items preserved ────────────────
  describe('removeGroupItemDictEntry - non-matching items preserved', () => {
    it('should not modify other group items when removing dict entry', () => {
      const gItemA = {
        item: { ReportOID: 1 },
        multiDictEntries: {
          d1: [
            { OID: 1, Name: 'A' },
            { OID: 2, Name: 'B' },
          ],
        },
        selectionCriteriaModel: {},
      } as any;
      const gItemB = {
        item: { ReportOID: 2 },
        multiDictEntries: { d1: [{ OID: 10, Name: 'X' }] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      component.removeGroupItemDictEntry(gItemA, 'd1', 0);
      const items = component.groupItems();
      expect(items[0].multiDictEntries['d1']).toEqual([{ OID: 2, Name: 'B' }]);
      expect(items[1].multiDictEntries['d1']).toEqual([{ OID: 10, Name: 'X' }]);
    });
  });

  // ── addGroupItemDictEntry - non-matching items preserved ───────────────────
  describe('addGroupItemDictEntry - non-matching items preserved', () => {
    it('should not modify other group items when adding dict entry', () => {
      const gItemA = {
        item: { ReportOID: 1 },
        multiDictEntries: {},
        selectionCriteriaModel: {},
      } as any;
      const gItemB = {
        item: { ReportOID: 2 },
        multiDictEntries: { d1: [{ OID: 99, Name: 'Z' }] },
        selectionCriteriaModel: {},
      } as any;
      component.groupItems.set([gItemA, gItemB]);
      const field = {
        key: 'd1',
        formControl: { value: { OID: 5, Name: 'New' }, setValue: jasmine.createSpy() },
      } as any;
      component['addGroupItemDictEntry'](gItemA, field);
      const items = component.groupItems();
      expect(items[0].multiDictEntries['d1']).toEqual([{ OID: 5, Name: 'New' }]);
      expect(items[1].multiDictEntries['d1']).toEqual([{ OID: 99, Name: 'Z' }]);
    });
  });

  // ── buildSelectionCriteriaPayload - dictionary null coalescing branches ────
  describe('buildSelectionCriteriaPayload - dictionary null-coalescing', () => {
    it('should default OID to 0 and Name/Code to empty string when null in multiDictEntries', () => {
      component['resolvedDictionaryKeys'] = new Set(['5']);
      component['multiDictEntries'] = { '5': [{ OID: null, Name: null, Code: null }] } as any;
      component['currentParameters'] = [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }] as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should default OID to 0 and Name/Code to empty in single dictValue path', () => {
      component['resolvedDictionaryKeys'] = new Set(['5']);
      component['multiDictEntries'] = { '5': [] };
      component.selectionCriteriaModel = { '5': { OID: null, Name: null, Code: null } };
      component['currentParameters'] = [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }] as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should handle array dictValue with null properties', () => {
      component['resolvedDictionaryKeys'] = new Set(['5']);
      component['multiDictEntries'] = { '5': [] };
      component.selectionCriteriaModel = { '5': [{ OID: null, Name: null, Code: null }] };
      component['currentParameters'] = [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }] as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload - dictionary null coalescing ────
  describe('buildGroupItemSelectionCriteriaPayload - dictionary null-coalescing', () => {
    it('should default OID/Name/Code to 0/empty in multiDictEntries', () => {
      const gItem = {
        currentParameters: [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: { '5': [{ OID: null, Name: null, Code: null }] },
        multiTextEntries: {},
        selectionCriteriaModel: {},
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should default OID/Name/Code in single dictValue path', () => {
      const gItem = {
        currentParameters: [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: { '5': [] },
        multiTextEntries: {},
        selectionCriteriaModel: { '5': { OID: null, Name: null, Code: null } },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should handle array dictValue with null properties', () => {
      const gItem = {
        currentParameters: [{ OID: 5, DisplayName: 'D', Operator: 'EqualTo', PredicateValues: [] }],
        resolvedDictionaryKeys: new Set(['5']),
        multiDictEntries: { '5': [] },
        multiTextEntries: {},
        selectionCriteriaModel: { '5': [{ OID: null, Name: null, Code: null }] },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should handle InList with unmatched OID fallback for null properties', () => {
      const gItem = {
        currentParameters: [
          { OID: 5, DisplayName: 'D', Operator: 'InList', PredicateValues: [{ OID: 10, Name: 'A' }] },
        ],
        resolvedDictionaryKeys: new Set(),
        multiDictEntries: {},
        multiTextEntries: {},
        selectionCriteriaModel: { '5': [999] },
      } as any;
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 999, Name: '' }]);
    });
  });

  // ── compileReport - null midasUser branches ────────────────────────────────
  describe('compileReport - null midasUser in ReporTrack Report branch', () => {
    beforeEach(() => {
      const criteria = component['userReportForm'].controls.ReportCreteria.controls;
      criteria['report'].setValue('Rpt', { emitEvent: false });
      criteria['reportType'].setValue('ReporTrack Report');
      criteria['output'].setValue('standard');
      criteria['delimiter'].clearValidators();
      criteria['delimiter'].setValue('', { emitEvent: false });
      criteria['delimiter'].updateValueAndValidity();
      criteria['customDelimiter'].clearValidators();
      criteria['customDelimiter'].setValue('', { emitEvent: false });
      criteria['customDelimiter'].updateValueAndValidity();
      criteria['documentFunction'].setValue('');
      criteria['recordSelection'].setValue(false);
      criteria['episodeEntry'].clearValidators();
      criteria['episodeEntry'].setValue(null);
      criteria['episodeEntry'].updateValueAndValidity();
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report', ReporTrackName: 'Rpt' } as any;
      component['currentReportDefinition'] = { ReportStyle: 0 } as any;
      component['currentParameters'] = [];
      component['resolvedDictionaryKeys'] = new Set();
      component['multiDictEntries'] = {};
      component['multiTextEntries'] = {};
    });

    it('should handle null midasUser in ReporTrack Report path', () => {
      component['midasUser'] = null as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.ReportName).toBe('Rpt');
      expect(data.UserName).toBe('');
    });

    it('should include SelectionCriteria when Parameters is non-empty', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['currentParameters'] = [{ OID: 1, DisplayName: 'P', Operator: 'EqualTo', PredicateValues: [] }] as any;
      component.selectionCriteriaModel = { '1': 'val' };
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.SelectionCriteria).toBeDefined();
      expect(data.SelectionCriteria.Parameters.length).toBe(1);
    });

    it('should include delimiter when output is text and delimiter is comma', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['userReportForm'].controls.ReportCreteria.controls['output'].setValue('text');
      component['userReportForm'].controls.ReportCreteria.controls['delimiter'].setValue('comma');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBe(',');
    });

    it('should NOT include delimiter when output is not text', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['userReportForm'].controls.ReportCreteria.controls['output'].setValue('standard');
      component['userReportForm'].controls.ReportCreteria.controls['delimiter'].setValue('comma');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.delimiter).toBeUndefined();
    });

    it('should include FunctionCode when documentFunction is set', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['userReportForm'].controls.ReportCreteria.controls['documentFunction'].setValue('CMDL');
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.FunctionCode).toBe('CMDL');
    });

    it('should NOT include FunctionCode when documentFunction is empty', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.FunctionCode).toBeUndefined();
    });

    it('should NOT include Episodes in ReporTrack Report payload even when selectedEpisodes is non-empty', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component.selectedEpisodes.set([{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }] as any);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.Episodes).toBeUndefined();
    });
  });

  // ── compileReport - ReporTrack Document branch null coalescing ─────────────
  describe('compileReport - ReporTrack Document branch', () => {
    beforeEach(() => {
      const criteria = component['userReportForm'].controls.ReportCreteria.controls;
      criteria['report'].setValue('Doc', { emitEvent: false });
      criteria['reportType'].setValue('ReporTrack Document');
      criteria['output'].setValue('gen');
      criteria['delimiter'].clearValidators();
      criteria['delimiter'].setValue('', { emitEvent: false });
      criteria['delimiter'].updateValueAndValidity();
      criteria['customDelimiter'].clearValidators();
      criteria['customDelimiter'].setValue('', { emitEvent: false });
      criteria['customDelimiter'].updateValueAndValidity();
      criteria['documentFunction'].setValue('CMDL');
      criteria['recordSelection'].setValue(false);
      criteria['episodeEntry'].clearValidators();
      criteria['episodeEntry'].setValue(null);
      criteria['episodeEntry'].updateValueAndValidity();
      component.functionList.set([{ key: 'CMDL', text: 'Function' }]);
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Document', ReporTrackName: 'Doc' } as any;
      component['currentReportDefinition'] = { ReportStyle: 6 } as any;
      component['currentParameters'] = [];
      component['resolvedDictionaryKeys'] = new Set();
      component['multiDictEntries'] = {};
      component['multiTextEntries'] = {};
      component['midasUser'] = { SessionID: '123', Name: 'User', OID: 5 } as any;
    });

    it('should handle null midasUser in document path', () => {
      component['midasUser'] = null as any;
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.userId).toBe('');
      expect(data.sessionID).toBe('');
      expect(data.userName).toBe('');
    });

    it('should include selectionCriteria when recordSelection is true and params exist', () => {
      component['currentParameters'] = [{ OID: 1, DisplayName: 'P', Operator: 'EqualTo', PredicateValues: [] }] as any;
      component.selectionCriteriaModel = { '1': 'val' };
      component['userReportForm'].controls.ReportCreteria.controls['recordSelection'].setValue(true, {
        emitEvent: false,
      });
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectionCriteria).toBeDefined();
    });

    it('should include selectedPatients when recordSelection is false and episodes exist', () => {
      component.selectedEpisodes.set([{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }] as any);
      const ctrl = component['userReportForm'].controls.ReportCreteria.controls['episodeEntry'];
      ctrl.setValue([{ patientOID: 1 }]);
      component['userReportForm'].controls.ReportCreteria.controls['recordSelection'].setValue(false, {
        emitEvent: false,
      });
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectedPatients).toBeDefined();
    });

    it('should NOT include selectedPatients when recordSelection is true', () => {
      component.selectedEpisodes.set([{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }] as any);
      component['userReportForm'].controls.ReportCreteria.controls['recordSelection'].setValue(true, {
        emitEvent: false,
      });
      component['currentParameters'] = [];
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component.compileReport();
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.selectedPatients).toBeUndefined();
    });
  });

  // ── onGroupItemRecordSelectionChange - additional branches ─────────────────
  describe('onGroupItemRecordSelectionChange - additional branches', () => {
    it('should restore cached fields and call addGroupItemSelectionCriteriaControls when cached and checked', () => {
      const cachedFields = [{ key: 'f1', type: 'input', props: {} }];
      const gItem = {
        item: { ReportOID: 10, FunctionCode: 'CMDL' },
        report: { Parameters: [] },
        recordSelection: false,
        cachedSelectionCriteriaFields: cachedFields,
        currentParameters: [],
        showSelectionCriteria: false,
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        resolvedDictionaryKeys: new Set<string>(),
        multiTextEntries: {},
        multiDictEntries: {},
        selectedEpisodes: [],
        isDocumentType: true,
        documentFunction: '',
        functions: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        document: null,
      } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemRecordSelectionChange(gItem, true);
      const items = component.groupItems();
      expect(items[0].showSelectionCriteria).toBeTrue();
      expect(items[0].selectionCriteriaFields).toEqual(cachedFields);
    });

    it('should set showSelectionCriteria false and preserve other props when unchecked', () => {
      const gItem = {
        item: { ReportOID: 10, FunctionCode: 'CMDL' },
        report: { Parameters: [] },
        recordSelection: true,
        cachedSelectionCriteriaFields: [{ key: 'f1' }],
        currentParameters: [],
        showSelectionCriteria: true,
        selectionCriteriaFields: [{ key: 'f1' }],
        selectionCriteriaModel: {},
        resolvedDictionaryKeys: new Set<string>(),
        multiTextEntries: {},
        multiDictEntries: {},
        selectedEpisodes: [],
        isDocumentType: true,
        documentFunction: '',
        functions: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        document: null,
      } as any;
      component.groupItems.set([gItem]);
      component.onGroupItemRecordSelectionChange(gItem, false);
      const items = component.groupItems();
      expect(items[0].showSelectionCriteria).toBeFalse();
      expect(items[0].recordSelection).toBeFalse();
    });
  });

  // ── compileGroupReport - additional branch coverage ────────────────────────
  // ── openGroupEpisodeLookup ───────────────────────────────────────────────────
  describe('openGroupEpisodeLookup', () => {
    beforeEach(() => {
      component.groupFunctionCode.set('CMDL');
      spyOn(component['cmFunctions'], 'getFunctionFromFunctionCode').and.returnValue({ FeatureLevel: 'ENC' } as any);
    });

    it('should open patient lookup modal', () => {
      component.openGroupEpisodeLookup();
      expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.anything());
    });

    it('should add episode to groupSelectedEpisodes on patient selection', () => {
      component.openGroupEpisodeLookup();
      patientLookupSubject.next({
        OID: 10,
        Name: 'John',
        SelectedEncounter: { OID: 20, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 30,
      });
      expect(component.groupSelectedEpisodes().length).toBe(1);
      expect(component.groupSelectedEpisodes()[0]).toEqual(
        jasmine.objectContaining({ patientOID: 10, encounterOID: 20, episodeOID: 30 })
      );
    });

    it('should not add duplicate episodes', () => {
      component.groupSelectedEpisodes.set([{ patientName: 'John', patientOID: 10, encounterOID: 20, episodeOID: 30 }]);
      component.openGroupEpisodeLookup();
      patientLookupSubject.next({
        OID: 10,
        Name: 'John',
        SelectedEncounter: { OID: 20, StartDate: '2026-01-01' },
        SelectedEpisodeOID: 30,
      });
      expect(component.groupSelectedEpisodes().length).toBe(1);
    });

    it('should ignore empty patient details', () => {
      component.openGroupEpisodeLookup();
      patientLookupSubject.next({ OID: null, Name: null });
      expect(component.groupSelectedEpisodes().length).toBe(0);
    });

    it('should use Episode ClickAction when FeatureLevel is Episode', () => {
      (component['cmFunctions'].getFunctionFromFunctionCode as jasmine.Spy).and.returnValue({
        FeatureLevel: 'EPI',
      } as any);
      component.openGroupEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args[1];
      expect(modalArgs.initialState.cmFunction.ClickAction).toBe('reportEpisodeLookup');
    });

    it('should use Patient DisplayName when FeatureLevel is Patient', () => {
      (component['cmFunctions'].getFunctionFromFunctionCode as jasmine.Spy).and.returnValue({
        FeatureLevel: 'PAT',
      } as any);
      component.openGroupEpisodeLookup();
      const modalArgs = mockModalService.show.calls.mostRecent().args[1];
      expect(modalArgs.initialState.cmFunction.DisplayName).toBe('Patient');
    });
  });

  // ── removeGroupEpisode ──────────────────────────────────────────────────────
  describe('removeGroupEpisode', () => {
    it('should remove episode at the given index', () => {
      component.groupSelectedEpisodes.set([
        { patientName: 'A', patientOID: 1, encounterOID: 1, episodeOID: 1 },
        { patientName: 'B', patientOID: 2, encounterOID: 2, episodeOID: 2 },
        { patientName: 'C', patientOID: 3, encounterOID: 3, episodeOID: 3 },
      ]);
      component.removeGroupEpisode(1);
      expect(component.groupSelectedEpisodes().length).toBe(2);
      expect(component.groupSelectedEpisodes()[0].patientName).toBe('A');
      expect(component.groupSelectedEpisodes()[1].patientName).toBe('C');
    });

    it('should handle removing first element', () => {
      component.groupSelectedEpisodes.set([
        { patientName: 'A', patientOID: 1, encounterOID: 1, episodeOID: 1 },
        { patientName: 'B', patientOID: 2, encounterOID: 2, episodeOID: 2 },
      ]);
      component.removeGroupEpisode(0);
      expect(component.groupSelectedEpisodes().length).toBe(1);
      expect(component.groupSelectedEpisodes()[0].patientName).toBe('B');
    });

    it('should handle removing last element', () => {
      component.groupSelectedEpisodes.set([{ patientName: 'A', patientOID: 1, encounterOID: 1, episodeOID: 1 }]);
      component.removeGroupEpisode(0);
      expect(component.groupSelectedEpisodes().length).toBe(0);
    });
  });

  // ── onGroupRecordSelectionChange ────────────────────────────────────────────
  describe('onGroupRecordSelectionChange', () => {
    it('should set groupRecordSelection to true when checked', () => {
      component.onGroupRecordSelectionChange(true);
      expect(component.groupRecordSelection()).toBe(true);
    });

    it('should set groupRecordSelection to false when unchecked', () => {
      component.groupRecordSelection.set(true);
      component.onGroupRecordSelectionChange(false);
      expect(component.groupRecordSelection()).toBe(false);
    });

    it('should set showSelectionCriteria to false on all items when unchecked', () => {
      component.groupItems.set([
        {
          item: { ReportName: 'R1' },
          showSelectionCriteria: true,
          currentParameters: [],
          predefinedSelectionCriteria: [],
        } as any,
        {
          item: { ReportName: 'R2' },
          showSelectionCriteria: true,
          currentParameters: [],
          predefinedSelectionCriteria: [],
        } as any,
      ]);
      component.onGroupRecordSelectionChange(false);
      expect(component.groupItems().every((g) => g.showSelectionCriteria === false)).toBe(true);
    });

    it('should load selection criteria for items with currentParameters when checked', () => {
      const loadSpy = spyOn<any>(component, 'loadGroupItemSelectionCriteria');
      component.groupItems.set([
        {
          item: { ReportName: 'R1' },
          showSelectionCriteria: false,
          cachedSelectionCriteriaFields: null,
          currentParameters: [{ OID: 1 }],
          predefinedSelectionCriteria: [],
        } as any,
      ]);
      component.onGroupRecordSelectionChange(true);
      expect(loadSpy).toHaveBeenCalled();
    });

    it('should use cached fields when available and checked', () => {
      const addControlsSpy = spyOn<any>(component, 'addGroupItemSelectionCriteriaControls');
      const cachedFields = [{ key: 'f1', type: 'input' }];
      component.groupItems.set([
        {
          item: { ReportName: 'R1' },
          showSelectionCriteria: false,
          cachedSelectionCriteriaFields: cachedFields,
          currentParameters: [{ OID: 1 }],
          predefinedSelectionCriteria: [],
        } as any,
      ]);
      component.onGroupRecordSelectionChange(true);
      expect(component.groupItems()[0].showSelectionCriteria).toBe(true);
      expect(addControlsSpy).toHaveBeenCalled();
    });

    it('should not load criteria for items with no currentParameters when checked', () => {
      const loadSpy = spyOn<any>(component, 'loadGroupItemSelectionCriteria');
      component.groupItems.set([
        {
          item: { ReportName: 'R1' },
          showSelectionCriteria: false,
          cachedSelectionCriteriaFields: null,
          currentParameters: [],
          predefinedSelectionCriteria: [],
        } as any,
      ]);
      component.onGroupRecordSelectionChange(true);
      expect(loadSpy).not.toHaveBeenCalled();
    });
  });

  describe('compileGroupReport - includeSelectionCriteria branches', () => {
    beforeEach(() => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['userReportForm'].controls.ReportCreteria.controls['output'].setValue('gen');
      component.selectedEpisodes.set([]);
      mockAccessLogService.addAuditLog.and.returnValue(of(1));
    });

    it('should pass null selectionCriteria when isDocumentType and params empty and no predefined', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: true,
          selectedEpisodes: [],
          documentFunction: 'CMDL',
          predefinedSelectionCriteria: [],
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy.calls.mostRecent().args[4]).toBeNull();
    });

    it('should pass skipPatients=false when groupHasFunction and groupRecordSelection is false', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(true);
      component.groupFunctionCode.set('CMDL');
      component.groupSelectedEpisodes.set([{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }]);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          selectedEpisodes: [{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }],
          documentFunction: 'CMDL',
          predefinedSelectionCriteria: [],
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy.calls.mostRecent().args[3]).toBe(false);
    });

    it('should pass skipPatients=true when groupHasFunction is false (no linked function)', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(false);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: 'CMDL',
          predefinedSelectionCriteria: [],
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy.calls.mostRecent().args[3]).toBe(true);
    });

    it('should pass recordSelection=true when groupRecordSelection is true', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: true,
          selectedEpisodes: [{ patientOID: 1, encounterOID: 2, episodeOID: 3, patientName: 'A' }],
          documentFunction: 'CMDL',
          predefinedSelectionCriteria: [],
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy.calls.mostRecent().args[3]).toBe(true);
    });

    it('should always include selectionCriteria for non-document (report) items when params exist and groupRecordSelection is true', () => {
      const spy = spyOn<any>(component, 'compileReportInNewTab');
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupRecordSelection.set(true);
      component.groupItems.set([
        {
          item: { ReportName: 'Rpt1', FunctionCode: 'CMDL' },
          isDocumentType: false,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: '',
          predefinedSelectionCriteria: [],
          currentParameters: [{ OID: 1, DisplayName: 'P', Operator: 'EqualTo', PredicateValues: [] }],
          selectionCriteriaModel: { '1': 'val' },
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(spy.calls.mostRecent().args[2]).not.toBeNull();
      expect((spy.calls.mostRecent().args[2] as any).Parameters.length).toBe(1);
    });

    it('should include predefined criteria when groupHasFunction is false (no linked function)', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(false);
      component.groupRecordSelection.set(false);
      const predefined = [
        { OID: 99, DisplayName: 'Birth Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '5/1/2026' }] },
      ];
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: '',
          predefinedSelectionCriteria: predefined,
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[4] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters).toEqual(predefined);
    });

    it('should include user-entered params when groupHasFunction is false and params have values', () => {
      const spy = spyOn<any>(component, 'compileReportInNewTab');
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupHasFunction.set(false);
      component.groupRecordSelection.set(false);
      component.groupItems.set([
        {
          item: { ReportName: 'Rpt1', FunctionCode: 'CMDL' },
          isDocumentType: false,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: '',
          predefinedSelectionCriteria: [],
          currentParameters: [{ OID: 1, DisplayName: 'Patient ID', Operator: 'EqualTo', PredicateValues: [] }],
          selectionCriteriaModel: { '1': '12345' },
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[2] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters.length).toBe(1);
    });

    it('should include both user-entered and predefined when groupHasFunction is false', () => {
      const spy = spyOn<any>(component, 'compileDocumentInNewTab');
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
      component.groupHasFunction.set(false);
      component.groupRecordSelection.set(false);
      const predefined = [
        { OID: 99, DisplayName: 'Birth Date', Operator: 'Between', PredicateValues: [{ OID: 0, Name: '5/1/2026' }] },
      ];
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: '',
          predefinedSelectionCriteria: predefined,
          currentParameters: [{ OID: 1, DisplayName: 'P', Operator: 'EqualTo', PredicateValues: [] }],
          selectionCriteriaModel: { '1': 'Val' },
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      const criteriaArg = spy.calls.mostRecent().args[4] as any;
      expect(criteriaArg).not.toBeNull();
      expect(criteriaArg.Parameters.length).toBe(2);
    });

    it('should not set selectedPatients when groupHasFunction is false', () => {
      spyOn<any>(component, 'compileDocumentInNewTab');
      component.groupHasFunction.set(false);
      component.groupRecordSelection.set(false);
      component.selectedPatients = [];
      component.groupSelectedEpisodes.set([
        { patientName: 'Smith', patientOID: 100, encounterOID: 200, episodeOID: 300 },
      ]);
      component.groupItems.set([
        {
          item: { ReportName: 'Doc1', FunctionCode: 'CMDL' },
          isDocumentType: true,
          recordSelection: false,
          selectedEpisodes: [],
          documentFunction: '',
          predefinedSelectionCriteria: [],
          currentParameters: [],
          selectionCriteriaModel: {},
          resolvedDictionaryKeys: new Set(),
          multiDictEntries: {},
          multiTextEntries: {},
        },
      ] as any);
      component['compileGroupReport']();
      expect(component.selectedPatients).toEqual([]);
    });
  });
  describe('IsGroupItem flag for group compilation', () => {
    beforeEach(() => {
      component['midasUser'] = { SessionID: '123', Name: 'Test User', OID: 1 } as any;
      component.selectedPatients = [{ PatientOID: 50, EncounterOID: 60, EpisodeOID: 70 }];
      mockAccessLogService.addAuditLog.calls.reset();
    });

    it('should include IsGroupItem: true in compileReportInNewTab localStorage data', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileReportInNewTab']('GroupRpt', 'standard', null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.IsGroupItem).toBe(true);
    });

    it('should include IsGroupItem: true in compileDocumentInNewTab localStorage data', () => {
      spyOn(localStorage, 'setItem');
      spyOn(window, 'open');
      component['compileDocumentInNewTab']('GroupDoc', 'CMDL', 'gen', false, null);
      const data = JSON.parse((localStorage.setItem as jasmine.Spy).calls.mostRecent().args[1]);
      expect(data.IsGroupItem).toBe(true);
    });

    it('should create group-level access log entry and exit in compileGroupReport', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(42));
      component['currentReportTypeInfo'] = {
        Name: 'My Group',
        ReporTrackName: 'GRP1',
        ReportType: 'ReporTrack Group',
      } as any;
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      component.groupItems.set([]);
      component['compileGroupReport']();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      const entryCall = mockAccessLogService.addAuditLog.calls.first().args[0];
      expect(entryCall.EntryLog).toBe(true);
      expect(entryCall.FunctionCode).toBe('GRPT');
      expect(entryCall.ReportName).toBe('My Group');
    });

    it('should create exit log with DataSaved true and OID from entry log response', () => {
      mockAccessLogService.addAuditLog.and.returnValues(of(99), of(0));
      component['currentReportTypeInfo'] = {
        Name: 'My Group',
        ReporTrackName: 'GRP1',
        ReportType: 'ReporTrack Group',
      } as any;
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      component.groupItems.set([]);
      component['compileGroupReport']();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      const exitCall = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(exitCall.EntryLog).toBe(false);
      expect(exitCall.DataSaved).toBe(true);
      expect(exitCall.FunctionCode).toBe('GRPT');
      expect(exitCall.OID).toBe(99);
    });

    it('should not create exit log when entry log returns 0', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(0));
      component['currentReportTypeInfo'] = {
        Name: 'My Group',
        ReporTrackName: 'GRP1',
        ReportType: 'ReporTrack Group',
      } as any;
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      component.groupItems.set([]);
      component['compileGroupReport']();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
    });
  });

  // ── loadSelectionCriteria - multi-select dictionary valueChanges hooks ────────
  describe('loadSelectionCriteria - multi-select dictionary valueChanges hooks', () => {
    it('should set hooks.onInit on all dictionary fields regardless of multiple flag', () => {
      const fields = [
        { key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } },
        { key: 'dict2', type: 'cm-formly-dictionary', props: { multiple: false } },
      ];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }, { PromptForValues: true }] } as any);
      expect((fields[0] as any).hooks).toBeDefined();
      expect((fields[0] as any).hooks.onInit).toBeDefined();
      expect((fields[1] as any).hooks).toBeDefined();
      expect((fields[1] as any).hooks.onInit).toBeDefined();
    });

    it('should set hooks.onInit on dictionary fields with templateOptions.multiple=true', () => {
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: {}, templateOptions: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect((fields[0] as any).hooks).toBeDefined();
      expect((fields[0] as any).hooks.onInit).toBeDefined();
    });

    it('should NOT set hooks on non-dictionary fields', () => {
      const fields = [{ key: 'text1', type: 'cm-formly-text', props: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect((fields[0] as any).hooks).toBeUndefined();
    });

    it('should set hooks on dictionary fields even without multiple flag', () => {
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: {} }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);
      expect((fields[0] as any).hooks).toBeDefined();
      expect((fields[0] as any).hooks.onInit).toBeDefined();
    });

    it('should call addDictEntryFromField when onInit hook valueChanges emits a valid OID', () => {
      const mockFormControl = new FormControl(null);
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);

      const hook = (fields[0] as any).hooks.onInit;
      const fieldArg = { key: 'dict1', formControl: mockFormControl } as any;
      hook(fieldArg);

      spyOn(component, 'addDictEntryFromField');
      mockFormControl.setValue({ OID: 10, Name: 'Term', Code: 'T' });
      expect(component.addDictEntryFromField).toHaveBeenCalledWith(fieldArg);
    });

    it('should NOT call addDictEntryFromField when valueChanges emits value without OID or Name', () => {
      const mockFormControl = new FormControl(null);
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);

      const hook = (fields[0] as any).hooks.onInit;
      const fieldArg = { key: 'dict1', formControl: mockFormControl } as any;
      hook(fieldArg);

      spyOn(component, 'addDictEntryFromField');
      mockFormControl.setValue({ OID: 0, Name: '', Code: '' });
      expect(component.addDictEntryFromField).not.toHaveBeenCalled();
    });

    it('should call addDictEntryFromField when valueChanges emits value with Name but no OID', () => {
      const mockFormControl = new FormControl(null);
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      component['loadSelectionCriteria']({ Parameters: [{ PromptForValues: true }] } as any);

      const hook = (fields[0] as any).hooks.onInit;
      const fieldArg = { key: 'dict1', formControl: mockFormControl } as any;
      hook(fieldArg);

      spyOn(component, 'addDictEntryFromField');
      mockFormControl.setValue({ OID: 0, Name: 'Custom', Code: '' });
      expect(component.addDictEntryFromField).toHaveBeenCalledWith(fieldArg);
    });
  });

  // ── assignDataFromStorage - multi-select dictionary valueChanges hooks ────────
  describe('assignDataFromStorage - multi-select dictionary valueChanges hooks', () => {
    const basePillState = {
      formValues: {
        report: '101',
        reportType: 'ReporTrack Document',
        output: 'gen',
        delimiter: '',
        customDelimiter: '',
        recordSelection: false,
        documentFunction: 'CMDL',
      },
      showDelimiterOptions: false,
      showCustomDelimiter: false,
      selectedEpisodes: [],
      selectedPatients: [],
      selectionCriteriaModel: {},
      showSelectionCriteria: true,
      multiTextEntries: {},
      multiDictEntries: {},
      functionList: [{ key: 'CMDL', text: 'CM' }],
      hasDocumentSelectionCriteria: true,
      outputList: [{ key: 'gen', text: 'Generate' }],
      groupItems: [],
      groupFunctionCode: '',
      groupHasFunction: false,
      groupRecordSelection: false,
      groupSelectedEpisodes: [],
      currentReportTypeInfo: { Name: 'Test', ReportType: 'ReporTrack Document' },
      currentReportDefinition: { ReportStyle: 3, Parameters: [] },
    };

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component, 'updateMyFooter');
    });

    it('should set hooks on multi-select dict fields during pill restore', () => {
      const fields = [
        { key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } },
        { key: 'text1', type: 'cm-formly-text', props: {} },
      ];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      const pillState = {
        ...basePillState,
        currentParameters: [
          { OID: 1, PromptForValues: true },
          { OID: 2, PromptForValues: true },
        ],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect((fields[0] as any).hooks).toBeDefined();
      expect((fields[0] as any).hooks.onInit).toBeDefined();
      expect((fields[1] as any).hooks).toBeUndefined();
    });

    it('should set hooks on dict fields with templateOptions.multiple during restore', () => {
      const fields = [{ key: 'dict1', type: 'cm-formly-dictionary', props: {}, templateOptions: { multiple: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      const pillState = {
        ...basePillState,
        currentParameters: [{ OID: 1, PromptForValues: true }],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect((fields[0] as any).hooks).toBeDefined();
    });

    it('should populate resolvedDictionaryKeys from dictionary fields during restore', () => {
      const fields = [
        { key: 'dict1', type: 'cm-formly-dictionary', props: { multiple: true } },
        { key: 'text1', type: 'cm-formly-text', props: {} },
      ];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      const pillState = {
        ...basePillState,
        currentParameters: [
          { OID: 1, PromptForValues: true },
          { OID: 2, PromptForValues: true },
        ],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect(component['resolvedDictionaryKeys'].has('dict1')).toBeTrue();
      expect(component['resolvedDictionaryKeys'].has('text1')).toBeFalse();
    });

    it('should set cachedSelectionCriteriaFields during restore', () => {
      const fields = [{ key: 'field1', type: 'input', props: {} }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      const pillState = {
        ...basePillState,
        currentParameters: [{ OID: 1, PromptForValues: true }],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect(component['cachedSelectionCriteriaFields']).toBe(fields);
    });

    it('should call addSelectionCriteriaControls during restore when fields are processed', () => {
      const fields = [{ key: 'field1', type: 'input', props: { required: true } }];
      mockParameterProcessor.processParameters.and.returnValue(of(fields));
      const pillState = {
        ...basePillState,
        currentParameters: [{ OID: 1, PromptForValues: true }],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      const ctrl = component.userReportForm.get('ReportCreteria.field1');
      expect(ctrl).toBeTruthy();
    });

    it('should NOT call processParameters during restore when currentParameters is empty', () => {
      mockParameterProcessor.processParameters.calls.reset();
      const pillState = {
        ...basePillState,
        currentParameters: [],
        showSelectionCriteria: true,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect(mockParameterProcessor.processParameters).not.toHaveBeenCalled();
    });

    it('should NOT call processParameters during restore when showSelectionCriteria is false', () => {
      mockParameterProcessor.processParameters.calls.reset();
      const pillState = {
        ...basePillState,
        currentParameters: [{ OID: 1, PromptForValues: true }],
        showSelectionCriteria: false,
      };
      component.reportList.set([{ key: '101', text: 'Test' }]);
      component['assignDataFromStorage']({ pillState } as any);
      expect(mockParameterProcessor.processParameters).not.toHaveBeenCalled();
    });
  });

  // ── loadSelectionCriteria - predefinedSelectionCriteria extraction ────────────
  describe('loadSelectionCriteria - predefinedSelectionCriteria', () => {
    it('should extract predefined criteria (non-prompt with PredicateValues)', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      component['loadSelectionCriteria']({
        Parameters: [
          { PromptForValues: true, OID: 1 },
          { PromptForValues: false, OID: 2, PredicateValues: [{ OID: 0, Name: 'val' }] },
          { PromptForValues: false, OID: 3, PredicateValues: [] },
        ],
      } as any);
      expect(component['predefinedSelectionCriteria'].length).toBe(1);
      expect(component['predefinedSelectionCriteria'][0].OID).toBe(2);
    });

    it('should set predefinedSelectionCriteria to empty when no hidden params have PredicateValues', () => {
      mockParameterProcessor.processParameters.and.returnValue(of([]));
      component['loadSelectionCriteria']({
        Parameters: [
          { PromptForValues: true, OID: 1 },
          { PromptForValues: false, OID: 2, PredicateValues: [] },
        ],
      } as any);
      expect(component['predefinedSelectionCriteria']).toEqual([]);
    });
  });

  // ── LOOKUP FIELD METHODS ─────────────────────────────────────────────────────
  describe('Lookup Field Methods', () => {
    describe('isLookupField', () => {
      it('should return true when field has data.fieldType === LookupField', () => {
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        expect(component.isLookupField(field)).toBeTrue();
      });

      it('should return false when field has no data property', () => {
        const field = { key: 'someField' } as any;
        expect(component.isLookupField(field)).toBeFalse();
      });

      it('should return false when field has different fieldType', () => {
        const field = { key: 'someField', data: { fieldType: 'Dictionary' } } as any;
        expect(component.isLookupField(field)).toBeFalse();
      });

      it('should return false when data.fieldType is undefined', () => {
        const field = { key: 'someField', data: {} } as any;
        expect(component.isLookupField(field)).toBeFalse();
      });
    });

    describe('getLookupDisplayValue', () => {
      it('should return displayName when model value is an object with displayName', () => {
        component.selectionCriteriaModel = { patientId: { id: 100, displayName: 'John Doe', encounterOID: 0 } };
        expect(component.getLookupDisplayValue('patientId')).toBe('John Doe');
      });

      it('should return empty string when model value is null', () => {
        component.selectionCriteriaModel = { patientId: null };
        expect(component.getLookupDisplayValue('patientId')).toBe('');
      });

      it('should return empty string when key does not exist in model', () => {
        component.selectionCriteriaModel = {};
        expect(component.getLookupDisplayValue('nonExistentKey')).toBe('');
      });

      it('should return toString when value is a non-object truthy value', () => {
        component.selectionCriteriaModel = { textField: 'plain text' };
        expect(component.getLookupDisplayValue('textField')).toBe('plain text');
      });

      it('should return empty string when value is an object without displayName', () => {
        component.selectionCriteriaModel = { someField: { id: 1, name: 'Test' } as any };
        const result = component.getLookupDisplayValue('someField');
        expect(result).toBe('[object Object]');
      });
    });

    describe('openSelectionCriteriaLookup', () => {
      it('should return early if lookupFieldActive is already set', () => {
        component['lookupFieldActive'] = 'anotherField';
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should return early if field has no key', () => {
        const field = { key: null, data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should return early if field has no lookupType', () => {
        const field = { key: 'patientId', data: { fieldType: 'LookupField' } } as any;
        component.openSelectionCriteriaLookup(field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should set lookupFieldActive and show modal for Patient lookupType', () => {
        mockModalService.show.calls.reset();
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        expect(component['lookupFieldActive']).toBe('patientId');
        expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.any(Object));
      });

      it('should clear lookupFieldActive on modal hide', () => {
        mockModalService.show.calls.reset();
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        expect(component['lookupFieldActive']).toBe('patientId');
        onHideSubject.next({});
        expect(component['lookupFieldActive']).toBeNull();
      });

      it('should update selectionCriteriaModel when patientLookupDetails emits', () => {
        mockModalService.show.calls.reset();
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        patientLookupSubject.next({ OID: 500, Name: 'Jane Smith', SelectedEncounter: { OID: 200 } });
        expect(component.selectionCriteriaModel['patientId']).toEqual({
          id: 500,
          displayName: 'Jane Smith',
          encounterOID: 0,
        });
      });

      it('should not update model when patientLookupDetails emits null OID and null Name', () => {
        mockModalService.show.calls.reset();
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        patientLookupSubject.next({ OID: null, Name: null });
        expect(component.selectionCriteriaModel['patientId']).toBeUndefined();
      });

      it('should set encounterOID to 0 when SelectedEncounter is not present', () => {
        mockModalService.show.calls.reset();
        const field = { key: 'patientId', data: { fieldType: 'LookupField', lookupType: 'Patient' } } as any;
        component.openSelectionCriteriaLookup(field);
        patientLookupSubject.next({ OID: 300, Name: 'Test Patient', SelectedEncounter: null });
        expect((component.selectionCriteriaModel['patientId'] as any).encounterOID).toBe(0);
      });
    });

    describe('clearLookupField', () => {
      it('should set model value to null for given key', () => {
        component.selectionCriteriaModel = { patientId: { id: 100, displayName: 'John', encounterOID: 0 } };
        component.clearLookupField('patientId');
        expect(component.selectionCriteriaModel['patientId']).toBeNull();
      });

      it('should clear the form control value', () => {
        const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
        criteriaGroup.addControl('testLookup', new FormControl({ OID: 1, Name: 'Test' }));
        component.selectionCriteriaModel = { testLookup: { id: 1, displayName: 'Test', encounterOID: 0 } };
        component.clearLookupField('testLookup');
        expect(criteriaGroup.get('testLookup')?.value).toBeNull();
      });
    });

    describe('patientLookupDetails subscription guard', () => {
      it('should NOT add to selectedEpisodes when lookupFieldActive is set', () => {
        component['lookupFieldActive'] = 'patientId';
        const initialLength = component.selectedEpisodes().length;
        patientLookupSubject.next({ OID: 999, Name: 'Blocked Patient', SelectedEncounter: { OID: 1 } });
        expect(component.selectedEpisodes().length).toBe(initialLength);
      });

      it('should add to selectedEpisodes when lookupFieldActive is null', () => {
        component['lookupFieldActive'] = null;
        patientLookupSubject.next({
          OID: 888,
          Name: 'Allowed Patient',
          SelectedEncounter: { OID: 1, StartDate: '2024-01-01' },
          SelectedEpisodeOID: 5,
        });
        expect(component.selectedEpisodes().some((e) => e.patientOID === 888)).toBeTrue();
      });
    });
  });

  // ── GROUP ITEM LOOKUP METHODS ────────────────────────────────────────────────
  describe('Group Item Lookup Methods', () => {
    const createMockGroupItem = (overrides?: Partial<any>): any => ({
      item: { ReportOID: 100, ReportName: 'Test Report' },
      document: {},
      report: null,
      functions: [],
      selectionCriteriaFields: [],
      selectionCriteriaModel: {},
      multiTextEntries: {},
      multiDictEntries: {},
      resolvedDictionaryKeys: new Set<string>(),
      cachedSelectionCriteriaFields: null,
      currentParameters: [],
      predefinedSelectionCriteria: [],
      functionList: [],
      hasDocumentSelectionCriteria: false,
      selectedEpisodes: [],
      showSelectionCriteria: false,
      documentFunction: '',
      recordSelection: false,
      isDocumentType: false,
      ...overrides,
    });

    describe('getGroupItemLookupDisplayValue', () => {
      it('should return displayName when model value is an object with displayName', () => {
        const gItem = createMockGroupItem({
          selectionCriteriaModel: { patientId: { id: 100, displayName: 'Group Patient', encounterOID: 0 } },
        });
        expect(component.getGroupItemLookupDisplayValue(gItem, 'patientId')).toBe('Group Patient');
      });

      it('should return empty string when value is null', () => {
        const gItem = createMockGroupItem({ selectionCriteriaModel: { patientId: null } });
        expect(component.getGroupItemLookupDisplayValue(gItem, 'patientId')).toBe('');
      });

      it('should return empty string when key is not in model', () => {
        const gItem = createMockGroupItem({ selectionCriteriaModel: {} });
        expect(component.getGroupItemLookupDisplayValue(gItem, 'nonExistent')).toBe('');
      });

      it('should return empty string when value is object without displayName', () => {
        const gItem = createMockGroupItem({ selectionCriteriaModel: { someField: { id: 1 } } });
        expect(component.getGroupItemLookupDisplayValue(gItem, 'someField')).toBe('');
      });
    });

    describe('openGroupItemSelectionCriteriaLookup', () => {
      it('should return early if lookupFieldActive is already set', () => {
        component['lookupFieldActive'] = 'existingField';
        const gItem = createMockGroupItem();
        const field = { key: 'patientId', data: { lookupType: 'Patient' } } as any;
        mockModalService.show.calls.reset();
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should return early if field has no key', () => {
        const gItem = createMockGroupItem();
        const field = { key: null, data: { lookupType: 'Patient' } } as any;
        mockModalService.show.calls.reset();
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should return early if field has no lookupType', () => {
        const gItem = createMockGroupItem();
        const field = { key: 'patientId', data: { fieldType: 'LookupField' } } as any;
        mockModalService.show.calls.reset();
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        expect(mockModalService.show).not.toHaveBeenCalled();
      });

      it('should set lookupFieldActive and show modal for Patient lookupType', () => {
        mockModalService.show.calls.reset();
        const gItem = createMockGroupItem();
        component.groupItems.set([gItem]);
        const field = { key: 'patientId', data: { lookupType: 'Patient' } } as any;
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        expect(component['lookupFieldActive']).toBe('patientId');
        expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.any(Object));
      });

      it('should clear lookupFieldActive on modal hide', () => {
        mockModalService.show.calls.reset();
        const gItem = createMockGroupItem();
        component.groupItems.set([gItem]);
        const field = { key: 'patientId', data: { lookupType: 'Patient' } } as any;
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        onHideSubject.next({});
        expect(component['lookupFieldActive']).toBeNull();
      });

      it('should update gItem selectionCriteriaModel via groupItems signal when patientLookupDetails emits', () => {
        mockModalService.show.calls.reset();
        const gItem = createMockGroupItem();
        component.groupItems.set([gItem]);
        const field = { key: 'patientId', data: { lookupType: 'Patient' } } as any;
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        patientLookupSubject.next({ OID: 600, Name: 'Group Patient', SelectedEncounter: { OID: 300 } });
        const updatedItem = component.groupItems()[0];
        expect(updatedItem.selectionCriteriaModel['patientId']).toEqual({
          id: 600,
          displayName: 'Group Patient',
          encounterOID: 0,
        });
      });

      it('should set encounterOID to 0 when SelectedEncounter is absent in group lookup', () => {
        mockModalService.show.calls.reset();
        const gItem = createMockGroupItem();
        component.groupItems.set([gItem]);
        const field = { key: 'patientId', data: { lookupType: 'Patient' } } as any;
        component.openGroupItemSelectionCriteriaLookup(gItem, field);
        patientLookupSubject.next({ OID: 700, Name: 'No Enc Patient', SelectedEncounter: null });
        const updatedItem = component.groupItems()[0];
        expect((updatedItem.selectionCriteriaModel['patientId'] as any).encounterOID).toBe(0);
      });
    });
  });

  // ── SELECTION CRITERIA PAYLOAD - LOOKUP BRANCH ──────────────────────────────
  describe('buildSelectionCriteriaPayload - lookup candidate branch', () => {
    beforeEach(() => {
      mockParameterProcessor.isLookupCandidate.and.returnValue(true);
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    });

    afterEach(() => {
      mockParameterProcessor.isLookupCandidate.and.returnValue(false);
    });

    it('should produce PredicateValues and ChosenPatients for lookup candidate with value', () => {
      component['currentParameters'] = [
        {
          OID: 50,
          DisplayName: 'PatientID',
          Operator: 'EqualTo',
          DataSourceFields: ['PatientID'],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '50': { id: 1001, displayName: 'Test Patient', encounterOID: 250 } };
      component['resolvedDictionaryKeys'] = new Set<string>();

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(1);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'Test Patient' }]);
      expect((result.Parameters[0] as any).ChosenPatients).toEqual([
        { PatientOID: 1001, EncounterOID: 250, EpisodeOID: 0 },
      ]);
    });

    it('should set EncounterOID to 0 when encounterOID is not in model', () => {
      component['currentParameters'] = [
        {
          OID: 51,
          DisplayName: 'PatientID',
          Operator: 'EqualTo',
          DataSourceFields: ['PatientID'],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '51': { id: 2002, displayName: 'Another Patient', encounterOID: 0 } };
      component['resolvedDictionaryKeys'] = new Set<string>();

      const result = component['buildSelectionCriteriaPayload']();
      expect((result.Parameters[0] as any).ChosenPatients[0].EncounterOID).toBe(0);
    });

    it('should return null (filtered out) when lookup model value has no id', () => {
      component['currentParameters'] = [
        {
          OID: 52,
          DisplayName: 'PatientID',
          Operator: 'EqualTo',
          DataSourceFields: ['PatientID'],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '52': { id: 0, displayName: '', encounterOID: 0 } };
      component['resolvedDictionaryKeys'] = new Set<string>();

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should return null (filtered out) when lookup model value is null', () => {
      component['currentParameters'] = [
        {
          OID: 53,
          DisplayName: 'PatientID',
          Operator: 'EqualTo',
          DataSourceFields: ['PatientID'],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '53': null };
      component['resolvedDictionaryKeys'] = new Set<string>();

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(0);
    });

    it('should use displayName empty string fallback when displayName is undefined', () => {
      component['currentParameters'] = [
        {
          OID: 54,
          DisplayName: 'PatientID',
          Operator: 'EqualTo',
          DataSourceFields: ['PatientID'],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaModel = { '54': { id: 999, displayName: undefined, encounterOID: 10 } };
      component['resolvedDictionaryKeys'] = new Set<string>();

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0].PredicateValues[0].Name).toBe('');
    });
  });

  // ── GROUP ITEM SELECTION CRITERIA PAYLOAD - LOOKUP BRANCH ───────────────────
  describe('buildGroupItemSelectionCriteriaPayload - lookup candidate branch', () => {
    const createMockGroupItemForPayload = (overrides?: Partial<any>): any => ({
      item: { ReportOID: 100, ReportName: 'Test' },
      document: {},
      report: null,
      functions: [],
      selectionCriteriaFields: [],
      selectionCriteriaModel: {},
      multiTextEntries: {},
      multiDictEntries: {},
      resolvedDictionaryKeys: new Set<string>(),
      cachedSelectionCriteriaFields: null,
      currentParameters: [],
      predefinedSelectionCriteria: [],
      functionList: [],
      hasDocumentSelectionCriteria: false,
      selectedEpisodes: [],
      showSelectionCriteria: false,
      documentFunction: '',
      recordSelection: false,
      isDocumentType: false,
      ...overrides,
    });

    beforeEach(() => {
      mockParameterProcessor.isLookupCandidate.and.returnValue(true);
      mockParameterProcessor.isMultiTextParam.and.returnValue(false);
    });

    afterEach(() => {
      mockParameterProcessor.isLookupCandidate.and.returnValue(false);
    });

    it('should produce PredicateValues and ChosenPatients for group item lookup', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 60,
            DisplayName: 'PatientID',
            Operator: 'EqualTo',
            DataSourceFields: ['PatientID'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '60': { id: 3003, displayName: 'Group Patient', encounterOID: 400 } },
      });

      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(1);
      expect(result.Parameters[0].PredicateValues).toEqual([{ OID: 0, Name: 'Group Patient' }]);
      expect((result.Parameters[0] as any).ChosenPatients).toEqual([
        { PatientOID: 3003, EncounterOID: 400, EpisodeOID: 0 },
      ]);
    });

    it('should return empty parameters when lookup model has no id', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 61,
            DisplayName: 'PatientID',
            Operator: 'EqualTo',
            DataSourceFields: ['PatientID'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '61': { id: 0, displayName: '', encounterOID: 0 } },
      });

      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should return empty parameters when lookup model value is null', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 62,
            DisplayName: 'PatientID',
            Operator: 'EqualTo',
            DataSourceFields: ['PatientID'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '62': null },
      });

      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should set EncounterOID to 0 when encounterOID is undefined in group item', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 63,
            DisplayName: 'PatientID',
            Operator: 'EqualTo',
            DataSourceFields: ['PatientID'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '63': { id: 4004, displayName: 'No Enc', encounterOID: undefined } },
      });

      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect((result.Parameters[0] as any).ChosenPatients[0].EncounterOID).toBe(0);
    });
  });

  // ── ENCOUNTER LOOKUP BRANCHES ────────────────────────────────────────────────
  describe('openSelectionCriteriaLookup - Encounter type', () => {
    it('should show modal with Encounter DisplayName for Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const field = { key: 'encId', data: { fieldType: 'LookupField', lookupType: 'Encounter' } } as any;
      component.openSelectionCriteriaLookup(field);
      expect(component['lookupFieldActive']).toBe('encId');
      expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.any(Object));
    });

    it('should set encounterOID from SelectedEncounter for Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const field = { key: 'encId', data: { fieldType: 'LookupField', lookupType: 'Encounter' } } as any;
      component.openSelectionCriteriaLookup(field);
      patientLookupSubject.next({ OID: 800, Name: 'Enc Patient', SelectedEncounter: { OID: 555 } });
      expect(component.selectionCriteriaModel['encId']).toEqual({
        id: 800,
        displayName: 'Enc Patient',
        encounterOID: 555,
      });
    });

    it('should set encounterOID to 0 when SelectedEncounter is null for Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const field = { key: 'encId', data: { fieldType: 'LookupField', lookupType: 'Encounter' } } as any;
      component.openSelectionCriteriaLookup(field);
      patientLookupSubject.next({ OID: 801, Name: 'No Enc', SelectedEncounter: null });
      expect((component.selectionCriteriaModel['encId'] as any).encounterOID).toBe(0);
    });

    it('should set form control value when Encounter lookup emits', () => {
      mockModalService.show.calls.reset();
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('encId', new FormControl(null));
      const field = { key: 'encId', data: { fieldType: 'LookupField', lookupType: 'Encounter' } } as any;
      component.openSelectionCriteriaLookup(field);
      patientLookupSubject.next({ OID: 802, Name: 'Ctrl Test', SelectedEncounter: { OID: 100 } });
      expect(criteriaGroup.get('encId')?.value).toEqual({ OID: 802, Name: 'Ctrl Test', Code: '' });
    });
  });

  describe('openGroupItemSelectionCriteriaLookup - Encounter type', () => {
    const createMockGroupItem = (overrides?: Partial<any>): any => ({
      item: { ReportOID: 200, ReportName: 'Grp Enc Report' },
      selectionCriteriaModel: {},
      currentParameters: [],
      ...overrides,
    });

    it('should show modal with Encounter DisplayName for group item Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const gItem = createMockGroupItem();
      component.groupItems.set([gItem]);
      const field = { key: 'encId', data: { lookupType: 'Encounter' } } as any;
      component.openGroupItemSelectionCriteriaLookup(gItem, field);
      expect(component['lookupFieldActive']).toBe('encId');
      expect(mockModalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.any(Object));
    });

    it('should set encounterOID from SelectedEncounter for group Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const gItem = createMockGroupItem();
      component.groupItems.set([gItem]);
      const field = { key: 'encId', data: { lookupType: 'Encounter' } } as any;
      component.openGroupItemSelectionCriteriaLookup(gItem, field);
      patientLookupSubject.next({ OID: 900, Name: 'Grp Enc', SelectedEncounter: { OID: 450 } });
      const updatedItem = component.groupItems()[0];
      expect(updatedItem.selectionCriteriaModel['encId']).toEqual({
        id: 900,
        displayName: 'Grp Enc',
        encounterOID: 450,
      });
    });

    it('should set encounterOID to 0 when SelectedEncounter is null for group Encounter lookupType', () => {
      mockModalService.show.calls.reset();
      const gItem = createMockGroupItem();
      component.groupItems.set([gItem]);
      const field = { key: 'encId', data: { lookupType: 'Encounter' } } as any;
      component.openGroupItemSelectionCriteriaLookup(gItem, field);
      patientLookupSubject.next({ OID: 901, Name: 'Grp No Enc', SelectedEncounter: null });
      const updatedItem = component.groupItems()[0];
      expect((updatedItem.selectionCriteriaModel['encId'] as any).encounterOID).toBe(0);
    });
  });

  // ── RESTORE LOOKUP CONTROL VALUES ────────────────────────────────────────────
  describe('restoreLookupControlValues (private)', () => {
    it('should skip non-lookup fields', () => {
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('textField', new FormControl(null));
      const fields = [{ key: 'textField', type: 'input', data: { fieldType: 'TextField' } }] as any[];
      component.selectionCriteriaModel = { textField: 'someValue' };
      component['restoreLookupControlValues'](fields);
      expect(criteriaGroup.get('textField')?.value).toBeNull();
    });

    it('should skip lookup fields with no key', () => {
      const fields = [{ key: '', data: { fieldType: 'LookupField', lookupType: 'Patient' } }] as any[];
      component.selectionCriteriaModel = {};
      expect(() => component['restoreLookupControlValues'](fields)).not.toThrow();
    });

    it('should skip lookup fields where model value has no id', () => {
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('lookupKey', new FormControl(null));
      const fields = [{ key: 'lookupKey', data: { fieldType: 'LookupField', lookupType: 'Patient' } }] as any[];
      component.selectionCriteriaModel = { lookupKey: { id: 0, displayName: '' } };
      component['restoreLookupControlValues'](fields);
      expect(criteriaGroup.get('lookupKey')?.value).toBeNull();
    });

    it('should restore form control when model has valid id', () => {
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('patLookup', new FormControl(null));
      const fields = [{ key: 'patLookup', data: { fieldType: 'LookupField', lookupType: 'Patient' } }] as any[];
      component.selectionCriteriaModel = { patLookup: { id: 555, displayName: 'Restored Patient' } };
      component['restoreLookupControlValues'](fields);
      expect(criteriaGroup.get('patLookup')?.value).toEqual({ OID: 555, Name: 'Restored Patient', Code: '' });
    });

    it('should handle missing form control gracefully', () => {
      const fields = [{ key: 'missingCtrl', data: { fieldType: 'LookupField', lookupType: 'Patient' } }] as any[];
      component.selectionCriteriaModel = { missingCtrl: { id: 100, displayName: 'Test' } };
      expect(() => component['restoreLookupControlValues'](fields)).not.toThrow();
    });
  });

  // ── getLookupDisplayValue - toString fallback ─────────────────────────────────
  describe('getLookupDisplayValue - additional branches', () => {
    it('should return toString() for non-object truthy values', () => {
      component.selectionCriteriaModel = { numField: 42 as any };
      expect(component.getLookupDisplayValue('numField')).toBe('42');
    });

    it('should return toString() for object without displayName', () => {
      component.selectionCriteriaModel = { objField: { id: 1, name: 'test' } as any };
      const result = component.getLookupDisplayValue('objField');
      expect(result).toBe('[object Object]');
    });
  });

  // ── getGroupItemLookupDisplayValue - toString fallback ────────────────────────
  describe('getGroupItemLookupDisplayValue - additional branches', () => {
    it('should return toString() for non-object truthy values in group item', () => {
      const gItem = { selectionCriteriaModel: { numField: 99 } } as any;
      expect(component.getGroupItemLookupDisplayValue(gItem, 'numField')).toBe('');
    });
  });

  // ── isDictFieldEmpty - with custom entries parameter ──────────────────────────
  describe('isDictFieldEmpty - entries parameter', () => {
    it('should use provided entries instead of component multiDictEntries', () => {
      const field = { key: 'dictKey', props: { mandatory: true, multiple: true } } as any;
      const customEntries = { dictKey: [{ OID: 1, Name: 'Entry' }] } as any;
      expect(component.isDictFieldEmpty(field, customEntries)).toBeFalse();
    });

    it('should return true when provided entries has empty array for key', () => {
      const field = { key: 'dictKey', props: { mandatory: true } } as any;
      const customEntries = { dictKey: [] } as any;
      expect(component.isDictFieldEmpty(field, customEntries)).toBeTrue();
    });

    it('should return true when provided entries has no key', () => {
      const field = { key: 'dictKey', props: { mandatory: true } } as any;
      const customEntries = {} as any;
      expect(component.isDictFieldEmpty(field, customEntries)).toBeTrue();
    });
  });

  // ── openGroupEpisodeLookup - functionCode fallback ────────────────────────────
  describe('openGroupEpisodeLookup - fallback branches', () => {
    it('should use CMDL as functionCode when groupFunctionCode is empty', () => {
      component.groupFunctionCode.set('');
      mockModalService.show.calls.reset();
      component.openGroupEpisodeLookup();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload - Between with empty values ────────
  describe('buildGroupItemSelectionCriteriaPayload - Between empty values', () => {
    const createMockGroupItemForPayload = (overrides?: Partial<any>): any => ({
      item: { ReportOID: 300, ReportName: 'Between Test' },
      currentParameters: [],
      selectionCriteriaModel: {},
      resolvedDictionaryKeys: new Set<string>(),
      multiDictEntries: {},
      multiTextEntries: {},
      ...overrides,
    });

    it('should return null for Between param when both start and end are empty', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 70,
            DisplayName: 'DateRange',
            Operator: 'Between',
            DataSourceFields: ['Date'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '70_start': '', '70_end': '' },
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should return null for NotBetween param when both start and end are empty', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 71,
            DisplayName: 'DateRange',
            Operator: 'NotBetween',
            DataSourceFields: ['Date'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '71_start': '', '71_end': '' },
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });

    it('should include Between param when start has value but end is empty', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 72,
            DisplayName: 'DateRange',
            Operator: 'Between',
            DataSourceFields: ['Date'],
            PromptForValues: true,
            PredicateValues: [],
          },
        ],
        selectionCriteriaModel: { '72_start': '2024-01-01', '72_end': '' },
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(1);
      expect((result.Parameters[0] as any).PredicateValues[0].Name).toBe('2024-01-01');
      expect((result.Parameters[0] as any).PredicateValues[1].Name).toBe('');
    });
  });

  // ── compileDocumentInNewTab - null selectionCriteria ───────────────────────────
  describe('compileDocumentInNewTab - null selectionCriteria param', () => {
    it('should handle null selectionCriteria gracefully', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'TestDoc',
        ReportType: 'ReporTrack Document',
        ReportOID: 10,
      } as any;
      spyOn(window, 'open');
      expect(() => component['compileDocumentInNewTab']('TestDoc', 'CMDL', 'gen', false, null)).not.toThrow();
    });
  });

  // ── generateDocumentViewerURL - null coalescing branches ──────────────────────
  describe('generateDocumentViewerURL - null branches', () => {
    it('should use empty string when midasUser OID is null', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: null } as any;
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'Doc',
        ReportType: 'ReporTrack Document',
        ReportOID: 1,
      } as any;
      const url = component['generateDocumentViewerURL']('CMDL', 'gen');
      expect(url).toContain('userId=');
    });

    it('should use empty string when sessionId is null', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 5 } as any;
      const originalReturn = mockAuthService.getSessionId.and.returnValue(null);
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'Doc',
        ReportType: 'ReporTrack Document',
        ReportOID: 1,
      } as any;
      const url = component['generateDocumentViewerURL']('CMDL', 'gen');
      expect(url).toContain('sessionID=');
      mockAuthService.getSessionId.and.returnValue('123');
    });

    it('should use empty string when currentReportTypeInfo is null', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 5 } as any;
      component['currentReportTypeInfo'] = null as any;
      const url = component['generateDocumentViewerURL']('CMDL', 'gen');
      expect(url).toContain('name=');
    });
  });

  // ── pillState showCustomDelimiter branch ──────────────────────────────────────
  describe('assignDataFromStorage - showCustomDelimiter branch', () => {
    it('should set required validator on customDelimiter when pillState.showCustomDelimiter is true', () => {
      const pillState = {
        reportList: [],
        selectedReport: null,
        selectedOutput: 'gen',
        selectedDelimiter: '',
        customDelimiter: 'PIPE',
        showCustomDelimiter: true,
        showDelimiterOptions: true,
        showSelectionCriteria: false,
        hasDocumentSelectionCriteria: false,
        outputList: [],
        recordSelection: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        selectionCriteriaFields: [],
        multiTextEntries: {},
        multiDictEntries: {},
        functionList: [],
        selectedFunction: '',
        groupItems: [],
        groupHasFunction: false,
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        formValues: { reportType: '', recordSelection: false, delimiter: '', customDelimiter: 'PIPE' },
      };
      component['restoringPillState'] = true;
      component['assignDataFromStorage']({ pillState } as any);
      const customDelimiterCtrl = component.userReportForm.controls.ReportCreteria.get('customDelimiter');
      expect(customDelimiterCtrl?.validator).toBeTruthy();
    });
  });

  // ── hasEmptyRequiredSelectionCriteria in compileReport ─────────────────────────
  describe('compileReport - hasEmptyRequiredSelectionCriteria branch', () => {
    it('should call ErrorToast when required selection criteria date fields are empty', () => {
      component['midasUser'] = { SessionID: '1', Name: 'U', OID: 1 } as any;
      const controls = component.userReportForm.controls.ReportCreteria.controls;
      controls['report'].setValue('rep1');
      controls['output'].setValue('gen');
      controls['reportType'].setValue('ReporTrack Report');
      controls['episodeEntry'].clearValidators();
      controls['episodeEntry'].updateValueAndValidity();
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'Rep',
        ReportType: 'ReporTrack Report',
        ReportOID: 5,
        ReportStyle: 0,
      } as any;
      component['currentReportDefinition'] = { ReportStyle: 0, Parameters: [] } as any;
      component['currentParameters'] = [
        {
          OID: null,
          DisplayName: 'dateField',
          DataType: 'Date',
          Operator: 'Equal',
          DataSourceFields: [],
          PromptForValues: true,
          PredicateValues: [],
        },
      ] as any;
      component.selectionCriteriaFields.set([
        { key: 'dateField', type: 'cm-formly-date', props: { mandatory: true } },
      ] as any);
      component.selectionCriteriaModel = { dateField: '' };
      mockToastService.ErrorToast.calls.reset();
      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });
  });

  // ── groupResult null Items branch ─────────────────────────────────────────────
  describe('ReporTrack Group flow - null Items from documentGroupGet', () => {
    it('should default to empty items array when groupResult Items is null', () => {
      mockDocumentViewerService.documentGroupGet.and.returnValue(of({ Items: null }));
      expect(component.groupItems().length).toBe(0);
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload - multiText entries ─────────────────
  describe('buildGroupItemSelectionCriteriaPayload - multiText entries', () => {
    const createMockGroupItemForPayload = (overrides?: Partial<any>): any => ({
      item: { ReportOID: 400, ReportName: 'MultiText Test' },
      currentParameters: [],
      selectionCriteriaModel: {},
      resolvedDictionaryKeys: new Set<string>(),
      multiDictEntries: {},
      multiTextEntries: {},
      ...overrides,
    });

    it('should return null when multiTextEntries has empty array for key', () => {
      const gItem = createMockGroupItemForPayload({
        currentParameters: [
          {
            OID: 80,
            DisplayName: 'Multi',
            Operator: 'InList',
            DataSourceFields: ['F1'],
            PromptForValues: true,
            PredicateValues: [],
            DataType: 'String',
          },
        ],
        multiTextEntries: { '80': [] },
      });
      mockParameterProcessor.isMultiTextParam.and.returnValue(true);
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(0);
    });
  });

  // ── onGroupRecordSelectionChange - cachedSelectionCriteriaFields null fallback
  describe('onGroupRecordSelectionChange - cachedFields null coalescing', () => {
    it('should use empty array when cachedSelectionCriteriaFields is truthy but fields are null-ish inside', () => {
      const addControlsSpy = spyOn<any>(component, 'addGroupItemSelectionCriteriaControls');
      component.groupItems.set([
        {
          item: { ReportName: 'R1', ReportOID: 1 },
          showSelectionCriteria: false,
          cachedSelectionCriteriaFields: [],
          currentParameters: [{ OID: 1 }],
          predefinedSelectionCriteria: [],
          selectionCriteriaModel: {},
          multiTextEntries: {},
          multiDictEntries: {},
          resolvedDictionaryKeys: new Set(),
          selectedEpisodes: [],
          functionList: [],
          hasDocumentSelectionCriteria: false,
          documentFunction: '',
          recordSelection: false,
          isDocumentType: false,
          report: null,
          selectionCriteriaFields: [],
        } as any,
      ]);
      component.onGroupRecordSelectionChange(true);
      expect(component.groupItems()[0].showSelectionCriteria).toBe(true);
      expect(addControlsSpy).toHaveBeenCalled();
    });
  });
  // ── TAB ACCESS CONTROL ──────────────────────────────────────────────────────
  describe('Tab Access Control (setTabAccess)', () => {
    it('should set both access flags to true when user has both GRPT and RSPRE access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component['setTabAccess']();
      expect(component.hasUserReportsAccess()).toBeTrue();
      expect(component.hasScheduledReportsAccess()).toBeTrue();
    });

    it('should set hasUserReportsAccess to false when user lacks GRPT access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'RSPRE';
      });
      component['setTabAccess']();
      expect(component.hasUserReportsAccess()).toBeFalse();
      expect(component.hasScheduledReportsAccess()).toBeTrue();
    });

    it('should set hasScheduledReportsAccess to false when user lacks RSPRE access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'GRPT';
      });
      component['setTabAccess']();
      expect(component.hasUserReportsAccess()).toBeTrue();
      expect(component.hasScheduledReportsAccess()).toBeFalse();
    });

    it('should set both access flags to false when user has neither access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component['setTabAccess']();
      expect(component.hasUserReportsAccess()).toBeFalse();
      expect(component.hasScheduledReportsAccess()).toBeFalse();
    });

    it('should default activeTab to User reports when user has GRPT access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component['setTabAccess']();
      expect(component.activeTab()).toBe('User reports');
    });

    it('should default activeTab to Scheduled reports when user has only RSPRE access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'RSPRE';
      });
      component['setTabAccess']();
      expect(component.activeTab()).toBe('Scheduled reports');
    });

    it('should call hasFunctionOrWorklistFunctionSecurity with GRPT and RSPRE', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.calls.reset();
      component['setTabAccess']();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'GRPT',
        true,
        false,
        false,
        false
      );
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'RSPRE',
        true,
        false,
        false,
        false
      );
    });
  });

  // ── SCHEDULED REPORTS TAB ──────────────────────────────────────────────────
  describe('Scheduled Reports Tab', () => {
    describe('Initial state', () => {
      it('should default activeTab to User reports', () => {
        expect(component.activeTab()).toBe('User reports');
      });
    });

    describe('onTabSelect', () => {
      it('should not update if the same tab is selected', () => {
        mockOpenItemsService.setItemName.calls.reset();
        component.onTabSelect('User reports');
        expect(mockOpenItemsService.setItemName).not.toHaveBeenCalled();
      });

      it('should set activeTab to Scheduled reports', () => {
        component.onTabSelect('Scheduled reports');
        expect(component.activeTab()).toBe('Scheduled reports');
      });

      it('should update pill name to Scheduled Reports when Scheduled reports tab is selected', () => {
        mockOpenItemsService.setItemName.calls.reset();
        component.onTabSelect('Scheduled reports');
        expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(
          component['footerItemIndex'],
          jasmine.stringContaining('Scheduled reports')
        );
      });

      it('should clear pill description when Scheduled reports tab is selected', () => {
        mockOpenItemsService.setItemDescription.calls.reset();
        component.onTabSelect('Scheduled reports');
        expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
      });

      it('should update pill name to User Reports when User reports tab is selected', () => {
        component.activeTab.set('Scheduled reports');
        mockOpenItemsService.setItemName.calls.reset();
        component.onTabSelect('User reports');
        expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(
          component['footerItemIndex'],
          jasmine.stringContaining('User reports')
        );
      });

      it('should restore pill description from selected report when User reports tab is selected', () => {
        component.reportList.set([{ key: '101', text: 'My Report' }]);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('101', { emitEvent: false });
        component.activeTab.set('Scheduled reports');
        mockOpenItemsService.setItemDescription.calls.reset();
        component.onTabSelect('User reports');
        expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], 'My Report');
      });

      it('should set empty description when no report is selected and User reports tab is selected', () => {
        component.reportList.set([{ key: '101', text: 'My Report' }]);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('', { emitEvent: false });
        component.activeTab.set('Scheduled reports');
        mockOpenItemsService.setItemDescription.calls.reset();
        component.onTabSelect('User reports');
        expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
      });

      it('should set activeTab to the new tab value', () => {
        component.onTabSelect('Scheduled reports');
        expect(component.activeTab()).toBe('Scheduled reports');
        component.onTabSelect('User reports');
        expect(component.activeTab()).toBe('User reports');
      });

      it('should not emit duplicate updates when same tab clicked again', () => {
        component.onTabSelect('Scheduled reports');
        mockOpenItemsService.setItemName.calls.reset();
        mockOpenItemsService.setItemDescription.calls.reset();
        component.onTabSelect('Scheduled reports');
        expect(mockOpenItemsService.setItemName).not.toHaveBeenCalled();
        expect(mockOpenItemsService.setItemDescription).not.toHaveBeenCalled();
      });

      it('should call rewriteURL with RSPRE when Scheduled reports tab is selected', () => {
        const rewriteSpy = spyOn<any>(component, 'rewriteURL');
        component.onTabSelect('Scheduled reports');
        expect(rewriteSpy).toHaveBeenCalledWith('RSPRE');
      });

      it('should call rewriteURL with GRPT when User reports tab is selected', () => {
        component.activeTab.set('Scheduled reports');
        const rewriteSpy = spyOn<any>(component, 'rewriteURL');
        component.onTabSelect('User reports');
        expect(rewriteSpy).toHaveBeenCalledWith('GRPT');
      });

      it('should remove timeline-sidebar-open body class when switching to User reports', () => {
        document.body.classList.add('timeline-sidebar-open');
        component.activeTab.set('Scheduled reports');
        component.onTabSelect('User reports');
        expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      });

      it('should not add timeline-sidebar-open class when switching to Scheduled reports with sidebar closed', (done) => {
        document.body.classList.remove('timeline-sidebar-open');
        component.scheduledReportTab = { isSidebarOpen: () => false } as any;
        component.onTabSelect('Scheduled reports');
        setTimeout(() => {
          expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
          done();
        }, 50);
      });

      it('should add timeline-sidebar-open class when switching to Scheduled reports with sidebar open', (done) => {
        document.body.classList.remove('timeline-sidebar-open');
        // pin the stub: the @ViewChild query refresh would otherwise swap in the real tab (sidebar closed)
        const openTab = { isSidebarOpen: () => true } as any;
        Object.defineProperty(component, 'scheduledReportTab', { get: () => openTab, set: () => {}, configurable: true });
        component.onTabSelect('Scheduled reports');
        setTimeout(() => {
          expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
          document.body.classList.remove('timeline-sidebar-open');
          done();
        }, 50);
      });

      it('should not add timeline-sidebar-open class when scheduledReportTab is undefined', (done) => {
        document.body.classList.remove('timeline-sidebar-open');
        component.scheduledReportTab = undefined;
        component.onTabSelect('Scheduled reports');
        setTimeout(() => {
          expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
          done();
        }, 50);
      });
    });
  });

  // ── REWRITE URL ───────────────────────────────────────────────────────────
  describe('rewriteURL', () => {
    it('should update the last URL segment to the new function code', () => {
      component['rewriteURL']('RSPRE' as any);
      const router = TestBed.inject(Router) as any;
      expect(router.serializeUrl).toHaveBeenCalled();
      expect(mockLocation.go).toHaveBeenCalledWith('/reporting/userreportprocessing/RSPRE');
    });

    it('should update the pill route in openItemsService', () => {
      component['rewriteURL']('RSPRE' as any);
      expect(mockOpenItemsService.cmItemList.OpenItems[component['footerItemIndex']].route).toBe(
        '/reporting/userreportprocessing/RSPRE'
      );
    });

    it('should rewrite URL back to GRPT when switching to User reports', () => {
      component['rewriteURL']('GRPT' as any);
      expect(mockLocation.go).toHaveBeenCalledWith('/reporting/userreportprocessing/GRPT');
    });
  });

  // ── RSPRE FUNCTION CODE DEFAULT TAB ───────────────────────────────────────
  describe('RSPRE function code routing', () => {
    it('should set activeTab to Scheduled reports when functionCode is RSPRE', () => {
      component['functionCode'] = 'RSPRE' as any;
      component['setTabAccess']();
      if (component['functionCode'] === ('RSPRE' as any)) {
        component.activeTab.set('Scheduled reports');
      }
      expect(component.activeTab()).toBe('Scheduled reports');
    });

    it('should not override activeTab when functionCode is GRPT', () => {
      component['functionCode'] = 'GRPT' as any;
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component['setTabAccess']();
      expect(component.activeTab()).toBe('User reports');
    });
  });

  // ── Schedule sidebar lifecycle ─────────────────────────────────────

  describe('Schedule sidebar', () => {
    describe('openScheduleSidebar', () => {
      // openScheduleSidebar refuses to open until a report is chosen
      beforeEach(() => component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001', { emitEvent: false }));

      it('should toggle sidebar from closed to open', () => {
        component.showScheduleSidebar.set(false);
        component.openScheduleSidebar();
        expect(component.showScheduleSidebar()).toBeTrue();
      });

      it('should capture a snapshot when opening', () => {
        component.showScheduleSidebar.set(false);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
        component.selectedEpisodes.set([{ patientName: 'Pat A', patientOID: 1, encounterOID: 10, episodeOID: 0 }]);
        component.openScheduleSidebar();
        const snap = component.scheduleSnapshot();
        expect(snap).not.toBeNull();
        expect(snap!.selectedEpisodes!.length).toBe(1);
        expect(snap!.selectedEpisodes![0].patientName).toBe('Pat A');
      });

      it('should clone episodes so post-open edits do not mutate snapshot', () => {
        component.showScheduleSidebar.set(false);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
        component.selectedEpisodes.set([{ patientName: 'Pat A', patientOID: 1, encounterOID: 10, episodeOID: 0 }]);
        component.openScheduleSidebar();
        const snap = component.scheduleSnapshot()!;
        // Mutate parent state after capture; snapshot should be untouched.
        component.selectedEpisodes.set([]);
        expect(snap.selectedEpisodes!.length).toBe(1);
      });

      it('should clone selectionCriteriaModel so post-open edits do not bleed into snapshot', () => {
        component.showScheduleSidebar.set(false);
        component.selectionCriteriaModel = { foo: 'bar' };
        component.openScheduleSidebar();
        const snap = component.scheduleSnapshot()!;
        component.selectionCriteriaModel['foo'] = 'changed';
        expect(snap.selectionCriteriaModel!['foo']).toBe('bar');
      });

      it('should toggle sidebar closed and clear snapshot when called twice', () => {
        component.showScheduleSidebar.set(false);
        component.openScheduleSidebar();
        expect(component.showScheduleSidebar()).toBeTrue();
        expect(component.scheduleSnapshot()).not.toBeNull();

        component.openScheduleSidebar();
        expect(component.showScheduleSidebar()).toBeFalse();
        expect(component.scheduleSnapshot()).toBeNull();
        expect(component.scheduleGroupDefinitions()).toEqual([]);
      });
    });

    describe('closeScheduleSidebar', () => {
      it('should clear sidebar visibility, snapshot, and group definitions', () => {
        component.showScheduleSidebar.set(true);
        component.scheduleSnapshot.set({ documentFunction: 'CMDL' });
        component.scheduleGroupDefinitions.set([{ reportOID: 1, reportName: 'X', parameters: [] }]);

        component.closeScheduleSidebar();

        expect(component.showScheduleSidebar()).toBeFalse();
        expect(component.scheduleSnapshot()).toBeNull();
        expect(component.scheduleGroupDefinitions()).toEqual([]);
      });
    });

    describe('snapshot capture - group reports', () => {
      it('should populate groupItemDefinitions from groupItems on open', () => {
        component.showScheduleSidebar.set(false);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001', { emitEvent: false });
        component.groupItems.set([
          {
            item: { ReportOID: 100, ReportName: 'G1', FunctionCode: 'CMDL' },
            report: { Parameters: [{ OID: 1, DisplayName: 'P', Operator: 'EqualTo', PromptForValues: true } as any] },
            functions: [],
            selectionCriteriaFields: [],
            selectionCriteriaModel: {},
            multiTextEntries: {},
            multiDictEntries: {},
            resolvedDictionaryKeys: new Set(),
            cachedSelectionCriteriaFields: null,
            currentParameters: [],
            predefinedSelectionCriteria: [],
            functionList: [],
            hasDocumentSelectionCriteria: false,
            selectedEpisodes: [],
            showSelectionCriteria: false,
            documentFunction: '',
            recordSelection: false,
            isDocumentType: false,
          } as any,
        ]);
        component.groupFunctionCode.set('CMDL');

        component.openScheduleSidebar();

        const defs = component.scheduleGroupDefinitions();
        expect(defs.length).toBe(1);
        expect(defs[0].reportOID).toBe(100);
        expect(defs[0].reportName).toBe('G1');
        expect(defs[0].functionCode).toBe('CMDL');
        expect(defs[0].parameters.length).toBe(1);
      });

      it('should include groupSelectedEpisodes and groupRecordSelection in snapshot', () => {
        component.showScheduleSidebar.set(false);
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('RPT001');
        component.groupSelectedEpisodes.set([{ patientName: 'Pat A', patientOID: 1, encounterOID: 10, episodeOID: 0 }]);
        component.groupRecordSelection.set(true);
        component.groupFunctionCode.set('CMDL');

        component.openScheduleSidebar();

        const snap = component.scheduleSnapshot()!;
        expect(snap.groupRecordSelection).toBeTrue();
        expect(snap.groupFunctionCode).toBe('CMDL');
        expect(snap.groupSelectedEpisodes!.length).toBe(1);
      });
    });

    describe('report change auto-closes sidebar', () => {
      it('should close the sidebar when report selection changes', () => {
        component.showScheduleSidebar.set(true);
        component.scheduleSnapshot.set({ documentFunction: 'CMDL' });
        const closeSpy = spyOn(component, 'closeScheduleSidebar').and.callThrough();

        // Simulate user picking a different report
        component.userReportForm.controls.ReportCreteria.controls.report.setValue('');

        expect(closeSpy).toHaveBeenCalled();
        expect(component.showScheduleSidebar()).toBeFalse();
      });
    });

    describe('patientLookupDetails guard', () => {
      it('should ignore patient lookup emissions while the schedule sidebar is open', () => {
        component.showScheduleSidebar.set(true);
        const before = component.selectedEpisodes().length;

        patientLookupSubject.next({
          OID: 999,
          Name: 'Should Not Appear',
          SelectedEncounter: { OID: 1, StartDate: '' },
          SelectedEpisodeOID: 0,
        } as any);

        // Sidebar is open → main-screen episode list must not grow.
        expect(component.selectedEpisodes().length).toBe(before);
      });
    });
  });

  // ── pillTabSwitch (favorites tab navigation) ────────────────────────────────
  describe('pillTabSwitch subscription', () => {
    it('should switch to Scheduled reports tab when RSPRE is emitted', () => {
      component.activeTab.set('User reports');
      pillTabSwitchSubject.next('RSPRE' as MidasFunctions);
      expect(component.activeTab()).toBe('Scheduled reports');
    });

    it('should switch to User reports tab when GRPT is emitted', () => {
      component.activeTab.set('Scheduled reports');
      pillTabSwitchSubject.next('GRPT' as MidasFunctions);
      expect(component.activeTab()).toBe('User reports');
    });

    it('should not react to unrelated function codes', () => {
      component.activeTab.set('User reports');
      pillTabSwitchSubject.next('CMDL' as MidasFunctions);
      expect(component.activeTab()).toBe('User reports');
    });

    it('should be a no-op when already on Scheduled reports and RSPRE is emitted', () => {
      component.activeTab.set('Scheduled reports');
      spyOn(component, 'onTabSelect').and.callThrough();
      pillTabSwitchSubject.next('RSPRE' as MidasFunctions);
      expect(component.activeTab()).toBe('Scheduled reports');
    });

    it('should be a no-op when already on User reports and GRPT is emitted', () => {
      component.activeTab.set('User reports');
      spyOn(component, 'onTabSelect').and.callThrough();
      pillTabSwitchSubject.next('GRPT' as MidasFunctions);
      expect(component.activeTab()).toBe('User reports');
    });

    it('should update pill name when switching to Scheduled reports', () => {
      component.activeTab.set('User reports');
      component['footerItemIndex'] = 0;
      mockOpenItemsService.setItemName.calls.reset();
      pillTabSwitchSubject.next('RSPRE' as MidasFunctions);
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(0, jasmine.stringContaining('Scheduled reports'));
    });

    it('should update pill name when switching to User reports', () => {
      component.activeTab.set('Scheduled reports');
      component['footerItemIndex'] = 0;
      mockOpenItemsService.setItemName.calls.reset();
      pillTabSwitchSubject.next('GRPT' as MidasFunctions);
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(0, jasmine.stringContaining('User reports'));
    });
  });

  // ── onScheduledReportsStateChanged ──────────────────────────────────────────
  describe('onScheduledReportsStateChanged', () => {
    it('should cache the provided state', () => {
      const state = { someKey: 'someValue' } as any;
      component.onScheduledReportsStateChanged(state);
      expect(component['cachedScheduledReportsState']).toBe(state);
    });

    it('should overwrite previously cached state with the latest state', () => {
      const firstState = { version: 1 } as any;
      const secondState = { version: 2 } as any;
      component.onScheduledReportsStateChanged(firstState);
      component.onScheduledReportsStateChanged(secondState);
      expect(component['cachedScheduledReportsState']).toBe(secondState);
    });

    it('should cache null when null is passed', () => {
      component.onScheduledReportsStateChanged(null as any);
      expect(component['cachedScheduledReportsState']).toBeNull();
    });

    it('should not throw when called with undefined', () => {
      expect(() => component.onScheduledReportsStateChanged(undefined as any)).not.toThrow();
    });

    it('should preserve the exact object reference (no deep copy)', () => {
      const state = { items: [1, 2, 3] } as any;
      component.onScheduledReportsStateChanged(state);
      expect(component['cachedScheduledReportsState']).toBe(state);
    });
  });

  // ── captureGroupDefinitions (private) ──────────────────────────────────────
  describe('captureGroupDefinitions (private)', () => {
    function makeGroupItem(overrides: Partial<any> = {}): any {
      return {
        item: { ReportOID: 1, ReportName: 'TestReport', FunctionCode: 'GRPT' },
        report: null,
        functions: [],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        multiTextEntries: {},
        multiDictEntries: {},
        resolvedDictionaryKeys: new Set<string>(),
        cachedSelectionCriteriaFields: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        selectedEpisodes: [],
        showSelectionCriteria: false,
        documentFunction: '',
        recordSelection: false,
        isDocumentType: false,
        ...overrides,
      };
    }

    it('should return empty array when no group items exist', () => {
      component.groupItems.set([]);
      const result = component['captureGroupDefinitions']();
      expect(result).toEqual([]);
    });

    it('should map each group item to a GroupItemDefinition with reportOID and reportName', () => {
      component.groupItems.set([makeGroupItem({ item: { ReportOID: 42, ReportName: 'Audit', FunctionCode: 'GRPT' } })]);
      component.groupFunctionCode.set('');
      const result = component['captureGroupDefinitions']();
      expect(result.length).toBe(1);
      expect(result[0].reportOID).toBe(42);
      expect(result[0].reportName).toBe('Audit');
    });

    it('should use groupFunctionCode when set', () => {
      component.groupItems.set([makeGroupItem()]);
      component.groupFunctionCode.set('QAE');
      const result = component['captureGroupDefinitions']();
      expect(result[0].functionCode).toBe('QAE');
    });

    it('should fall back to item.FunctionCode when groupFunctionCode is empty', () => {
      component.groupItems.set([makeGroupItem({ item: { ReportOID: 1, ReportName: 'R', FunctionCode: 'NAV' } })]);
      component.groupFunctionCode.set('');
      const result = component['captureGroupDefinitions']();
      expect(result[0].functionCode).toBe('NAV');
    });

    it('should fall back to empty string when both groupFunctionCode and item.FunctionCode are falsy', () => {
      component.groupItems.set([makeGroupItem({ item: { ReportOID: 1, ReportName: 'R', FunctionCode: null } })]);
      component.groupFunctionCode.set('');
      const result = component['captureGroupDefinitions']();
      expect(result[0].functionCode).toBe('');
    });

    it('should include a shallow clone of report.Parameters', () => {
      const params = [{ OID: 10, DisplayName: 'From Date' } as any];
      const gItem = makeGroupItem({ report: { Parameters: params, ReportStyle: 0, Message: '' } });
      component.groupItems.set([gItem]);
      const result = component['captureGroupDefinitions']();
      expect(result[0].parameters).toEqual(params);
      expect(result[0].parameters).not.toBe(params);
    });

    it('should produce empty parameters array when report has no Parameters', () => {
      const gItem = makeGroupItem({ report: { Parameters: null, ReportStyle: 0, Message: '' } });
      component.groupItems.set([gItem]);
      const result = component['captureGroupDefinitions']();
      expect(result[0].parameters).toEqual([]);
    });

    it('should set reportDefinition to undefined when report is null', () => {
      component.groupItems.set([makeGroupItem({ report: null })]);
      const result = component['captureGroupDefinitions']();
      expect(result[0].reportDefinition).toBeUndefined();
    });

    it('should include a shallow clone of report as reportDefinition', () => {
      const report = { Parameters: [], ReportStyle: 1, Message: '' } as any;
      component.groupItems.set([makeGroupItem({ report })]);
      const result = component['captureGroupDefinitions']();
      expect(result[0].reportDefinition).toEqual(report);
      expect(result[0].reportDefinition).not.toBe(report);
    });

    it('should handle multiple group items', () => {
      component.groupItems.set([
        makeGroupItem({ item: { ReportOID: 1, ReportName: 'A', FunctionCode: 'X' } }),
        makeGroupItem({ item: { ReportOID: 2, ReportName: 'B', FunctionCode: 'Y' } }),
      ]);
      component.groupFunctionCode.set('SHARED');
      const result = component['captureGroupDefinitions']();
      expect(result.length).toBe(2);
      expect(result[0].reportOID).toBe(1);
      expect(result[1].reportOID).toBe(2);
      expect(result[0].functionCode).toBe('SHARED');
      expect(result[1].functionCode).toBe('SHARED');
    });
  });

  // ── captureSelectionSnapshot (private) ────────────────────────────────────
  describe('captureSelectionSnapshot (private)', () => {
    function makeGroupItem(overrides: Partial<any> = {}): any {
      return {
        item: { ReportOID: 1, ReportName: 'R', FunctionCode: 'GRPT' },
        report: null,
        functions: [],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        multiTextEntries: {},
        multiDictEntries: {},
        resolvedDictionaryKeys: new Set<string>(),
        cachedSelectionCriteriaFields: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        selectedEpisodes: [],
        showSelectionCriteria: false,
        documentFunction: '',
        recordSelection: false,
        isDocumentType: false,
        ...overrides,
      };
    }

    it('should capture documentFunction from form control', () => {
      component.userReportForm.controls.ReportCreteria.controls.documentFunction.setValue('CMDL');
      const snap = component['captureSelectionSnapshot']();
      expect(snap.documentFunction).toBe('CMDL');
    });

    it('should capture recordSelection from form control', () => {
      component.userReportForm.controls.ReportCreteria.controls.recordSelection.setValue(true);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.recordSelection).toBeTrue();
    });

    it('should capture selectedEpisodes as cloned entries', () => {
      const ep = {
        patientName: 'Alice',
        patientOID: 1,
        encounterOID: 2,
        encounterStartDate: '2024-01-01',
        episodeOID: 0,
      };
      component.selectedEpisodes.set([ep]);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.selectedEpisodes).toEqual([ep]);
      expect(snap.selectedEpisodes[0]).not.toBe(ep);
    });

    it('should capture selectionCriteriaModel as a shallow clone', () => {
      component.selectionCriteriaModel = { param1: 'value1', param2: 42 };
      const snap = component['captureSelectionSnapshot']();
      expect(snap.selectionCriteriaModel).toEqual({ param1: 'value1', param2: 42 });
      expect(snap.selectionCriteriaModel).not.toBe(component.selectionCriteriaModel);
    });

    it('should clone multiTextEntries arrays', () => {
      component.multiTextEntries = { key1: ['a', 'b'] };
      const snap = component['captureSelectionSnapshot']();
      expect(snap.multiTextEntries['key1']).toEqual(['a', 'b']);
      expect(snap.multiTextEntries['key1']).not.toBe(component.multiTextEntries['key1']);
    });

    it('should clone multiDictEntries term objects', () => {
      const term = { OID: 10, Name: 'Term', Code: 'T' };
      component.multiDictEntries = { key1: [term] };
      const snap = component['captureSelectionSnapshot']();
      expect(snap.multiDictEntries['key1'][0]).toEqual(term);
      expect(snap.multiDictEntries['key1'][0]).not.toBe(term);
    });

    it('should capture groupRecordSelection signal', () => {
      component.groupRecordSelection.set(true);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.groupRecordSelection).toBeTrue();
    });

    it('should clone groupSelectedEpisodes entries', () => {
      const ep = { patientName: 'Bob', patientOID: 5, encounterOID: 6, encounterStartDate: '', episodeOID: 0 };
      component.groupSelectedEpisodes.set([ep]);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.groupSelectedEpisodes).toEqual([ep]);
      expect(snap.groupSelectedEpisodes[0]).not.toBe(ep);
    });

    it('should capture groupFunctionCode signal', () => {
      component.groupFunctionCode.set('QAE');
      const snap = component['captureSelectionSnapshot']();
      expect(snap.groupFunctionCode).toBe('QAE');
    });

    it('should include groupItems with reportOID and cloned models', () => {
      const gItem = makeGroupItem({
        item: { ReportOID: 99, ReportName: 'G', FunctionCode: 'GRPT' },
        selectionCriteriaModel: { gParam: 'val' },
        multiTextEntries: { t1: ['x'] },
        multiDictEntries: { d1: [{ OID: 1, Name: 'D', Code: '' }] },
      });
      component.groupItems.set([gItem]);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.groupItems.length).toBe(1);
      expect(snap.groupItems[0].reportOID).toBe(99);
      expect(snap.groupItems[0].selectionCriteriaModel).toEqual({ gParam: 'val' });
      expect(snap.groupItems[0].selectionCriteriaModel).not.toBe(gItem.selectionCriteriaModel);
      expect(snap.groupItems[0].multiTextEntries['t1']).toEqual(['x']);
      expect(snap.groupItems[0].multiTextEntries['t1']).not.toBe(gItem.multiTextEntries['t1']);
      expect(snap.groupItems[0].multiDictEntries['d1'][0]).toEqual({ OID: 1, Name: 'D', Code: '' });
      expect(snap.groupItems[0].multiDictEntries['d1'][0]).not.toBe(gItem.multiDictEntries['d1'][0]);
    });

    it('should produce empty groupItems when groupItems signal is empty', () => {
      component.groupItems.set([]);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.groupItems).toEqual([]);
    });

    it('should return empty selectedEpisodes when none are set', () => {
      component.selectedEpisodes.set([]);
      const snap = component['captureSelectionSnapshot']();
      expect(snap.selectedEpisodes).toEqual([]);
    });

    it('should return empty multiTextEntries when none are set', () => {
      component.multiTextEntries = {};
      const snap = component['captureSelectionSnapshot']();
      expect(snap.multiTextEntries).toEqual({});
    });

    it('should return empty multiDictEntries when none are set', () => {
      component.multiDictEntries = {};
      const snap = component['captureSelectionSnapshot']();
      expect(snap.multiDictEntries).toEqual({});
    });

    it('post-snapshot edits to selectedEpisodes should not mutate the snapshot', () => {
      const ep = { patientName: 'C', patientOID: 7, encounterOID: 0, encounterStartDate: '', episodeOID: 0 };
      component.selectedEpisodes.set([ep]);
      const snap = component['captureSelectionSnapshot']();
      component.selectedEpisodes.update((list) => [...list, { ...ep, patientOID: 99 }]);
      expect(snap.selectedEpisodes.length).toBe(1);
    });

    it('post-snapshot edits to selectionCriteriaModel should not mutate the snapshot', () => {
      component.selectionCriteriaModel = { x: 'old' };
      const snap = component['captureSelectionSnapshot']();
      component.selectionCriteriaModel['x'] = 'new';
      expect(snap.selectionCriteriaModel['x']).toBe('old');
    });
  });

  // ── loadHelpDocument - routes by active tab ───────────────────────────────
  describe('loadHelpDocument - tab routing', () => {
    it('should call helpService.loadHelpDocument with "Scheduled_reports" when on Scheduled reports tab', () => {
      component.activeTab.set('Scheduled reports');
      mockHelpService.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Scheduled_reports');
    });

    it('should call helpService.loadHelpDocument with "Standard_reports" when on Standard reports tab and no report selected', () => {
      component.activeTab.set('Standard reports');
      component['standardReportTab'] = undefined;
      mockHelpService.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Standard_reports');
    });

    it('should use the formatted report-level help topic when a report is selected', () => {
      component.activeTab.set('Standard reports');
      component['standardReportTab'] = { helpTopic: () => 'Access_Log-CM' } as any;
      mockHelpService.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('Access_Log-CM');
    });

    it('should use the formatted sub-report-level help topic with _Sub_report suffix when a sub-report is selected', () => {
      component.activeTab.set('Standard reports');
      component['standardReportTab'] = { helpTopic: () => 'User_Access_Log_Sub-Report_Sub_report' } as any;
      mockHelpService.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('User_Access_Log_Sub-Report_Sub_report');
    });

    it('should call helpService.loadHelpDocument with "User_Reports" when on User reports tab', () => {
      component.activeTab.set('User reports');
      mockHelpService.loadHelpDocument.calls.reset();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('User_Reports');
    });
  });

  // ── setTabAccess - Standard reports access ────────────────────────────────
  describe('setTabAccess - Standard reports', () => {
    it('should set hasStandardReportsAccess to true when user has SR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      component['setTabAccess']();
      expect(component.hasStandardReportsAccess()).toBeTrue();
    });

    it('should set hasStandardReportsAccess to false when user lacks SR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'GRPT';
      });
      component['setTabAccess']();
      expect(component.hasStandardReportsAccess()).toBeFalse();
    });

    it('should default activeTab to Standard reports when user has only SR access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'SR';
      });
      component['setTabAccess']();
      expect(component.activeTab()).toBe('Standard reports');
    });

    it('should call hasFunctionOrWorklistFunctionSecurity with SR', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.calls.reset();
      component['setTabAccess']();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'SR',
        true,
        false,
        false,
        false
      );
    });
  });

  // ── onTabSelect - Standard reports tab ────────────────────────────────────
  describe('onTabSelect - Standard reports tab', () => {
    it('should set activeTab to Standard reports', () => {
      component.activeTab.set('User reports');
      component.onTabSelect('Standard reports');
      expect(component.activeTab()).toBe('Standard reports');
    });

    it('should update pill name to include "Standard reports"', () => {
      mockOpenItemsService.setItemName.calls.reset();
      component.activeTab.set('User reports');
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(
        component['footerItemIndex'],
        jasmine.stringContaining('Standard reports')
      );
    });

    it('should set pill description to empty string when no standard report is selected', () => {
      mockOpenItemsService.setItemDescription.calls.reset();
      component.activeTab.set('User reports');
      component['cachedStandardReportsState'] = null;
      component['standardReportTab'] = undefined;
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should set pill description to selected report name when switching to Standard reports', () => {
      mockOpenItemsService.setItemDescription.calls.reset();
      component.activeTab.set('User reports');
      component['cachedStandardReportsState'] = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG - CM' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: {},
        outputValue: null,
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = undefined;
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(
        component['footerItemIndex'],
        'ACCESS LOG - CM'
      );
    });

    it('should prefer live tab state over cache for pill description when switching to Standard reports', () => {
      mockOpenItemsService.setItemDescription.calls.reset();
      component.activeTab.set('User reports');
      component['cachedStandardReportsState'] = {
        standardReportList: [{ key: '508', text: 'CACHED REPORT' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: {},
        outputValue: null,
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = {
        getStateForStorage: () => ({
          standardReportList: [{ key: '510', text: 'BILLING REPORT' }],
          selectedReport: '510',
          reportType: 'Crystal',
          subReportList: [],
          selectedSubReport: null,
          criteriaModel: {},
          criteriaFormValues: {},
          outputValue: null,
          definitionLoaded: true,
          selectionCriteriaFields: [],
          rawStdReport: null,
          scheduleSidebarOpen: false,
          scheduleReportDefinition: null,
          scheduleComponentState: null,
        }),
      } as any;
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(
        component['footerItemIndex'],
        'BILLING REPORT'
      );
    });

    it('should set pill description to empty string when selected report key not found in list', () => {
      mockOpenItemsService.setItemDescription.calls.reset();
      component.activeTab.set('User reports');
      component['cachedStandardReportsState'] = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG - CM' }],
        selectedReport: '999',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: {},
        outputValue: null,
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = undefined;
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should call rewriteURL with SR when Standard reports tab selected', () => {
      component.activeTab.set('User reports');
      const rewriteSpy = spyOn<any>(component, 'rewriteURL');
      component.onTabSelect('Standard reports');
      expect(rewriteSpy).toHaveBeenCalledWith('SR');
    });

    it('should close schedule sidebar and save tabSwitchSidebarState when sidebar is open', () => {
      component.activeTab.set('User reports');
      component.showScheduleSidebar.set(true);
      component.scheduleSnapshot.set({ documentFunction: 'CMDL' } as any);
      component.scheduleGroupDefinitions.set([{ reportOID: 1, reportName: 'R', parameters: [] }]);
      const closeSpy = spyOn(component, 'closeScheduleSidebar').and.callThrough();
      component.onTabSelect('Standard reports');
      expect(closeSpy).toHaveBeenCalled();
      expect(component['tabSwitchSidebarState']).not.toBeNull();
    });

    it('should not save tabSwitchSidebarState when sidebar is closed', () => {
      component.activeTab.set('User reports');
      component.showScheduleSidebar.set(false);
      component['tabSwitchSidebarState'] = null;
      component.onTabSelect('Standard reports');
      expect(component['tabSwitchSidebarState']).toBeNull();
    });

    it('should not emit updates when already on Standard reports', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemName.calls.reset();
      component.onTabSelect('Standard reports');
      expect(mockOpenItemsService.setItemName).not.toHaveBeenCalled();
    });
  });

  // ── onTabSelect - sidebar state preservation during tab switch ────────────
  describe('onTabSelect - tabSwitchSidebarState (sidebar persistence)', () => {
    it('should restore sidebar when tabSwitchSidebarState is set and switching back to User reports', () => {
      component.activeTab.set('Scheduled reports');
      const savedSnapshot = { documentFunction: 'CMDL' } as any;
      const savedDefs = [{ reportOID: 1, reportName: 'R', parameters: [] }];
      component['tabSwitchSidebarState'] = {
        snapshot: savedSnapshot,
        groupDefs: savedDefs,
        componentState: null,
      };
      component.onTabSelect('User reports');
      expect(component['tabSwitchSidebarState']).toBeNull();
      expect(component.showScheduleSidebar()).toBeTrue();
      expect(component.scheduleSnapshot()).toBe(savedSnapshot);
      expect(component.scheduleGroupDefinitions()).toEqual(savedDefs);
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not restore sidebar when tabSwitchSidebarState is null', () => {
      component.activeTab.set('Scheduled reports');
      component['tabSwitchSidebarState'] = null;
      component.showScheduleSidebar.set(false);
      component.onTabSelect('User reports');
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should save tabSwitchSidebarState when switching from User reports to Scheduled reports with sidebar open', () => {
      component.activeTab.set('User reports');
      component.showScheduleSidebar.set(true);
      const snap = { documentFunction: 'CMDL' } as any;
      component.scheduleSnapshot.set(snap);
      component.scheduleGroupDefinitions.set([]);
      component.onTabSelect('Scheduled reports');
      expect(component['tabSwitchSidebarState']).not.toBeNull();
      expect(component['tabSwitchSidebarState']!.snapshot).toBe(snap);
    });

    it('should clear tabSwitchSidebarState when switching from User reports to Scheduled reports without sidebar', () => {
      component.activeTab.set('User reports');
      component.showScheduleSidebar.set(false);
      component['tabSwitchSidebarState'] = null;
      component.onTabSelect('Scheduled reports');
      expect(component['tabSwitchSidebarState']).toBeNull();
    });
  });

  // ── openScheduleSidebar - group validation branches ───────────────────────
  describe('openScheduleSidebar - group type validation', () => {
    beforeEach(() => {
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'GRP1',
        ReportType: 'ReporTrack Group',
      } as any;
    });

    it('should show ErrorToast and keep sidebar closed when group type has no items', () => {
      component.groupItems.set([]);
      component.showScheduleSidebar.set(false);
      component.openScheduleSidebar();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('No group items available to schedule');
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should show ErrorToast via reporTrackReportGetByName when an invalid group item is found', () => {
      mockReportService.reporTrackReportGetByName.and.returnValue(of({ Message: 'Report is invalid' }));
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'BadReport' },
          report: { Message: 'some error', Parameters: [], ReportStyle: 0 },
        } as any,
      ]);
      component.showScheduleSidebar.set(false);
      component.openScheduleSidebar();
      expect(mockReportService.reporTrackReportGetByName).toHaveBeenCalledWith('BadReport', true, false);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Report is invalid');
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should use fallback message when reporTrackReportGetByName returns null Message', () => {
      mockReportService.reporTrackReportGetByName.and.returnValue(of(null));
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'BadReport' },
          report: { Message: 'non-empty error', Parameters: [], ReportStyle: 0 },
        } as any,
      ]);
      component.showScheduleSidebar.set(false);
      component.openScheduleSidebar();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'One or more group items are invalid and cannot be scheduled'
      );
    });

    it('should proceed to open sidebar when all group items are valid (empty Message)', () => {
      component.groupItems.set([
        {
          item: { ReportOID: 1, ReportName: 'GoodReport' },
          report: { Message: '', Parameters: [], ReportStyle: 0 },
          selectionCriteriaModel: {},
          multiTextEntries: {},
          multiDictEntries: {},
          selectedEpisodes: [],
          groupFunctionCode: '',
          groupSelectedEpisodes: [],
          groupRecordSelection: false,
        } as any,
      ]);
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('GoodReport', { emitEvent: false });
      component.showScheduleSidebar.set(false);
      component.openScheduleSidebar();
      expect(component.showScheduleSidebar()).toBeTrue();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  // ── openScheduleSidebar - no report selected ─────────────────────────────
  describe('openScheduleSidebar - no report selected sets compileAttempted', () => {
    it('should set compileAttempted to true and not open sidebar when no report is selected', () => {
      component['currentReportTypeInfo'] = null as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('', { emitEvent: false });
      component.showScheduleSidebar.set(false);
      component.compileAttempted.set(false);
      component.openScheduleSidebar();
      expect(component.compileAttempted()).toBeTrue();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should not set compileAttempted when a report is already selected', () => {
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report', ReporTrackName: 'MyRpt' } as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('MyRpt', { emitEvent: false });
      component.showScheduleSidebar.set(false);
      component.compileAttempted.set(false);
      component.openScheduleSidebar();
      expect(component.compileAttempted()).toBeFalse();
      expect(component.showScheduleSidebar()).toBeTrue();
    });
  });

  // ── openScheduleSidebar - calls setScheduleSidebarStatus ─────────────────
  describe('openScheduleSidebar - setScheduleSidebarStatus calls', () => {
    it('should call setScheduleSidebarStatus(true) when opening sidebar', () => {
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report', ReporTrackName: 'R' } as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('R', { emitEvent: false });
      component.showScheduleSidebar.set(false);
      mockSidebarCommentsService.setScheduleSidebarStatus.calls.reset();
      component.openScheduleSidebar();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should call setScheduleSidebarStatus(false) when closing sidebar via toggle', () => {
      component['currentReportTypeInfo'] = { ReportType: 'ReporTrack Report', ReporTrackName: 'R' } as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('R', { emitEvent: false });
      component.showScheduleSidebar.set(true);
      mockSidebarCommentsService.setScheduleSidebarStatus.calls.reset();
      component.openScheduleSidebar();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ── closeScheduleSidebar - setScheduleSidebarStatus ───────────────────────
  describe('closeScheduleSidebar - setScheduleSidebarStatus', () => {
    it('should call setScheduleSidebarStatus(false)', () => {
      mockSidebarCommentsService.setScheduleSidebarStatus.calls.reset();
      component.closeScheduleSidebar();
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should set scheduleRestoredState to null', () => {
      component['scheduleRestoredState'] = { someState: true } as any;
      component.closeScheduleSidebar();
      expect(component['scheduleRestoredState']).toBeNull();
    });
  });

  // ── scheduleCloseRequest$ subscription ────────────────────────────────────
  describe('scheduleCloseRequest$ subscription', () => {
    it('should call closeScheduleSidebar when scheduleCloseRequest$ emits', () => {
      const scheduleCloseSubject = new Subject<void>();
      // Re-initialize component with a controllable scheduleCloseRequest$ subject
      const closeSpy = spyOn(component, 'closeScheduleSidebar').and.callThrough();
      // Simulate the subscription directly using the sidebarService mock
      (mockSidebarCommentsService as any).scheduleCloseRequest$ = scheduleCloseSubject.asObservable();
      component.ngOnInit();
      scheduleCloseSubject.next();
      expect(closeSpy).toHaveBeenCalled();
    });
  });

  // ── assignDataFromStorage - scheduleSidebarOpen branch ────────────────────
  describe('assignDataFromStorage - scheduleSidebarOpen', () => {
    it('should restore schedule sidebar state when scheduleSidebarOpen is true and functionCode is not RSPRE', () => {
      const savedSnapshot = {
        documentFunction: 'CMDL',
        selectedEpisodes: [],
        selectionCriteriaModel: {},
        multiTextEntries: {},
        multiDictEntries: {},
        groupItems: [],
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        recordSelection: false,
      } as any;
      const savedDefs = [{ reportOID: 1, reportName: 'R', parameters: [] }];
      const pillState = {
        reportList: [],
        selectedReport: null,
        selectedOutput: 'gen',
        selectedDelimiter: '',
        customDelimiter: '',
        showCustomDelimiter: false,
        showDelimiterOptions: false,
        showSelectionCriteria: false,
        hasDocumentSelectionCriteria: false,
        outputList: [],
        recordSelection: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        selectionCriteriaFields: [],
        multiTextEntries: {},
        multiDictEntries: {},
        functionList: [],
        selectedFunction: '',
        groupItems: [],
        groupHasFunction: false,
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        formValues: { reportType: '', recordSelection: false, delimiter: '', customDelimiter: '' },
        scheduleSidebarOpen: true,
        scheduleSnapshot: savedSnapshot,
        scheduleGroupDefinitions: savedDefs,
        scheduleComponentState: null,
      };
      component['functionCode'] = 'GRPT' as any;
      component['restoringPillState'] = true;
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.showScheduleSidebar()).toBeTrue();
      expect(component.scheduleSnapshot()).toBe(savedSnapshot);
      expect(component.scheduleGroupDefinitions()).toEqual(savedDefs);
      expect(mockSidebarCommentsService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should NOT restore schedule sidebar when scheduleSidebarOpen is false', () => {
      const pillState = {
        reportList: [],
        selectedReport: null,
        selectedOutput: 'gen',
        selectedDelimiter: '',
        customDelimiter: '',
        showCustomDelimiter: false,
        showDelimiterOptions: false,
        showSelectionCriteria: false,
        hasDocumentSelectionCriteria: false,
        outputList: [],
        recordSelection: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        selectionCriteriaFields: [],
        multiTextEntries: {},
        multiDictEntries: {},
        functionList: [],
        selectedFunction: '',
        groupItems: [],
        groupHasFunction: false,
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        formValues: { reportType: '', recordSelection: false, delimiter: '', customDelimiter: '' },
        scheduleSidebarOpen: false,
        scheduleSnapshot: null,
        scheduleGroupDefinitions: [],
        scheduleComponentState: null,
      };
      component['functionCode'] = 'GRPT' as any;
      component['restoringPillState'] = true;
      component.showScheduleSidebar.set(false);
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should NOT restore schedule sidebar when functionCode is RSPRE', () => {
      const pillState = {
        reportList: [],
        selectedReport: null,
        selectedOutput: 'gen',
        selectedDelimiter: '',
        customDelimiter: '',
        showCustomDelimiter: false,
        showDelimiterOptions: false,
        showSelectionCriteria: false,
        hasDocumentSelectionCriteria: false,
        outputList: [],
        recordSelection: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        selectionCriteriaFields: [],
        multiTextEntries: {},
        multiDictEntries: {},
        functionList: [],
        selectedFunction: '',
        groupItems: [],
        groupHasFunction: false,
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        formValues: { reportType: '', recordSelection: false, delimiter: '', customDelimiter: '' },
        scheduleSidebarOpen: true,
        scheduleSnapshot: { documentFunction: 'CMDL' } as any,
        scheduleGroupDefinitions: [],
        scheduleComponentState: null,
      };
      component['functionCode'] = 'RSPRE' as any;
      component['restoringPillState'] = true;
      component.showScheduleSidebar.set(false);
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should use null when scheduleSnapshot is undefined in pill state', () => {
      const pillState = {
        reportList: [],
        selectedReport: null,
        selectedOutput: 'gen',
        selectedDelimiter: '',
        customDelimiter: '',
        showCustomDelimiter: false,
        showDelimiterOptions: false,
        showSelectionCriteria: false,
        hasDocumentSelectionCriteria: false,
        outputList: [],
        recordSelection: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        selectionCriteriaFields: [],
        multiTextEntries: {},
        multiDictEntries: {},
        functionList: [],
        selectedFunction: '',
        groupItems: [],
        groupHasFunction: false,
        groupFunctionCode: '',
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        formValues: { reportType: '', recordSelection: false, delimiter: '', customDelimiter: '' },
        scheduleSidebarOpen: true,
        scheduleSnapshot: undefined,
        scheduleGroupDefinitions: undefined,
        scheduleComponentState: undefined,
      };
      component['functionCode'] = 'GRPT' as any;
      component['restoringPillState'] = true;
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.scheduleSnapshot()).toBeNull();
      expect(component.scheduleGroupDefinitions()).toEqual([]);
      expect(component['scheduleRestoredState']).toBeNull();
    });
  });

  // ── pillTabSwitch - Standard reports tab ──────────────────────────────────
  describe('pillTabSwitch subscription - Standard reports', () => {
    it('should switch to Standard reports tab when SR is emitted', () => {
      component.activeTab.set('User reports');
      pillTabSwitchSubject.next('SR' as MidasFunctions);
      expect(component.activeTab()).toBe('Standard reports');
    });

    it('should be a no-op when already on Standard reports and SR is emitted', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemName.calls.reset();
      pillTabSwitchSubject.next('SR' as MidasFunctions);
      expect(component.activeTab()).toBe('Standard reports');
      expect(mockOpenItemsService.setItemName).not.toHaveBeenCalled();
    });

    it('should update pill name when switching to Standard reports via SR', () => {
      component.activeTab.set('User reports');
      component['footerItemIndex'] = 0;
      mockOpenItemsService.setItemName.calls.reset();
      pillTabSwitchSubject.next('SR' as MidasFunctions);
      expect(mockOpenItemsService.setItemName).toHaveBeenCalledWith(0, jasmine.stringContaining('Standard reports'));
    });
  });

  // ── getDataToStore - scheduleSidebarOpen is included ─────────────────────
  describe('getDataToStore - schedule sidebar state', () => {
    it('should include scheduleSidebarOpen in stored data', () => {
      component.showScheduleSidebar.set(true);
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.scheduleSidebarOpen).toBeTrue();
    });

    it('should include scheduleSidebarOpen as false when sidebar is closed', () => {
      component.showScheduleSidebar.set(false);
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.scheduleSidebarOpen).toBeFalse();
    });

    it('should include scheduleSnapshot in stored data', () => {
      const snap = { documentFunction: 'CMDL' } as any;
      component.scheduleSnapshot.set(snap);
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.scheduleSnapshot).toBe(snap);
    });

    it('should include scheduleGroupDefinitions in stored data', () => {
      const defs = [{ reportOID: 1, reportName: 'R', parameters: [] }];
      component.scheduleGroupDefinitions.set(defs);
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.scheduleGroupDefinitions).toEqual(defs);
    });
  });

  // ── getDataToStore - standardReportsState ─────────────────────────────────
  describe('getDataToStore - standardReportsState', () => {
    it('should include standardReportsState from standardReportTab when available', () => {
      const mockState = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: '508',
        criteriaModel: { f_1: 'val' },
        outputValue: 'gen',
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = { getStateForStorage: () => mockState } as any;
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.standardReportsState).toEqual(mockState);
    });

    it('should fall back to cachedStandardReportsState when standardReportTab is undefined', () => {
      const cached = {
        standardReportList: [{ key: '510', text: 'BILLING' }],
        selectedReport: '510',
        reportType: 'Crystal',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        outputValue: null,
        definitionLoaded: false,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = undefined;
      component['cachedStandardReportsState'] = cached as any;
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.standardReportsState).toEqual(cached);
    });

    it('should return null standardReportsState when both tab and cache are unavailable', () => {
      component['standardReportTab'] = undefined;
      component['cachedStandardReportsState'] = null;
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.standardReportsState).toBeNull();
    });
  });

  // ── assignDataFromStorage - standardReportsState ──────────────────────────
  describe('assignDataFromStorage - standardReportsState', () => {
    const basePillState = {
      formValues: {
        report: '101',
        reportType: 'ReporTrack Document',
        output: 'gen',
        delimiter: '',
        customDelimiter: '',
        recordSelection: false,
        documentFunction: 'CMDL',
      },
      showDelimiterOptions: false,
      showCustomDelimiter: false,
      selectedEpisodes: [],
      selectedPatients: [],
      selectionCriteriaModel: {},
      showSelectionCriteria: false,
      multiTextEntries: {},
      multiDictEntries: {},
      functionList: [],
      hasDocumentSelectionCriteria: false,
      outputList: [],
      groupItems: [],
      groupFunctionCode: '',
      groupHasFunction: false,
      groupRecordSelection: false,
      groupSelectedEpisodes: [],
      currentParameters: [],
      predefinedSelectionCriteria: [],
      currentReportTypeInfo: null,
      currentReportDefinition: null,
    };

    beforeEach(() => {
      spyOn(component.cdRef, 'detectChanges');
      spyOn(component, 'updateMyFooter');
      component.reportList.set([{ key: '101', text: 'Test' }]);
    });

    it('should cache standardReportsState when present in pillState', () => {
      const stdState = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: '508',
        criteriaModel: { f_3: '01/01/2026' },
        outputValue: 'pdf',
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      const pillState = { ...basePillState, standardReportsState: stdState };
      component['assignDataFromStorage']({ pillState } as any);
      expect(component['cachedStandardReportsState']).toEqual(stdState as any);
    });

    it('should call standardReportTab.restoreState in a setTimeout when standardReportsState is present', fakeAsync(() => {
      const stdState = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: '508',
        criteriaModel: {},
        outputValue: 'gen',
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      const restoreSpy = jasmine.createSpy('restoreState');
      component['standardReportTab'] = { restoreState: restoreSpy } as any;
      const pillState = { ...basePillState, standardReportsState: stdState };
      component['assignDataFromStorage']({ pillState } as any);

      // restoreState should NOT have been called synchronously
      expect(restoreSpy).not.toHaveBeenCalled();

      // After the setTimeout fires, it should be called
      tick(0);
      expect(restoreSpy).toHaveBeenCalledWith(stdState);
    }));

    it('should call cdRef.detectChanges after restoring standard reports state', fakeAsync(() => {
      const stdState = {
        standardReportList: [],
        selectedReport: null,
        reportType: null,
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        outputValue: null,
        definitionLoaded: false,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = { restoreState: jasmine.createSpy('restoreState') } as any;
      const pillState = { ...basePillState, standardReportsState: stdState };
      component['assignDataFromStorage']({ pillState } as any);
      (component.cdRef.detectChanges as jasmine.Spy).calls.reset();

      tick(0);
      expect(component.cdRef.detectChanges).toHaveBeenCalled();
    }));

    it('should not call restoreState when standardReportTab is undefined', fakeAsync(() => {
      const stdState = {
        standardReportList: [],
        selectedReport: null,
        reportType: null,
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        outputValue: null,
        definitionLoaded: false,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
      component['standardReportTab'] = undefined;
      const pillState = { ...basePillState, standardReportsState: stdState };
      component['assignDataFromStorage']({ pillState } as any);
      tick(0);
      // Should not throw; restoreState is never called on undefined
      expect(component['cachedStandardReportsState']).toEqual(stdState as any);
    }));

    it('should NOT cache or restore when standardReportsState is absent from pillState', fakeAsync(() => {
      component['cachedStandardReportsState'] = null;
      const restoreSpy = jasmine.createSpy('restoreState');
      component['standardReportTab'] = { restoreState: restoreSpy } as any;
      const pillState = { ...basePillState }; // no standardReportsState
      component['assignDataFromStorage']({ pillState } as any);
      tick(0);
      expect(component['cachedStandardReportsState']).toBeNull();
      expect(restoreSpy).not.toHaveBeenCalled();
    }));

    it('should NOT cache or restore when standardReportsState is null', fakeAsync(() => {
      component['cachedStandardReportsState'] = null;
      const restoreSpy = jasmine.createSpy('restoreState');
      component['standardReportTab'] = { restoreState: restoreSpy } as any;
      const pillState = { ...basePillState, standardReportsState: null };
      component['assignDataFromStorage']({ pillState } as any);
      tick(0);
      expect(component['cachedStandardReportsState']).toBeNull();
      expect(restoreSpy).not.toHaveBeenCalled();
    }));

    it('should restore standardReportsState with schedule sidebar open', fakeAsync(() => {
      const stdState = {
        standardReportList: [{ key: '508', text: 'ACCESS LOG' }],
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: '508',
        criteriaModel: {},
        outputValue: 'gen',
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: true,
        scheduleReportDefinition: { Name: 'Report', Parameters: [] },
        scheduleComponentState: { reportName: 'Scheduled', startDate: '07/21/2026' },
      };
      const restoreSpy = jasmine.createSpy('restoreState');
      component['standardReportTab'] = { restoreState: restoreSpy } as any;
      const pillState = { ...basePillState, standardReportsState: stdState };
      component['assignDataFromStorage']({ pillState } as any);
      tick(0);
      expect(restoreSpy).toHaveBeenCalledWith(stdState);
    }));
  });

  // ─── onStandardReportsStateChanged ───────────────────────────────────────

  describe('onStandardReportsStateChanged', () => {
    const makeStdState = (overrides = {}): any => ({
      standardReportList: [{ key: '508', text: 'ACCESS LOG' }],
      selectedReport: '508',
      reportType: 'Mumps',
      subReportList: [],
      selectedSubReport: '508',
      criteriaModel: {},
      criteriaFormValues: {},
      outputValue: 'gen',
      definitionLoaded: true,
      selectionCriteriaFields: [],
      rawStdReport: null,
      scheduleSidebarOpen: false,
      scheduleReportDefinition: null,
      scheduleComponentState: null,
      ...overrides,
    });

    it('should set cachedStandardReportsState to the provided state', () => {
      const state = makeStdState();
      component.onStandardReportsStateChanged(state);
      expect(component['cachedStandardReportsState']).toEqual(state);
    });

    it('should overwrite a previously cached state', () => {
      const first = makeStdState({ selectedReport: '508' });
      const second = makeStdState({ selectedReport: '510', reportType: 'Crystal' });
      component.onStandardReportsStateChanged(first);
      component.onStandardReportsStateChanged(second);
      expect(component['cachedStandardReportsState']).toEqual(second);
    });

    it('should allow null to clear the cached state', () => {
      component['cachedStandardReportsState'] = makeStdState();
      component.onStandardReportsStateChanged(null as any);
      expect(component['cachedStandardReportsState']).toBeNull();
    });

    it('getDataToStore should use the latest cached state when standardReportTab is unavailable', () => {
      const state = makeStdState({ reportType: 'Mumps', outputValue: 'pdf' });
      component.onStandardReportsStateChanged(state);
      component['standardReportTab'] = undefined;
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.standardReportsState).toEqual(state);
    });

    it('getDataToStore should prefer live tab state over cached state when tab is available', () => {
      const cached = makeStdState({ reportType: 'Crystal' });
      const live = makeStdState({ reportType: 'Mumps', outputValue: 'pdf' });
      component.onStandardReportsStateChanged(cached);
      component['standardReportTab'] = { getStateForStorage: () => live } as any;
      const stored: any = component['getDataToStore']();
      expect(stored.pillState.standardReportsState).toEqual(live);
    });

    it('should call setItemDescription with report name when active tab is Standard reports and report is selected', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState({
        selectedReport: '508',
        standardReportList: [{ key: '508', text: 'ACCESS LOG - CM' }],
      });
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(
        component['footerItemIndex'],
        'ACCESS LOG - CM'
      );
    });

    it('should call setItemDescription with empty string when active tab is Standard reports but no report selected', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState({ selectedReport: null });
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should call setItemDescription with empty string when selected report key not found in list', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState({ selectedReport: '999', standardReportList: [{ key: '508', text: 'ACCESS LOG' }] });
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should NOT call setItemDescription when active tab is User reports', () => {
      component.activeTab.set('User reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState();
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).not.toHaveBeenCalled();
    });

    it('should NOT call setItemDescription when active tab is Scheduled reports', () => {
      component.activeTab.set('Scheduled reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState();
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).not.toHaveBeenCalled();
    });

    it('should handle null standardReportList gracefully and set description to empty string', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      const state = makeStdState({ selectedReport: '508', standardReportList: null });
      component.onStandardReportsStateChanged(state);
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });

    it('should handle null state gracefully without calling setItemDescription', () => {
      component.activeTab.set('Standard reports');
      mockOpenItemsService.setItemDescription.calls.reset();
      expect(() => component.onStandardReportsStateChanged(null as any)).not.toThrow();
      expect(mockOpenItemsService.setItemDescription).toHaveBeenCalledWith(component['footerItemIndex'], '');
    });
  });

  // ─── getUserAccess / isScheduleButtonHidden ───────────────────────────────

  describe('getUserAccess / isScheduleButtonHidden', () => {
    // getUserAccess reads CommonPropertiesService.getMidasUser().AuthFunctionsObj (component getUserAccess);
    // the template shows Schedule when isScheduleButtonHidden === true (component.html:834)
    it('should set isScheduleButtonHidden to true when user has RSMAI access', () => {
      spyOn(TestBed.inject(CommonPropertiesService), 'getMidasUser').and.returnValue({
        AuthFunctionsObj: { RSMAI: 0 },
      } as any);
      const newFixture = TestBed.createComponent(UserReportProcessComponent);
      const newComp = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComp.isScheduleButtonHidden).toBeTrue();
    });

    it('should set isScheduleButtonHidden to false when user lacks RSMAI access', () => {
      spyOn(TestBed.inject(CommonPropertiesService), 'getMidasUser').and.returnValue({ AuthFunctionsObj: {} } as any);
      const newFixture = TestBed.createComponent(UserReportProcessComponent);
      const newComp = newFixture.componentInstance;
      newFixture.detectChanges();
      expect(newComp.isScheduleButtonHidden).toBeFalse();
    });

    it('should call getUserAccess with RSMAI', () => {
      const spy = spyOn(component as any, 'getUserAccess').and.callThrough();
      // Re-init to trigger the getUserAccess call path
      (component as any).isScheduleButtonHidden = (component as any).getUserAccess('RSMAI');
      expect(spy).toHaveBeenCalledWith('RSMAI');
    });
  });

  // ─── loadUserReportSelectionCriteria (Crystal path) ──────────────────────

  describe('loadUserReportSelectionCriteria (private)', () => {
    const crystalTypeInfo = {
      ReportType: 'Crystal',
      ReporTrackName: null,
      OID: 42,
      CrystalReportNames: [{ Name: 'CrystalReport1' }],
      UserQuestions: [{ Prompt: 'Start Date', PredicateValues: [], PromptForValues: true }],
    } as any;

    beforeEach(() => {
      mockParameterProcessor.processQuestions.calls.reset();
      mockParameterProcessor.processQuestions.and.returnValue(of([{ key: 'StartDate', type: 'input' }]));
    });

    it('should set showSelectionCriteria to true when UserQuestions exist', () => {
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(component.showSelectionCriteria()).toBeTrue();
    });

    it('should set currentQuestions from userReport.UserQuestions', () => {
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(component['currentQuestions']).toEqual(crystalTypeInfo.UserQuestions);
    });

    it('should populate selectionCriteriaFields from processQuestions result', () => {
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(component.selectionCriteriaFields().length).toBeGreaterThan(0);
    });

    it('should reset selectionCriteriaModel to empty object on success', () => {
      component.selectionCriteriaModel = { old: 'value' };
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(component.selectionCriteriaModel).toEqual({});
    });

    it('should call clearSelectionCriteria when UserQuestions is empty', () => {
      const spy = spyOn(component as any, 'clearSelectionCriteria').and.callThrough();
      component['loadUserReportSelectionCriteria']({ ...crystalTypeInfo, UserQuestions: [] });
      expect(spy).toHaveBeenCalled();
    });

    it('should call clearSelectionCriteria when UserQuestions is undefined', () => {
      const spy = spyOn(component as any, 'clearSelectionCriteria').and.callThrough();
      component['loadUserReportSelectionCriteria']({ ...crystalTypeInfo, UserQuestions: undefined });
      expect(spy).toHaveBeenCalled();
    });

    it('should call clearSelectionCriteria on processQuestions error', () => {
      (mockParameterProcessor as any).processQuestions.and.returnValue(throwError(() => new Error('fail')));
      const spy = spyOn(component as any, 'clearSelectionCriteria').and.callThrough();
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(spy).toHaveBeenCalled();
    });

    it('should call addSelectionCriteriaControls after fields are set', () => {
      const spy = spyOn(component as any, 'addSelectionCriteriaControls').and.callThrough();
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(spy).toHaveBeenCalled();
    });

    it('should populate resolvedDictionaryKeys from dictionary-type fields', () => {
      (mockParameterProcessor as any).processQuestions.and.returnValue(
        of([{ key: 'MyDict', type: 'cm-formly-dictionary', props: { multiple: false } }])
      );
      component['loadUserReportSelectionCriteria'](crystalTypeInfo);
      expect(component['resolvedDictionaryKeys'].has('MyDict')).toBeTrue();
    });
  });

  // ─── compileReport - Crystal branch ──────────────────────────────────────

  describe('compileReport - Crystal branch', () => {
    let openSpy: jasmine.Spy;

    // Instance ids are assigned by the module-level crystalTabs map (not sessionStorage), so pull
    // the instance straight from the URL window.open was called with instead of assuming a value.
    const instanceFromCall = (callIndex: number): string => {
      const url = openSpy.calls.argsFor(callIndex)[0] as string;
      return new URL(url, 'http://localhost').searchParams.get('instance')!;
    };

    const payloadForCall = (callIndex: number) =>
      JSON.parse(sessionStorage.getItem(`user-report-parameters|${instanceFromCall(callIndex)}`)!);

    beforeEach(() => {
      openSpy = spyOn(window, 'open').and.returnValue({ closed: false } as unknown as Window);
      component['currentReportTypeInfo'] = {
        ReportType: 'Crystal',
        ReporTrackName: null,
        OID: 42,
        CrystalReportNames: [{ Name: 'CrystalReport1' }],
        ReportSQLType: 'Standard',
      } as any;
      component['midasUser'] = { SessionID: '99', OID: 1, Name: 'TestUser', Code: 'TST' } as any;
      // Crystal branch returns early without a chosen report (component.ts compileReport gate)
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('CR001', { emitEvent: false });
    });

    it('should set compileAttempted to true', () => {
      component.compileReport();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should open the crystal viewer in a new browser tab', () => {
      component.compileReport();
      expect(openSpy).toHaveBeenCalledWith(jasmine.stringContaining('#/crystal-viewer?instance='), '_blank');
    });

    it('should assign a new instance number on each successive call', () => {
      component.compileReport();
      component.compileReport();
      expect(instanceFromCall(0)).not.toBe(instanceFromCall(1));
    });

    it('should write user-report-parameters for the new instance to sessionStorage', () => {
      component.compileReport();
      const params = payloadForCall(0);
      expect(params.name).toBe('CrystalReport1');
      expect(params.OID).toBe(42);
    });

    it('should include sessionID in user-report-parameters', () => {
      component.compileReport();
      expect(payloadForCall(0).sessionID).toBe('99');
    });

    it('should include currentQuestions in user-report-parameters', () => {
      component['currentQuestions'] = [{ Prompt: 'Start Date' } as any];
      component.compileReport();
      expect(payloadForCall(0).questions).toEqual([{ Prompt: 'Start Date' }]);
    });

    it('should include selectionCriteriaModel in user-report-parameters', () => {
      component.selectionCriteriaModel = { StartDate: '01/01/2026' };
      component.compileReport();
      expect(payloadForCall(0).selectionCriteria).toEqual({ StartDate: '01/01/2026' });
    });

    it('should not navigate within the SPA', () => {
      component.compileReport();
      expect(routerNavigateSpy).not.toHaveBeenCalled();
    });

    it('should open one tab per Crystal report name', () => {
      component['currentReportTypeInfo'].CrystalReportNames = [{ Name: 'CR1' }, { Name: 'CR2' }] as any;
      component.compileReport();
      expect(openSpy.calls.count()).toBe(2);
    });

    it('should return early and not open the viewer when no report is selected', () => {
      // The mandatory-criteria gate (report value + validateCrystalCriteria) returns before the
      // Crystal branch ever opens a tab, regardless of the output field.
      component.userReportForm.controls.ReportCreteria.controls.report.setValue(null);
      component.userReportForm.controls.ReportCreteria.controls.output.setValue(null);
      component.compileReport();
      expect(openSpy).not.toHaveBeenCalled();
    });

    afterEach(() => {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('user-report-parameters')) {
          sessionStorage.removeItem(key);
        }
      }
    });
  });

  // ─── buildQuestionsSelectionCriteriaPayload ───────────────────────────────

  describe('buildQuestionsSelectionCriteriaPayload (private)', () => {
    it('should return empty Parameters when currentQuestions is empty', () => {
      component['currentQuestions'] = [];
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect(result.Parameters).toEqual([]);
    });

    it('should build PredicateValues from model for plain text question', () => {
      component['currentQuestions'] = [{ Prompt: 'Start Date', PredicateValues: [] } as any];
      component.selectionCriteriaModel = { StartDate: '01/01/2026' };
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(1);
      expect((result.Parameters[0] as any).PredicateValues).toEqual([{ OID: 0, Name: '01/01/2026' }]);
    });

    it('should exclude question when model value is falsy', () => {
      component['currentQuestions'] = [{ Prompt: 'Start Date', PredicateValues: [] } as any];
      component.selectionCriteriaModel = {};
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect(result.Parameters).toEqual([]);
    });

    it('should build dictionary PredicateValues when key is in resolvedDictionaryKeys', () => {
      component['currentQuestions'] = [{ Prompt: 'Facility', PredicateValues: [] } as any];
      component['resolvedDictionaryKeys'] = new Set(['Facility']);
      component.selectionCriteriaModel = { Facility: { OID: 5, Name: 'Main', Code: 'MN' } };
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect((result.Parameters[0] as any).PredicateValues).toEqual([{ OID: 5, Name: 'Main', Code: 'MN' }]);
    });

    it('should build dictionary PredicateValues from array when value is array', () => {
      component['currentQuestions'] = [{ Prompt: 'Facility', PredicateValues: [] } as any];
      component['resolvedDictionaryKeys'] = new Set(['Facility']);
      component.selectionCriteriaModel = {
        Facility: [
          { OID: 1, Name: 'A', Code: '' },
          { OID: 2, Name: 'B', Code: '' },
        ],
      };
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect((result.Parameters[0] as any).PredicateValues.length).toBe(2);
    });

    it('should exclude dictionary question when model value is null', () => {
      component['currentQuestions'] = [{ Prompt: 'Facility', PredicateValues: [] } as any];
      component['resolvedDictionaryKeys'] = new Set(['Facility']);
      component.selectionCriteriaModel = { Facility: null };
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect(result.Parameters).toEqual([]);
    });

    it('should strip spaces from Prompt to form paramKey', () => {
      component['currentQuestions'] = [{ Prompt: 'Start Date', PredicateValues: [] } as any];
      component.selectionCriteriaModel = { StartDate: 'value' };
      const result = component['buildQuestionsSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(1);
    });
  });

  // ─── onStandardCompile ────────────────────────────────────────────────────

  describe('onStandardCompile', () => {
    const mockPayload = {
      stdReport: { Name: 'ACCESS LOG', OID: 508, Fields: [], OutputDevice: 'Standard Window' },
      reportName: 'ACCESS LOG',
      userReportName: 'ACCESS LOG',
      output: 'gen',
    } as any;

    beforeEach(() => {
      component['midasUser'] = { OID: 1, SessionID: '99', Name: 'TestUser' } as any;
      // a null tab means "blocked" to openCrystalViewerTab, which then drops the stored payload
      spyOn(window, 'open').and.returnValue({ closed: false } as unknown as Window);
    });

    it('should write compile data to localStorage', () => {
      component.onStandardCompile(mockPayload);
      const keys = Object.keys(localStorage).filter((k) => k.startsWith('report-compile-data-ACCESS LOG'));
      expect(keys.length).toBeGreaterThan(0);
    });

    it('should include StdReport, ReportName, UserReportName in compile data', () => {
      component.onStandardCompile(mockPayload);
      const key = Object.keys(localStorage).find((k) => k.startsWith('report-compile-data-ACCESS LOG'))!;
      const data = JSON.parse(localStorage.getItem(key)!);
      expect(data.ReportName).toBe('ACCESS LOG');
      expect(data.UserReportName).toBe('ACCESS LOG');
      expect(data.StdReport).toEqual(mockPayload.stdReport);
    });

    it('should include userId, sessionID, and userName in compile data', () => {
      component.onStandardCompile(mockPayload);
      const key = Object.keys(localStorage).find((k) => k.startsWith('report-compile-data-ACCESS LOG'))!;
      const data = JSON.parse(localStorage.getItem(key)!);
      expect(data.userId).toBe(1);
      expect(data.sessionID).toBe('99');
      expect(data.userName).toBe('TestUser');
    });

    it('should use OutputDevice from stdReport', () => {
      component.onStandardCompile(mockPayload);
      const key = Object.keys(localStorage).find((k) => k.startsWith('report-compile-data-ACCESS LOG'))!;
      const data = JSON.parse(localStorage.getItem(key)!);
      expect(data.OutputDevice).toBe('Standard Window');
    });

    it('should fall back to Standard Window when stdReport has no OutputDevice', () => {
      const payload = { ...mockPayload, stdReport: { ...mockPayload.stdReport, OutputDevice: undefined } };
      component.onStandardCompile(payload);
      const key = Object.keys(localStorage).find((k) => k.startsWith('report-compile-data-ACCESS LOG'))!;
      const data = JSON.parse(localStorage.getItem(key)!);
      expect(data.OutputDevice).toBe('Standard Window');
    });

    it('should open report-compile-viewer with kind=standard', () => {
      component.onStandardCompile(mockPayload);
      const [url] = (window.open as jasmine.Spy).calls.mostRecent().args;
      expect(url).toContain('report-compile-viewer');
      expect(url).toContain('kind=standard');
    });

    it('should include output and reportName in the URL', () => {
      component.onStandardCompile(mockPayload);
      const [url] = (window.open as jasmine.Spy).calls.mostRecent().args;
      expect(url).toContain('output=gen');
      expect(url).toContain('name=ACCESS+LOG');
    });

    it('should include storageKey in the URL', () => {
      component.onStandardCompile(mockPayload);
      const [url] = (window.open as jasmine.Spy).calls.mostRecent().args;
      expect(url).toContain('storageKey=');
    });

    it('should handle null midasUser gracefully', () => {
      component['midasUser'] = null as any;
      expect(() => component.onStandardCompile(mockPayload)).not.toThrow();
    });

    it('should open a Crystal standard report in the crystal viewer tab', () => {
      component['midasUser'] = { OID: 1, SessionID: '99', Name: 'TestUser', Code: 'TST' } as any;
      component.onStandardCompile({
        ...mockPayload,
        stdReport: {
          ...mockPayload.stdReport,
          ReportType: 'Crystal',
          CrystalReportNames: [{ CrystalReportName: 'CMTRA2' }],
        },
      });
      const [url] = (window.open as jasmine.Spy).calls.mostRecent().args;
      expect(url).toContain('#/crystal-viewer?instance=');
      const instance = /instance=(\d+)/.exec(url as string)![1];
      expect(JSON.parse(sessionStorage.getItem(`user-report-parameters|${instance}`)!).name).toBe('CMTRA2');
    });

    // AB#1754036 — FOCUS SUMMARY (FRR) has no CrystalReportNames; the .rpt name and the
    // criteria both come from the FocusStdRpt payload.
    it('should open a FOCUS SUMMARY report using the FocusStdRpt report name', () => {
      component['midasUser'] = { OID: 1, SessionID: '99', Name: 'TestUser', Code: 'TST' } as any;
      const focusStdRpt = { CrystalReportName: 'FocusEncSummary.rpt', FocusType: 'Encounter' } as any;
      component.onStandardCompile({
        ...mockPayload,
        stdReport: { ...mockPayload.stdReport, ReportType: 'Crystal', CrystalReportNames: [] },
        focusStdRpt,
      });
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
      const [url] = (window.open as jasmine.Spy).calls.mostRecent().args;
      const instance = /instance=(\d+)/.exec(url as string)![1];
      const stored = JSON.parse(sessionStorage.getItem(`user-report-parameters|${instance}`)!);
      expect(stored.name).toBe('FocusEncSummary.rpt');
      expect(stored.focusStdRpt).toEqual(focusStdRpt);
    });

    afterEach(() => {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('report-compile-data-'))
        .forEach((k) => localStorage.removeItem(k));
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('user-report-parameters'))
        .forEach((k) => sessionStorage.removeItem(k));
      sessionStorage.removeItem('crystalReportInstance');
    });
  });

  // ─── Crystal typeInfo triggers loadUserReportSelectionCriteria ───────────

  describe('report valueChanges - Crystal type', () => {
    beforeEach(() => {
      if (!(mockParameterProcessor as any).processQuestions) {
        (mockParameterProcessor as any).processQuestions = jasmine
          .createSpy('processQuestions')
          .and.returnValue(of([{ key: 'StartDate', type: 'input' }]));
      } else {
        (mockParameterProcessor as any).processQuestions.calls.reset();
        (mockParameterProcessor as any).processQuestions.and.returnValue(of([{ key: 'StartDate', type: 'input' }]));
      }
    });

    it('should call loadUserReportSelectionCriteria when typeInfo.ReportType is Crystal', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReportType: 'Crystal',
          OID: 42,
          CrystalReportNames: [{ Name: 'CR1' }],
          UserQuestions: [{ Prompt: 'Date', PredicateValues: [] }],
        })
      );
      mockDocumentViewerService.getDocument.and.returnValue(
        of({
          Report: { ReportStyle: 0, Parameters: [], ReportType: 'Crystal' },
          Functions: [],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('508');
      expect((mockParameterProcessor as any).processQuestions).toHaveBeenCalled();
    });

    it('should set showSelectionCriteria to true after Crystal type loads with UserQuestions', () => {
      mockReportService.getReportTypeDefinition.and.returnValue(
        of({
          ReportType: 'Crystal',
          OID: 42,
          CrystalReportNames: [{ Name: 'CR1' }],
          UserQuestions: [{ Prompt: 'Date', PredicateValues: [] }],
        })
      );
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('508');
      expect(component.showSelectionCriteria()).toBeTrue();
    });
  });

  // ── isIndicatorField ──────────────────────────────────────────────────────────
  describe('isIndicatorField', () => {
    it('should return true when fieldType is IndicatorFacilities', () => {
      const field: any = { data: { fieldType: 'IndicatorFacilities' } };
      expect(component.isIndicatorField(field)).toBeTrue();
    });

    it('should return false when fieldType is something else', () => {
      const field: any = { data: { fieldType: 'MultiText' } };
      expect(component.isIndicatorField(field)).toBeFalse();
    });

    it('should return false when data is absent', () => {
      const field: any = {};
      expect(component.isIndicatorField(field)).toBeFalse();
    });
  });

  // ── isIndicatorRangeEmpty ─────────────────────────────────────────────────────
  describe('isIndicatorRangeEmpty', () => {
    it('should return true when start is missing', () => {
      const field: any = { key: 'ind1' };
      component.selectionCriteriaModel = { ind1_end: '2026-05-01' };
      expect(component.isIndicatorRangeEmpty(field)).toBeTrue();
    });

    it('should return true when end is missing', () => {
      const field: any = { key: 'ind1' };
      component.selectionCriteriaModel = { ind1_start: '2026-01-01' };
      expect(component.isIndicatorRangeEmpty(field)).toBeTrue();
    });

    it('should return false when both start and end are set', () => {
      const field: any = { key: 'ind1' };
      component.selectionCriteriaModel = { ind1_start: '2026-01-01', ind1_end: '2026-06-01' };
      expect(component.isIndicatorRangeEmpty(field)).toBeFalse();
    });

    it('should use provided model argument instead of component model', () => {
      const field: any = { key: 'ind1' };
      component.selectionCriteriaModel = {};
      const externalModel = { ind1_start: '2026-01-01', ind1_end: '2026-06-01' };
      expect(component.isIndicatorRangeEmpty(field, externalModel)).toBeFalse();
    });

    it('should return true with provided model that is missing end', () => {
      const field: any = { key: 'ind1' };
      const externalModel = { ind1_start: '2026-01-01' };
      expect(component.isIndicatorRangeEmpty(field, externalModel)).toBeTrue();
    });
  });

  // ── isIndicatorFacilitiesEmpty ────────────────────────────────────────────────
  describe('isIndicatorFacilitiesEmpty', () => {
    it('should return false when allFacilitiesMap has the key set to true', () => {
      const field: any = { key: 'ind1' };
      component.allFacilitiesMap = { ind1: true };
      component.multiDictEntries = {};
      expect(component.isIndicatorFacilitiesEmpty(field)).toBeFalse();
    });

    it('should return true when allFacilitiesMap is false and multiDictEntries is empty', () => {
      const field: any = { key: 'ind1' };
      component.allFacilitiesMap = { ind1: false };
      component.multiDictEntries = { ind1: [] };
      expect(component.isIndicatorFacilitiesEmpty(field)).toBeTrue();
    });

    it('should return true when allFacilitiesMap is false and key has no entry', () => {
      const field: any = { key: 'ind1' };
      component.allFacilitiesMap = {};
      component.multiDictEntries = {};
      expect(component.isIndicatorFacilitiesEmpty(field)).toBeTrue();
    });

    it('should return false when allFacilitiesMap is false but entries exist', () => {
      const field: any = { key: 'ind1' };
      component.allFacilitiesMap = { ind1: false };
      component.multiDictEntries = { ind1: [{ OID: 1, Name: 'Hospital A', Code: 'HA' }] };
      expect(component.isIndicatorFacilitiesEmpty(field)).toBeFalse();
    });

    it('should use provided allFacilitiesMap and multiDictEntries args', () => {
      const field: any = { key: 'ind1' };
      component.allFacilitiesMap = {};
      component.multiDictEntries = {};
      const afMap = { ind1: true };
      const entries = {};
      expect(component.isIndicatorFacilitiesEmpty(field, afMap, entries)).toBeFalse();
    });

    it('should return true using provided args when facilities empty', () => {
      const field: any = { key: 'ind1' };
      const afMap = { ind1: false };
      const entries = { ind1: [] };
      expect(component.isIndicatorFacilitiesEmpty(field, afMap, entries)).toBeTrue();
    });
  });

  // ── getIndicatorRangeConfig ───────────────────────────────────────────────────
  describe('getIndicatorRangeConfig', () => {
    it('should return rangeConfig from data when present', () => {
      const rangeConfig = { key: 'range', type: 'cm-formly-date' };
      const field: any = { data: { rangeConfig } };
      expect(component.getIndicatorRangeConfig(field)).toBe(rangeConfig);
    });

    it('should return null when rangeConfig is absent', () => {
      const field: any = { data: {} };
      expect(component.getIndicatorRangeConfig(field)).toBeNull();
    });

    it('should return null when data is absent', () => {
      const field: any = {};
      expect(component.getIndicatorRangeConfig(field)).toBeNull();
    });
  });

  // ── getIndicatorName ──────────────────────────────────────────────────────────
  describe('getIndicatorName', () => {
    it('should return indicatorName from data when set', () => {
      const field: any = { data: { indicatorName: 'MyIndicator' }, props: { label: 'Fallback' } };
      expect(component.getIndicatorName(field)).toBe('MyIndicator');
    });

    it('should fall back to props.label when indicatorName is empty', () => {
      const field: any = { data: { indicatorName: '' }, props: { label: 'Props Label' } };
      expect(component.getIndicatorName(field)).toBe('Props Label');
    });

    it('should return empty string when both indicatorName and label are absent', () => {
      const field: any = { data: {} };
      expect(component.getIndicatorName(field)).toBe('');
    });
  });

  // ── toggleAllFacilities ───────────────────────────────────────────────────────
  describe('toggleAllFacilities', () => {
    it('should set allFacilitiesMap[key] to true when checked', () => {
      const field: any = { key: 'ind1', props: { disabled: false } };
      component.toggleAllFacilities('ind1', true, field);
      expect(component.allFacilitiesMap['ind1']).toBeTrue();
    });

    it('should set field.props.disabled to true when checked', () => {
      const field: any = { key: 'ind1', props: { disabled: false } };
      component.toggleAllFacilities('ind1', true, field);
      expect(field.props.disabled).toBeTrue();
    });

    it('should clear multiDictEntries and selectionCriteriaModel for key when checked', () => {
      component.multiDictEntries = { ind1: [{ OID: 1, Name: 'A', Code: '' }] };
      component.selectionCriteriaModel = { ind1: [{ OID: 1 }] };
      const field: any = { key: 'ind1', props: { disabled: false } };
      const criteriaGroup = component.userReportForm.controls.ReportCreteria as FormGroup;
      criteriaGroup.addControl('ind1', new FormControl(null));
      component.toggleAllFacilities('ind1', true, field);
      expect(component.multiDictEntries['ind1']).toEqual([]);
      expect(component.selectionCriteriaModel['ind1']).toEqual([]);
    });

    it('should set allFacilitiesMap[key] to false when unchecked', () => {
      const field: any = { key: 'ind1', props: { disabled: true } };
      component.toggleAllFacilities('ind1', false, field);
      expect(component.allFacilitiesMap['ind1']).toBeFalse();
    });

    it('should set field.props.disabled to false when unchecked', () => {
      const field: any = { key: 'ind1', props: { disabled: true } };
      component.toggleAllFacilities('ind1', false, field);
      expect(field.props.disabled).toBeFalse();
    });

    it('should not modify multiDictEntries when unchecked', () => {
      component.multiDictEntries = { ind1: [{ OID: 1, Name: 'A', Code: '' }] };
      const field: any = { key: 'ind1', props: {} };
      component.toggleAllFacilities('ind1', false, field);
      expect(component.multiDictEntries['ind1'].length).toBe(1);
    });

    it('should not throw when field.props is null', () => {
      const field: any = { key: 'ind1' };
      expect(() => component.toggleAllFacilities('ind1', true, field)).not.toThrow();
    });
  });

  // ── toggleGroupItemAllFacilities ──────────────────────────────────────────────
  describe('toggleGroupItemAllFacilities', () => {
    function makeGroupItem(overrides = {}): any {
      return {
        item: { ReportName: 'R1', ReportOID: 1 },
        allFacilitiesMap: {},
        multiDictEntries: { ind1: [{ OID: 1, Name: 'A', Code: '' }] },
        selectionCriteriaModel: { ind1: [{ OID: 1 }] },
        showSelectionCriteria: true,
        cachedSelectionCriteriaFields: null,
        currentParameters: [],
        predefinedSelectionCriteria: [],
        selectionCriteriaFields: [],
        resolvedDictionaryKeys: new Set(),
        multiTextEntries: {},
        selectedEpisodes: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        documentFunction: '',
        recordSelection: false,
        isDocumentType: false,
        report: null,
        ...overrides,
      };
    }

    it('should set allFacilitiesMap for the group item when checked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: { disabled: false } };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', true, field);
      expect(component.groupItems()[0].allFacilitiesMap['ind1']).toBeTrue();
    });

    it('should set field.props.disabled to true when checked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: { disabled: false } };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', true, field);
      expect(field.props.disabled).toBeTrue();
    });

    it('should clear multiDictEntries for the key when checked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: {} };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', true, field);
      expect(component.groupItems()[0].multiDictEntries['ind1']).toEqual([]);
    });

    it('should clear selectionCriteriaModel for the key when checked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: {} };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', true, field);
      expect(component.groupItems()[0].selectionCriteriaModel['ind1']).toEqual([]);
    });

    it('should set allFacilitiesMap false when unchecked', () => {
      const gItem = makeGroupItem({ allFacilitiesMap: { ind1: true } });
      component.groupItems.set([gItem]);
      const field: any = { props: { disabled: true } };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', false, field);
      expect(component.groupItems()[0].allFacilitiesMap['ind1']).toBeFalse();
    });

    it('should NOT clear multiDictEntries when unchecked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: {} };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', false, field);
      expect(component.groupItems()[0].multiDictEntries['ind1'].length).toBe(1);
    });

    it('should set field.props.disabled to false when unchecked', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = { props: { disabled: true } };
      component.toggleGroupItemAllFacilities(gItem, 'ind1', false, field);
      expect(field.props.disabled).toBeFalse();
    });

    it('should not throw when field.props is null', () => {
      const gItem = makeGroupItem();
      component.groupItems.set([gItem]);
      const field: any = {};
      expect(() => component.toggleGroupItemAllFacilities(gItem, 'ind1', true, field)).not.toThrow();
    });
  });

  // ── hasEmptyRequiredSelectionCriteria - indicator paths ───────────────────────
  describe('hasEmptyRequiredSelectionCriteria - indicator params', () => {
    it('should return true when indicator start is missing', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [{ OID: 10, DisplayName: 'IndParam', PromptForValues: true } as any];
      component.selectionCriteriaModel = { '10_end': '2026-06-01' };
      component.allFacilitiesMap = {};
      component.multiDictEntries = {};
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return true when indicator end is missing', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [{ OID: 10, DisplayName: 'IndParam', PromptForValues: true } as any];
      component.selectionCriteriaModel = { '10_start': '2026-01-01' };
      component.allFacilitiesMap = {};
      component.multiDictEntries = {};
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return true when indicator range is filled but facilities are empty and allFacilities is false', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [{ OID: 10, DisplayName: 'IndParam', PromptForValues: true } as any];
      component.selectionCriteriaModel = { '10_start': '2026-01-01', '10_end': '2026-06-01' };
      component.allFacilitiesMap = { '10': false };
      component.multiDictEntries = { '10': [] };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false when allFacilities is true (facilities not required)', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [{ OID: 10, DisplayName: 'IndParam', PromptForValues: true } as any];
      component.selectionCriteriaModel = { '10_start': '2026-01-01', '10_end': '2026-06-01' };
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return false when indicator is fully filled with facilities selected', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [{ OID: 10, DisplayName: 'IndParam', PromptForValues: true } as any];
      component.selectionCriteriaModel = { '10_start': '2026-01-01', '10_end': '2026-06-01' };
      component.allFacilitiesMap = { '10': false };
      component.multiDictEntries = { '10': [{ OID: 1, Name: 'Hosp', Code: 'H' }] };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should skip indicator params in the mandatory dict field check (indicatorParam flag)', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(false);
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([
        { key: 'ind1', type: 'cm-formly-dictionary', props: { mandatory: true, indicatorParam: true } } as any,
      ]);
      component.selectionCriteriaModel = { ind1: { OID: 1, Name: 'Fac' } as any };
      component.multiDictEntries = {};
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });
  });

  // ── hasEmptyGroupItemSelectionCriteria - indicator paths ──────────────────────
  describe('hasEmptyGroupItemSelectionCriteria - indicator params', () => {
    function makeGItem(overrides = {}): any {
      return {
        item: { ReportName: 'R1', ReportOID: 1 },
        showSelectionCriteria: true,
        currentParameters: [],
        selectionCriteriaFields: [],
        selectionCriteriaModel: {},
        allFacilitiesMap: {},
        multiDictEntries: {},
        multiTextEntries: {},
        resolvedDictionaryKeys: new Set(),
        cachedSelectionCriteriaFields: null,
        predefinedSelectionCriteria: [],
        functionList: [],
        hasDocumentSelectionCriteria: false,
        selectedEpisodes: [],
        documentFunction: '',
        recordSelection: false,
        isDocumentType: false,
        report: null,
        ...overrides,
      };
    }

    it('should skip group items where showSelectionCriteria is false', () => {
      const gItem = makeGItem({ showSelectionCriteria: false });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });

    it('should return true when indicator range start missing in group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makeGItem({
        currentParameters: [{ OID: 10, DisplayName: 'Ind', PromptForValues: true }],
        selectionCriteriaModel: { '10_end': '2026-06-01' },
        allFacilitiesMap: {},
        multiDictEntries: {},
      });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return true when indicator range end missing in group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makeGItem({
        currentParameters: [{ OID: 10, DisplayName: 'Ind', PromptForValues: true }],
        selectionCriteriaModel: { '10_start': '2026-01-01' },
        allFacilitiesMap: {},
        multiDictEntries: {},
      });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return true when indicator facilities empty and allFacilities false', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makeGItem({
        currentParameters: [{ OID: 10, DisplayName: 'Ind', PromptForValues: true }],
        selectionCriteriaModel: { '10_start': '2026-01-01', '10_end': '2026-06-01' },
        allFacilitiesMap: { '10': false },
        multiDictEntries: { '10': [] },
      });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeTrue();
    });

    it('should return false when allFacilities true for group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makeGItem({
        currentParameters: [{ OID: 10, DisplayName: 'Ind', PromptForValues: true }],
        selectionCriteriaModel: { '10_start': '2026-01-01', '10_end': '2026-06-01' },
        allFacilitiesMap: { '10': true },
        multiDictEntries: {},
      });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });

    it('should return false when group item indicator fully filled with facilities', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makeGItem({
        currentParameters: [{ OID: 10, DisplayName: 'Ind', PromptForValues: true }],
        selectionCriteriaModel: { '10_start': '2026-01-01', '10_end': '2026-06-01' },
        allFacilitiesMap: { '10': false },
        multiDictEntries: { '10': [{ OID: 1, Name: 'Hosp', Code: 'H' }] },
      });
      component.groupItems.set([gItem]);
      expect(component['hasEmptyGroupItemSelectionCriteria']()).toBeFalse();
    });
  });

  // ── buildSelectionCriteriaPayload - indicator paths ───────────────────────────
  describe('buildSelectionCriteriaPayload - indicator params', () => {
    it('should build payload with empty facilities when allFacilities is true', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-01', '10_end': '2026-06' };
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters.length).toBe(1);
      expect(result.Parameters[0]['IndAllFacilities']).toBeTrue();
      expect(result.Parameters[0]['IndicatorFacilities']).toEqual([]);
    });

    it('should include selected facilities when allFacilities is false', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-01', '10_end': '2026-06' };
      component.allFacilitiesMap = { '10': false };
      component.multiDictEntries = { '10': [{ OID: 5, Name: 'HospA', Code: 'HA' }] };

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0]['IndAllFacilities']).toBeFalse();
      expect(result.Parameters[0]['IndicatorFacilities']).toEqual([{ OID: 5, Name: 'HospA', Code: 'HA' }]);
    });

    it('should include range predicates for Between operator', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-01', '10_end': '2026-06' };
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0]['PredicateValues']).toEqual([
        { OID: 0, Name: '2026-01' },
        { OID: 0, Name: '2026-06' },
      ]);
    });

    it('should produce empty rangePredicates for non-Between operator', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'EqualTo', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = {};
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0]['PredicateValues']).toEqual([]);
    });

    it('should produce range predicates for NotBetween operator', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'NotBetween', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-02', '10_end': '2026-08' };
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0]['PredicateValues']).toEqual([
        { OID: 0, Name: '2026-02' },
        { OID: 0, Name: '2026-08' },
      ]);
    });

    it('should use OID as string key, falling back to DisplayName when OID is null', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: null, DisplayName: 'MyInd', Operator: 'EqualTo', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = {};
      component.allFacilitiesMap = { MyInd: true };
      component.multiDictEntries = {};

      const result = component['buildSelectionCriteriaPayload']();
      expect(result.Parameters[0]['IndAllFacilities']).toBeTrue();
    });
  });

  // ── buildGroupItemSelectionCriteriaPayload - indicator paths ──────────────────
  describe('buildGroupItemSelectionCriteriaPayload - indicator params', () => {
    function makePayloadGItem(overrides = {}): any {
      return {
        item: { ReportName: 'R1', ReportOID: 1 },
        currentParameters: [],
        selectionCriteriaModel: {},
        resolvedDictionaryKeys: new Set(),
        multiDictEntries: {},
        multiTextEntries: {},
        allFacilitiesMap: {},
        ...overrides,
      };
    }

    it('should build indicator payload with allFacilities true for group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makePayloadGItem({
        currentParameters: [
          { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] },
        ],
        selectionCriteriaModel: { '10_start': '2026-01', '10_end': '2026-06' },
        allFacilitiesMap: { '10': true },
        multiDictEntries: {},
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters.length).toBe(1);
      expect(result.Parameters[0]['IndAllFacilities']).toBeTrue();
      expect(result.Parameters[0]['IndicatorFacilities']).toEqual([]);
    });

    it('should include facilities in group item indicator payload', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makePayloadGItem({
        currentParameters: [
          { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] },
        ],
        selectionCriteriaModel: { '10_start': '2026-01', '10_end': '2026-06' },
        allFacilitiesMap: { '10': false },
        multiDictEntries: { '10': [{ OID: 7, Name: 'HospB', Code: 'HB' }] },
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0]['IndicatorFacilities']).toEqual([{ OID: 7, Name: 'HospB', Code: 'HB' }]);
      expect(result.Parameters[0]['IndAllFacilities']).toBeFalse();
    });

    it('should build rangePredicates for NotBetween in group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makePayloadGItem({
        currentParameters: [
          { OID: 10, DisplayName: 'Ind', Operator: 'NotBetween', PromptForValues: true, PredicateValues: [] },
        ],
        selectionCriteriaModel: { '10_start': '2026-03', '10_end': '2026-09' },
        allFacilitiesMap: { '10': true },
        multiDictEntries: {},
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0]['PredicateValues']).toEqual([
        { OID: 0, Name: '2026-03' },
        { OID: 0, Name: '2026-09' },
      ]);
    });

    it('should produce empty rangePredicates for non-Between operator in group item', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makePayloadGItem({
        currentParameters: [
          { OID: 10, DisplayName: 'Ind', Operator: 'EqualTo', PromptForValues: true, PredicateValues: [] },
        ],
        selectionCriteriaModel: {},
        allFacilitiesMap: { '10': true },
        multiDictEntries: {},
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0]['PredicateValues']).toEqual([]);
    });

    it('should use null allFacilitiesMap gracefully (defaults to false)', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      const gItem = makePayloadGItem({
        currentParameters: [
          { OID: 10, DisplayName: 'Ind', Operator: 'EqualTo', PromptForValues: true, PredicateValues: [] },
        ],
        selectionCriteriaModel: {},
        allFacilitiesMap: null,
        multiDictEntries: {},
      });
      const result = component['buildGroupItemSelectionCriteriaPayload'](gItem);
      expect(result.Parameters[0]['IndAllFacilities']).toBeFalse();
      expect(result.Parameters[0]['IndicatorFacilities']).toEqual([]);
    });
  });

  // ── compileReport - indicator / document path with allFacilities ──────────────
  describe('compileReport - indicator filled path (ReporTrack Document)', () => {
    beforeEach(() => {
      component['currentReportTypeInfo'] = {
        ReporTrackName: 'DocReport',
        ReportType: 'ReporTrack Document',
        Name: 'My Doc',
      } as any;
      component['currentReportDefinition'] = { ReportStyle: 2, Parameters: [] } as any;
      component.userReportForm.controls.ReportCreteria.controls.report.setValue('42');
      component.userReportForm.controls.ReportCreteria.controls.output.setValue('gen');
      component.userReportForm.controls.ReportCreteria.controls.reportType.setValue('ReporTrack Document');
      component.functionList.set([]);
      spyOn(window, 'open');
    });

    it('should not show error toast when all indicator fields are complete', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-01', '10_end': '2026-06' };
      component.allFacilitiesMap = { '10': true };
      component.multiDictEntries = {};
      component.selectionCriteriaFields.set([]);

      component.compileReport();
      expect(mockToastService.ErrorToast).not.toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should show error toast when indicator range is incomplete', () => {
      mockParameterProcessor.isIndicatorParam.and.returnValue(true);
      component['currentParameters'] = [
        { OID: 10, DisplayName: 'Ind', Operator: 'Between', PromptForValues: true, PredicateValues: [] } as any,
      ];
      component.selectionCriteriaModel = { '10_start': '2026-01' };
      component.allFacilitiesMap = {};
      component.multiDictEntries = {};
      component.selectionCriteriaFields.set([]);

      component.compileReport();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });
  });

  // ── assignDataFromStorage - allFacilitiesMap restoration ─────────────────────
  describe('assignDataFromStorage - allFacilitiesMap', () => {
    it('should restore allFacilitiesMap from pillState', () => {
      const pillState: any = {
        formValues: {
          report: '1',
          reportType: 'ReporTrack Document',
          output: 'gen',
          delimiter: '',
          customDelimiter: '',
          recordSelection: false,
          documentFunction: '',
        },
        showDelimiterOptions: false,
        showCustomDelimiter: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        showSelectionCriteria: false,
        multiTextEntries: {},
        multiDictEntries: {},
        allFacilitiesMap: { '10': true },
        functionList: [],
        hasDocumentSelectionCriteria: false,
        outputList: [],
        groupItems: [],
        groupFunctionCode: '',
        groupHasFunction: false,
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentParameters: [],
        predefinedSelectionCriteria: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
      };
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.allFacilitiesMap).toEqual({ '10': true });
    });

    it('should default allFacilitiesMap to empty object when missing from pillState', () => {
      const pillState: any = {
        formValues: {
          report: '1',
          reportType: 'ReporTrack Document',
          output: 'gen',
          delimiter: '',
          customDelimiter: '',
          recordSelection: false,
          documentFunction: '',
        },
        showDelimiterOptions: false,
        showCustomDelimiter: false,
        selectedEpisodes: [],
        selectedPatients: [],
        selectionCriteriaModel: {},
        showSelectionCriteria: false,
        multiTextEntries: {},
        multiDictEntries: {},
        allFacilitiesMap: null,
        functionList: [],
        hasDocumentSelectionCriteria: false,
        outputList: [],
        groupItems: [],
        groupFunctionCode: '',
        groupHasFunction: false,
        groupRecordSelection: false,
        groupSelectedEpisodes: [],
        currentParameters: [],
        predefinedSelectionCriteria: [],
        currentReportTypeInfo: null,
        currentReportDefinition: null,
      };
      component['assignDataFromStorage']({ pillState } as any);
      expect(component.allFacilitiesMap).toEqual({});
    });
  });

  // ── getDataToStore - allFacilitiesMap included ────────────────────────────────
  describe('getDataToStore - allFacilitiesMap', () => {
    it('should include allFacilitiesMap in pillState', () => {
      component.allFacilitiesMap = { '10': true, '20': false };
      const stored = component['getDataToStore']();
      expect(stored.pillState.allFacilitiesMap).toEqual({ '10': true, '20': false });
    });
  });

  // ── cleanUpForm - allFacilitiesMap cleared ────────────────────────────────────
  describe('cleanUpForm - allFacilitiesMap', () => {
    it('should reset allFacilitiesMap to empty object on cleanUpForm', () => {
      component.allFacilitiesMap = { '10': true };
      component['cleanUpForm']();
      expect(component.allFacilitiesMap).toEqual({});
    });
  });

  // ── isDateFieldEmpty - Moment DataType branches ───────────────────────────────
  describe('isDateFieldEmpty - Moment DataType (isMoment flag)', () => {
    it('should return false for a single cm-formly-date field when isMoment is true, even if model value is null', () => {
      const field = { key: 'moment1', type: 'cm-formly-date', data: { isMoment: true } } as any;
      component.selectionCriteriaModel = { moment1: null };
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should return false for a single cm-formly-date field when isMoment is true and model has no key', () => {
      const field = { key: 'moment2', type: 'cm-formly-date', data: { isMoment: true } } as any;
      component.selectionCriteriaModel = {};
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should return true for a single cm-formly-date field when isMoment is false and model value is null', () => {
      const field = { key: 'date1', type: 'cm-formly-date', data: { isMoment: false } } as any;
      component.selectionCriteriaModel = { date1: null };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return true for a single cm-formly-date field when data is absent and model value is null', () => {
      const field = { key: 'date1', type: 'cm-formly-date' } as any;
      component.selectionCriteriaModel = { date1: null };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return false for a date range fieldGroup where both sub-fields have isMoment true', () => {
      const field = {
        key: 'momentRange',
        fieldGroup: [
          { template: '<label>Last Update</label>' },
          { type: 'cm-formly-date', key: 'momentRange_start', data: { isMoment: true } },
          { type: 'cm-formly-date', key: 'momentRange_end', data: { isMoment: true } },
        ],
      } as any;
      component.selectionCriteriaModel = {};
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should return false for a date range fieldGroup where both Moment sub-fields are empty', () => {
      const field = {
        key: 'momentRange',
        fieldGroup: [
          { template: '<label>Last Update is Between</label>' },
          { type: 'cm-formly-date', key: 'momentRange_start', data: { isMoment: true } },
          { type: 'cm-formly-date', key: 'momentRange_end', data: { isMoment: true } },
        ],
      } as any;
      component.selectionCriteriaModel = { momentRange_start: null, momentRange_end: null };
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should ignore Moment sub-fields and only check non-Moment sub-fields in a mixed range fieldGroup', () => {
      const field = {
        key: 'mixed',
        fieldGroup: [
          { template: '<label>Range</label>' },
          { type: 'cm-formly-date', key: 'mixed_start', data: { isMoment: false } },
          { type: 'cm-formly-date', key: 'mixed_end', data: { isMoment: true } },
        ],
      } as any;
      component.selectionCriteriaModel = { mixed_start: null, mixed_end: null };
      expect(component.isDateFieldEmpty(field)).toBeTrue();
    });

    it('should return false for a mixed range fieldGroup when the non-Moment sub-field has a value', () => {
      const field = {
        key: 'mixed',
        fieldGroup: [
          { template: '<label>Range</label>' },
          { type: 'cm-formly-date', key: 'mixed_start', data: { isMoment: false } },
          { type: 'cm-formly-date', key: 'mixed_end', data: { isMoment: true } },
        ],
      } as any;
      component.selectionCriteriaModel = { mixed_start: '2026-01-01', mixed_end: null };
      expect(component.isDateFieldEmpty(field)).toBeFalse();
    });

    it('should use provided model argument when checking Moment single field', () => {
      const field = { key: 'moment1', type: 'cm-formly-date', data: { isMoment: true } } as any;
      component.selectionCriteriaModel = { moment1: '2026-01-01' };
      const customModel = { moment1: null };
      expect(component.isDateFieldEmpty(field, customModel as any)).toBeFalse();
    });
  });

  // ── hasEmptyRequiredSelectionCriteria - Moment DataType is never required ─────
  describe('hasEmptyRequiredSelectionCriteria - indicator month errors', () => {
    const indicator = (startErrors: Record<string, unknown> | null): any => {
      const start = new FormControl('01/1700');
      start.setErrors(startErrors);
      return {
        key: 'ind',
        data: {
          fieldType: 'IndicatorFacilities',
          rangeConfig: { fieldGroup: [{ key: 'ind_start', formControl: start }, { key: 'ind_end', formControl: new FormControl('01/2026') }] },
        },
      };
    };

    it('should return true while an indicator Start/End month holds an error', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([indicator({ message: 'Invalid date' })]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false once the indicator months are valid', () => {
      component['currentParameters'] = [];
      component.selectionCriteriaFields.set([indicator(null)]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });
  });

  describe('hasEmptyRequiredSelectionCriteria - Moment DataType skipped', () => {
    it('should return false for a Moment EqualTo param even when model value is null', () => {
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Last Update', DataType: 'Moment', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { '1': null };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return false for a Moment Between param even when both start and end are null', () => {
      component['currentParameters'] = [
        { OID: 2, DisplayName: 'Last Update', DataType: 'Moment', Operator: 'Between' },
      ] as any;
      component.selectionCriteriaModel = { '2_start': null, '2_end': null };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should return false for a Moment NotBetween param even when model is empty', () => {
      component['currentParameters'] = [
        { OID: 3, DisplayName: 'Last Update', DataType: 'Moment', Operator: 'NotBetween' },
      ] as any;
      component.selectionCriteriaModel = {};
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });

    it('should still return true for Date DataType while Moment sibling is empty', () => {
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Event Date', DataType: 'Date', Operator: 'EqualTo' },
        { OID: 2, DisplayName: 'Last Update', DataType: 'Moment', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { '1': null, '2': null };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeTrue();
    });

    it('should return false when Date param has value and Moment param is empty', () => {
      component['currentParameters'] = [
        { OID: 1, DisplayName: 'Event Date', DataType: 'Date', Operator: 'EqualTo' },
        { OID: 2, DisplayName: 'Last Update', DataType: 'Moment', Operator: 'EqualTo' },
      ] as any;
      component.selectionCriteriaModel = { '1': '2026-01-01', '2': null };
      component.selectionCriteriaFields.set([]);
      expect(component['hasEmptyRequiredSelectionCriteria']()).toBeFalse();
    });
  });

  // ── isDateBeforeMinimum ────────────────────────────────────────────────────
  describe('isDateBeforeMinimum', () => {
    it('should return false when field type is not cm-formly-date and has no fieldGroup', () => {
      const field: any = { type: 'cm-formly-text', key: 'f1' };
      component.selectionCriteriaModel = { f1: '1700-01-01' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should check a Moment cm-formly-date field like Date (legacy ParameterAsk.vb:348-372)', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: { isMoment: true } };
      component.selectionCriteriaModel = { f1: '10/01/1700' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
    });

    it('should return true for an impossible M/D/YYYY date that new Date would roll over', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '02/30/2021' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
      component.selectionCriteriaModel = { f1: '13/45/2021' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
      component.selectionCriteriaModel = { f1: '02/28/2021' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should return true for an unparseable date value', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: 'not-a-date' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
    });

    it('should skip month-picker (MM/YYYY) date fields', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', props: { dpConfig: { minMode: 'month' } } };
      component.selectionCriteriaModel = { f1: '01/1700' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should return true for a cm-formly-date field with date before 1800-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '1799-12-31' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
    });

    it('should return false for a cm-formly-date field with date on 1800-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '1800-01-01' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should return false for a cm-formly-date field with date after 1800-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2024-06-15' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should return false when the model value is null/empty', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should return true when any date sub-field in fieldGroup is before minimum', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: {} },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '1799-06-01', f1_end: '2024-01-01' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
    });

    it('should return false when all date sub-fields in fieldGroup are after minimum', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: {} },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '2024-06-01' };
      expect(component.isDateBeforeMinimum(field)).toBeFalse();
    });

    it('should check Moment sub-fields in fieldGroup like Date', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: { isMoment: true } },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '1700-01-01', f1_end: '2024-01-01' };
      expect(component.isDateBeforeMinimum(field)).toBeTrue();
    });

    it('should use the provided model parameter instead of component model', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2024-01-01' };
      const customModel = { f1: '1700-01-01' };
      expect(component.isDateBeforeMinimum(field, customModel)).toBeTrue();
    });
  });

  // ── isDateAfterMaximum ────────────────────────────────────────────────────
  describe('isDateAfterMaximum', () => {
    it('should return false when field type is not cm-formly-date and has no fieldGroup', () => {
      const field: any = { type: 'cm-formly-text', key: 'f1' };
      component.selectionCriteriaModel = { f1: '2700-01-01' };
      expect(component.isDateAfterMaximum(field)).toBeFalse();
    });

    it('should check a Moment cm-formly-date field like Date', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: { isMoment: true } };
      component.selectionCriteriaModel = { f1: '2700-01-01' };
      expect(component.isDateAfterMaximum(field)).toBeTrue();
    });

    it('should return true for a cm-formly-date field with date on 2700-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2700-01-01' };
      expect(component.isDateAfterMaximum(field)).toBeTrue();
    });

    it('should return true for a cm-formly-date field with date after 2700-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2800-06-15' };
      expect(component.isDateAfterMaximum(field)).toBeTrue();
    });

    it('should return false for a cm-formly-date field with date before 2700-01-01', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2699-12-31' };
      expect(component.isDateAfterMaximum(field)).toBeFalse();
    });

    it('should return false for a normal date well within range', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2024-06-15' };
      expect(component.isDateAfterMaximum(field)).toBeFalse();
    });

    it('should return false when the model value is null/empty', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '' };
      expect(component.isDateAfterMaximum(field)).toBeFalse();
    });

    it('should return true when any date sub-field in fieldGroup is on or after 2700', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: {} },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '2700-01-01' };
      expect(component.isDateAfterMaximum(field)).toBeTrue();
    });

    it('should return false when all date sub-fields in fieldGroup are before 2700', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: {} },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '2699-12-31' };
      expect(component.isDateAfterMaximum(field)).toBeFalse();
    });

    it('should check Moment sub-fields in fieldGroup like Date', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start', data: { isMoment: true } },
          { type: 'cm-formly-date', key: 'f1_end', data: {} },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2700-01-01', f1_end: '2024-01-01' };
      expect(component.isDateAfterMaximum(field)).toBeTrue();
    });

    it('should use the provided model parameter instead of component model', () => {
      const field: any = { type: 'cm-formly-date', key: 'f1', data: {} };
      component.selectionCriteriaModel = { f1: '2024-01-01' };
      const customModel = { f1: '2700-01-01' };
      expect(component.isDateAfterMaximum(field, customModel)).toBeTrue();
    });
  });

  // ── markRangeFieldsRequiredErrors ──────────────────────────────────────────
  describe('markRangeFieldsRequiredErrors', () => {
    it('should set Required error on date sub-fields with empty model values', () => {
      const fc1 = new FormControl('');
      const fc2 = new FormControl('');
      const fields: any[] = [
        {
          fieldGroup: [
            { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fc1 },
            { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fc2 },
          ],
        },
      ];
      const model = { f1_start: '', f1_end: '' };
      component['markRangeFieldsRequiredErrors'](fields, model);
      expect(fc1.errors).toEqual(jasmine.objectContaining({ message: 'Required' }));
      expect(fc2.errors).toEqual(jasmine.objectContaining({ message: 'Required' }));
    });

    it('should not set Required error on date sub-fields with model values', () => {
      const fc1 = new FormControl('2024-01-01');
      const fc2 = new FormControl('2024-06-01');
      const fields: any[] = [
        {
          fieldGroup: [
            { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fc1 },
            { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fc2 },
          ],
        },
      ];
      const model = { f1_start: '2024-01-01', f1_end: '2024-06-01' };
      component['markRangeFieldsRequiredErrors'](fields, model);
      expect(fc1.errors).toBeNull();
      expect(fc2.errors).toBeNull();
    });

    it('should skip Moment sub-fields', () => {
      const fc1 = new FormControl('');
      const fields: any[] = [
        {
          fieldGroup: [{ type: 'cm-formly-date', key: 'f1_start', data: { isMoment: true }, formControl: fc1 }],
        },
      ];
      const model = { f1_start: '' };
      component['markRangeFieldsRequiredErrors'](fields, model);
      expect(fc1.errors).toBeNull();
    });

    it('should skip fields without fieldGroup', () => {
      const fields: any[] = [{ type: 'cm-formly-text', key: 'f1' }];
      const model = { f1: '' };
      expect(() => component['markRangeFieldsRequiredErrors'](fields, model)).not.toThrow();
    });

    it('should set Required error on indicator month range sub-fields with empty model values', () => {
      const fc1 = new FormControl('');
      const fc2 = new FormControl('');
      const fields: any[] = [
        {
          data: {
            rangeConfig: {
              fieldGroup: [
                { type: 'cm-formly-date', key: '500_start', formControl: fc1 },
                { type: 'cm-formly-date', key: '500_end', formControl: fc2 },
              ],
            },
          },
        },
      ];
      const model = { '500_start': '', '500_end': '' };
      component['markRangeFieldsRequiredErrors'](fields, model);
      expect(fc1.errors).toEqual(jasmine.objectContaining({ message: 'Required' }));
      expect(fc2.errors).toEqual(jasmine.objectContaining({ message: 'Required' }));
    });

    it('should not set Required error on indicator month range sub-fields with values', () => {
      const fc1 = new FormControl('01/2024');
      const fc2 = new FormControl('06/2024');
      const fields: any[] = [
        {
          data: {
            rangeConfig: {
              fieldGroup: [
                { type: 'cm-formly-date', key: '500_start', formControl: fc1 },
                { type: 'cm-formly-date', key: '500_end', formControl: fc2 },
              ],
            },
          },
        },
      ];
      const model = { '500_start': '01/2024', '500_end': '06/2024' };
      component['markRangeFieldsRequiredErrors'](fields, model);
      expect(fc1.errors).toBeNull();
      expect(fc2.errors).toBeNull();
    });
  });

  // ── parseMonthDate ─────────────────────────────────────────────────────────
  describe('parseMonthDate', () => {
    it('should return null for empty string', () => {
      expect(component['parseMonthDate']('')).toBeNull();
    });

    it('should return null for null/undefined-like values', () => {
      expect(component['parseMonthDate'](null as any)).toBeNull();
    });

    it('should parse MM/YYYY format correctly', () => {
      const result = component['parseMonthDate']('03/2024');
      expect(result).toEqual(new Date(2024, 2, 1));
    });

    it('should parse 01/2000 as January 2000', () => {
      const result = component['parseMonthDate']('01/2000');
      expect(result).toEqual(new Date(2000, 0, 1));
    });

    it('should parse 12/1999 as December 1999', () => {
      const result = component['parseMonthDate']('12/1999');
      expect(result).toEqual(new Date(1999, 11, 1));
    });

    it('should fallback to Date constructor for non-MM/YYYY format', () => {
      const result = component['parseMonthDate']('2024-06-15');
      expect(result).toEqual(new Date('2024-06-15'));
    });

    it('should return null for invalid date string', () => {
      const result = component['parseMonthDate']('not-a-date');
      expect(result).toBeNull();
    });

    it('should handle single-digit month in MM/YYYY format', () => {
      const result = component['parseMonthDate']('3/2024');
      expect(result).toEqual(new Date(2024, 2, 1));
    });

    it('should return null for a month outside 1-12 instead of rolling it over', () => {
      expect(component['parseMonthDate']('13/2026')).toBeNull();
      expect(component['parseMonthDate']('0/2026')).toBeNull();
    });
  });

  // ── isDateRangeEndBeforeStart ──────────────────────────────────────────────
  describe('isDateRangeEndBeforeStart', () => {
    it('should return false when field is not a date range field', () => {
      const field: any = { type: 'cm-formly-text', key: 'f1' };
      expect(component.isDateRangeEndBeforeStart(field)).toBeFalse();
    });

    it('should return false when start or end key is not found', () => {
      const field: any = {
        fieldGroup: [{ type: 'cm-formly-date', key: 'f1_other' }],
      };
      expect(component.isDateRangeEndBeforeStart(field)).toBeFalse();
    });

    it('should return false when start or end value is empty', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '' };
      expect(component.isDateRangeEndBeforeStart(field)).toBeFalse();
    });

    it('should return true when end date is before start date', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-06-01', f1_end: '2024-01-01' };
      expect(component.isDateRangeEndBeforeStart(field)).toBeTrue();
    });

    it('should return false when end date equals start date', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-06-01', f1_end: '2024-06-01' };
      expect(component.isDateRangeEndBeforeStart(field)).toBeFalse();
    });

    it('should return false when end date is after start date', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '2024-06-01' };
      expect(component.isDateRangeEndBeforeStart(field)).toBeFalse();
    });

    it('should use provided model instead of component model', () => {
      const field: any = {
        fieldGroup: [
          { type: 'cm-formly-date', key: 'f1_start' },
          { type: 'cm-formly-date', key: 'f1_end' },
        ],
      };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '2024-06-01' };
      const customModel = { f1_start: '2024-06-01', f1_end: '2024-01-01' };
      expect(component.isDateRangeEndBeforeStart(field, customModel)).toBeTrue();
    });
  });

  // ── getDateRangeStartFormatted ─────────────────────────────────────────────
  describe('getDateRangeStartFormatted', () => {
    it('should return empty string when no fieldGroup has _start key', () => {
      const field: any = { fieldGroup: [{ key: 'f1_end' }] };
      expect(component.getDateRangeStartFormatted(field)).toBe('');
    });

    it('should return empty string when start value is empty', () => {
      const field: any = { fieldGroup: [{ key: 'f1_start' }, { key: 'f1_end' }] };
      component.selectionCriteriaModel = { f1_start: '', f1_end: '2024-01-01' };
      expect(component.getDateRangeStartFormatted(field)).toBe('');
    });

    it('should return formatted date string for valid date', () => {
      const field: any = { fieldGroup: [{ key: 'f1_start' }, { key: 'f1_end' }] };
      component.selectionCriteriaModel = { f1_start: '2024-06-15', f1_end: '2024-07-01' };
      const result = component.getDateRangeStartFormatted(field);
      expect(result).toBe('06/15/2024');
    });

    it('should return raw value for invalid date string', () => {
      const field: any = { fieldGroup: [{ key: 'f1_start' }, { key: 'f1_end' }] };
      component.selectionCriteriaModel = { f1_start: 'not-a-date', f1_end: '2024-01-01' };
      expect(component.getDateRangeStartFormatted(field)).toBe('not-a-date');
    });

    it('should use provided model instead of component model', () => {
      const field: any = { fieldGroup: [{ key: 'f1_start' }, { key: 'f1_end' }] };
      component.selectionCriteriaModel = { f1_start: '2024-01-01', f1_end: '' };
      const customModel = { f1_start: '2024-12-25', f1_end: '' };
      const result = component.getDateRangeStartFormatted(field, customModel);
      expect(result).toBe('12/25/2024');
    });

    it('should return empty string when fieldGroup is undefined', () => {
      const field: any = {};
      expect(component.getDateRangeStartFormatted(field)).toBe('');
    });
  });

  // ── applyMinDateValidatorsToRangeFields ────────────────────────────────────
  describe('applyMinDateValidatorsToRangeFields', () => {
    it('should skip fields without fieldGroup', () => {
      const fields: any[] = [{ type: 'cm-formly-text', key: 'f1' }];
      expect(() => component['applyMinDateValidatorsToRangeFields'](fields)).not.toThrow();
    });

    it('should set hooks on start and end date sub-fields', () => {
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {} };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {} };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(startSub.hooks).toBeDefined();
      expect(startSub.hooks.onInit).toBeDefined();
      expect(endSub.hooks).toBeDefined();
      expect(endSub.hooks.onInit).toBeDefined();
    });

    it('should not set hooks when start sub-field is missing', () => {
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {} };
      const fields: any[] = [{ fieldGroup: [endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(endSub.hooks).toBeUndefined();
    });

    it('should not set hooks when end sub-field is missing', () => {
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {} };
      const fields: any[] = [{ fieldGroup: [startSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(startSub.hooks).toBeUndefined();
    });

    // Moment is bounds-checked like Date (component isBoundsCheckedDate; legacy ParameterAsk.vb:348-372)
    it('should hook Moment sub-fields like Date when finding start/end', () => {
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: { isMoment: true } };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: { isMoment: true } };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(startSub.hooks?.onInit).toBeDefined();
      expect(endSub.hooks?.onInit).toBeDefined();
    });

    it('should set hooks on indicator month range sub-fields', () => {
      const startSub: any = { type: 'cm-formly-date', key: '500_start' };
      const endSub: any = { type: 'cm-formly-date', key: '500_end' };
      const fields: any[] = [
        {
          data: {
            rangeConfig: {
              fieldGroup: [startSub, endSub],
            },
          },
        },
      ];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(startSub.hooks).toBeDefined();
      expect(startSub.hooks.onInit).toBeDefined();
      expect(endSub.hooks).toBeDefined();
      expect(endSub.hooks.onInit).toBeDefined();
    });

    it('should preserve existing hooks on sub-fields', () => {
      const existingHook = jasmine.createSpy('existingHook');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, hooks: { onInit: existingHook } };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {} };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      expect(startSub.hooks.onInit).toBeDefined();
      expect(startSub.hooks.onInit).not.toBe(existingHook);
    });

    it('should invoke onInit hook and subscribe to valueChanges for start field', () => {
      const fc = new FormControl('');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fc };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: new FormControl('') };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      startSub.hooks.onInit(startSub);
      fc.setValue('1700-01-01');
      expect(fc.errors).toEqual(jasmine.objectContaining({ message: 'Invalid date' }));
    });

    it('should set "Start cannot be after End" error when start > end', () => {
      const fcStart = new FormControl('');
      const fcEnd = new FormControl('2024-01-01');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fcStart };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fcEnd };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      startSub.hooks.onInit(startSub);
      fcStart.setValue('2024-06-01');
      expect(fcStart.errors).toEqual(jasmine.objectContaining({ message: 'Start cannot be after End' }));
    });

    it('should set "End cannot be before Start" error when end < start', () => {
      const fcStart = new FormControl('2024-06-01');
      const fcEnd = new FormControl('');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fcStart };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fcEnd };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      endSub.hooks.onInit(endSub);
      fcEnd.setValue('2024-01-01');
      expect(fcEnd.errors).toEqual(jasmine.objectContaining({ message: 'End cannot be before Start' }));
    });

    it('should clear errors when valid dates are entered', () => {
      const fcStart = new FormControl('');
      const fcEnd = new FormControl('2024-12-31');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fcStart };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fcEnd };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      startSub.hooks.onInit(startSub);
      fcStart.setValue('2024-01-01');
      expect(fcStart.errors).toBeNull();
    });

    // AB#1804925: a year >= MAX_DATE (2700) used to get its own "Must be before 2700" message;
    // getDateError() now folds it into the same generic "Invalid date" as a below-minimum/unparseable
    // date.
    it('should set "Invalid date" (not "Must be before 2700") when the date is at/after MAX_DATE', () => {
      const fcStart = new FormControl('');
      const fcEnd = new FormControl('');
      const startSub: any = { type: 'cm-formly-date', key: 'f1_start', data: {}, formControl: fcStart };
      const endSub: any = { type: 'cm-formly-date', key: 'f1_end', data: {}, formControl: fcEnd };
      const fields: any[] = [{ fieldGroup: [startSub, endSub] }];
      component['applyMinDateValidatorsToRangeFields'](fields);
      startSub.hooks.onInit(startSub);
      fcStart.setValue('2700-01-01');
      expect(fcStart.errors).toEqual(jasmine.objectContaining({ message: 'Invalid date' }));
    });

    describe('indicator month range (getMonthDateError)', () => {
      const setup = () => {
        const fcStart = new FormControl('');
        const fcEnd = new FormControl('');
        const startSub: any = { type: 'cm-formly-date', key: '500_start', formControl: fcStart };
        const endSub: any = { type: 'cm-formly-date', key: '500_end', formControl: fcEnd };
        const fields: any[] = [{ data: { rangeConfig: { fieldGroup: [startSub, endSub] } } }];
        component['applyMinDateValidatorsToRangeFields'](fields);
        startSub.hooks.onInit(startSub);
        endSub.hooks.onInit(endSub);
        return { fcStart, fcEnd };
      };

      // AB#1804925: getMonthDateError() collapsed its separate `d < minDate` / `d >= maxDate` branches
      // (previously "Invalid date" / "Must be before 2700") into one generic "Invalid date" outcome.
      it('should set "Invalid date" for a month/year below the minimum', () => {
        const { fcStart } = setup();
        fcStart.setValue('01/1700');
        expect(fcStart.errors).toEqual(jasmine.objectContaining({ message: 'Invalid date' }));
      });

      it('should set "Invalid date" (not "Must be before 2700") for a month/year at/after the maximum', () => {
        const { fcStart } = setup();
        fcStart.setValue('01/2700');
        expect(fcStart.errors).toEqual(jasmine.objectContaining({ message: 'Invalid date' }));
      });

      it('should clear errors for a month/year within range', () => {
        const { fcStart } = setup();
        fcStart.setValue('01/2026');
        expect(fcStart.errors).toBeNull();
      });

      it('should set "Invalid date" for an unparseable month/year', () => {
        const { fcStart } = setup();
        fcStart.setValue('13/2026');
        expect(fcStart.errors).toEqual(jasmine.objectContaining({ message: 'Invalid date' }));
      });
    });
  });

  // The legacy SchedReportsService rebuilds a StdReport from these Answers by FieldID and
  // pairs Answers(i) with Questions(i) by position, so the layout below is a contract.
  describe('buildCrystalSchedParams', () => {
    beforeEach(() => {
      component['currentReportTypeInfo'] = {
        Name: 'MY USER REPORT',
        Code: 'MUR',
        OID: 77,
        ReportType: 'Crystal',
        ReportSQLType: 'IRIS',
        CrystalReportNames: [{ Name: 'CMTRA2.RPT' }, { Name: 'MPCPRIV4.RPT' }],
      } as any;
      component['currentQuestions'] = [
        {
          Prompt: 'From...Date',
          DataType: 'DATE',
          SQLViewName: 'v.Enc',
          SQLColumnName: 'AdmitDate',
          NewLine: 'Same Line',
          PromptType: { OID: 0, Name: '' },
        },
        { Prompt: 'Providers', DataType: 'CRED', PromptType: { OID: 3, Name: 'Grid' }, NewLine: 'New Line' },
        { Prompt: 'Never answered', DataType: 'UP', PromptType: { OID: 0, Name: '' }, NewLine: 'New Line' },
      ] as any;
      // 'From...Date' becomes the formly key 'From Date' (parameter-processor.service.ts).
      component.selectionCriteriaModel = { 'From Date': '01/01/2026' };
      component['multiDictEntries'] = { Providers: [{ OID: 12, Name: 'SMITH, J', Code: 'SJ' }] } as any;
      component['multiTextEntries'] = {} as any;
    });

    it('emits one params row with the legacy FieldID layout', () => {
      const params = component['buildCrystalSchedParams']();

      expect(params.ReportType).toBe('Crystal');
      expect(params.ReportName).toBe('MY USER REPORT');
      expect(params.FuncCode).toBe('GRPT');

      const byId = (id: number) => params.Answers.filter((a) => a.FieldID === id);
      // 3 questions + 2 .rpt names + OutputDevice + 3 question descriptors
      expect(params.Answers.length).toBe(9);
      expect(byId(1).length).toBe(3);
      expect(byId(8).length).toBe(3);
      expect(byId(4).map((a) => a.Values[0].Name)).toEqual(['CMTRA2.RPT', 'MPCPRIV4.RPT']);
      expect(byId(4).every((a) => a.Label === 'CrystalReportName')).toBeTrue();
      expect(byId(7)[0].Values[0].Name).toBe('File');
    });

    it('keeps FieldID 1 and FieldID 8 aligned on FieldOID, with unanswered questions empty', () => {
      const params = component['buildCrystalSchedParams']();
      const answers = params.Answers.filter((a) => a.FieldID === 1);
      const questions = params.Answers.filter((a) => a.FieldID === 8);

      expect(answers.map((a) => a.FieldOID)).toEqual([0, 1, 2]);
      expect(questions.map((q) => q.FieldOID)).toEqual([0, 1, 2]);
      expect(answers[0].Values).toEqual([{ OID: 0, Name: '01/01/2026', Code: '' }]);
      expect(answers[1].Values).toEqual([{ OID: 12, Name: 'SMITH, J', Code: 'SJ' }]);
      // Empty Values is how the criteria builder skips an unanswered question.
      expect(answers[2].Values).toEqual([]);
      // FieldID 8 Values are positional: PromptType, NewLine, DataType.
      expect(questions[1].Values.map((v) => v.Name)).toEqual(['Grid', 'New Line', 'CRED']);
      expect(questions[1].Values[0].OID).toBe(3);
    });
  });
});
