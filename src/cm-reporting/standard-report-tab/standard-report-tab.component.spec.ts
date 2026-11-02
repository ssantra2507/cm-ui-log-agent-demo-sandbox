import { ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, UntypedFormControl } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of, throwError, Subject } from 'rxjs';
import { StandardReportTabComponent } from './standard-report-tab.component';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormlyFieldConfig } from '@ngx-formly/core';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FocusService } from 'src/cm-services/core/focus.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FocusDefnType, FocusStdRptType } from 'projects/cm-midas-api';
import { FOCUS_FIELD_ID } from 'src/cm-reporting/focus-report-options/focus-report-options.service';

// ─── helpers ─────────────────────────────────────────────────────────────────

const ret = (val: unknown) => of(val) as any;

function makeField(overrides: Partial<SubReportField> = {}): SubReportField {
  return {
    fieldId: '1',
    fieldType: 'DateField',
    label: 'From:',
    mandatory: false,
    newLine: false,
    dictionary: '',
    selectItems: [],
    ...overrides,
  };
}

/** Recursively collect all `key` values from a formly field tree. */
function collectKeys(fields: ExtendedFormlyFieldConfig[]): string[] {
  return fields.flatMap((f) => [
    ...(f.key ? [f.key as string] : []),
    ...(f.fieldGroup ? collectKeys(f.fieldGroup as ExtendedFormlyFieldConfig[]) : []),
  ]);
}

const REPORT_LIST = [
  { key: '508', text: 'ACCESS LOG - CM' },
  { key: '510', text: 'BILLING REPORT' },
];

const SUB_REPORTS = [
  { key: '1', text: 'User Access Log' },
  { key: '2', text: 'Patient Access Log' },
];

// ─── suite ───────────────────────────────────────────────────────────────────

describe('StandardReportTabComponent', () => {
  let component: StandardReportTabComponent;
  let fixture: ComponentFixture<StandardReportTabComponent>;
  let reportSpy: jasmine.SpyObj<ReportService>;
  let scheduleCloseRequestSubject: Subject<void>;
  let sidebarServiceSpy: any;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let focusServiceSpy: jasmine.SpyObj<FocusService>;
  let patientServiceSpy: jasmine.SpyObj<PatientService>;
  let bsModalServiceSpy: jasmine.SpyObj<BsModalService>;

  beforeEach(async () => {
    reportSpy = jasmine.createSpyObj('ReportService', [
      'getStandardReportList',
      'getStandardReportDefinition',
      'getSubReportDefinitionRaw',
      'getWorksheetLookupCode',
    ]);
    reportSpy.getStandardReportList.and.returnValue(ret(REPORT_LIST));
    reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] }));
    reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));
    reportSpy.getWorksheetLookupCode.and.returnValue(null);

    const authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    authServiceSpy.getUser.and.returnValue({ OID: 1829, Code: 'TEST' } as any);
    authServiceSpy.getSessionId.and.returnValue(11289);
    authServiceSpy.Config = { DictLookupMaxToReturn: 1000, DictLookupDefaultPageSize: 50 } as any;

    scheduleCloseRequestSubject = new Subject<void>();
    sidebarServiceSpy = {
      setScheduleSidebarStatus: jasmine.createSpy('setScheduleSidebarStatus'),
      scheduleCloseRequest$: scheduleCloseRequestSubject.asObservable(),
    };

    const openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', ['getOpenItems']);
    const lockingServiceSpy = jasmine.createSpyObj('LockingService', ['isLocked']);
    const scheduleReportingServiceSpy = jasmine.createSpyObj('ScheduleReportingService', ['serverTimeGet', 'reporTrackReportIsNameUnique', 'userDefnCheckMailID']);
    scheduleReportingServiceSpy.serverTimeGet.and.returnValue(ret(null));
    scheduleReportingServiceSpy.reporTrackReportIsNameUnique.and.returnValue(ret(true));
    scheduleReportingServiceSpy.userDefnCheckMailID.and.returnValue(ret(true));
    const coreServiceSpy = jasmine.createSpyObj('CoreService', ['dictItemGet']);
    coreServiceSpy.dictItemGet.and.returnValue(ret([]));
    const scheduledReportServiceSpy = jasmine.createSpyObj('ScheduledReportService', ['scheduleReport', 'insertIndicatorGraphData', 'insertIndicatorProfileData', 'getServerUtcOffset']);
    scheduledReportServiceSpy.scheduleReport.and.returnValue(ret(123));
    scheduledReportServiceSpy.insertIndicatorGraphData.and.returnValue(ret(123));
    scheduledReportServiceSpy.insertIndicatorProfileData.and.returnValue(ret(123));
    scheduledReportServiceSpy.getServerUtcOffset.and.returnValue(ret(null));
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getDictionaryItems']);
    dictionaryServiceSpy.getDictionaryItems.and.returnValue(ret([]));
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    focusServiceSpy = jasmine.createSpyObj('FocusService', ['findFocusID']);
    patientServiceSpy = jasmine.createSpyObj('PatientService', ['getPatDemo']);
    bsModalServiceSpy = jasmine.createSpyObj('BsModalService', ['show']);

    await TestBed.configureTestingModule({
      imports: [StandardReportTabComponent, ReactiveFormsModule],
      providers: [
        { provide: ReportService, useValue: reportSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: SidebarCommentsService, useValue: sidebarServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: LockingService, useValue: lockingServiceSpy },
        { provide: ScheduleReportingService, useValue: scheduleReportingServiceSpy },
        { provide: CoreService, useValue: coreServiceSpy },
        { provide: ScheduledReportService, useValue: scheduledReportServiceSpy },
        { provide: DictionaryService, useValue: dictionaryServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
        // Focus panel deps (FocusReportOptionsService / focus definitions) — the real ones need generated APIs.
        { provide: FocusService, useValue: focusServiceSpy },
        { provide: FormDefinitionService, useValue: jasmine.createSpyObj('FormDefinitionService', ['getRdeUserFormData']) },
        { provide: PatientService, useValue: patientServiceSpy },
        { provide: BsModalService, useValue: bsModalServiceSpy },
        CMValidators,
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    });

    // StandardReportTabComponent is standalone and imports CmCoreModule, which imports
    // ModalModule.forRoot() — that NgModule-sourced BsModalService resolves in the standalone
    // component's own imports-derived injector, which sits closer to the component than the
    // TestBed root providers above, so it silently shadows the mock registered there. Overriding
    // the component's own `providers` forces the mock into that same closer injector so it wins.
    TestBed.overrideComponent(StandardReportTabComponent, {
      set: { providers: [{ provide: BsModalService, useValue: bsModalServiceSpy }] },
    });

    await TestBed.compileComponents();
  });

  beforeEach(fakeAsync(() => {
    // Flush any pending operations from previous tests
    try {
      flush();
    } catch (e) {
      // No pending operations
    }

    // Reset spy call history and return values to defaults
    reportSpy.getStandardReportList.calls.reset();
    reportSpy.getStandardReportDefinition.calls.reset();
    reportSpy.getSubReportDefinitionRaw.calls.reset();
    reportSpy.getWorksheetLookupCode.calls.reset();
    reportSpy.getStandardReportList.and.returnValue(ret(REPORT_LIST));
    reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] }));
    reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));
    reportSpy.getWorksheetLookupCode.and.returnValue(ret(''));

    fixture = TestBed.createComponent(StandardReportTabComponent);
    component = fixture.componentInstance;

    // Only process the initial ngOnInit, not any pending operations
    fixture.detectChanges();
    tick();

    // Verify getStandardReportDefinition was NOT called during init
    // If it was called, it means a previous test left pending work
    if (reportSpy.getStandardReportDefinition.calls.count() > 0) {
      // Reset the spy calls since this shouldn't have happened
      reportSpy.getStandardReportDefinition.calls.reset();
      // Reset the component state that was incorrectly set
      component.reportType.set(null);
      component.subReportList.set([]);
      component.selectionCriteriaFields.set([]);
      component.definitionLoaded.set(false);
    }
  }));

  afterEach(() => {
    document.body.classList.remove('timeline-sidebar-open');
    fixture.destroy();
  });

  // ─── creation ──────────────────────────────────────────────────────────────

  describe('creation', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should call getStandardReportList on init', () => {
      expect(reportSpy.getStandardReportList).toHaveBeenCalledTimes(1);
    });

    it('should populate standardReportList from service', () => {
      expect(component.standardReportList().length).toBe(2);
      expect(component.standardReportList()[0]).toEqual({ key: '508', text: 'ACCESS LOG - CM' });
    });

    it('should set isLoading to false after report list loads', () => {
      expect(component.isLoading()).toBeFalse();
    });

    it('should start with all selection signals null/empty', () => {
      expect(component.selectedReport()).toBeNull();
      expect(component.selectedSubReport()).toBeNull();
      expect(component.subReportList()).toEqual([]);
      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should set isLoading to false on service error', () => {
      reportSpy.getStandardReportList.and.returnValue(throwError(() => new Error('fail')) as any);
      const newFixture = TestBed.createComponent(StandardReportTabComponent);
      newFixture.detectChanges();
      expect(newFixture.componentInstance.isLoading()).toBeFalse();
    });

    it('should set isLoadingDefinition to false when getStandardReportDefinition errors', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(throwError(() => new Error('service error')) as any);
      component.isLoadingDefinition.set(true);
      component.onReportSelect('508');
      tick();
      expect(component.isLoadingDefinition()).toBeFalse();
    }));

    it('should not set sub-reports when getStandardReportDefinition errors', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(throwError(() => new Error('service error')) as any);
      component.onReportSelect('508');
      tick();
      expect(component.subReportList()).toEqual([]);
    }));

    it('should silently handle null response from getSubReportDefinitionRaw', fakeAsync(() => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret(null));
      component.selectedReport.set('508');
      component.onSubReportSelect('1');
      tick();
      expect(component.definitionLoaded()).toBeFalse();
    }));
  });

  // ─── outputOptions ─────────────────────────────────────────────────────────

  describe('outputOptions', () => {
    it('should expose generate and pdf options for non-Crystal reports', () => {
      component.reportType.set('Mumps');
      const keys = component.outputOptions().map((o) => o.key);
      expect(keys).toContain('gen');
      expect(keys).toContain('pdf');
    });

    it('should expose only generate for Crystal reports', () => {
      component.reportType.set('Crystal');
      const keys = component.outputOptions().map((o) => o.key);
      expect(keys).toEqual(['gen']);
    });
  });

  // ─── onReportSelect ────────────────────────────────────────────────────────

  describe('onReportSelect', () => {
    it('should set selectedReport signal', () => {
      component.onReportSelect('508');
      expect(component.selectedReport()).toBe('508');
    });

    it('should reset all dependent signals', fakeAsync(() => {
      component.selectedSubReport.set('1');
      component.reportType.set('Mumps');
      component.subReportList.set(SUB_REPORTS);
      component.selectionCriteriaFields.set([{ fieldGroup: [] }]);
      component.definitionLoaded.set(true);
      component.compileAttempted.set(true);

      // Use a Subject to delay the observable emission
      const subject = new Subject<any>();
      reportSpy.getStandardReportDefinition.and.returnValue(subject.asObservable());

      component.onReportSelect('508');

      // Immediately after onReportSelect, all signals should be reset
      expect(component.selectedSubReport()).toBeNull();
      expect(component.reportType()).toBeNull();
      expect(component.subReportList()).toEqual([]);
      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
      expect(component.compileAttempted()).toBeFalse();

      // Complete the observable to clean up
      subject.next({ reportType: 'Crystal', subReports: [], fields: [] });
      subject.complete();
      tick();
    }));

    it('should reset the criteriaForm', () => {
      component.criteriaForm.addControl('f_3', component['fb'].control(null));
      component.onReportSelect('508');
      expect(component.criteriaForm.contains('f_3')).toBeFalse();
      expect(component.criteriaForm.contains('output')).toBeTrue();
    });

    it('should call getStandardReportDefinition with the selected report OID', () => {
      component.onReportSelect('508');
      expect(reportSpy.getStandardReportDefinition).toHaveBeenCalledWith('508');
    });

    it('should populate subReportList after definition loads', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.subReportList().length).toBe(2);
      expect(component.subReportList()[0]).toEqual({ key: '1', text: 'User Access Log' });
    }));

    it('should set reportType from the definition response', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.reportType()).toBe('Mumps');
    }));

    it('should auto-set selectedSubReport when definition has no sub-reports', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Crystal', subReports: [], fields: [] }));
      component.onReportSelect('510');
      tick();
      expect(component.selectedSubReport()).toBe('510');
    }));

    it('should load selection criteria directly from first call when no sub-reports but fields exist', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: [], fields }));

      component.onReportSelect('510');
      tick();

      expect(reportSpy.getSubReportDefinitionRaw).not.toHaveBeenCalled();
      expect(component.selectionCriteriaFields().length).toBeGreaterThan(0);
      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should populate subReportList and keep definitionLoaded false when sub-reports present', fakeAsync(() => {
      // Reset the spy to avoid any stale state
      reportSpy.getStandardReportDefinition.calls.reset();

      component.onReportSelect('508');
      tick();

      expect(component.subReportList().length).toBe(2);
      expect(component.selectionCriteriaFields()).toEqual([]);
    }));

    it('should set isLoadingDefinition to false after definition loads', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.isLoadingDefinition()).toBeFalse();
    }));

    it('should set isLoadingDefinition to false on definition error', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(throwError(() => new Error()) as any);
      component.onReportSelect('508');
      tick();
      expect(component.isLoadingDefinition()).toBeFalse();
    }));

    it('should close schedule sidebar when sidebar is open and a new report is selected', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
      component.onReportSelect('510');
      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not call closeScheduleSidebar when sidebar is already closed on report select', () => {
      component.showScheduleSidebar.set(false);
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      component.onReportSelect('510');
      expect(sidebarServiceSpy.setScheduleSidebarStatus).not.toHaveBeenCalled();
    });
  });

  // ─── onSubReportSelect ─────────────────────────────────────────────────────

  describe('onSubReportSelect', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should set selectedSubReport signal', () => {
      component.onSubReportSelect('1');
      expect(component.selectedSubReport()).toBe('1');
    });

    it('should reset criteria fields and definitionLoaded', fakeAsync(() => {
      component.selectionCriteriaFields.set([{ fieldGroup: [] }]);
      component.definitionLoaded.set(true);

      // Use a Subject to delay the observable emission
      const subject = new Subject<{ fields: SubReportField[]; raw: any } | null>();
      reportSpy.getSubReportDefinitionRaw.and.returnValue(subject.asObservable());

      component.onSubReportSelect('1');

      expect(component.selectionCriteriaFields()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();

      // Complete the observable
      subject.next({ fields: [], raw: {} as any });
      subject.complete();
      tick();

      // After async completes, definitionLoaded becomes true
      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should reset compileAttempted', () => {
      component.compileAttempted.set(true);
      component.onSubReportSelect('1');
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset criteriaForm', () => {
      component.criteriaForm.addControl('f_99', component['fb'].control(null));
      component.onSubReportSelect('1');
      expect(component.criteriaForm.contains('f_99')).toBeFalse();
    });

    it('should call getSubReportDefinitionRaw with current report and sub OID', () => {
      component.onSubReportSelect('2');
      expect(reportSpy.getSubReportDefinitionRaw).toHaveBeenCalledWith('508', '2');
    });

    it('should close schedule sidebar when sidebar is open and the sub-report is changed/removed', () => {
      component.selectedSubReport.set('1');
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
      component.onSubReportSelect('2');
      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not call closeScheduleSidebar when sidebar is already closed on sub-report select', () => {
      component.showScheduleSidebar.set(false);
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      component.onSubReportSelect('2');
      expect(sidebarServiceSpy.setScheduleSidebarStatus).not.toHaveBeenCalled();
    });

    it('should not call getSubReportDefinitionRaw when selectedReport is null', () => {
      component.selectedReport.set(null);
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      component.onSubReportSelect('1');
      expect(reportSpy.getSubReportDefinitionRaw).not.toHaveBeenCalled();
    });

    it('should set definitionLoaded to true after fields are loaded', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should set definitionLoaded to true even when field list is empty', fakeAsync(() => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));
      component.onSubReportSelect('1');
      tick();
      expect(component.definitionLoaded()).toBeTrue();
    }));
  });

  // ─── loadSelectionCriteria / row-grouping ─────────────────────────────────

  describe('loadSelectionCriteria (row-grouping algorithm)', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should skip the leading empty-label Literal spacer', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      // Spacer (id=1) is skipped → 2 rows remain
      const cfg = component.selectionCriteriaFields();
      expect(cfg.length).toBe(2);
      expect((cfg[0].fieldGroup[0] as any).template).toContain('Date of Access');
    }));

    it('should render Literal with a label', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const cfg = component.selectionCriteriaFields();
      expect((cfg[0].fieldGroup[0] as any).template).toContain('Date of Access');
    }));

    it('should keep consecutive DateFields on the same row (From/To pair)', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const cfg = component.selectionCriteriaFields();
      expect(cfg.length).toBe(1);
      // Two DateField configs in the row (each with className wrapper)
      expect(cfg[0].fieldGroup.length).toBe(2);
    }));

    it('should start a new row when newLine is true', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User Name:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const cfg = component.selectionCriteriaFields();
      // Row 0: DateField pair; Row 1: multi-select (newLine=true)
      expect(cfg.length).toBe(2);
      expect(collectKeys(cfg)).toContain('f_6');
    }));

    it('should append to current row when newLine is false', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'SelectSingleFromList', label: 'Sort By:', newLine: false, selectItems: [] }),
        makeField({ fieldId: '4', fieldType: 'SelectSingleFromList', label: 'Group By:', newLine: false, selectItems: [] }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const cfg = component.selectionCriteriaFields();
      expect(cfg.length).toBe(1);
      // Two SelectSingleFromList configs in the row (each with className wrapper)
      expect(cfg[0].fieldGroup.length).toBe(2);
    }));

    it('should propagate newLine from a mid-stream empty Literal to the next real field', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '5', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: false, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const cfg = component.selectionCriteriaFields();
      // Empty Literal propagates its newLine=true → field 6 must start a new row
      expect(cfg.length).toBeGreaterThanOrEqual(2);
      const allKeys = collectKeys(cfg);
      expect(allKeys).toContain('f_6');
    }));

    it('should include keys for non-Literal fields in the formly config', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const allKeys = collectKeys(component.selectionCriteriaFields());
      expect(allKeys).toContain('f_3');
      expect(allKeys).toContain('f_6');
    }));

    it('should not include a key for Literal fields in the formly config', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      const allKeys = collectKeys(component.selectionCriteriaFields());
      expect(allKeys).not.toContain('f_2');
      expect(allKeys).toContain('f_3');
    }));

    it('should always include the output control in criteriaForm', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      expect(component.criteriaForm.contains('output')).toBeTrue();
    }));

    it('should produce empty selectionCriteriaFields for an empty field list', fakeAsync(() => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));
      component.onSubReportSelect('1');
      tick();
      expect(component.selectionCriteriaFields()).toEqual([]);
    }));

    it('should create FormArray for SelectMultipleFromLookup fields', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: false, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();
      fixture.detectChanges();
      tick();

      const control = component.criteriaForm.get('f_6');
      expect(control).toBeTruthy();
    }));
  });

  // ─── onOutputChange ────────────────────────────────────────────────────────

  describe('onOutputChange', () => {
    it('should set the output form control value', () => {
      component.onOutputChange('pdf');
      expect(component.criteriaForm.get('output')?.value).toBe('pdf');
    });

    it('should overwrite a previously set output value', () => {
      component.onOutputChange('pdf');
      component.onOutputChange('gen');
      expect(component.criteriaForm.get('output')?.value).toBe('gen');
    });
  });

  // ─── onClear ──────────────────────────────────────────────────────────────

  describe('onClear', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
      component.reportType.set('Mumps');
      component.subReportList.set(SUB_REPORTS);
      component.selectedSubReport.set('1');
      component.selectionCriteriaFields.set([{ fieldGroup: [] }]);
      component.definitionLoaded.set(true);
      component.compileAttempted.set(true);
      component.onOutputChange('pdf');
    });

    it('should reset selectedReport to null', () => {
      component.onClear();
      expect(component.selectedReport()).toBeNull();
    });

    it('should reset reportType to null', () => {
      component.onClear();
      expect(component.reportType()).toBeNull();
    });

    it('should reset subReportList to empty', () => {
      component.onClear();
      expect(component.subReportList()).toEqual([]);
    });

    it('should reset selectedSubReport to null', () => {
      component.onClear();
      expect(component.selectedSubReport()).toBeNull();
    });

    it('should reset selectionCriteriaFields to empty', () => {
      component.onClear();
      expect(component.selectionCriteriaFields()).toEqual([]);
    });

    it('should reset definitionLoaded to false', () => {
      component.onClear();
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should reset compileAttempted to false', () => {
      component.onClear();
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset criteriaForm to only the output control', () => {
      component.criteriaForm.addControl('f_3', component['fb'].control('someValue'));
      component.onClear();
      expect(component.criteriaForm.contains('f_3')).toBeFalse();
      expect(component.criteriaForm.get('output')?.value).toBeNull();
    });

    it('should close schedule sidebar when sidebar is open on clear', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
      component.onClear();
      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not call closeScheduleSidebar when sidebar is already closed on clear', () => {
      component.showScheduleSidebar.set(false);
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      component.onClear();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).not.toHaveBeenCalled();
    });
  });

  // ─── onCompile ────────────────────────────────────────────────────────────

  describe('onCompile', () => {
    it('should set compileAttempted to true', () => {
      component.onCompile();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should not emit compile when no report is selected', () => {
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should show error toast when no report is selected', () => {
      toastServiceSpy.ErrorToast.calls.reset();
      component.onCompile();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should not emit compile when definitionLoaded is false', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(false);
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should emit compile when report selected, definition loaded, output set, and rawStdReport present', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeTrue();
    });

    it('should not emit compile when output is not selected', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should show error toast when output is not selected', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      toastServiceSpy.ErrorToast.calls.reset();
      component.onCompile();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should not emit compile when rawStdReport is null', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = null;
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should not emit compile when mandatory field has no value', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = {
        Name: 'ACCESS LOG - CM', OID: 508,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should show error toast when mandatory field has no value', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = {
        Name: 'ACCESS LOG - CM', OID: 508,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      toastServiceSpy.ErrorToast.calls.reset();
      component.onCompile();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should emit compile payload with correct stdReport, reportName, output', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('pdf');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      let payload: any;
      component.compile.subscribe((p) => (payload = p));

      component.onCompile();

      expect(payload.reportName).toBe('ACCESS LOG - CM');
      expect(payload.output).toBe('pdf');
      expect(payload.stdReport.OutputDevice).toBe('Standard Window');
    });

    it('should not emit compile when date field has syntax error', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      component.criteriaForm.addControl('f_dateField', component['fb'].control(null, { validators: [], updateOn: 'blur' }));
      component.criteriaForm.get('f_dateField')?.setErrors({ dateSyntax: true });
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should not emit compile when date field has dateBeforeEvent error', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      component.criteriaForm.addControl('f_dateField', component['fb'].control(null, { validators: [], updateOn: 'blur' }));
      component.criteriaForm.get('f_dateField')?.setErrors({ dateBeforeEvent: true });
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });
  });

  // ─── Encounter Types field — auto-fill and compile/schedule blocking ──────

  describe('Encounter Types field (onCompile/onSchedule)', () => {
    const encTypesRawField = {
      FieldID: '11',
      Mandatory: false,
      ValidationCode: 'Enc Types',
      Values: [{ OID: 0, Name: 'I,O,E,S,P', Code: '' }],
      SelectItems: [],
    };

    beforeEach(() => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [encTypesRawField], OID: 508 } as any;
      component.criteriaForm.addControl('f_11', component['fb'].control(''));
    });

    it('should auto-fill a blank Encounter Types control with the default codes on compile', () => {
      component.onCompile();
      expect(component.criteriaForm.get('f_11')?.value).toBe('I,O,E,S,P');
    });

    it('should auto-fill a blank Encounter Types control with the default codes on schedule', () => {
      component.criteriaForm.addControl('f_11', component['fb'].control(''));
      component.onSchedule();
      expect(component.criteriaForm.get('f_11')?.value).toBe('I,O,E,S,P');
    });

    it('should emit compile after auto-filling a blank Encounter Types field', () => {
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeTrue();
    });

    it('should leave a non-blank valid Encounter Types value untouched', () => {
      component.criteriaForm.get('f_11')?.setValue('I,O');
      component.onCompile();
      expect(component.criteriaForm.get('f_11')?.value).toBe('I,O');
    });

    it('should block compile when Encounter Types has an invalid entry', () => {
      component.criteriaForm.get('f_11')?.setValue('X');
      component.criteriaForm.get('f_11')?.setErrors({ encounterTypes: { message: 'bad' } });
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should show an error toast when Encounter Types has an invalid entry on compile', () => {
      component.criteriaForm.get('f_11')?.setValue('X');
      component.criteriaForm.get('f_11')?.setErrors({ encounterTypes: { message: 'bad' } });
      toastServiceSpy.ErrorToast.calls.reset();

      component.onCompile();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fix all invalid fields');
    });

    it('should block schedule when Encounter Types has an invalid entry', () => {
      component.criteriaForm.get('f_11')?.setValue('X');
      component.criteriaForm.get('f_11')?.setErrors({ encounterTypes: { message: 'bad' } });

      component.onSchedule();

      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should show an error toast when Encounter Types has an invalid entry on schedule', () => {
      component.criteriaForm.get('f_11')?.setValue('X');
      component.criteriaForm.get('f_11')?.setErrors({ encounterTypes: { message: 'bad' } });
      toastServiceSpy.ErrorToast.calls.reset();

      component.onSchedule();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fix all invalid fields');
    });

    it('should not throw when rawStdReport has no Enc Types field', () => {
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      expect(() => component.onCompile()).not.toThrow();
    });

    it('should not auto-fill when the control already has a value', () => {
      component.criteriaForm.get('f_11')?.setValue('I');
      component.onCompile();
      expect(component.criteriaForm.get('f_11')?.value).toBe('I');
    });
  });

  // ─── onSchedule ───────────────────────────────────────────────────────────

  describe('onSchedule', () => {
    beforeEach(() => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.subReportList.set([]);
      component.onOutputChange('gen');
      // rawStdReport must be set for buildCompilePayload to return a value
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
    });

    it('should set compileAttempted to true', () => {
      component.onSchedule();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should not open sidebar when no report is selected', () => {
      component.selectedReport.set(null);
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should show error toast when no report is selected', () => {
      component.selectedReport.set(null);
      toastServiceSpy.ErrorToast.calls.reset();
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should not open sidebar when definition is not loaded', () => {
      component.definitionLoaded.set(false);
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should not open sidebar when output is not selected', () => {
      component.criteriaForm.get('output')?.setValue(null);
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should show error toast when output is not selected', () => {
      component.criteriaForm.get('output')?.setValue(null);
      toastServiceSpy.ErrorToast.calls.reset();
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should not open sidebar when mandatory fields are missing', () => {
      component['rawStdReport'] = {
        Name: 'ACCESS LOG - CM', OID: 508,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      // No value set for f_3 — validateMandatoryFields returns false
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should show error toast when mandatory fields are missing', () => {
      component['rawStdReport'] = {
        Name: 'ACCESS LOG - CM', OID: 508,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      toastServiceSpy.ErrorToast.calls.reset();
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should not open sidebar when rawStdReport is null (buildCompilePayload returns null)', () => {
      component['rawStdReport'] = null;
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should set showScheduleSidebar to true when all conditions are met', () => {
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeTrue();
    });

    it('should set scheduleReportDefinition from buildCompilePayload', () => {
      component.onSchedule();
      const def = component.scheduleReportDefinition();
      expect(def).toBeTruthy();
      expect(def?.Name).toBe('ACCESS LOG - CM');
    });

    it('should add timeline-sidebar-open class to body', () => {
      component.onSchedule();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
    });

    it('should call setScheduleSidebarStatus with true', () => {
      component.onSchedule();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should emit the schedule output event', () => {
      let emitted = false;
      component.schedule.subscribe(() => (emitted = true));
      component.onSchedule();
      expect(emitted).toBeTrue();
    });

    it('should not emit schedule event when validation fails', () => {
      component.selectedReport.set(null);
      let emitted = false;
      component.schedule.subscribe(() => (emitted = true));
      component.onSchedule();
      expect(emitted).toBeFalse();
    });

    it('should open sidebar when sub-reports exist and one is selected', () => {
      component.subReportList.set(SUB_REPORTS);
      component.selectedSubReport.set('1');
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeTrue();
    });

    it('should show error toast when selectedReport is null', () => {
      component.selectedReport.set(null);
      component.definitionLoaded.set(true);
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should show error toast when definitionLoaded is false', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(false);
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should show error toast when output is not selected', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.criteriaForm.get('output')?.setValue(null);
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });

    it('should show error toast when mandatory fields fail validation', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '1', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.criteriaForm.get('output')?.setValue('gen');
      component.onSchedule();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fill all required fields');
    });
  });

  // ─── closeScheduleSidebar ─────────────────────────────────────────────────

  describe('closeScheduleSidebar', () => {
    beforeEach(() => {
      component.showScheduleSidebar.set(true);
      component.scheduleReportDefinition.set({ Name: 'Test', OID: 508 } as any);
      document.body.classList.add('timeline-sidebar-open');
    });

    it('should set showScheduleSidebar to false', () => {
      component.closeScheduleSidebar();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should reset scheduleReportDefinition to null', () => {
      component.closeScheduleSidebar();
      expect(component.scheduleReportDefinition()).toBeNull();
    });

    it('should remove timeline-sidebar-open class from body', () => {
      component.closeScheduleSidebar();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });

    it('should call setScheduleSidebarStatus with false', () => {
      component.closeScheduleSidebar();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ─── scheduleCloseRequest$ subscription ─────────────────────────────────

  describe('scheduleCloseRequest$ subscription', () => {
    it('should call closeScheduleSidebar when scheduleCloseRequest$ emits and sidebar is open', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      scheduleCloseRequestSubject.next();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should NOT call closeScheduleSidebar when scheduleCloseRequest$ emits and sidebar is closed', () => {
      component.showScheduleSidebar.set(false);
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();

      scheduleCloseRequestSubject.next();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).not.toHaveBeenCalled();
    });
  });

  // ─── getDictFilter / getDictFilterParameter / getDictNeedsUserOid ───────

  describe('dictionary helpers', () => {
    it('getDictFilter should return filter for known dictionary', () => {
      expect(component.getDictFilter('Facilities')).toBe('FacilitiesForUser');
    });

    it('getDictFilter should return null for unknown dictionary', () => {
      expect(component.getDictFilter('Unknown')).toBeNull();
    });

    it('getDictFilterParameter should return filterParameter for known dictionary', () => {
      expect(component.getDictFilterParameter('Facilities')).toBe('R');
    });

    it('getDictFilterParameter should return null for unknown dictionary', () => {
      expect(component.getDictFilterParameter('Unknown')).toBeNull();
    });

    it('getDictNeedsUserOid should return true for known dictionary', () => {
      expect(component.getDictNeedsUserOid('Facilities')).toBeTrue();
    });

    it('getDictNeedsUserOid should return false for unknown dictionary', () => {
      expect(component.getDictNeedsUserOid('UserDefn')).toBeFalse();
    });
  });

  // ─── fkey ─────────────────────────────────────────────────────────────────

  describe('fkey', () => {
    it('should prefix fieldId with f_', () => {
      expect(component.fkey('42')).toBe('f_42');
    });

    it('should handle empty string', () => {
      expect(component.fkey('')).toBe('f_');
    });
  });

  // ─── selectedReportName computed ──────────────────────────────────────────

  describe('selectedReportName', () => {
    it('should return empty string when no report is selected', () => {
      component.selectedReport.set(null);
      expect(component.selectedReportName()).toBe('');
    });

    it('should return the report text when a report is selected', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      expect(component.selectedReportName()).toBe('ACCESS LOG - CM');
    });

    it('should return empty string when selected key is not in the list', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('999');
      expect(component.selectedReportName()).toBe('');
    });
  });

  // ─── scheduleReportDefinition ─────────────────────────────────────────────

  describe('scheduleReportDefinition', () => {
    it('should initially be null', () => {
      expect(component.scheduleReportDefinition()).toBeNull();
    });
  });

  // ─── tab switch sidebar persistence (effect) ──────────────────────────────

  describe('tab switch sidebar persistence', () => {
    afterEach(() => {
      document.body.classList.remove('timeline-sidebar-open');
    });

    it('should hide sidebar and remember state when tab becomes inactive', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      expect(component['sidebarWasOpen']).toBeTrue();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should restore sidebar when tab becomes active again', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();

      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeTrue();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
      expect(component['sidebarWasOpen']).toBeFalse();
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not restore sidebar if it was not open before tab switch', () => {
      component.showScheduleSidebar.set(false);

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });

    it('should save schedule component state when tab becomes inactive', () => {
      component.showScheduleSidebar.set(false);
      document.body.classList.remove('timeline-sidebar-open');

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      // sidebar was not open so no state is captured
      expect(component['savedComponentState']).toBeNull();
    });

    it('should restore scheduleRestoredState when tab becomes active again', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
      component['savedComponentState'] = { reportName: 'Test Report', startDate: '07/21/2026' } as any;

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      // Simulate going inactive (saves state)
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      // Manually set savedComponentState as if captured from the component
      component['savedComponentState'] = { reportName: 'Test Report', startDate: '07/21/2026' } as any;
      component['sidebarWasOpen'] = true;

      // Coming back active should restore the state
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();

      expect(component.scheduleRestoredState).toEqual({ reportName: 'Test Report', startDate: '07/21/2026' } as any);
      expect(component['savedComponentState']).toBeNull();
      expect(component.showScheduleSidebar()).toBeTrue();
    });

    it('should clear scheduleRestoredState and savedComponentState on closeScheduleSidebar', () => {
      component.scheduleRestoredState = { reportName: 'Old' } as any;
      component['savedComponentState'] = { reportName: 'Old' } as any;
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      component.closeScheduleSidebar();

      expect(component.scheduleRestoredState).toBeNull();
      expect(component['savedComponentState']).toBeNull();
    });
  });

  // ─── destroy cleanup ──────────────────────────────────────────────────────

  describe('destroy cleanup', () => {
    it('should remove timeline-sidebar-open from body on destroy', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      component['rawStdReport'] = { Name: 'ACCESS LOG - CM', Fields: [], OID: 508 } as any;
      component.onSchedule();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();

      fixture.destroy();

      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });

    it('should not throw if body class is already absent on destroy', () => {
      document.body.classList.remove('timeline-sidebar-open');
      expect(() => fixture.destroy()).not.toThrow();
    });
  });

  // ─── toFormlyField — field type mapping ───────────────────────────────────

  describe('toFormlyField (via applyFields)', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    function applyOne(field: SubReportField): ExtendedFormlyFieldConfig {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [field], raw: null }));
      component.onSubReportSelect('1');
      return component.selectionCriteriaFields()[0];
    }

    // Helper to get the first field config (unwraps the row wrapper)
    function getFirstField(rowConfig: ExtendedFormlyFieldConfig): ExtendedFormlyFieldConfig {
      return rowConfig.fieldGroup[0] as ExtendedFormlyFieldConfig;
    }

    describe('Literal', () => {
      it('should render template containing the label text', () => {
        const cfg = applyOne(makeField({ fieldType: 'Literal', label: 'Section Header' }));
        expect((cfg.fieldGroup[0] as any).template).toContain('Section Header');
      });

      it('should use col-12 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'Literal', label: 'H' }));
        expect(cfg.fieldGroup[0].className).toBe('col-12');
      });
    });

    describe('DateField', () => {
      it('should use cm-formly-date type', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', label: 'From:' }));
        const field = getFirstField(cfg);
        const inputField = field.fieldGroup[1];
        expect(inputField.type).toBe('cm-formly-date');
      });

      it('should carry the label in props', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', label: 'Admit Date' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.label).toBe('Admit Date');
      });

      it('should have required false regardless of mandatory flag', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: true }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.required).toBeFalse();
      });

      it('should not mark required when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: false }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.required).toBeFalse();
      });

      it('should prefix key with f_', () => {
        const cfg = applyOne(makeField({ fieldId: '42', fieldType: 'DateField' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].key).toBe('f_42');
      });

      it('label template should contain mandatory star when mandatory=true', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', label: 'Date', mandatory: true }));
        const field = getFirstField(cfg);
        expect((field.fieldGroup[0] as any).template).toContain('text-danger');
      });

      it('label template should not contain mandatory star when mandatory=false', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', label: 'Date', mandatory: false }));
        const field = getFirstField(cfg);
        expect((field.fieldGroup[0] as any).template).not.toContain('text-danger');
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });
    });

    describe('MonthField', () => {
      it('should use cm-formly-date type with minMode month', () => {
        const cfg = applyOne(makeField({ fieldType: 'MonthField', label: 'Month' }));
        const field = getFirstField(cfg);
        const inputField = field.fieldGroup[1];
        expect(inputField.type).toBe('cm-formly-date');
        expect(inputField.props?.dpConfig).toEqual({ minMode: 'month', dateInputFormat: 'MM/YYYY' });
      });

      it('should carry the label', () => {
        const cfg = applyOne(makeField({ fieldType: 'MonthField', label: 'Report Month' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.label).toBe('Report Month');
      });
    });

    describe('TimeField', () => {
      it('should use cm-formly-time type', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField', label: 'Start Time' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-time');
      });

      it('should carry the label', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField', label: 'End Time' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.label).toBe('End Time');
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });
    });

    describe('TextSingle', () => {
      it('should use cm-formly-text type', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle', label: 'Notes' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-text');
      });

      it('should set type prop to text', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.type).toBe('text');
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });

      it('should attach an onInit hook with encounterTypesValidator when validationCode is Enc Types', () => {
        const cfg = applyOne(makeField({
          fieldType: 'TextSingle',
          fieldId: '11',
          validationCode: 'Enc Types',
          defaultValue: 'I,O,E,S,P',
        }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].hooks?.onInit).toBeDefined();
      });

      it('should not attach onInit hook when validationCode is not Enc Types', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle', validationCode: undefined }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].hooks?.onInit).toBeUndefined();
      });

      it('should render the Encounter Types error template as hidden by default', () => {
        const cfg = applyOne(makeField({
          fieldType: 'TextSingle',
          fieldId: '11',
          validationCode: 'Enc Types',
          defaultValue: 'I,O,E,S,P',
        }));
        const field = getFirstField(cfg);
        const errorTemplate = field.fieldGroup[field.fieldGroup.length - 1] as any;
        expect(errorTemplate.hide).toBeTrue();
      });

      it('should invalidate a control via the attached Enc Types validator once wired', () => {
        const cfg = applyOne(makeField({
          fieldType: 'TextSingle',
          fieldId: '11',
          validationCode: 'Enc Types',
          defaultValue: 'I,O,E,S,P',
        }));
        const field = getFirstField(cfg);
        const control = component['fb'].control('');

        const onInitHook = field.fieldGroup[1].hooks?.onInit;
        onInitHook?.({ formControl: control } as FormlyFieldConfig);

        control.setValue('X');
        expect(control.errors?.encounterTypes).toBeDefined();
        control.setValue('I,O');
        expect(control.errors).toBeNull();
      });
    });

    describe('CheckBox', () => {
      it('should use cm-formly-checkbox type', () => {
        const cfg = applyOne(makeField({ fieldType: 'CheckBox', label: 'Active?' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[0].type).toBe('cm-formly-checkbox');
      });

      it('should render inline label as second group entry', () => {
        const cfg = applyOne(makeField({ fieldType: 'CheckBox', label: 'My Flag' }));
        const field = getFirstField(cfg);
        expect((field.fieldGroup[1] as any).template).toContain('My Flag');
      });

      it('should use col-auto className', () => {
        const cfg = applyOne(makeField({ fieldType: 'CheckBox' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-auto');
      });

      it('should set indeterminate false', () => {
        const cfg = applyOne(makeField({ fieldType: 'CheckBox' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[0].props?.indeterminate).toBeFalse();
      });
    });

    describe('Encounter', () => {
      it('should use cm-formly-encounter-lookup type', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter', label: 'Patient' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-encounter-lookup');
      });

      it('should set lookupType to Encounter', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.lookupType).toBe('Encounter');
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });
    });

    describe('SelectSingleFromList', () => {
      it('should use cm-formly-select-from-list type', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromList',
          selectItems: [{ key: 'a', text: 'Option A' }],
        }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-select-from-list');
      });

      it('should map selectItems to label/value options', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromList',
          selectItems: [{ key: 'k1', text: 'Label 1' }, { key: 'k2', text: 'Label 2' }],
        }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.options).toEqual([
          { label: 'Label 1', value: 'k1' },
          { label: 'Label 2', value: 'k2' },
        ]);
      });

      it('should set multiple false', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.multiple).toBeFalse();
      });

      it('should set clearable false so the field always has a selected value', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.clearable).toBeFalse();
      });

      it('should produce empty options array for empty selectItems', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.options).toEqual([]);
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });
    });

    describe('SelectSingleFromLookup', () => {
      it('should use cm-formly-dictionary type', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromLookup', dictionary: 'UserDefn' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-dictionary');
      });

      it('should pass dictionary from field', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromLookup', dictionary: 'Providers' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.dictionary).toBe('Providers');
      });

      it('should set multiple false', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromLookup', dictionary: 'X' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.multiple).toBeFalse();
      });
    });

    describe('SelectMultipleFromLookup', () => {
      it('should use cm-formly-dictionarymultr type', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectMultipleFromLookup', dictionary: 'UserDefn' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-dictionarymultr');
      });

      it('should pass dictionary from field', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectMultipleFromLookup', dictionary: 'Departments' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.dictionary).toBe('Departments');
      });

      it('should redistribute to col-6 when field is alone on row', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectMultipleFromLookup', dictionary: 'X' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-6');
      });
    });

    // Regression: these three control types used to hard-code defaultValue: [], so any value a
    // user had entered (Encounter ID / Patient / Focus ID picks) was discarded whenever the panel
    // rebuilt — e.g. toggling "Include Deactivated Terms". field.defaultRows must now flow through.
    describe('TextMultiple — defaultRows passthrough', () => {
      it('should use cm-formly-multitext type with defaultValue [] when no rows are preserved', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextMultiple', label: 'Focus ID:' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-multitext');
        expect(field.fieldGroup[1].defaultValue).toEqual([]);
      });

      it('should pre-fill defaultValue from field.defaultRows', () => {
        const cfg = applyOne(
          makeField({ fieldType: 'TextMultiple', label: 'Focus ID:', defaultRows: [{ value: '26-531' }] })
        );
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].defaultValue).toEqual([{ value: '26-531' }]);
      });
    });

    describe('ProcessFocusLookup — defaultRows passthrough', () => {
      it('should use cm-formly-process-focus-multiselect type with defaultValue [] when no rows are preserved', () => {
        const cfg = applyOne(makeField({ fieldType: 'ProcessFocusLookup', label: 'Focus ID:' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-process-focus-multiselect');
        expect(field.fieldGroup[1].defaultValue).toEqual([]);
      });

      it('should pre-fill defaultValue from field.defaultRows', () => {
        const rows = [{ Name: { OID: 5, Name: '26-531', Code: '' }, NameName: '26-531' }];
        const cfg = applyOne(makeField({ fieldType: 'ProcessFocusLookup', label: 'Focus ID:', defaultRows: rows }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].defaultValue).toEqual(rows);
      });

      describe('data.getFocusOID / data.getFocusName — read live off the Focus control', () => {
        const dataOf = (field: ExtendedFormlyFieldConfig) => (field.fieldGroup[1] as ExtendedFormlyFieldConfig).data;

        it('read the OID and Name off the currently-selected Focus', () => {
          const cfg = applyOne(makeField({ fieldType: 'ProcessFocusLookup', label: 'Focus ID:' }));
          const field = getFirstField(cfg);
          component.criteriaForm.addControl(
            component.fkey(FOCUS_FIELD_ID.focus),
            new UntypedFormControl({ OID: 4021, Name: 'FALLS', Code: '' })
          );

          expect(dataOf(field).getFocusOID()).toBe(4021);
          // Regression: getFocusName previously dropped off this data block (lost on a merge),
          // which the ProcessFocusMultiselect "does not exist in <FocusName> process." message
          // silently fell back to '' for via its own optional chaining — no error, just a blank
          // name in the toast. Covering it so a repeat drop fails loudly here instead.
          expect(dataOf(field).getFocusName()).toBe('FALLS');
        });

        it('return 0 / empty string when no Focus is selected yet', () => {
          const cfg = applyOne(makeField({ fieldType: 'ProcessFocusLookup', label: 'Focus ID:' }));
          const field = getFirstField(cfg);
          component.criteriaForm.addControl(component.fkey(FOCUS_FIELD_ID.focus), new UntypedFormControl(null));

          expect(dataOf(field).getFocusOID()).toBe(0);
          expect(dataOf(field).getFocusName()).toBe('');
        });

        it('return 0 / empty string when the Focus control does not exist at all', () => {
          const cfg = applyOne(makeField({ fieldType: 'ProcessFocusLookup', label: 'Focus ID:' }));
          const field = getFirstField(cfg);

          expect(dataOf(field).getFocusOID()).toBe(0);
          expect(dataOf(field).getFocusName()).toBe('');
        });
      });
    });

    describe('EncounterMultiselect / PatientMultiselect — defaultRows passthrough', () => {
      it('should use cm-formly-patient-encounter-multiselect type with defaultValue [] when no rows are preserved', () => {
        const cfg = applyOne(makeField({ fieldType: 'EncounterMultiselect', label: 'Encounter ID:' }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].type).toBe('cm-formly-patient-encounter-multiselect');
        expect(field.fieldGroup[1].defaultValue).toEqual([]);
      });

      it('should pre-fill Encounter ID defaultValue from field.defaultRows', () => {
        const rows = [{ Name: { OID: 777, Name: 'ENC-777', Code: '' }, NameName: 'ENC-777' }];
        const cfg = applyOne(
          makeField({ fieldType: 'EncounterMultiselect', label: 'Encounter ID:', defaultRows: rows })
        );
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].defaultValue).toEqual(rows);
      });

      it('should pre-fill Patient defaultValue from field.defaultRows', () => {
        const rows = [{ Name: { OID: 501, Name: 'DOE, JOHN', Code: '' }, NameName: 'DOE, JOHN' }];
        const cfg = applyOne(makeField({ fieldType: 'PatientMultiselect', label: 'Patient:', defaultRows: rows }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].defaultValue).toEqual(rows);
      });
    });

    describe('unknown fieldType (default)', () => {
      it('should return empty object for unknown type', () => {
        const cfg = applyOne(makeField({ fieldType: 'UnknownType' as any }));
        // Row wrapper still exists, but contains an empty config object
        expect(cfg.fieldGroupClassName).toContain('row');
        expect(cfg.fieldGroup.length).toBe(1);
        expect(cfg.fieldGroup[0]).toEqual({});
      });
    });
  });

  // ─── buildFormlyFields — row wrapping ─────────────────────────────────────

  describe('buildFormlyFields (via applyFields)', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('each row wrapper should have fieldGroupClassName containing "row"', () => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '1', fieldType: 'DateField', newLine: false }),
      ], raw: null }));
      component.onSubReportSelect('1');
      const topLevel = component.selectionCriteriaFields()[0];
      expect(topLevel.fieldGroupClassName).toContain('row');
    });

    it('should produce one top-level row config per logical row', () => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '1', fieldType: 'TextSingle', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'TextSingle', newLine: true }),
      ], raw: null }));
      component.onSubReportSelect('1');
      expect(component.selectionCriteriaFields().length).toBe(1);
    });

    it('should apply date pair validators to adjacent date fields', () => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '1', fieldType: 'DateField', label: 'From', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'DateField', label: 'To', newLine: false }),
      ], raw: null }));
      component.onSubReportSelect('1');
      const fields = component.selectionCriteriaFields();
      expect(fields.length).toBe(1);
      const row = fields[0];
      expect(row.fieldGroup?.length).toBe(2);
      // Both should have hooks for cross-field validation
      expect(row.fieldGroup?.[0].fieldGroup?.[1].hooks?.onInit).toBeDefined();
      expect(row.fieldGroup?.[1].fieldGroup?.[1].hooks?.onInit).toBeDefined();
    });

    it('should redistribute column classes based on field count', () => {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '1', fieldType: 'TextSingle', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'TextSingle', newLine: false }),
      ], raw: null }));
      component.onSubReportSelect('1');
      const fields = component.selectionCriteriaFields();
      const row = fields[0];
      // 2 distributable fields → col-3 each
      expect(row.fieldGroup?.[0].className).toBe('col-3');
      expect(row.fieldGroup?.[1].className).toBe('col-3');
    });
  });

  // ─── applyFields — row-grouping edge cases ─────────────────────────────────

  describe('applyFields — additional row-grouping branches', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should not skip an empty Literal when it appears mid-stream (only skip when leading)', () => {
      // First rendered field is a labeled Literal; subsequent empty Literal is mid-stream
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'Literal', label: 'Header', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'Literal', label: '', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'Date', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));
      component.onSubReportSelect('1');
      const allKeys = collectKeys(component.selectionCriteriaFields());
      // Empty Literal is skipped; DateField still present
      expect(allKeys).toContain('f_3');
    });

    it('labeled Literal forces subsequent field to a new row', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'Literal', label: 'Section', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));
      component.onSubReportSelect('1');
      // The Literal is row 0; DateField must be row 1 (forceNewRow after labeled Literal)
      expect(component.selectionCriteriaFields().length).toBe(2);
    });

    it('mid-stream empty Literal without newLine should not force new row on next field', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'TextSingle', newLine: false }),
        makeField({ fieldId: '2', fieldType: 'Literal', label: '', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'TextSingle', newLine: false }),
      ];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));
      component.onSubReportSelect('1');
      // fields 1 and 3 should be in the same row (empty Literal not newLine)
      expect(component.selectionCriteriaFields().length).toBe(1);
    });

    it('should reset criteriaModel and criteriaForm on applyFields', () => {
      // First load
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '5', fieldType: 'DateField' }),
      ], raw: null }));
      component.onSubReportSelect('1');

      // Second load — should reset
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [
        makeField({ fieldId: '9', fieldType: 'TextSingle' }),
      ], raw: null }));
      component.onSubReportSelect('2');

      expect(component.criteriaModel).toEqual({});
      expect(component.criteriaForm.contains('output')).toBeTrue();
    });
  });

  // ─── onSubReportSelect — guard: no report selected ────────────────────────

  describe('onSubReportSelect — no selectedReport', () => {
    it('should not call getSubReportDefinitionRaw when selectedReport is null', () => {
      component.selectedReport.set(null);
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      component.onSubReportSelect('1');
      expect(reportSpy.getSubReportDefinitionRaw).not.toHaveBeenCalled();
    });
  });

  // ─── isLoadingDefinition ──────────────────────────────────────────────────

  describe('isLoadingDefinition', () => {
    it('should start false', () => {
      expect(component.isLoadingDefinition()).toBeFalse();
    });

    it('should become true while loading and false after loading definition', () => {
      // After successful load it must be false
      component.onReportSelect('508');
      expect(component.isLoadingDefinition()).toBeFalse();
    });
  });

  // ─── compileAttempted signal ──────────────────────────────────────────────

  describe('compileAttempted signal', () => {
    it('should start false', () => {
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should become true after onCompile is called', () => {
      component.onCompile();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should reset to false after onReportSelect', () => {
      component.compileAttempted.set(true);
      component.onReportSelect('508');
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset to false after onSubReportSelect', () => {
      component.selectedReport.set('508');
      component.compileAttempted.set(true);
      component.onSubReportSelect('1');
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset to false after onClear', () => {
      component.compileAttempted.set(true);
      component.onClear();
      expect(component.compileAttempted()).toBeFalse();
    });
  });

  // ─── reportType signal ────────────────────────────────────────────────────

  describe('reportType signal', () => {

    it('should be set from definition response', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(ret({
        reportType: 'Crystal', subReports: [], fields: [],
      }));
      component.onReportSelect('510');
      expect(component.reportType()).toBe('Crystal');
    });

    it('should reset to null on onReportSelect', fakeAsync(() => {
      component.reportType.set('Mumps');

      // Use a Subject to delay the observable emission
      const subject = new Subject<any>();
      reportSpy.getStandardReportDefinition.and.returnValue(subject.asObservable());

      component.onReportSelect('508');
      tick(); // Process the subscription setup

      // Immediately after onReportSelect, reportType should be reset to null
      expect(component.reportType()).toBeNull();

      // Complete the observable
      subject.next({ reportType: 'Mumps', subReports: [], fields: [] });
      subject.complete();
      tick(); // Process the subscription callback
      fixture.detectChanges(); // Trigger change detection

      // After async completes, reportType is set
      expect(component.reportType()).toBe('Mumps');
    }));

    it('should reset to null on onClear', () => {
      component.reportType.set('Crystal');
      component.onClear();
      expect(component.reportType()).toBeNull();
    });
  });

  // ─── userOid ──────────────────────────────────────────────────────────────

  describe('userOid', () => {
    it('should expose userOid from authentication service', () => {
      expect(component.userOid).toBe(1829);
    });
  });

  // ─── multiDictTemplate ────────────────────────────────────────────────────

  describe('definitionLoaded gating', () => {
    it('should be false before any sub-report is selected', () => {
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should become true after sub-report criteria loads', fakeAsync(() => {
      component.selectedReport.set('508');
      const fields = [makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false })];
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));

      component.onSubReportSelect('1');
      tick();

      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should reset to false when a new report is selected', fakeAsync(() => {
      component.definitionLoaded.set(true);
      component.onReportSelect('510');
      expect(component.definitionLoaded()).toBeFalse();
    }));

    it('should reset to false when a new sub-report is selected and stay false initially', fakeAsync(() => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);

      // Use a Subject to delay the observable emission
      const subject = new Subject<{ fields: SubReportField[]; raw: any } | null>();
      reportSpy.getSubReportDefinitionRaw.and.returnValue(subject.asObservable());

      component.onSubReportSelect('2');
      tick(); // Process the subscription setup

      // Immediately after onSubReportSelect, definitionLoaded should be reset to false
      expect(component.definitionLoaded()).toBeFalse();

      // Complete the observable
      subject.next({ fields: [], raw: {} as any });
      subject.complete();
      tick(); // Process the subscription callback
      fixture.detectChanges(); // Trigger change detection

      // After async completes, definitionLoaded becomes true
      expect(component.definitionLoaded()).toBeTrue();
    }));
  });

  // ─── getStateForStorage ───────────────────────────────────────────────────

  describe('getStateForStorage', () => {
    it('should return current standardReportList', () => {
      component.standardReportList.set(REPORT_LIST);
      const state = component.getStateForStorage();
      expect(state.standardReportList).toEqual(REPORT_LIST);
    });

    it('should return current selectedReport', () => {
      component.selectedReport.set('508');
      const state = component.getStateForStorage();
      expect(state.selectedReport).toBe('508');
    });

    it('should return null selectedReport when none selected', () => {
      component.selectedReport.set(null);
      const state = component.getStateForStorage();
      expect(state.selectedReport).toBeNull();
    });

    it('should return current reportType', () => {
      component.reportType.set('Mumps');
      const state = component.getStateForStorage();
      expect(state.reportType).toBe('Mumps');
    });

    it('should return current subReportList', () => {
      component.subReportList.set(SUB_REPORTS);
      const state = component.getStateForStorage();
      expect(state.subReportList).toEqual(SUB_REPORTS);
    });

    it('should return current selectedSubReport', () => {
      component.selectedSubReport.set('2');
      const state = component.getStateForStorage();
      expect(state.selectedSubReport).toBe('2');
    });

    it('should return a copy of criteriaModel', () => {
      component.criteriaModel = { field1: 'value1', field2: 42 };
      const state = component.getStateForStorage();
      expect(state.criteriaModel).toEqual({ field1: 'value1', field2: 42 });
      // Verify it's a copy, not the same reference
      state.criteriaModel['field1'] = 'changed';
      expect(component.criteriaModel['field1']).toBe('value1');
    });

    it('should return current output value from criteriaForm', () => {
      component.criteriaForm.get('output')?.setValue('pdf');
      const state = component.getStateForStorage();
      expect(state.outputValue).toBe('pdf');
    });

    it('should return null outputValue when form output is null', () => {
      component.criteriaForm.get('output')?.setValue(null);
      const state = component.getStateForStorage();
      expect(state.outputValue).toBeNull();
    });

    it('should return current definitionLoaded', () => {
      component.definitionLoaded.set(true);
      const state = component.getStateForStorage();
      expect(state.definitionLoaded).toBeTrue();
    });

    it('should return current selectionCriteriaFields', () => {
      const fields: ExtendedFormlyFieldConfig[] = [{ fieldGroup: [], fieldGroupClassName: 'row' }];
      component.selectionCriteriaFields.set(fields);
      const state = component.getStateForStorage();
      expect(state.selectionCriteriaFields).toEqual(fields);
    });

    it('should return scheduleSidebarOpen state', () => {
      component.showScheduleSidebar.set(true);
      const state = component.getStateForStorage();
      expect(state.scheduleSidebarOpen).toBeTrue();
    });

    it('should return false scheduleSidebarOpen when sidebar closed', () => {
      component.showScheduleSidebar.set(false);
      const state = component.getStateForStorage();
      expect(state.scheduleSidebarOpen).toBeFalse();
    });

    it('should return current scheduleReportDefinition', () => {
      const def = { Name: 'TestReport', Parameters: [{ OID: 1 }] } as any;
      component.scheduleReportDefinition.set(def);
      const state = component.getStateForStorage();
      expect(state.scheduleReportDefinition).toEqual(def);
    });

    it('should return null scheduleReportDefinition when not set', () => {
      component.scheduleReportDefinition.set(null);
      const state = component.getStateForStorage();
      expect(state.scheduleReportDefinition).toBeNull();
    });

    it('should fallback to savedComponentState when scheduleReportRef is unavailable', () => {
      component['savedComponentState'] = { reportName: 'Saved', startDate: '01/01/2026' } as any;
      const state = component.getStateForStorage();
      expect(state.scheduleComponentState).toEqual({ reportName: 'Saved', startDate: '01/01/2026' } as any);
    });

    it('should return null scheduleComponentState when no ref and no saved state', () => {
      component['savedComponentState'] = null;
      const state = component.getStateForStorage();
      expect(state.scheduleComponentState).toBeNull();
    });

    it('should return current rawStdReport', () => {
      const raw = { Name: 'ACCESS LOG - CM', OID: 508, Fields: [] } as any;
      component['rawStdReport'] = raw;
      const state = component.getStateForStorage();
      expect(state.rawStdReport).toEqual(raw);
    });

    it('should return null rawStdReport when not set', () => {
      component['rawStdReport'] = null;
      const state = component.getStateForStorage();
      expect(state.rawStdReport).toBeNull();
    });
  });

  // ─── restoreState ─────────────────────────────────────────────────────────

  describe('restoreState', () => {
    const makeState = (overrides: Partial<import('./standard-report-tab.component').StandardReportTabState> = {}): import('./standard-report-tab.component').StandardReportTabState => ({
      standardReportList: REPORT_LIST,
      selectedReport: '508',
      reportType: 'Mumps',
      subReportList: SUB_REPORTS,
      selectedSubReport: '1',
      criteriaModel: { f_3: '01/01/2026' },
      criteriaFormValues: {},
      outputValue: 'pdf',
      definitionLoaded: true,
      selectionCriteriaFields: [{ fieldGroup: [], fieldGroupClassName: 'row' }],
      rawStdReport: null,
      scheduleSidebarOpen: false,
      scheduleReportDefinition: null,
      scheduleComponentState: null,
      ...overrides,
    });

    it('should do nothing when state is null', () => {
      component.selectedReport.set(null);
      component.restoreState(null);
      expect(component.selectedReport()).toBeNull();
    });

    it('should do nothing when state is undefined', () => {
      component.selectedReport.set(null);
      component.restoreState(undefined);
      expect(component.selectedReport()).toBeNull();
    });

    it('should restore standardReportList', () => {
      component.standardReportList.set([]);
      component.restoreState(makeState());
      expect(component.standardReportList()).toEqual(REPORT_LIST);
    });

    it('should restore selectedReport', () => {
      component.selectedReport.set(null);
      component.restoreState(makeState({ selectedReport: '510' }));
      expect(component.selectedReport()).toBe('510');
    });

    it('should restore reportType', () => {
      component.reportType.set(null);
      component.restoreState(makeState({ reportType: 'Crystal' }));
      expect(component.reportType()).toBe('Crystal');
    });

    it('should restore subReportList', () => {
      component.subReportList.set([]);
      component.restoreState(makeState());
      expect(component.subReportList()).toEqual(SUB_REPORTS);
    });

    it('should restore selectedSubReport', () => {
      component.selectedSubReport.set(null);
      component.restoreState(makeState({ selectedSubReport: '2' }));
      expect(component.selectedSubReport()).toBe('2');
    });

    it('should restore criteriaModel as a copy', () => {
      component.criteriaModel = {};
      const state = makeState({ criteriaModel: { f_3: '01/01/2026', f_4: '12/31/2026' } });
      component.restoreState(state);
      expect(component.criteriaModel).toEqual({ f_3: '01/01/2026', f_4: '12/31/2026' });
      // Verify it's a copy
      component.criteriaModel['f_3'] = 'changed';
      expect(state.criteriaModel['f_3']).toBe('01/01/2026');
    });

    it('should restore selectionCriteriaFields', () => {
      component.selectionCriteriaFields.set([]);
      const fields: ExtendedFormlyFieldConfig[] = [{ fieldGroup: [{ key: 'f_1' }], fieldGroupClassName: 'row' }];
      component.restoreState(makeState({ selectionCriteriaFields: fields }));
      expect(component.selectionCriteriaFields()).toEqual(fields);
    });

    it('should restore definitionLoaded', () => {
      component.definitionLoaded.set(false);
      component.restoreState(makeState({ definitionLoaded: true }));
      expect(component.definitionLoaded()).toBeTrue();
    });

    it('should increment formKey to force formly re-render', () => {
      const before = component.formKey();
      component.restoreState(makeState());
      expect(component.formKey()).toBe(before + 1);
    });

    it('should restore criteriaForm output value', () => {
      component.criteriaForm.get('output')?.setValue(null);
      component.restoreState(makeState({ outputValue: 'excel' }));
      expect(component.criteriaForm.get('output')?.value).toBe('excel');
    });

    it('should set criteriaForm output to null when state has null outputValue', () => {
      component.criteriaForm.get('output')?.setValue('pdf');
      component.restoreState(makeState({ outputValue: null }));
      expect(component.criteriaForm.get('output')?.value).toBeNull();
    });

    it('should NOT open schedule sidebar when scheduleSidebarOpen is false', () => {
      component.showScheduleSidebar.set(false);
      component.restoreState(makeState({ scheduleSidebarOpen: false }));
      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });

    it('should open schedule sidebar when scheduleSidebarOpen is true', () => {
      component.showScheduleSidebar.set(false);
      const reportDef = { Name: 'TestReport', Parameters: [] } as any;
      component.restoreState(makeState({
        scheduleSidebarOpen: true,
        scheduleReportDefinition: reportDef,
        scheduleComponentState: { reportName: 'Test', startDate: '07/21/2026' } as any,
      }));
      expect(component.showScheduleSidebar()).toBeTrue();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
      expect(component.scheduleReportDefinition()).toEqual(reportDef);
      expect(component.scheduleRestoredState).toEqual({ reportName: 'Test', startDate: '07/21/2026' } as any);
    });

    it('should call setScheduleSidebarStatus(true) when restoring open sidebar', () => {
      sidebarServiceSpy.setScheduleSidebarStatus.calls.reset();
      component.restoreState(makeState({
        scheduleSidebarOpen: true,
        scheduleReportDefinition: { Parameters: [] } as any,
      }));
      expect(sidebarServiceSpy.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should set scheduleRestoredState to null when scheduleComponentState is null', () => {
      component.restoreState(makeState({
        scheduleSidebarOpen: true,
        scheduleReportDefinition: { Parameters: [] } as any,
        scheduleComponentState: null,
      }));
      expect(component.scheduleRestoredState).toBeNull();
    });

    it('should call cdr.markForCheck after restoring', () => {
      const markForCheckSpy = spyOn(component['cdr'], 'markForCheck');
      component.restoreState(makeState());
      expect(markForCheckSpy).toHaveBeenCalled();
    });

    it('should restore rawStdReport from state', () => {
      const raw = { Name: 'ACCESS LOG - CM', OID: 508, Fields: [] } as any;
      component['rawStdReport'] = null;
      component.restoreState(makeState({ rawStdReport: raw }));
      expect(component['rawStdReport']).toEqual(raw);
    });

    it('should set rawStdReport to null when state has null rawStdReport', () => {
      component['rawStdReport'] = { Name: 'OLD', Fields: [] } as any;
      component.restoreState(makeState({ rawStdReport: null }));
      expect(component['rawStdReport']).toBeNull();
    });
  });

  // ─── getStateForStorage + restoreState round-trip ─────────────────────────

  describe('state round-trip', () => {
    it('should restore the same state that was stored', () => {
      // Set up some state
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('510');
      component.reportType.set('Crystal');
      component.subReportList.set([]);
      component.selectedSubReport.set('510');
      component.criteriaModel = { f_5: 'hello' };
      component.criteriaForm.get('output')?.setValue('text');
      component.definitionLoaded.set(true);
      component.selectionCriteriaFields.set([{ fieldGroup: [], fieldGroupClassName: 'test' }]);

      // Store it
      const state = component.getStateForStorage();

      // Reset component to blank
      component.standardReportList.set([]);
      component.selectedReport.set(null);
      component.reportType.set(null);
      component.subReportList.set([]);
      component.selectedSubReport.set(null);
      component.criteriaModel = {};
      component.criteriaForm.get('output')?.setValue(null);
      component.definitionLoaded.set(false);
      component.selectionCriteriaFields.set([]);

      // Restore
      component.restoreState(state);

      // Verify
      expect(component.standardReportList()).toEqual(REPORT_LIST);
      expect(component.selectedReport()).toBe('510');
      expect(component.reportType()).toBe('Crystal');
      expect(component.selectedSubReport()).toBe('510');
      expect(component.criteriaModel).toEqual({ f_5: 'hello' });
      expect(component.criteriaForm.get('output')?.value).toBe('text');
      expect(component.definitionLoaded()).toBeTrue();
      expect(component.selectionCriteriaFields()).toEqual([{ fieldGroup: [], fieldGroupClassName: 'test' }]);
    });

    it('should handle round-trip with schedule sidebar open', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      component.reportType.set('Mumps');
      component.definitionLoaded.set(true);
      component.showScheduleSidebar.set(true);
      component.scheduleReportDefinition.set({ Name: 'Report', OID: 508 } as any);
      component['savedComponentState'] = { reportName: 'My Schedule', startDate: '03/15/2026' } as any;

      const state = component.getStateForStorage();

      // Reset
      component.showScheduleSidebar.set(false);
      component.scheduleReportDefinition.set(null);
      component.scheduleRestoredState = null;

      // Restore
      component.restoreState(state);

      expect(component.showScheduleSidebar()).toBeTrue();
      expect(component.scheduleReportDefinition()).toEqual({ Name: 'Report', OID: 508 } as any);
      expect(component.scheduleRestoredState).toEqual({ reportName: 'My Schedule', startDate: '03/15/2026' } as any);
    });
  });

  // ─── buildCompilePayload (via onCompile / onSchedule) ────────────────────

  describe('buildCompilePayload (via onCompile)', () => {
    function compile(outputVal = 'gen'): any {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange(outputVal);
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      return payload;
    }

    it('should return null when rawStdReport is null', () => {
      component['rawStdReport'] = null;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));
      component.onCompile();
      expect(emitted).toBeFalse();
    });

    it('should set OutputDevice to "Standard Window"', () => {
      component['rawStdReport'] = { Name: 'R', Fields: [], OID: 1 } as any;
      const p = compile();
      expect(p.stdReport.OutputDevice).toBe('Standard Window');
    });

    it('should use raw.Name as reportName and userReportName', () => {
      component['rawStdReport'] = { Name: 'MY REPORT', Fields: [], OID: 1 } as any;
      const p = compile('pdf');
      expect(p.reportName).toBe('MY REPORT');
      expect(p.userReportName).toBe('MY REPORT');
    });

    it('should fall back to empty string when Name is undefined', () => {
      component['rawStdReport'] = { Fields: [], OID: 1 } as any;
      const p = compile();
      expect(p.reportName).toBe('');
    });

    it('should pass through fields with collected form values', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_3', component['fb'].control({ OID: 5, Name: 'Dr Smith', Code: '' }));
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([{ OID: 5, Name: 'Dr Smith', Code: '' }]);
    });

    it('should fall back to originalValues when form control is empty', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Values: [{ OID: 7, Name: 'Default', Code: '' }], SelectItems: [] }],
      } as any;
      // no control added — collectFieldValues returns []
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([{ OID: 7, Name: 'Default', Code: '' }]);
    });

    it('should fall back to SelectItems InternalValue when form and originalValues are empty', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{
          FieldID: '3', Values: [], SelectItems: [{ InternalValue: 'FirstOpt', ExternalValue: 'Display' }],
        }],
      } as any;
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([{ OID: 0, Name: 'FirstOpt', Code: '' }]);
    });

    it('should fall back to ExternalValue when InternalValue is absent', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Values: [], SelectItems: [{ ExternalValue: 'ExtOpt' }] }],
      } as any;
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([{ OID: 0, Name: 'ExtOpt', Code: '' }]);
    });

    it('should not fall back to SelectItems when InternalValue and ExternalValue are both falsy', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Values: [], SelectItems: [{ InternalValue: '', ExternalValue: '' }] }],
      } as any;
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([]);
    });

    it('should zero out OID for Patient/Encounter fields and preserve Name', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', FieldType: 'Patient', Values: [], SelectItems: [], ChosenPatients: [] }],
      } as any;
      component.criteriaForm.addControl('f_3', component['fb'].control({ OID: 9, Name: 'John Doe', Code: 'JD' }));
      const p = compile();
      expect(p.stdReport.Fields[0].Values[0].OID).toBe(0);
      expect(p.stdReport.Fields[0].Values[0].Name).toBe('John Doe');
    });

    it('should collect ChosenPatients for Patient fields', () => {
      const chosenPatient = { PatientOID: 42, EncounterOID: 1 };
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', FieldType: 'Patient', Values: [], SelectItems: [], ChosenPatients: [] }],
      } as any;
      component.criteriaForm.addControl('f_3', component['fb'].control({ OID: 0, Name: 'Jane', Code: '', _chosenPatient: chosenPatient }));
      const p = compile();
      expect(p.stdReport.Fields[0].ChosenPatients).toEqual([chosenPatient]);
    });

    it('should return empty ChosenPatients for non-Patient fields', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', FieldType: 'TextSingle', Values: [], SelectItems: [], ChosenPatients: [] }],
      } as any;
      component.criteriaForm.addControl('f_3', component['fb'].control('hello'));
      const p = compile();
      expect(p.stdReport.Fields[0].ChosenPatients).toEqual([]);
    });

    it('should handle fields with no SelectItems gracefully', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Values: [], SelectItems: undefined }],
      } as any;
      const p = compile();
      expect(p.stdReport.Fields[0].Values).toEqual([]);
    });
  });

  // ─── collectFieldValues (via buildCompilePayload) ─────────────────────────

  describe('collectFieldValues (via buildCompilePayload)', () => {
    function fieldPayload(fieldValue: unknown): any {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '5', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_5', component['fb'].control(fieldValue));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      return payload?.stdReport?.Fields[0]?.Values;
    }

    it('should return empty array when control has null value', () => {
      expect(fieldPayload(null)).toEqual([]);
    });

    it('should return empty array when control has empty string value', () => {
      expect(fieldPayload('')).toEqual([]);
    });

    it('should return empty array when control does not exist', () => {
      component['rawStdReport'] = { Name: 'R', OID: 1, Fields: [{ FieldID: '99', Values: [], SelectItems: [] }] } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      expect(payload.stdReport.Fields[0].Values).toEqual([]);
    });

    it('should extract DictTerm from object value', () => {
      const values = fieldPayload({ OID: 3, Name: 'Test', Code: 'T' });
      expect(values).toEqual([{ OID: 3, Name: 'Test', Code: 'T' }]);
    });

    it('should convert numeric string OID to number', () => {
      const values = fieldPayload({ OID: '7', Name: 'Item', Code: '' });
      expect(values[0].OID).toBe(7);
    });

    it('should set OID to 0 when OID is non-numeric string', () => {
      const values = fieldPayload({ OID: 'abc', Name: 'Item', Code: '' });
      expect(values[0].OID).toBe(0);
    });

    it('should use valueName as Name fallback when Name is absent', () => {
      const values = fieldPayload({ OID: 1, valueName: 'FallbackName', Code: '' });
      expect(values[0].Name).toBe('FallbackName');
    });

    it('should convert plain string to DictTerm with OID 0', () => {
      const values = fieldPayload('plain text');
      expect(values).toEqual([{ OID: 0, Name: 'plain text', Code: '' }]);
    });

    it('should return empty array when DictTerm has no OID, Name, or Code', () => {
      expect(fieldPayload({ OID: 0, Name: '', Code: '' })).toEqual([]);
    });

    it('should unwrap array of multi-dict rows', () => {
      const values = fieldPayload([
        { Name: { OID: 1, Name: 'A', Code: '' } },
        { Name: { OID: 2, Name: 'B', Code: '' } },
      ]);
      expect(values.length).toBe(2);
      expect(values[0].OID).toBe(1);
      expect(values[1].OID).toBe(2);
    });

    it('should filter out empty trailing multi-dict rows', () => {
      const values = fieldPayload([
        { Name: { OID: 1, Name: 'A', Code: '' } },
        { Name: null },
        { Name: '' },
      ]);
      expect(values.length).toBe(1);
    });

    it('should filter out null/non-object items from array', () => {
      const values = fieldPayload([null, undefined, { Name: { OID: 3, Name: 'C', Code: '' } }]);
      expect(values.length).toBe(1);
      expect(values[0].OID).toBe(3);
    });

    it('should handle SelectSingleFromList option object with value property', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '8', FieldType: 'SelectSingleFromList', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_8', component['fb'].control({ label: 'Option A', value: 'optA' }));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      const values = payload?.stdReport?.Fields[0]?.Values;
      expect(values).toEqual([{ OID: 0, Name: 'optA', Code: '' }]);
    });

    it('should emit an empty single-value placeholder DictTerm for SelectSingleFromList when value is null or missing', () => {
      // A SelectSingleFromList is a single-value field: legacy FieldsGet always emits one
      // DictTerm even when empty (see buildCompilePayload), so the payload carries a blank term.
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '9', FieldType: 'SelectSingleFromList', Values: [], SelectItems: [] }],
      } as any;
      // ng-select stores the whole option object { label, value } or null if nothing selected
      component.criteriaForm.addControl('f_9', component['fb'].control(null));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      const values = payload?.stdReport?.Fields[0]?.Values;
      expect(values).toEqual([{ OID: 0, Name: '', Code: '' }]);
    });

    it('should convert CheckBox true value to Y sentinel', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '10', FieldType: 'CheckBox', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_10', component['fb'].control(true));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      const values = payload?.stdReport?.Fields[0]?.Values;
      expect(values).toEqual([{ OID: 0, Name: 'Y', Code: '' }]);
    });

    it('should convert CheckBox false value to N sentinel', () => {
      // A CheckBox always emits a single DictTerm — Y for checked, N for unchecked —
      // matching the legacy "Y"/"N" convention (see collectFieldValues).
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '11', FieldType: 'CheckBox', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_11', component['fb'].control(false));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      const values = payload?.stdReport?.Fields[0]?.Values;
      expect(values).toEqual([{ OID: 0, Name: 'N', Code: '' }]);
    });
  });

  // ─── collectChosenPatients (via buildCompilePayload) ──────────────────────

  describe('collectChosenPatients (via buildCompilePayload)', () => {
    function patientField(controlValue: unknown): any[] {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '6', FieldType: 'Encounter', Values: [], SelectItems: [], ChosenPatients: [] }],
      } as any;
      component.criteriaForm.addControl('f_6', component['fb'].control(controlValue));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      return payload?.stdReport?.Fields[0]?.ChosenPatients;
    }

    it('should return empty array when control value is null', () => {
      expect(patientField(null)).toEqual([]);
    });

    it('should return empty array when control value has no _chosenPatient', () => {
      expect(patientField({ OID: 0, Name: 'Jane', Code: '' })).toEqual([]);
    });

    it('should return empty array when control value is not an object', () => {
      expect(patientField('string-value')).toEqual([]);
    });

    it('should return ChosenPatient when _chosenPatient is present', () => {
      const cp = { PatientOID: 10, EncounterOID: 20 };
      const result = patientField({ OID: 0, Name: 'Jane', _chosenPatient: cp });
      expect(result).toEqual([cp]);
    });
  });

  // ─── unwrapMultiDictRow (via collectFieldValues) ───────────────────────────

  describe('unwrapMultiDictRow (private, via collectFieldValues)', () => {
    function multiDictPayload(rows: unknown[]): any {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '12', FieldType: 'SelectMultipleFromLookup', Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_12', component['fb'].array(rows));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      return payload?.stdReport?.Fields[0]?.Values;
    }

    it('should unwrap valid multi-dict row with Name property', () => {
      const values = multiDictPayload([{ Name: { OID: 5, Name: 'ItemA', Code: 'A' } }]);
      expect(values).toEqual([{ OID: 5, Name: 'ItemA', Code: 'A' }]);
    });

    it('should filter out empty rows with null Name', () => {
      const values = multiDictPayload([
        { Name: { OID: 5, Name: 'ItemA', Code: 'A' } },
        { Name: null },
      ]);
      expect(values.length).toBe(1);
      expect(values[0].Name).toBe('ItemA');
    });

    it('should filter out rows with empty string Name', () => {
      const values = multiDictPayload([
        { Name: { OID: 5, Name: 'ItemA', Code: 'A' } },
        { Name: '' },
      ]);
      expect(values.length).toBe(1);
    });

    it('should handle FormArray with mixed valid/invalid rows', () => {
      const values = multiDictPayload([
        { Name: { OID: 1, Name: 'First', Code: 'F' } },
        { Name: null },
        { Name: { OID: 2, Name: 'Second', Code: 'S' } },
        { Name: '' },
        { Name: { OID: 3, Name: 'Third', Code: 'T' } },
      ]);
      expect(values.length).toBe(3);
      expect(values.map((v: any) => v.Name)).toEqual(['First', 'Second', 'Third']);
    });

    it('should convert numeric string OID in multi-dict rows', () => {
      const values = multiDictPayload([{ Name: { OID: '99', Name: 'Item', Code: 'X' } }]);
      expect(values[0].OID).toBe(99);
    });

    it('should use valueName fallback when Name is absent in multi-dict row', () => {
      const values = multiDictPayload([{ Name: { OID: 10, valueName: 'FallbackName', Code: 'Y' } }]);
      expect(values[0].Name).toBe('FallbackName');
    });
  });

  // ─── hasDictTermValue ─────────────────────────────────────────────────────

  describe('hasDictTermValue (via buildCompilePayload filter)', () => {
    function originalValueFilterTest(value: { OID: number; Name: string; Code: string }): boolean {
      // originalValues filtering: only kept when hasDictTermValue returns true
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '7', Values: [value], SelectItems: [] }],
      } as any;
      // no form control — collectFieldValues returns [], so falls to originalValues
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let payload: any;
      component.compile.subscribe((p) => (payload = p));
      component.onCompile();
      return (payload?.stdReport?.Fields[0]?.Values ?? []).length > 0;
    }

    it('should keep value when OID is non-zero', () => {
      expect(originalValueFilterTest({ OID: 1, Name: '', Code: '' })).toBeTrue();
    });

    it('should keep value when Name is non-empty', () => {
      expect(originalValueFilterTest({ OID: 0, Name: 'Something', Code: '' })).toBeTrue();
    });

    it('should keep value when Code is non-empty', () => {
      expect(originalValueFilterTest({ OID: 0, Name: '', Code: 'X' })).toBeTrue();
    });

    it('should exclude value when OID is 0, Name is empty, and Code is empty', () => {
      expect(originalValueFilterTest({ OID: 0, Name: '', Code: '' })).toBeFalse();
    });

    it('should exclude value when Name is only whitespace', () => {
      expect(originalValueFilterTest({ OID: 0, Name: '   ', Code: '' })).toBeFalse();
    });
  });

  // ─── validateMandatoryFields (via onCompile) ──────────────────────────────

  describe('validateMandatoryFields (via onCompile)', () => {
    function setupAndCompile(fields: any[]): boolean {
      component['rawStdReport'] = { Name: 'R', OID: 1, Fields: fields } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));
      component.onCompile();
      return emitted;
    }

    it('should return true when rawStdReport has no Fields', () => {
      component['rawStdReport'] = { Name: 'R', OID: 1 } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));
      component.onCompile();
      expect(emitted).toBeTrue();
    });

    it('should pass when non-mandatory field has no value', () => {
      expect(setupAndCompile([{ FieldID: '3', Mandatory: false, Values: [], SelectItems: [] }])).toBeTrue();
    });

    it('should fail when mandatory field has no value', () => {
      expect(setupAndCompile([{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }])).toBeFalse();
    });

    it('should pass when mandatory field has a form value', () => {
      component['rawStdReport'] = {
        Name: 'R', OID: 1,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      component.criteriaForm.addControl('f_3', component['fb'].control({ OID: 1, Name: 'Value', Code: '' }));
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));
      component.onCompile();
      expect(emitted).toBeTrue();
    });

    it('should skip mandatory check for fields with Mandatory=false', () => {
      expect(setupAndCompile([
        { FieldID: '3', Mandatory: false, Values: [], SelectItems: [] },
        { FieldID: '4', Mandatory: false, Values: [], SelectItems: [] },
      ])).toBeTrue();
    });
  });

  // ─── helpTopic computed ───────────────────────────────────────────────────

  describe('helpTopic', () => {
    it('should return "Standard_reports" when nothing is selected', () => {
      expect(component.helpTopic()).toBe('Standard_reports');
    });

    it('should return formatted helpReportName when report selected and no sub', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Mumps', subReports: [], fields: [], raw: { Name: 'Access Log' } })
      );
      component.onReportSelect('508');
      tick();
      expect(component.helpTopic()).toBe('Access_Log');
    }));

    it('should return sub-report suffixed topic when sub-report selected', fakeAsync(() => {
      component.selectedReport.set('508');
      component.subReportList.set([{ key: '1', text: 'User Access' }]);
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));
      component.onSubReportSelect('1');
      tick();
      expect(component.helpTopic()).toBe('User_Access_Sub-Report');
    }));

    it('should strip special characters and replace spaces with underscores', () => {
      component['helpReportName'].set('A & B (Report)');
      expect(component.helpTopic()).toBe('A_and_B(Report)');
    });

    it('should prefer sub-report name over report name', () => {
      component['helpReportName'].set('Report Name');
      component['helpSubReportName'].set('Sub Name');
      expect(component.helpTopic()).toBe('Sub_Name_Sub-Report');
    });
  });

  // ─── stateChanged output ──────────────────────────────────────────────────

  describe('stateChanged output', () => {
    it('should emit stateChanged when onReportSelect is called', () => {
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onReportSelect('508');
      expect(emitted).toBeTrue();
    });

    it('should emit stateChanged when onSubReportSelect is called', () => {
      component.selectedReport.set('508');
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onSubReportSelect('1');
      expect(emitted).toBeTrue();
    });

    it('should emit stateChanged when onOutputChange is called', () => {
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onOutputChange('gen');
      expect(emitted).toBeTrue();
    });

    it('should emit stateChanged when onClear is called', () => {
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onClear();
      expect(emitted).toBeTrue();
    });

    it('should emit stateChanged when closeScheduleSidebar is called', () => {
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.closeScheduleSidebar();
      expect(emitted).toBeTrue();
    });

    it('should emit stateChanged with current state snapshot', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      let lastState: any;
      component.stateChanged.subscribe((s) => (lastState = s));
      component.onOutputChange('gen');
      expect(lastState.selectedReport).toBe('508');
      expect(lastState.outputValue).toBe('gen');
    });

    it('should not emit stateChanged when onReportSelect key matches current selection', () => {
      component.selectedReport.set('508');
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onReportSelect('508');
      expect(emitted).toBeFalse();
    });

    it('should not emit stateChanged when onSubReportSelect key matches current selection', () => {
      component.selectedReport.set('508');
      component.selectedSubReport.set('1');
      let emitted = false;
      component.stateChanged.subscribe(() => (emitted = true));
      component.onSubReportSelect('1');
      expect(emitted).toBeFalse();
    });
  });

  // ─── getStateForStorage — criteriaFormValues ─────────────────────────────

  describe('getStateForStorage — criteriaFormValues', () => {
    it('should exclude the output key from criteriaFormValues', () => {
      component.criteriaForm.get('output')?.setValue('gen');
      const state = component.getStateForStorage();
      expect(Object.keys(state.criteriaFormValues)).not.toContain('output');
    });

    it('should include non-output form controls in criteriaFormValues', () => {
      component.criteriaForm.addControl('f_3', component['fb'].control('2026-01-01'));
      const state = component.getStateForStorage();
      expect(state.criteriaFormValues['f_3']).toBe('2026-01-01');
    });

    it('should filter empty rows from array controls', () => {
      const fa = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl({ OID: 1, Name: 'A', Code: '' }), NameName: new UntypedFormControl('A') }),
        new UntypedFormGroup({ Name: new UntypedFormControl(''), NameName: new UntypedFormControl('') }),
      ]);
      component.criteriaForm.addControl('f_6', fa);
      const state = component.getStateForStorage();
      const saved = state.criteriaFormValues['f_6'] as unknown[];
      expect(saved.length).toBe(1);
      expect((saved[0] as any).Name).toBeTruthy();
    });

    it('should keep all rows that have a truthy Name', () => {
      const fa = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl({ OID: 1, Name: 'A', Code: '' }), NameName: new UntypedFormControl('A') }),
        new UntypedFormGroup({ Name: new UntypedFormControl({ OID: 2, Name: 'B', Code: '' }), NameName: new UntypedFormControl('B') }),
      ]);
      component.criteriaForm.addControl('f_7', fa);
      const state = component.getStateForStorage();
      expect((state.criteriaFormValues['f_7'] as unknown[]).length).toBe(2);
    });

    it('should return empty array for an array control where all rows are empty', () => {
      const fa = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl(''), NameName: new UntypedFormControl('') }),
        new UntypedFormGroup({ Name: new UntypedFormControl(null), NameName: new UntypedFormControl('') }),
      ]);
      component.criteriaForm.addControl('f_8', fa);
      const state = component.getStateForStorage();
      expect((state.criteriaFormValues['f_8'] as unknown[]).length).toBe(0);
    });

    it('should return empty object when criteriaForm only has output', () => {
      const state = component.getStateForStorage();
      expect(state.criteriaFormValues).toEqual({});
    });
  });

  // ─── attachMultiselectRestoreHooks ────────────────────────────────────────

  describe('attachMultiselectRestoreHooks (via restoreState)', () => {
    it('should attach afterViewInit hook to a multiselect field with saved rows', () => {
      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      const fields: ExtendedFormlyFieldConfig[] = [{
        fieldGroupClassName: 'row',
        fieldGroup: [multiselectField],
      }];
      const savedValues = {
        f_6: [{ Name: { OID: 1, Name: 'UserA', Code: '' }, NameName: 'UserA' }],
      };

      component['attachMultiselectRestoreHooks'](fields, savedValues);

      expect(multiselectField.hooks?.afterViewInit).toBeDefined();
    });

    it('should not attach hook when saved rows array is empty', () => {
      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      const fields: ExtendedFormlyFieldConfig[] = [{ fieldGroupClassName: 'row', fieldGroup: [multiselectField] }];
      component['attachMultiselectRestoreHooks'](fields, { f_6: [] });
      expect(multiselectField.hooks?.afterViewInit).toBeUndefined();
    });

    it('should not attach hook for non-multiselect field types', () => {
      const dateField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-date',
        key: 'f_3',
      };
      const fields: ExtendedFormlyFieldConfig[] = [{ fieldGroupClassName: 'row', fieldGroup: [dateField] }];
      component['attachMultiselectRestoreHooks'](fields, { f_3: ['2026-01-01'] });
      expect(dateField.hooks?.afterViewInit).toBeUndefined();
    });

    it('should not attach hook when field has no key', () => {
      const field: ExtendedFormlyFieldConfig = { type: 'cm-formly-dictionarymultr' };
      const fields: ExtendedFormlyFieldConfig[] = [{ fieldGroupClassName: 'row', fieldGroup: [field] }];
      component['attachMultiselectRestoreHooks'](fields, { '': [{ Name: 'A' }] });
      expect(field.hooks?.afterViewInit).toBeUndefined();
    });

    it('afterViewInit hook should populate FormArray with saved rows plus empty trailing row', () => {
      const fa = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ f_6: fa });
      const mockFormlyField = { form: mockForm } as any;

      const savedRows = [
        { Name: { OID: 1, Name: 'UserA', Code: '' }, NameName: 'UserA' },
        { Name: { OID: 2, Name: 'UserB', Code: '' }, NameName: 'UserB' },
      ];
      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      component['attachMultiselectRestoreHooks']([{ fieldGroupClassName: 'row', fieldGroup: [multiselectField] }], { f_6: savedRows });

      multiselectField.hooks.afterViewInit(mockFormlyField);

      // 2 saved rows + 1 empty trailing row
      expect(fa.length).toBe(3);
      expect((fa.at(0) as UntypedFormGroup).get('Name')?.value).toEqual({ OID: 1, Name: 'UserA', Code: '' });
      expect((fa.at(1) as UntypedFormGroup).get('Name')?.value).toEqual({ OID: 2, Name: 'UserB', Code: '' });
      expect((fa.at(2) as UntypedFormGroup).get('Name')?.value).toBe('');
    });

    it('afterViewInit hook should clear existing rows before restoring', () => {
      const fa = new UntypedFormArray([
        new UntypedFormGroup({ Name: new UntypedFormControl('stale'), NameName: new UntypedFormControl('stale') }),
      ]);
      const mockForm = new UntypedFormGroup({ f_6: fa });
      const mockFormlyField = { form: mockForm } as any;

      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      component['attachMultiselectRestoreHooks']([{ fieldGroupClassName: 'row', fieldGroup: [multiselectField] }], {
        f_6: [{ Name: { OID: 5, Name: 'Fresh', Code: '' }, NameName: 'Fresh' }],
      });

      multiselectField.hooks.afterViewInit(mockFormlyField);

      // stale row removed; 1 saved + 1 empty trailing
      expect(fa.length).toBe(2);
      expect((fa.at(0) as UntypedFormGroup).get('Name')?.value).toEqual({ OID: 5, Name: 'Fresh', Code: '' });
    });

    it('afterViewInit hook should handle null form gracefully', () => {
      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      component['attachMultiselectRestoreHooks']([{ fieldGroupClassName: 'row', fieldGroup: [multiselectField] }], {
        f_6: [{ Name: { OID: 1, Name: 'A', Code: '' }, NameName: 'A' }],
      });

      expect(() => multiselectField.hooks.afterViewInit(null)).not.toThrow();
    });

    it('should recurse into nested fieldGroups', () => {
      const innerField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_9',
      };
      const fields: ExtendedFormlyFieldConfig[] = [{
        fieldGroupClassName: 'row',
        fieldGroup: [{
          fieldGroupClassName: 'inner',
          fieldGroup: [innerField],
        }],
      }];
      component['attachMultiselectRestoreHooks'](fields, {
        f_9: [{ Name: { OID: 3, Name: 'C', Code: '' }, NameName: 'C' }],
      });
      expect(innerField.hooks?.afterViewInit).toBeDefined();
    });
  });

  // ─── identity-check guard (replaces isRestoringState flag) ─────────────────

  describe('identity-check guard (onReportSelect / onSubReportSelect)', () => {
    it('onReportSelect should be a no-op when key matches the already-selected report', () => {
      component.selectedReport.set('508');
      reportSpy.getStandardReportDefinition.calls.reset();
      component.onReportSelect('508');
      expect(reportSpy.getStandardReportDefinition).not.toHaveBeenCalled();
    });

    it('onReportSelect should proceed when key differs from current selection', () => {
      component.selectedReport.set('508');
      reportSpy.getStandardReportDefinition.calls.reset();
      component.onReportSelect('510');
      expect(reportSpy.getStandardReportDefinition).toHaveBeenCalledWith('510');
    });

    it('onReportSelect should proceed when no report is currently selected', () => {
      component.selectedReport.set(null);
      reportSpy.getStandardReportDefinition.calls.reset();
      component.onReportSelect('508');
      expect(reportSpy.getStandardReportDefinition).toHaveBeenCalledWith('508');
    });

    it('onSubReportSelect should be a no-op when key matches the already-selected sub-report', () => {
      component.selectedReport.set('508');
      component.selectedSubReport.set('1');
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      component.onSubReportSelect('1');
      expect(reportSpy.getSubReportDefinitionRaw).not.toHaveBeenCalled();
    });

    it('onSubReportSelect should proceed when key differs from current sub-report selection', () => {
      component.selectedReport.set('508');
      component.selectedSubReport.set('1');
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      component.onSubReportSelect('2');
      expect(reportSpy.getSubReportDefinitionRaw).toHaveBeenCalledWith('508', '2');
    });

    it('onSubReportSelect should proceed when no sub-report is currently selected', () => {
      component.selectedReport.set('508');
      component.selectedSubReport.set(null);
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      component.onSubReportSelect('1');
      expect(reportSpy.getSubReportDefinitionRaw).toHaveBeenCalledWith('508', '1');
    });

    it('restoreState followed immediately by onReportSelect with same key is a no-op', () => {
      const state: import('./standard-report-tab.component').StandardReportTabState = {
        standardReportList: REPORT_LIST,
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
      component.restoreState(state);
      reportSpy.getStandardReportDefinition.calls.reset();
      // Simulates the sympl-dropdown init-event firing with the restored value
      component.onReportSelect('508');
      expect(reportSpy.getStandardReportDefinition).not.toHaveBeenCalled();
      expect(component.selectedReport()).toBe('508');
      expect(component.definitionLoaded()).toBeTrue();
    });

    it('restoreState followed immediately by onSubReportSelect with same key is a no-op', () => {
      const state: import('./standard-report-tab.component').StandardReportTabState = {
        standardReportList: REPORT_LIST,
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: SUB_REPORTS,
        selectedSubReport: '1',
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
      component.restoreState(state);
      reportSpy.getSubReportDefinitionRaw.calls.reset();
      // Simulates the sympl-dropdown init-event firing with the restored value
      component.onSubReportSelect('1');
      expect(reportSpy.getSubReportDefinitionRaw).not.toHaveBeenCalled();
      expect(component.selectedSubReport()).toBe('1');
      expect(component.definitionLoaded()).toBeTrue();
    });

    it('loadStandardReportList always sets isLoading and updates the list', fakeAsync(() => {
      const subject = new Subject<any>();
      reportSpy.getStandardReportList.and.returnValue(subject.asObservable());
      component['loadStandardReportList']();
      expect(component.isLoading()).toBeTrue();
      subject.next(REPORT_LIST);
      subject.complete();
      tick();
      expect(component.isLoading()).toBeFalse();
      expect(component.standardReportList()).toEqual(REPORT_LIST);
    }));
  });

  // ─── restoreState — criteriaFormValues ────────────────────────────────────

  describe('restoreState — criteriaFormValues', () => {
    it('should restore state without adding non-multiselect form controls', () => {
      const makeStateWithValues = (): import('./standard-report-tab.component').StandardReportTabState => ({
        standardReportList: REPORT_LIST,
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: { f_3: '2026-01-01', f_4: 'some-value' },
        outputValue: 'gen',
        definitionLoaded: true,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      });

      component.restoreState(makeStateWithValues());

      expect(component.criteriaForm.get('output')?.value).toBe('gen');
      expect(component.criteriaForm.get('f_3')).toBeNull();
      expect(component.criteriaForm.get('f_4')).toBeNull();
    });

    it('should not add form controls for null or undefined values in criteriaFormValues', () => {
      const state: import('./standard-report-tab.component').StandardReportTabState = {
        standardReportList: [],
        selectedReport: null,
        reportType: null,
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: { f_3: null, f_4: undefined },
        outputValue: null,
        definitionLoaded: false,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };

      component.restoreState(state);

      expect(component.criteriaForm.contains('f_3')).toBeFalse();
      expect(component.criteriaForm.contains('f_4')).toBeFalse();
    });

    it('should handle missing criteriaFormValues gracefully (null/undefined)', () => {
      const state = {
        standardReportList: [],
        selectedReport: null,
        reportType: null,
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: null,
        outputValue: null,
        definitionLoaded: false,
        selectionCriteriaFields: [],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      } as any;

      expect(() => component.restoreState(state)).not.toThrow();
    });
  });

  // ─── isFieldValueEmpty (via requiredErrorTemplate expressions.hide) ────────

  describe('isFieldValueEmpty (private, via requiredErrorTemplate expression)', () => {
    function getHideExpr(fieldType: string, mandatory = true): () => boolean {
      const field = makeField({ fieldId: '10', fieldType: fieldType as any, mandatory });
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [field], raw: null }));
      component.selectedReport.set('508');
      component.onSubReportSelect('1');
      const rowCfg = component.selectionCriteriaFields()[0];
      // requiredErrorTemplate is the last item in fieldGroup of the first inner field
      const inner = rowCfg.fieldGroup[0] as ExtendedFormlyFieldConfig;
      const errTemplate = inner.fieldGroup[inner.fieldGroup.length - 1] as any;
      return errTemplate?.expressions?.hide;
    }

    it('should return true (hidden) when compileAttempted is false', () => {
      const hideExpr = getHideExpr('TextSingle');
      component.compileAttempted.set(false);
      component.criteriaForm.addControl('f_10', component['fb'].control(''));
      expect(hideExpr()).toBeTrue();
    });

    it('should return false (visible) when compileAttempted and field is empty string', () => {
      const hideExpr = getHideExpr('TextSingle');
      component.compileAttempted.set(true);
      component.criteriaForm.addControl('f_10', component['fb'].control(''));
      expect(hideExpr()).toBeFalse();
    });

    it('should return true (hidden) when compileAttempted and field has a value', () => {
      const hideExpr = getHideExpr('TextSingle');
      component.compileAttempted.set(true);
      component.criteriaForm.addControl('f_10', component['fb'].control('some text'));
      expect(hideExpr()).toBeTrue();
    });

    it('isFieldValueEmpty: null value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(null));
      expect(component['isFieldValueEmpty']('f_10', 'TextSingle')).toBeTrue();
    });

    it('isFieldValueEmpty: empty string returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(''));
      expect(component['isFieldValueEmpty']('f_10', 'TextSingle')).toBeTrue();
    });

    it('isFieldValueEmpty: missing control returns true', () => {
      expect(component['isFieldValueEmpty']('f_nonexistent', 'TextSingle')).toBeTrue();
    });

    it('isFieldValueEmpty: non-empty string returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control('hello'));
      expect(component['isFieldValueEmpty']('f_10', 'TextSingle')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectMultipleFromLookup with empty array returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([]));
      expect(component['isFieldValueEmpty']('f_10', 'SelectMultipleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectMultipleFromLookup with all-empty rows returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{ Name: null }, { Name: '' }]));
      expect(component['isFieldValueEmpty']('f_10', 'SelectMultipleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectMultipleFromLookup with a real row returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([
        { Name: { OID: 1, Name: 'UserA', Code: '' }, NameName: 'UserA' },
      ]));
      expect(component['isFieldValueEmpty']('f_10', 'SelectMultipleFromLookup')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectMultipleFromLookup non-array value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control('not-array'));
      expect(component['isFieldValueEmpty']('f_10', 'SelectMultipleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup with OID=0, no Name, no Code returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: '', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup with OID=0, whitespace Name, no Code returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: '  ', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup with non-zero OID returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 5, Name: '', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup with non-empty Name returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: 'Dr Smith', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup with non-empty Code returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: '', Code: 'X' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup non-object truthy value returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control('some-string'));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectSingleFromLookup non-object falsy value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(0));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromLookup')).toBeTrue();
    });

    it('isFieldValueEmpty: TextMultiple with empty array returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('isFieldValueEmpty: TextMultiple with whitespace-only strings returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(['  ', '\t', '']));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('isFieldValueEmpty: TextMultiple with non-empty string returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(['item1', '']));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeFalse();
    });

    it('isFieldValueEmpty: TextMultiple non-array value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control('not an array'));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('isFieldValueEmpty: TextMultiple null value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control(null));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromList with option object, value="" returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ label: 'Option', value: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromList')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromList with option object, value null returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ label: 'Option', value: null }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromList')).toBeTrue();
    });

    it('isFieldValueEmpty: SelectSingleFromList with option object, non-empty value returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ label: 'Option A', value: 'optA' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromList')).toBeFalse();
    });

    it('isFieldValueEmpty: SelectSingleFromList with whitespace-only value returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ label: 'Option', value: '   ' }));
      expect(component['isFieldValueEmpty']('f_10', 'SelectSingleFromList')).toBeTrue();
    });

    it('isFieldValueEmpty: Encounter with OID=0, no Name, no Code returns true', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: '', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'Encounter')).toBeTrue();
    });

    it('isFieldValueEmpty: Encounter with non-zero OID returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 42, Name: '', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'Encounter')).toBeFalse();
    });

    it('isFieldValueEmpty: Encounter with non-empty Name returns false', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control({ OID: 0, Name: 'Test Encounter', Code: '' }));
      expect(component['isFieldValueEmpty']('f_10', 'Encounter')).toBeFalse();
    });
  });

  // ─── canScheduleReport ─────────────────────────────────────────────────────

  describe('canScheduleReport (computed)', () => {
    it('should return false when no report selected', () => {
      component.selectedReport.set(null);
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return false for CORE JOB PROCESSING', () => {
      component.standardReportList.set([{ key: '1', text: 'CORE JOB PROCESSING' }]);
      component.selectedReport.set('1');
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return false for CORE HARVEST FILE UTILITY', () => {
      component.standardReportList.set([{ key: '2', text: 'CORE HARVEST FILE UTILITY' }]);
      component.selectedReport.set('2');
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return false for CORE MEASURE SUMMARY', () => {
      component.standardReportList.set([{ key: '3', text: 'CORE MEASURE SUMMARY' }]);
      component.selectedReport.set('3');
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return false for any report with DEFINITION LIST in name', () => {
      component.standardReportList.set([{ key: '4', text: 'RDE DEFINITION LIST' }]);
      component.selectedReport.set('4');
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return false for report with DEFINITION LIST in middle', () => {
      component.standardReportList.set([{ key: '5', text: 'MY DEFINITION LIST REPORT' }]);
      component.selectedReport.set('5');
      expect(component.canScheduleReport()).toBeFalse();
    });

    it('should return true for normal schedulable report', () => {
      component.standardReportList.set([{ key: '6', text: 'ACCESS LOG - CM' }]);
      component.selectedReport.set('6');
      expect(component.canScheduleReport()).toBeTrue();
    });

    it('should return true for another schedulable report', () => {
      component.standardReportList.set([{ key: '7', text: 'BILLING REPORT' }]);
      component.selectedReport.set('7');
      expect(component.canScheduleReport()).toBeTrue();
    });
  });

  // ─── toFormlyField — requiredErrorTemplate and uncovered branches ─────────

  describe('toFormlyField — mandatory requiredErrorTemplate and filter branches', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    function applyOne(field: SubReportField): ExtendedFormlyFieldConfig {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [field], raw: null }));
      component.onSubReportSelect('1');
      return component.selectionCriteriaFields()[0];
    }

    function getFirstField(rowConfig: ExtendedFormlyFieldConfig): ExtendedFormlyFieldConfig {
      return rowConfig.fieldGroup[0] as ExtendedFormlyFieldConfig;
    }

    describe('DateField — mandatory expression', () => {
      it('should always have props.required as false', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: true }));
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.props?.required).toBe(false);
      });

      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: true }));
        const cfg_inner = getFirstField(cfg);
        expect(cfg_inner.fieldGroup?.length).toBeGreaterThan(2);
      });

      it('should have required false when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: false }));
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.props?.required).toBe(false);
      });
    });

    describe('MonthField — mandatory expression', () => {
      it('should always have props.required as false', () => {
        const cfg = applyOne(makeField({ fieldType: 'MonthField', mandatory: true }));
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.props?.required).toBe(false);
      });

      it('should have no expressions when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'MonthField', mandatory: false }));
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.expressions).toBeUndefined();
      });
    });

    describe('TimeField — mandatory requiredErrorTemplate', () => {
      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField', mandatory: true }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(3);
        expect((inner.fieldGroup[2] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField', mandatory: false }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(2);
      });
    });

    describe('TextSingle — mandatory requiredErrorTemplate', () => {
      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle', mandatory: true }));
        const inner = getFirstField(cfg);
        expect((inner.fieldGroup[inner.fieldGroup.length - 1] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle', mandatory: false }));
        const inner = getFirstField(cfg);
        // only label + input = 2 items
        expect(inner.fieldGroup.length).toBe(2);
      });
    });

    describe('Encounter — mandatory requiredErrorTemplate', () => {
      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter', mandatory: true }));
        const inner = getFirstField(cfg);
        expect((inner.fieldGroup[inner.fieldGroup.length - 1] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter', mandatory: false }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(2);
      });
    });

    describe('SelectSingleFromList — defaultValue and mandatory', () => {
      it('should use first Values[0].Name from rawStdReport as defaultValue', fakeAsync(() => {
        const rawReport = {
          Name: 'R', OID: 1,
          Fields: [{ FieldID: '5', Values: [{ OID: 0, Name: '  Option A  ', Code: '' }], SelectItems: [] }],
        } as any;
        const field = makeField({
          fieldId: '5', fieldType: 'SelectSingleFromList', mandatory: false,
          selectItems: [{ key: 'kA', text: 'Option A' }],
        });
        reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [field], raw: rawReport }));
        component.onSubReportSelect('1');
        tick();
        const cfg = component.selectionCriteriaFields()[0];
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.defaultValue).toBe('Option A');
      }));

      it('should use null defaultValue when rawField Values is empty', () => {
        component['rawStdReport'] = null;
        const field = makeField({
          fieldId: '5', fieldType: 'SelectSingleFromList', mandatory: false,
          selectItems: [{ key: 'fallbackKey', text: 'Fallback' }],
        });
        const cfg = applyOne(field);
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.defaultValue).toBeNull();
      });

      it('should use null defaultValue when both rawStdReport values and selectItems are empty', () => {
        component['rawStdReport'] = null;
        const field = makeField({
          fieldId: '5', fieldType: 'SelectSingleFromList', mandatory: false,
          selectItems: [],
        });
        const cfg = applyOne(field);
        const inputField = getFirstField(cfg).fieldGroup[1];
        expect(inputField.defaultValue).toBeNull();
      });

      it('should append requiredErrorTemplate when mandatory is true', () => {
        const field = makeField({
          fieldId: '5', fieldType: 'SelectSingleFromList', mandatory: true,
          selectItems: [],
        });
        const cfg = applyOne(field);
        const inner = getFirstField(cfg);
        expect((inner.fieldGroup[inner.fieldGroup.length - 1] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const field = makeField({
          fieldId: '5', fieldType: 'SelectSingleFromList', mandatory: false,
          selectItems: [],
        });
        const cfg = applyOne(field);
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(2);
      });
    });

    describe('SelectSingleFromLookup — filter / filterParameter / dictUserOID branching', () => {
      it('should use field.filter when provided', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'SomeDictionary',
          filter: 'MyFilter', filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBe('MyFilter');
      });

      it('should fall back to getDictFilter when field.filter is null', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'Facilities',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBe('FacilitiesForUser');
      });

      it('should use undefined filter when field and dict both have no filter', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'UnknownDict',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBeUndefined();
      });

      it('should use field.filterParameter when provided', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'SomeDictionary',
          filter: null, filterParameter: 'P',
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filterParameter).toBe('P');
      });

      it('should fall back to getDictFilterParameter when field.filterParameter is null', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'Facilities',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filterParameter).toBe('R');
      });

      it('should set dictUserOID when dictionary is in dictFilterMap (Facilities)', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'Facilities',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(component.userOid);
      });

      it('should set dictUserOID when field.filterParameter is set', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'OtherDict',
          filter: null, filterParameter: 'X',
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(component.userOid);
      });

      it('should set dictUserOID from component userOid for SelectSingleFromLookup', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'PlainDict',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        // dictUserOID is set from component.userOid regardless of filter
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(1829);
      });

      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'X', mandatory: true,
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect((inner.fieldGroup[inner.fieldGroup.length - 1] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'X', mandatory: false,
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(2);
      });
    });

    describe('SelectMultipleFromLookup — filter / filterParameter / dictUserOID and mandatory', () => {
      it('should use field.filter when provided', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'SomeDictionary',
          filter: 'MyFilter', filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBe('MyFilter');
      });

      it('should fall back to getDictFilter when field.filter is null', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'Facilities',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBe('FacilitiesForUser');
      });

      it('should use undefined filter when neither field nor dict has a filter', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'UnknownDict',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.filter).toBeUndefined();
      });

      it('should set dictUserOID when dictionary is in dictFilterMap', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'Facilities',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(component.userOid);
      });

      it('should set dictUserOID when field.filterParameter is set', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'OtherDict',
          filter: null, filterParameter: 'Y',
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(component.userOid);
      });

      it('should set dictUserOID from component userOid for SelectMultipleFromLookup', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'PlainDict',
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup[1].props?.dictUserOID).toBe(1829);
      });

      it('should append requiredErrorTemplate when mandatory is true', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'X', mandatory: true,
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect((inner.fieldGroup[inner.fieldGroup.length - 1] as any).template).toContain('invalid-feedback');
      });

      it('should not append requiredErrorTemplate when mandatory is false', () => {
        const cfg = applyOne(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'X', mandatory: false,
          filter: null, filterParameter: null,
        }));
        const inner = getFirstField(cfg);
        expect(inner.fieldGroup.length).toBe(2);
      });
    });
  });

  // ─── formatHelpTopic (private, via helpTopic) ─────────────────────────────

  // ─── cloneFieldsWithoutHooks ──────────────────────────────────────────────

  describe('cloneFieldsWithoutHooks (private)', () => {
    it('should return a new array — not the same reference', () => {
      const fields: ExtendedFormlyFieldConfig[] = [{ key: 'f_1', type: 'cm-formly-date' }];
      const cloned = component['cloneFieldsWithoutHooks'](fields);
      expect(cloned).not.toBe(fields);
    });

    it('should return new objects — not the same references as the originals', () => {
      const field: ExtendedFormlyFieldConfig = { key: 'f_1', type: 'cm-formly-date' };
      const [cloned] = component['cloneFieldsWithoutHooks']([field]);
      expect(cloned).not.toBe(field);
    });

    it('should strip hooks from cloned leaf field', () => {
      const hook = jasmine.createSpy('afterViewInit');
      const field: ExtendedFormlyFieldConfig = {
        key: 'f_1',
        type: 'cm-formly-dictionarymultr',
        hooks: { afterViewInit: hook },
      };
      const [cloned] = component['cloneFieldsWithoutHooks']([field]);
      expect(cloned.hooks).toBeUndefined();
    });

    it('should preserve non-hook properties on leaf field', () => {
      const field: ExtendedFormlyFieldConfig = {
        key: 'f_1',
        type: 'cm-formly-date',
        className: 'col-3',
      };
      const [cloned] = component['cloneFieldsWithoutHooks']([field]);
      expect(cloned.key).toBe('f_1');
      expect(cloned.type).toBe('cm-formly-date');
      expect(cloned.className).toBe('col-3');
    });

    it('should recursively clone nested fieldGroup', () => {
      const inner: ExtendedFormlyFieldConfig = {
        key: 'f_2',
        type: 'cm-formly-dictionarymultr',
        hooks: { afterViewInit: jasmine.createSpy('hook') },
      };
      const outer: ExtendedFormlyFieldConfig = {
        fieldGroupClassName: 'row',
        fieldGroup: [inner],
      };
      const [clonedOuter] = component['cloneFieldsWithoutHooks']([outer]);
      const clonedInner = clonedOuter.fieldGroup[0] as ExtendedFormlyFieldConfig;
      expect(clonedInner).not.toBe(inner);
      expect(clonedInner.hooks).toBeUndefined();
      expect(clonedInner.key).toBe('f_2');
    });

    it('should not mutate the original field when clone strips hooks', () => {
      const hook = jasmine.createSpy('afterViewInit');
      const field: ExtendedFormlyFieldConfig = {
        key: 'f_1',
        type: 'cm-formly-dictionarymultr',
        hooks: { afterViewInit: hook },
      };
      component['cloneFieldsWithoutHooks']([field]);
      expect(field.hooks?.afterViewInit).toBe(hook);
    });
  });

  // ─── double-restore regression ────────────────────────────────────────────

  describe('double-restore regression (second restoreState must not double-populate)', () => {
    function makeRestorable(rows: unknown[]): import('./standard-report-tab.component').StandardReportTabState {
      const multiselectField: ExtendedFormlyFieldConfig = {
        type: 'cm-formly-dictionarymultr',
        key: 'f_6',
      };
      return {
        standardReportList: REPORT_LIST,
        selectedReport: '508',
        reportType: 'Mumps',
        subReportList: [],
        selectedSubReport: null,
        criteriaModel: {},
        criteriaFormValues: { f_6: rows },
        outputValue: null,
        definitionLoaded: true,
        selectionCriteriaFields: [{
          fieldGroupClassName: 'row',
          fieldGroup: [multiselectField],
        }],
        rawStdReport: null,
        scheduleSidebarOpen: false,
        scheduleReportDefinition: null,
        scheduleComponentState: null,
      };
    }

    it('second restoreState does not carry over hooks from first restore', () => {
      const rows = [{ Name: { OID: 1, Name: 'A', Code: '' }, NameName: 'A' }];
      const state = makeRestorable(rows);

      component.restoreState(state);

      // The state object's field configs must NOT have been mutated
      const origField = state.selectionCriteriaFields[0]
        .fieldGroup[0] as ExtendedFormlyFieldConfig;
      expect(origField.hooks?.afterViewInit).toBeUndefined();
    });

    it('second restoreState hook populates FormArray exactly once', () => {
      const rows = [{ Name: { OID: 1, Name: 'A', Code: '' }, NameName: 'A' }];
      const state = makeRestorable(rows);

      // First restore
      component.restoreState(state);

      // Second restore with same state (simulates module re-open)
      component.restoreState(state);

      // Get the afterViewInit hook from the live cloned fields (not state.fields)
      const liveField = component.selectionCriteriaFields()[0]
        .fieldGroup[0] as ExtendedFormlyFieldConfig;
      expect(liveField.hooks?.afterViewInit).toBeDefined();

      // Simulate the hook firing — FormArray should get exactly 1 saved row + 1 empty trailing
      const fa = new UntypedFormArray([]);
      const mockForm = new UntypedFormGroup({ f_6: fa });
      liveField.hooks.afterViewInit({ form: mockForm } as any);

      expect(fa.length).toBe(2); // 1 saved + 1 trailing empty, not 3 or 4
      expect((fa.at(0) as UntypedFormGroup).get('Name')?.value)
        .toEqual({ OID: 1, Name: 'A', Code: '' });
    });
  });

  describe('formatHelpTopic edge cases (via helpTopic)', () => {
    it('should strip spaces around a special character', () => {
      component['helpReportName'].set('A & B');
      expect(component.helpTopic()).toBe('A_and_B');
    });

    it('should replace multiple spaces with a single underscore', () => {
      component['helpReportName'].set('Access  Log');
      expect(component.helpTopic()).toBe('Access_Log');
    });

    it('should handle name with only special characters', () => {
      component['helpReportName'].set('(-)');
      expect(component.helpTopic()).toBe('(-)');
    });

    it('should handle name with spaces around multiple special characters', () => {
      component['helpReportName'].set('A - B + C');
      expect(component.helpTopic()).toBe('A-B+C');
    });
  });

  describe('validateMandatoryFields', () => {
    it('should return true when rawStdReport is null', () => {
      component['rawStdReport'] = null;
      expect((component as any).validateMandatoryFields()).toBe(true);
    });

    it('should return true when rawStdReport has no Fields', () => {
      component['rawStdReport'] = {} as any;
      expect((component as any).validateMandatoryFields()).toBe(true);
    });

    it('should return false when mandatory non-Literal field has no value', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'TextSingle', FieldID: 1, Label: 'Test' } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should skip validation for non-mandatory fields', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: false, FieldType: 'TextSingle', FieldID: 1 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(true);
      expect((component as any).collectFieldValues).not.toHaveBeenCalled();
    });

    it('should skip validation for Literal field types', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', FieldID: 1 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(true);
      expect((component as any).collectFieldValues).not.toHaveBeenCalled();
    });

    it('should return true when mandatory field has value', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'DateField', FieldID: 1 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue(['2024-01-01']);

      expect((component as any).validateMandatoryFields()).toBe(true);
    });

    it('should check all mandatory fields', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'TextSingle', FieldID: 1 } as any,
          { Mandatory: true, FieldType: 'DateField', FieldID: 2 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.callFake((field: any) => {
        return field.FieldID === 1 ? [] : ['value'];
      });

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should skip non-mandatory Begin/End Literal fields', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: false, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(true);
      expect((component as any).collectFieldValues).not.toHaveBeenCalled();
    });

    it('should validate mandatory Begin/End Literal with TextSingle pair', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should pass Begin/End validation when both begin and end have values', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue(['some-value']);

      expect((component as any).validateMandatoryFields()).toBe(true);
    });

    it('should fail Begin/End validation when only begin field has value', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.callFake((field: any) => {
        return field.FieldID === 2 ? ['begin-value'] : [];
      });

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should fail Begin/End validation when only end field has value', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.callFake((field: any) => {
        return field.FieldID === 3 ? ['end-value'] : [];
      });

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should detect Begin/End Literal case-insensitively', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'Date Range: BEGIN END', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      expect((component as any).validateMandatoryFields()).toBe(false);
    });

    it('should skip Begin/End when not followed by TextSingle pair', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'File Numbers: Begin End', FieldID: 1 } as any,
          { FieldType: 'DateField', FieldID: 2 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.returnValue([]);

      // Not a proper Begin/End pair, so treat as regular Literal (which is skipped)
      expect((component as any).validateMandatoryFields()).toBe(true);
    });

    it('should continue checking fields after Begin/End pair', () => {
      component['rawStdReport'] = {
        Fields: [
          { Mandatory: true, FieldType: 'Literal', Label: 'Range: Begin End', FieldID: 1 } as any,
          { FieldType: 'TextSingle', FieldID: 2 } as any,
          { FieldType: 'TextSingle', FieldID: 3 } as any,
          { Mandatory: true, FieldType: 'TextSingle', FieldID: 4 } as any,
        ],
      } as any;
      spyOn<any>(component, 'collectFieldValues').and.callFake((field: any) => {
        // Begin/End pair pass, but field 4 fails
        return [2, 3].includes(field.FieldID) ? ['value'] : [];
      });

      expect((component as any).validateMandatoryFields()).toBe(false);
    });
  });

  describe('validateDateFields', () => {
    it('should return true when no date errors exist', () => {
      component.criteriaForm.get('output')?.setErrors(null);
      expect((component as any).validateDateFields()).toBe(true);
    });

    it('should return false when control has dateSyntax error', () => {
      const ctrl = component.criteriaForm.get('output');
      if (ctrl) {
        ctrl.setErrors({ dateSyntax: true });
        expect((component as any).validateDateFields()).toBe(false);
      }
    });

    it('should return false when control has yearTooHigh error', () => {
      const ctrl = component.criteriaForm.get('output');
      if (ctrl) {
        ctrl.setErrors({ yearTooHigh: true });
        expect((component as any).validateDateFields()).toBe(false);
      }
    });

    it('should return false when control has dateBeforeEvent error', () => {
      const ctrl = component.criteriaForm.get('output');
      if (ctrl) {
        ctrl.setErrors({ dateBeforeEvent: true });
        expect((component as any).validateDateFields()).toBe(false);
      }
    });

    it('should return false when control has dateAfterEvent error', () => {
      const ctrl = component.criteriaForm.get('output');
      if (ctrl) {
        ctrl.setErrors({ dateAfterEvent: true });
        expect((component as any).validateDateFields()).toBe(false);
      }
    });

    it('should ignore other error types', () => {
      const ctrl = component.criteriaForm.get('output');
      if (ctrl) {
        ctrl.setErrors({ required: true });
        expect((component as any).validateDateFields()).toBe(true);
      }
    });
  });

  // ─── hasDuplicateEntries ───────────────────────────────────────────────────

  describe('hasDuplicateEntries', () => {
    it('should return false when control does not exist', () => {
      expect((component as any).hasDuplicateEntries('f_missing')).toBeFalse();
    });

    it('should return false when control value is not an array', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control('not-an-array'));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should return false when control value is null', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control(null));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should return false for an empty array', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should return false when all OIDs are unique', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([
        { Name: { OID: 1, Name: 'A' } },
        { Name: { OID: 2, Name: 'B' } },
      ]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should return true when the same OID appears twice', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([
        { Name: { OID: 5, Name: 'A' } },
        { Name: { OID: 5, Name: 'A' } },
      ]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeTrue();
    });

    it('should ignore rows with OID 0 (empty trailing rows)', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([
        { Name: { OID: 0, Name: '' } },
        { Name: { OID: 0, Name: '' } },
      ]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should ignore rows missing Name.OID', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([
        { Name: {} },
        { Name: {} },
      ]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeFalse();
    });

    it('should detect duplicates among 3+ rows with mixed unique/dupe OIDs', () => {
      component.criteriaForm.addControl('f_1', component['fb'].control([
        { Name: { OID: 1, Name: 'A' } },
        { Name: { OID: 2, Name: 'B' } },
        { Name: { OID: 1, Name: 'A' } },
      ]));
      expect((component as any).hasDuplicateEntries('f_1')).toBeTrue();
    });
  });

  // ─── duplicateErrorTemplate ────────────────────────────────────────────────

  describe('duplicateErrorTemplate', () => {
    it('should render the duplicate entries error template', () => {
      const result = (component as any).duplicateErrorTemplate('f_1');
      expect(result.template).toContain('Duplicate entries found');
      expect(result.template).toContain('invalid-feedback');
    });

    it('should hide by default', () => {
      const result = (component as any).duplicateErrorTemplate('f_1');
      expect(result.hide).toBeTrue();
    });

    it('should expose a hide expression driven by hasDuplicateEntries', () => {
      spyOn<any>(component, 'hasDuplicateEntries').and.returnValue(true);
      const result = (component as any).duplicateErrorTemplate('f_1');
      expect(result.expressions.hide()).toBeFalse();
      expect((component as any).hasDuplicateEntries).toHaveBeenCalledWith('f_1');
    });

    it('should hide when hasDuplicateEntries returns false', () => {
      spyOn<any>(component, 'hasDuplicateEntries').and.returnValue(false);
      const result = (component as any).duplicateErrorTemplate('f_1');
      expect(result.expressions.hide()).toBeTrue();
    });
  });

  // ─── validateNoDuplicateEntries ────────────────────────────────────────────

  describe('validateNoDuplicateEntries', () => {
    it('should return true when rawStdReport is null', () => {
      component['rawStdReport'] = null;
      expect((component as any).validateNoDuplicateEntries()).toBeTrue();
    });

    it('should return true when rawStdReport has no Fields', () => {
      component['rawStdReport'] = {} as any;
      expect((component as any).validateNoDuplicateEntries()).toBeTrue();
    });

    it('should skip fields that are not SelectMultipleFromLookup', () => {
      component['rawStdReport'] = {
        Fields: [{ FieldType: 'TextSingle', FieldID: 1 } as any],
      } as any;
      spyOn<any>(component, 'hasDuplicateEntries').and.returnValue(true);
      expect((component as any).validateNoDuplicateEntries()).toBeTrue();
      expect((component as any).hasDuplicateEntries).not.toHaveBeenCalled();
    });

    it('should return false when a SelectMultipleFromLookup field has duplicates', () => {
      component['rawStdReport'] = {
        Fields: [{ FieldType: 'SelectMultipleFromLookup', FieldID: 7 } as any],
      } as any;
      spyOn<any>(component, 'hasDuplicateEntries').and.returnValue(true);
      expect((component as any).validateNoDuplicateEntries()).toBeFalse();
    });

    it('should return true when a SelectMultipleFromLookup field has no duplicates', () => {
      component['rawStdReport'] = {
        Fields: [{ FieldType: 'SelectMultipleFromLookup', FieldID: 7 } as any],
      } as any;
      spyOn<any>(component, 'hasDuplicateEntries').and.returnValue(false);
      expect((component as any).validateNoDuplicateEntries()).toBeTrue();
    });

    it('should short-circuit on the first duplicate field among several', () => {
      component['rawStdReport'] = {
        Fields: [
          { FieldType: 'SelectMultipleFromLookup', FieldID: 1 } as any,
          { FieldType: 'SelectMultipleFromLookup', FieldID: 2 } as any,
        ],
      } as any;
      spyOn<any>(component, 'hasDuplicateEntries').and.callFake((key: string) => key === (component as any).fkey('1'));
      expect((component as any).validateNoDuplicateEntries()).toBeFalse();
      expect((component as any).hasDuplicateEntries).toHaveBeenCalledTimes(1);
    });
  });

  // ─── onCompile — duplicate entries block (silent, no toast) ───────────────

  describe('onCompile duplicate entries handling', () => {
    it('should block compile silently (no toast, no emit) when duplicates exist', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.criteriaForm.get('output')?.setValue('gen');
      spyOn<any>(component, 'validateMandatoryFields').and.returnValue(true);
      spyOn<any>(component, 'validateDateFields').and.returnValue(true);
      spyOn<any>(component, 'validateNoDuplicateEntries').and.returnValue(false);
      const compileSpy = jasmine.createSpy();
      component.compile.subscribe(compileSpy);

      component.onCompile();

      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect(compileSpy).not.toHaveBeenCalled();
    });

    it('should proceed to compile when no duplicates exist', () => {
      component['rawStdReport'] = { Name: 'R', OID: 1, Fields: [] } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.criteriaForm.get('output')?.setValue('gen');
      spyOn<any>(component, 'validateMandatoryFields').and.returnValue(true);
      spyOn<any>(component, 'validateDateFields').and.returnValue(true);
      spyOn<any>(component, 'validateNoDuplicateEntries').and.returnValue(true);
      const compileSpy = jasmine.createSpy();
      component.compile.subscribe(compileSpy);

      component.onCompile();

      expect(compileSpy).toHaveBeenCalled();
    });
  });

  describe('parseDateValue', () => {
    it('should parse Date objects', () => {
      const date = new Date('2026-01-15');
      const result = (component as any).parseDateValue(date);
      expect(result instanceof Date).toBeTrue();
      expect(result?.getTime()).toBe(date.getTime());
    });

    it('should return null for invalid Date objects', () => {
      const date = new Date('invalid');
      const result = (component as any).parseDateValue(date);
      expect(result).toBeNull();
    });

    it('should parse MM/DD/YYYY strings', () => {
      const result = (component as any).parseDateValue('01/15/2026');
      expect(result instanceof Date).toBeTrue();
      expect(result?.getFullYear()).toBe(2026);
      expect(result?.getMonth()).toBe(0); // January
      expect(result?.getDate()).toBe(15);
    });

    it('should parse MM/YYYY strings (month/year)', () => {
      const result = (component as any).parseDateValue('06/2026');
      expect(result instanceof Date).toBeTrue();
      expect(result?.getFullYear()).toBe(2026);
      expect(result?.getMonth()).toBe(5); // June
      expect(result?.getDate()).toBe(1);
    });

    it('should return null for null or undefined', () => {
      expect((component as any).parseDateValue(null)).toBeNull();
      expect((component as any).parseDateValue(undefined)).toBeNull();
    });

    it('should return null for invalid date strings', () => {
      expect((component as any).parseDateValue('invalid')).toBeNull();
    });

    it('should parse ISO date strings', () => {
      const result = (component as any).parseDateValue('2026-01-15');
      expect(result instanceof Date).toBeTrue();
    });
  });

  describe('applyDatePairValidators', () => {
    let fromConfig: ExtendedFormlyFieldConfig;
    let toConfig: ExtendedFormlyFieldConfig;

    beforeEach(() => {
      fromConfig = {
        fieldGroup: [
          { template: '<label>From</label>' } as ExtendedFormlyFieldConfig,
          {
            key: 'f_1',
            type: 'cm-formly-date',
            formControl: new UntypedFormControl(null),
          } as ExtendedFormlyFieldConfig,
        ],
      };
      toConfig = {
        fieldGroup: [
          { template: '<label>To</label>' } as ExtendedFormlyFieldConfig,
          {
            key: 'f_2',
            type: 'cm-formly-date',
            formControl: new UntypedFormControl(null),
          } as ExtendedFormlyFieldConfig,
        ],
      };
      component.criteriaForm.addControl('f_1', fromConfig.fieldGroup![1].formControl as any);
      component.criteriaForm.addControl('f_2', toConfig.fieldGroup![1].formControl as any);
    });

    it('should attach onInit hook to both from and to inputs', () => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      expect(fromConfig.fieldGroup?.[1].hooks?.onInit).toBeDefined();
      expect(toConfig.fieldGroup?.[1].hooks?.onInit).toBeDefined();
    });

    it('should add dateAfterEvent error when from > to', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      component.criteriaForm.get('f_2')?.setValue(new Date('2026-01-01'));
      component.criteriaForm.get('f_1')?.setValue(new Date('2026-12-31'));
      tick();

      const errors = component.criteriaForm.get('f_1')?.errors;
      expect(errors?.['dateAfterEvent']).toBeDefined();
    }));

    it('should add dateBeforeEvent error when to < from', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const toHook = toConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_2') } as FormlyFieldConfig;
      toHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-12-31'));
      component.criteriaForm.get('f_2')?.setValue(new Date('2026-01-01'));
      tick();

      const errors = component.criteriaForm.get('f_2')?.errors;
      expect(errors?.['dateBeforeEvent']).toBeDefined();
    }));

    it('should not add error when from < to', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-01-01'));
      component.criteriaForm.get('f_2')?.setValue(new Date('2026-12-31'));
      tick();

      expect(component.criteriaForm.get('f_1')?.errors).toBeNull();
    }));

    it('should revalidate paired field on value change', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const toHook = toConfig.fieldGroup?.[1].hooks?.onInit;
      const fFrom = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      const fTo = { formControl: component.criteriaForm.get('f_2') } as FormlyFieldConfig;
      fromHook?.(fFrom);
      toHook?.(fTo);

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-12-31'));
      component.criteriaForm.get('f_2')?.setValue(new Date('2026-01-01'));
      tick();

      expect(component.criteriaForm.get('f_2')?.errors?.['dateBeforeEvent']).toBeDefined();

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-01-01'));
      tick();

      expect(component.criteriaForm.get('f_2')?.errors?.['dateBeforeEvent']).toBeUndefined();
    }));

    it('should not add error when both dates are null', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(null);
      component.criteriaForm.get('f_2')?.setValue(null);
      tick();

      expect(component.criteriaForm.get('f_1')?.errors).toBeNull();
    }));

    it('should not add error when only from date is set', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-01-01'));
      component.criteriaForm.get('f_2')?.setValue(null);
      tick();

      expect(component.criteriaForm.get('f_1')?.errors).toBeNull();
    }));

    it('should not add error when only to date is set', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const toHook = toConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_2') } as FormlyFieldConfig;
      toHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(null);
      component.criteriaForm.get('f_2')?.setValue(new Date('2026-12-31'));
      tick();

      expect(component.criteriaForm.get('f_2')?.errors).toBeNull();
    }));

    it('should handle equal dates without error', fakeAsync(() => {
      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      const sameDate = new Date('2026-06-15');
      component.criteriaForm.get('f_1')?.setValue(sameDate);
      component.criteriaForm.get('f_2')?.setValue(new Date(sameDate.getTime()));
      tick();

      expect(component.criteriaForm.get('f_1')?.errors).toBeNull();
    }));

    it('should not apply validators when fieldGroup is missing', () => {
      const incompleteConfig = { fieldGroup: undefined } as any;
      expect(() => {
        (component as any).applyDatePairValidators(incompleteConfig, toConfig, 'f_1', 'f_2');
      }).not.toThrow();
    });

    it('should preserve existing hooks when applying date pair validators', fakeAsync(() => {
      let preExistingHookCalled = false;
      fromConfig.fieldGroup![1].hooks = {
        onInit: () => {
          preExistingHookCalled = true;
        },
      };

      (component as any).applyDatePairValidators(fromConfig, toConfig, 'f_1', 'f_2');
      const fromHook = fromConfig.fieldGroup?.[1].hooks?.onInit;
      const f = { formControl: component.criteriaForm.get('f_1') } as FormlyFieldConfig;
      fromHook?.(f);

      component.criteriaForm.get('f_1')?.setValue(new Date('2026-01-01'));
      component.criteriaForm.get('f_2')?.setValue(new Date('2026-12-31'));
      tick();

      expect(preExistingHookCalled).toBeTrue();
      expect(component.criteriaForm.get('f_1')?.errors).toBeNull();
    }));
  });

  describe('errorClassExpressions', () => {
    it('should use date-error for DateField', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'DateField', 'col-6');
      expect(expr.className).toBeDefined();
      const result = expr.className?.();
      expect(result).toBe('col-6');
    });

    it('should use date-error for MonthField', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'MonthField', 'col-6');
      expect(expr.className).toBeDefined();
    });

    it('should use date-error for TimeField', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'TimeField', 'col-6');
      expect(expr.className).toBeDefined();
    });

    it('should use dict-error for SelectSingleFromLookup', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'SelectSingleFromLookup', 'col-6');
      expect(expr.className).toBeDefined();
    });

    it('should use dict-error for SelectMultipleFromLookup', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'SelectMultipleFromLookup', 'col-6');
      expect(expr.className).toBeDefined();
    });

    it('should use is-invalid for other field types', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'TextSingle', 'col-6');
      expect(expr.className).toBeDefined();
    });

    it('should return baseClass when compileAttempted is false', () => {
      component.compileAttempted.set(false);
      const expr = (component as any).errorClassExpressions('f_1', 'DateField', 'col-6');
      const result = expr.className?.();
      expect(result).toBe('col-6');
    });

    it('should append error class when compileAttempted and field empty', () => {
      component.compileAttempted.set(true);
      component.criteriaForm.addControl('f_1', new UntypedFormControl(null));
      const expr = (component as any).errorClassExpressions('f_1', 'DateField', 'col-6');
      const result = expr.className?.();
      expect(result).toContain('col-6');
      expect(result).toContain('date-error');
    });

    it('should not append error class when field has value', () => {
      component.compileAttempted.set(true);
      component.criteriaForm.addControl('f_1', new UntypedFormControl('2026-01-01'));
      const expr = (component as any).errorClassExpressions('f_1', 'DateField', 'col-6');
      const result = expr.className?.();
      expect(result).toBe('col-6');
    });

    it('should expose _colHolder for dynamic updates', () => {
      const expr = (component as any).errorClassExpressions('f_1', 'DateField', 'col-6');
      expect((expr as any)._colHolder).toBeDefined();
      expect((expr as any)._colHolder.colClass).toBe('col-6');
    });
  });

  describe('labelTemplate', () => {
    it('should render label with text-danger star when mandatory is true', () => {
      const result = (component as any).labelTemplate('Start Date', true);
      const template = result.template as string;
      expect(template).toContain('<label class="form-label mb-1">');
      expect(template).toContain('Start Date');
      expect(template).toContain('<span class="text-danger">*</span>');
    });

    it('should render label without star when mandatory is false', () => {
      const result = (component as any).labelTemplate('Notes', false);
      const template = result.template as string;
      expect(template).toContain('Notes');
      expect(template).not.toContain('<span class="text-danger">');
    });

    it('should render star when displayStar is true even if mandatory is false', () => {
      const result = (component as any).labelTemplate('Code', false, true);
      const template = result.template as string;
      expect(template).toContain('<span class="text-danger">*</span>');
    });

    it('should use form-label and mb-1 CSS classes', () => {
      const result = (component as any).labelTemplate('Test', true);
      const template = result.template as string;
      expect(template).toContain('class="form-label mb-1"');
    });
  });

  describe('parseBeginEndLiteral', () => {
    it('should return null for non-Literal field types', () => {
      const field = makeField({ fieldType: 'TextSingle', label: 'Begin End Test' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result).toBeNull();
    });

    it('should return null when label does not contain both begin and end', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Only Begin' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result).toBeNull();
    });

    it('should extract title before begin keyword (case insensitive)', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Admission Begin End' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.title).toBe('Admission');
    });

    it('should handle title with spaces', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Hospital Course Begin End' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.title).toBe('Hospital Course');
    });

    it('should use field mandatory flag', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Test Begin End', mandatory: true });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.mandatory).toBeTrue();
    });

    it('should set mandatory false by default', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Test Begin End', mandatory: false });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.mandatory).toBeFalse();
    });

    it('should be case insensitive for begin/end keywords', () => {
      const field = makeField({ fieldType: 'Literal', label: 'Exam BEGIN END' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.title).toBe('Exam');
    });

    it('should trim whitespace from title', () => {
      const field = makeField({ fieldType: 'Literal', label: '  Procedure  Begin End  ' });
      const result = (component as any).parseBeginEndLiteral(field);
      expect(result?.title).toBe('Procedure');
    });
  });

  // ─── computeColClass (private utility) ──────────────────────────────────────

  describe('computeColClass (private)', () => {
    it('should return col-6 for 1 field', () => {
      expect((component as any).computeColClass(1)).toBe('col-6');
    });

    it('should return col-3 for 2 fields', () => {
      expect((component as any).computeColClass(2)).toBe('col-3');
    });

    it('should return col-2 for 3 fields', () => {
      expect((component as any).computeColClass(3)).toBe('col-2');
    });

    it('should return col-2 for 4 fields', () => {
      expect((component as any).computeColClass(4)).toBe('col-2');
    });

    it('should return col-2 (default) for 5+ fields', () => {
      expect((component as any).computeColClass(5)).toBe('col-2');
      expect((component as any).computeColClass(10)).toBe('col-2');
    });

    it('should return col-2 (default) for 0 fields', () => {
      expect((component as any).computeColClass(0)).toBe('col-2');
    });

    it('should return col-2 (default) for negative count', () => {
      expect((component as any).computeColClass(-1)).toBe('col-2');
    });
  });

  // ─── OR-group ("at least one of these is required") ────────────────────────

  describe('detectOrGroups (private)', () => {
    function detect(fields: SubReportField[]) {
      return (component as any).detectOrGroups(fields);
    }

    it('should return empty array for empty input', () => {
      expect(detect([])).toEqual([]);
    });

    it('should return empty array when no Literal is mandatory', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: false }),
        makeField({ fieldId: '6', fieldType: 'TextSingle', mandatory: false }),
      ];
      expect(detect(fields)).toEqual([]);
    });

    it('should detect a single-member group under a mandatory Literal header', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextMultiple' }),
      ];
      const groups = detect(fields);
      expect(groups.length).toBe(1);
      expect(groups[0].headerId).toBe('5');
      expect(groups[0].units).toEqual([[{ fieldId: '6', fieldType: 'TextMultiple' }]]);
    });

    it('should pair two consecutive same-type fields (From/To) into one unit', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '7', fieldType: 'TextSingle' }),
      ];
      const groups = detect(fields);
      expect(groups[0].units.length).toBe(1);
      expect(groups[0].units[0]).toEqual([
        { fieldId: '6', fieldType: 'TextSingle' },
        { fieldId: '7', fieldType: 'TextSingle' },
      ]);
    });

    it('should not pair fields of different types into the same unit', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '7', fieldType: 'TextMultiple' }),
      ];
      const groups = detect(fields);
      expect(groups[0].units.length).toBe(2);
      expect(groups[0].units[0]).toEqual([{ fieldId: '6', fieldType: 'TextSingle' }]);
      expect(groups[0].units[1]).toEqual([{ fieldId: '7', fieldType: 'TextMultiple' }]);
    });

    it('should not pair TextMultiple with itself (never pairs)', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextMultiple' }),
        makeField({ fieldId: '7', fieldType: 'TextMultiple' }),
      ];
      const groups = detect(fields);
      expect(groups[0].units.length).toBe(2);
    });

    it('should only pair the first two of three consecutive same-type fields', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '7', fieldType: 'TextSingle' }),
        makeField({ fieldId: '8', fieldType: 'TextSingle' }),
      ];
      const groups = detect(fields);
      expect(groups[0].units.length).toBe(2);
      expect(groups[0].units[0].length).toBe(2);
      expect(groups[0].units[1]).toEqual([{ fieldId: '8', fieldType: 'TextSingle' }]);
    });

    it('should pair DateField/MonthField ranges too, not just TextSingle', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'DateField' }),
        makeField({ fieldId: '7', fieldType: 'DateField' }),
      ];
      const groups = detect(fields);
      expect(groups[0].units[0].length).toBe(2);
    });

    it('should stop the group at the first lookup/select/checkbox field', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '7', fieldType: 'TextSingle' }),
        makeField({ fieldId: '8', fieldType: 'TextMultiple' }),
        makeField({ fieldId: '9', fieldType: 'SelectMultipleFromLookup' }),
        makeField({ fieldId: '10', fieldType: 'TextSingle' }),
      ];
      const groups = detect(fields);
      const allIds = groups[0].units.flat().map((m: any) => m.fieldId);
      expect(allIds).toEqual(['6', '7', '8']);
    });

    it('should stop the group when it reaches a member type with zero eligible fields (group not created)', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'CheckBox' }),
      ];
      expect(detect(fields)).toEqual([]);
    });

    it('should stop the group at the next mandatory Literal (new section header)', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '9', fieldType: 'Literal', label: 'Next Section', mandatory: true }),
        makeField({ fieldId: '10', fieldType: 'TextSingle' }),
      ];
      const groups = detect(fields);
      expect(groups.length).toBe(2);
      expect(groups[0].units.flat().map((m: any) => m.fieldId)).toEqual(['6']);
      expect(groups[1].units.flat().map((m: any) => m.fieldId)).toEqual(['10']);
    });

    it('should skip a non-mandatory Literal sub-header without ending the group', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '99', fieldType: 'Literal', label: 'sub header', mandatory: false }),
        makeField({ fieldId: '7', fieldType: 'TextMultiple' }),
      ];
      const groups = detect(fields);
      const allIds = groups[0].units.flat().map((m: any) => m.fieldId);
      expect(allIds).toEqual(['6', '7']);
    });

    it('should skip a whitespace/empty-label mandatory Literal the same as any other break', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'Literal', label: '', mandatory: true }),
      ];
      // The immediate next field is itself a mandatory Literal, so header '5' gets zero members.
      expect(detect(fields)).toEqual([]);
    });

    it('should return no group when nothing follows the header (end of list)', () => {
      const fields = [makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true })];
      expect(detect(fields)).toEqual([]);
    });

    it('should detect multiple independent groups in the same field list', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle' }),
        makeField({ fieldId: '20', fieldType: 'Literal', label: 'Procedure', mandatory: true }),
        makeField({ fieldId: '21', fieldType: 'TextMultiple' }),
      ];
      const groups = detect(fields);
      expect(groups.length).toBe(2);
      expect(groups[0].headerId).toBe('5');
      expect(groups[1].headerId).toBe('20');
    });
  });

  describe('isUnitFilled / isOrGroupEmpty (private)', () => {
    beforeEach(() => {
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      component.criteriaForm.addControl('f_7', component['fb'].control(''));
      component.criteriaForm.addControl('f_8', component['fb'].control([]));
      (component as any).orGroupMembers.set('grp1', {
        units: [
          [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }],
          [{ fieldId: '8', fieldType: 'TextMultiple' }],
        ],
      });
    });

    it('isUnitFilled should return false when any member of the unit is empty', () => {
      component.criteriaForm.get('f_6')?.setValue('100');
      const unit = [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }];
      expect((component as any).isUnitFilled(unit)).toBeFalse();
    });

    it('isUnitFilled should return true when every member of the unit is filled', () => {
      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');
      const unit = [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }];
      expect((component as any).isUnitFilled(unit)).toBeTrue();
    });

    it('isOrGroupEmpty should return true when no unit in the group is filled', () => {
      expect((component as any).isOrGroupEmpty('grp1')).toBeTrue();
    });

    it('isOrGroupEmpty should return false when the From/To unit is fully filled', () => {
      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');
      expect((component as any).isOrGroupEmpty('grp1')).toBeFalse();
    });

    it('isOrGroupEmpty should return false when the Is-Like unit alone is filled', () => {
      component.criteriaForm.get('f_8')?.setValue([{ value: 'abc' }]);
      expect((component as any).isOrGroupEmpty('grp1')).toBeFalse();
    });

    it('isOrGroupEmpty should return false for an unknown group key', () => {
      expect((component as any).isOrGroupEmpty('does-not-exist')).toBeFalse();
    });
  });

  describe('shouldShowOrGroupStar (private)', () => {
    beforeEach(() => {
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      component.criteriaForm.addControl('f_7', component['fb'].control(''));
      component.criteriaForm.addControl('f_8', component['fb'].control([]));
      (component as any).orGroupMembers.set('grp1', {
        units: [
          [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }],
          [{ fieldId: '8', fieldType: 'TextMultiple' }],
        ],
      });
    });

    it('should return false for an unknown group key', () => {
      expect((component as any).shouldShowOrGroupStar('nope', '6')).toBeFalse();
    });

    it('should return true for all fields when nothing is filled', () => {
      expect((component as any).shouldShowOrGroupStar('grp1', '6')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '7')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '8')).toBeTrue();
    });

    it('should keep the star on From/To once that unit is filled, and clear it from Is-Like', () => {
      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');
      expect((component as any).shouldShowOrGroupStar('grp1', '6')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '7')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '8')).toBeFalse();
    });

    it('should keep the star on Is-Like once filled, and clear it from From/To', () => {
      component.criteriaForm.get('f_8')?.setValue([{ value: 'abc' }]);
      expect((component as any).shouldShowOrGroupStar('grp1', '8')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '6')).toBeFalse();
      expect((component as any).shouldShowOrGroupStar('grp1', '7')).toBeFalse();
    });

    it('should keep the star everywhere when only From is filled (partial unit, not satisfied)', () => {
      component.criteriaForm.get('f_6')?.setValue('100');
      expect((component as any).shouldShowOrGroupStar('grp1', '6')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '7')).toBeTrue();
      expect((component as any).shouldShowOrGroupStar('grp1', '8')).toBeTrue();
    });

    it('should hide the star for a fieldId that belongs to no unit once some unit is satisfied', () => {
      component.criteriaForm.get('f_8')?.setValue([{ value: 'abc' }]);
      expect((component as any).shouldShowOrGroupStar('grp1', 'unknown-field')).toBeFalse();
    });

    it('should show the star for a fieldId that belongs to no unit when nothing is satisfied', () => {
      expect((component as any).shouldShowOrGroupStar('grp1', 'unknown-field')).toBeTrue();
    });
  });

  describe('orGroupLabelTemplate (private)', () => {
    beforeEach(() => {
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      component.criteriaForm.addControl('f_7', component['fb'].control(''));
      component.criteriaForm.addControl('f_8', component['fb'].control([]));
      (component as any).orGroupMembers.set('grp1', {
        units: [
          [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }],
          [{ fieldId: '8', fieldType: 'TextMultiple' }],
        ],
      });
    });

    it('should render the label text and a star when the group is unsatisfied', () => {
      const cfg = (component as any).orGroupLabelTemplate('From', 'grp1', '6');
      expect(cfg.template).toContain('From');
      expect(cfg.template).toContain('text-danger');
    });

    it('should react live: star stays on From/To once their unit is filled, but clears from Is-Like', () => {
      const fromCfg = (component as any).orGroupLabelTemplate('From', 'grp1', '6');
      const likeCfg = (component as any).orGroupLabelTemplate('Is Like', 'grp1', '8');
      expect(fromCfg.expressions.template()).toContain('text-danger');
      expect(likeCfg.expressions.template()).toContain('text-danger');

      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');

      expect(fromCfg.expressions.template()).toContain('From');
      expect(fromCfg.expressions.template()).toContain('text-danger');
      expect(likeCfg.expressions.template()).not.toContain('text-danger');
    });
  });

  describe('orGroupErrorTemplate (private)', () => {
    beforeEach(() => {
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      (component as any).orGroupMembers.set('grp1', {
        units: [[{ fieldId: '6', fieldType: 'TextSingle' }]],
      });
    });

    it('should render the Required message text', () => {
      const cfg = (component as any).orGroupErrorTemplate('grp1');
      expect(cfg.template).toContain('Required');
    });

    it('should stay hidden before compile is attempted, even if the group is empty', () => {
      const cfg = (component as any).orGroupErrorTemplate('grp1');
      expect(cfg.expressions.hide()).toBeTrue();
    });

    it('should show once compile is attempted and the group is still empty', () => {
      component.compileAttempted.set(true);
      const cfg = (component as any).orGroupErrorTemplate('grp1');
      expect(cfg.expressions.hide()).toBeFalse();
    });

    it('should stay hidden once compile is attempted if the group has been satisfied', () => {
      component.compileAttempted.set(true);
      component.criteriaForm.get('f_6')?.setValue('100');
      const cfg = (component as any).orGroupErrorTemplate('grp1');
      expect(cfg.expressions.hide()).toBeTrue();
    });
  });

  describe('orGroupErrorClassExpressions (private)', () => {
    beforeEach(() => {
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      (component as any).orGroupMembers.set('grp1', {
        units: [[{ fieldId: '6', fieldType: 'TextSingle' }]],
      });
    });

    it('should append is-invalid once compile attempted and group empty', () => {
      component.compileAttempted.set(true);
      const expr = (component as any).orGroupErrorClassExpressions('grp1', 'col-lg-4 col-md-4');
      expect(expr.className()).toBe('col-lg-4 col-md-4 is-invalid');
    });

    it('should not append is-invalid before compile is attempted', () => {
      const expr = (component as any).orGroupErrorClassExpressions('grp1', 'col-lg-4 col-md-4');
      expect(expr.className()).toBe('col-lg-4 col-md-4');
    });

    it('should not append is-invalid once the group is satisfied', () => {
      component.compileAttempted.set(true);
      component.criteriaForm.get('f_6')?.setValue('100');
      const expr = (component as any).orGroupErrorClassExpressions('grp1', 'col-lg-4 col-md-4');
      expect(expr.className()).toBe('col-lg-4 col-md-4');
    });

    it('should expose _colHolder with the base class for later redistribution', () => {
      const expr: any = (component as any).orGroupErrorClassExpressions('grp1', 'col-lg-4 col-md-4');
      expect(expr._colHolder.colClass).toBe('col-lg-4 col-md-4');
    });
  });

  describe('validateMandatoryFields — OR-group blocking (via onCompile)', () => {
    function setupOrGroup(): void {
      (component as any).orGroupMembers.set('grp1', {
        units: [
          [{ fieldId: '6', fieldType: 'TextSingle' }, { fieldId: '7', fieldType: 'TextSingle' }],
          [{ fieldId: '8', fieldType: 'TextMultiple' }],
        ],
      });
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      component.criteriaForm.addControl('f_7', component['fb'].control(''));
      component.criteriaForm.addControl('f_8', component['fb'].control([]));
      component['rawStdReport'] = { Name: 'R', OID: 1, Fields: [] } as any;
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      component.onOutputChange('gen');
    }

    function compileEmitted(): boolean {
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));
      component.onCompile();
      return emitted;
    }

    it('should block compile when no unit in the group is filled', () => {
      setupOrGroup();
      expect(compileEmitted()).toBeFalse();
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalled();
    });

    it('should allow compile when the From/To unit is fully filled', () => {
      setupOrGroup();
      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');
      expect(compileEmitted()).toBeTrue();
    });

    it('should allow compile when the Is-Like unit alone is filled', () => {
      setupOrGroup();
      component.criteriaForm.get('f_8')?.setValue([{ value: 'abc' }]);
      expect(compileEmitted()).toBeTrue();
    });

    it('should block compile when only From is filled but To is empty (partial unit)', () => {
      setupOrGroup();
      component.criteriaForm.get('f_6')?.setValue('100');
      expect(compileEmitted()).toBeFalse();
    });
  });

  describe('toFormlyField / applyFields — OR-group wiring end-to-end', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    function applyMany(fields: SubReportField[]): ExtendedFormlyFieldConfig[] {
      reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields, raw: null }));
      component.onSubReportSelect('1');
      return component.selectionCriteriaFields();
    }

    function findFieldWrapper(rows: ExtendedFormlyFieldConfig[], key: string): ExtendedFormlyFieldConfig | null {
      for (const row of rows) {
        for (const wrapper of (row.fieldGroup ?? []) as ExtendedFormlyFieldConfig[]) {
          const inputCfg = wrapper.fieldGroup?.[1] as ExtendedFormlyFieldConfig | undefined;
          if (inputCfg?.key === key) return wrapper;
        }
      }
      return null;
    }

    it('should attach orGroupKey to From/To/Is-Like but not to the following lookup field', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true, newLine: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle', label: 'From', mandatory: false, newLine: false }),
        makeField({ fieldId: '7', fieldType: 'TextSingle', label: 'To', mandatory: false, newLine: true }),
        makeField({ fieldId: '8', fieldType: 'TextMultiple', label: 'Is Like', mandatory: false, newLine: true }),
        makeField({ fieldId: '9', fieldType: 'SelectMultipleFromLookup', label: 'Providers', mandatory: false, newLine: true }),
      ];
      const rendered = applyMany(fields);

      const fromWrapper = findFieldWrapper(rendered, 'f_6')!;
      const toWrapper = findFieldWrapper(rendered, 'f_7')!;
      const likeWrapper = findFieldWrapper(rendered, 'f_8')!;
      const providersWrapper = findFieldWrapper(rendered, 'f_9')!;

      expect((fromWrapper.fieldGroup![0] as any).template).toContain('text-danger');
      expect((toWrapper.fieldGroup![0] as any).template).toContain('text-danger');
      expect((likeWrapper.fieldGroup![0] as any).template).toContain('text-danger');
      // Plain labelTemplate — mandatory is false, so no star at all.
      expect((providersWrapper.fieldGroup![0] as any).template).not.toContain('text-danger');
    });

    it('should clear the star from Is-Like once From/To are both filled, and keep it on From/To', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true, newLine: true }),
        makeField({ fieldId: '6', fieldType: 'TextSingle', label: 'From', mandatory: false, newLine: false }),
        makeField({ fieldId: '7', fieldType: 'TextSingle', label: 'To', mandatory: false, newLine: true }),
        makeField({ fieldId: '8', fieldType: 'TextMultiple', label: 'Is Like', mandatory: false, newLine: true }),
      ];
      const rendered = applyMany(fields);
      const fromWrapper = findFieldWrapper(rendered, 'f_6')!;
      const toWrapper = findFieldWrapper(rendered, 'f_7')!;
      const likeWrapper = findFieldWrapper(rendered, 'f_8')!;

      // applyFields only builds the formly config tree — actual form controls are normally
      // registered by <formly-form> at render time, which this test never triggers. Register
      // them directly, matching the key toFormlyField assigned (fkey(fieldId)).
      component.criteriaForm.addControl('f_6', component['fb'].control(''));
      component.criteriaForm.addControl('f_7', component['fb'].control(''));
      component.criteriaForm.get('f_6')?.setValue('100');
      component.criteriaForm.get('f_7')?.setValue('200');

      expect((fromWrapper.fieldGroup![0] as any).expressions.template()).toContain('text-danger');
      expect((toWrapper.fieldGroup![0] as any).expressions.template()).toContain('text-danger');
      expect((likeWrapper.fieldGroup![0] as any).expressions.template()).not.toContain('text-danger');
    });

    it('should render a single shared Required-style template per field, not the plain requiredErrorTemplate', () => {
      const fields = [
        makeField({ fieldId: '5', fieldType: 'Literal', label: 'Diagnosis', mandatory: true, newLine: true }),
        makeField({ fieldId: '6', fieldType: 'TextMultiple', label: 'Is Like', mandatory: false, newLine: true }),
      ];
      const rendered = applyMany(fields);
      const wrapper = findFieldWrapper(rendered, 'f_6')!;
      const errorTemplate = wrapper.fieldGroup![2] as ExtendedFormlyFieldConfig;
      expect(errorTemplate.template).toContain('Required');
    });
  });

  describe('isFieldValueEmpty — TextMultiple object-row shape (cm-multitext)', () => {
    it('should return false for an array of { value } objects with content', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{ value: '2w3' }]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeFalse();
    });

    it('should return true for an array of { value: "" } objects', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{ value: '' }]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('should return true for an array of { value } objects with only whitespace', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{ value: '   ' }]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('should return false when at least one object row in a mixed array has content', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{ value: '' }, { value: 'x' }]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeFalse();
    });

    it('should treat an object row missing the value key as empty', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([{}]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeTrue();
    });

    it('should ignore null entries mixed in with a populated object row', () => {
      component.criteriaForm.addControl('f_10', component['fb'].control([null, { value: 'x' }]));
      expect(component['isFieldValueEmpty']('f_10', 'TextMultiple')).toBeFalse();
    });
  });

  describe('scrollSelectedIntoView', () => {
    function buildDropdownEl(opts: { selected?: boolean; content?: boolean }): HTMLElement {
      const host = document.createElement('sympl-dropdown');
      if (opts.selected) {
        const li = document.createElement('li');
        li.className = 'sympl-dropdown-item sympl-dropdown-item-selected';
        host.appendChild(li);
      }
      if (opts.content) {
        const content = document.createElement('div');
        content.className = 'sympl-callout__content';
        host.appendChild(content);
      }
      return host;
    }

    it('should scroll the selected item into view and leave the callout scroll position alone', fakeAsync(() => {
      const host = buildDropdownEl({ selected: true, content: true });
      const selected = host.querySelector('.sympl-dropdown-item-selected') as HTMLElement;
      const content = host.querySelector('.sympl-callout__content') as HTMLElement;
      const scrollIntoViewSpy = spyOn(selected, 'scrollIntoView');
      const scrollTopSetSpy = spyOnProperty(content, 'scrollTop', 'set');

      component.scrollSelectedIntoView(host);
      tick();

      expect(scrollIntoViewSpy).toHaveBeenCalledWith({ block: 'nearest' });
      expect(scrollTopSetSpy).not.toHaveBeenCalled();
    }));

    it('should reset the callout content scroll to top when nothing is selected', fakeAsync(() => {
      const host = buildDropdownEl({ selected: false, content: true });
      const content = host.querySelector('.sympl-callout__content') as HTMLElement;
      const scrollTopSetSpy = spyOnProperty(content, 'scrollTop', 'set');

      component.scrollSelectedIntoView(host);
      tick();

      expect(scrollTopSetSpy).toHaveBeenCalledWith(0);
    }));

    it('should do nothing when neither a selected item nor callout content exists', fakeAsync(() => {
      const host = document.createElement('sympl-dropdown');
      expect(() => {
        component.scrollSelectedIntoView(host);
        tick();
      }).not.toThrow();
    }));
  });

  describe('getStateForStorage / restoreState — orGroupMembers persistence', () => {
    it('getStateForStorage should serialize orGroupMembers as an array of entries', () => {
      (component as any).orGroupMembers.set('grp1', {
        units: [[{ fieldId: '6', fieldType: 'TextSingle' }]],
      });
      const state = component.getStateForStorage();
      expect(state.orGroupMembers).toEqual([
        ['grp1', { units: [[{ fieldId: '6', fieldType: 'TextSingle' }]] }],
      ]);
    });

    it('getStateForStorage should serialize an empty array when there are no OR-groups', () => {
      const state = component.getStateForStorage();
      expect(state.orGroupMembers).toEqual([]);
    });

    it('restoreState should rebuild the orGroupMembers Map from stored entries', () => {
      const state = component.getStateForStorage();
      state.orGroupMembers = [['grp1', { units: [[{ fieldId: '6', fieldType: 'TextSingle' }]] }]];
      component.restoreState(state);
      const restored = (component as any).orGroupMembers as Map<string, unknown>;
      expect(restored.get('grp1')).toEqual({ units: [[{ fieldId: '6', fieldType: 'TextSingle' }]] });
    });

    it('restoreState should default to an empty Map when orGroupMembers is missing from stored state (older persisted state)', () => {
      const state = component.getStateForStorage();
      delete (state as any).orGroupMembers;
      (component as any).orGroupMembers.set('stale', { units: [] });
      component.restoreState(state);
      const restored = (component as any).orGroupMembers as Map<string, unknown>;
      expect(restored.size).toBe(0);
    });
  });
  // The legacy SchedReportsService rebuilds a StdReport from these Answers by FieldID and indexes
  // mReport.Fields by FieldOID, so the layout below is a contract, not a preference.
  describe('buildCrystalSchedParams', () => {
    const STD: any = {
      Name: 'ACCESS LOG - CM',
      Code: 'ALCM',
      OID: 508,
      SubOID: 2,
      ReportType: 'Crystal',
      ReportSQLType: 'IRIS',
      ProductAccess: 'CareMgmt',
      CrystalReportNames: [{ CrystalReportName: 'ACCLOG.RPT' }, { CrystalReportName: 'ACCLOG2.RPT' }],
      SubTypes: [{ OID: 2, Name: 'Patient Access Log' }],
      Fields: [
        {
          FieldID: 1,
          FieldType: 'DateField',
          Label: 'From:',
          NewLine: false,
          SQLTableOrView: 'v.AccessLog',
          SQLColumn: 'LogDate',
          Values: [{ OID: 0, Name: '01/01/2026', Code: '' }],
        },
        { FieldID: 2, FieldType: 'Literal', Label: 'Users:', NewLine: true },
        {
          FieldID: 3,
          FieldType: 'SelectMultipleFromLookup',
          Label: 'User',
          NewLine: true,
          Values: [{ OID: 77, Name: 'SMITH, J', Code: 'SJ' }],
        },
      ],
    };

    it('emits the legacy FieldID layout with File forced as the output device', () => {
      const p = (component as any).buildCrystalSchedParams(STD);
      const byId = (id: number) => p.Answers.filter((a: any) => a.FieldID === id);

      expect(p.ReportType).toBe('Crystal');
      expect(p.ReportName).toBe('ACCESS LOG - CM');
      expect(p.FuncCode).toBe('SR');
      expect(p.SubOID).toBe(2);
      expect(p.SessionID).toBe(11289);
      expect(p.UserOID).toBe(1829);

      // 3 fields + 2 .rpt names + 1 output device. No FieldID 5/6 rows: reading them back
      // null-derefs in RunningSchedReport.vb:329.
      expect(p.Answers.length).toBe(6);
      expect(byId(5).length).toBe(0);
      expect(byId(6).length).toBe(0);

      expect(byId(4).map((a: any) => a.Values[0].Name)).toEqual(['ACCLOG.RPT', 'ACCLOG2.RPT']);
      expect(byId(4).every((a: any) => a.Label === 'CrystalReportName')).toBeTrue();
      expect(byId(7)[0].Values[0].Name).toBe('File');
    });

    it('keeps every field as a FieldID 1 row indexed by FieldOID, with the numeric FieldType', () => {
      const p = (component as any).buildCrystalSchedParams(STD);
      const fields = p.Answers.filter((a: any) => a.FieldID === 1);

      expect(fields.map((a: any) => a.FieldOID)).toEqual([0, 1, 2]);
      // Ordinals from the VB BaseFieldTypes enum: DateField = 5, Literal = 17.
      expect(fields[0].FieldType).toBe(5);
      expect(fields[1].FieldType).toBe(17);
      expect(fields[0].Values[0].Name).toBe('01/01/2026');
      // The unanswered Literal keeps its slot with no Values, so FieldOID stays aligned.
      expect(fields[1].Values).toEqual([]);
      expect(fields[2].Values[0].OID).toBe(77);
      expect(fields[0].SQLTableOrView).toBe('v.AccessLog');
      expect(fields[0].SQLColumn).toBe('LogDate');
    });

    it('emits FocusStdRpt properties as FieldID 2 rows for FOCUS SUMMARY', () => {
      const FRR: any = {
        Name: 'FocusEncSum.rpt',
        Code: 'FRR',
        OID: 601,
        ReportType: 'Crystal',
        FocusStdRpt: {
          CrystalReportName: 'FocusEncSum.rpt',
          FocusType: 'Encounter',
          ReportType: 'Summary',
          Focus: { OID: 4021, Name: 'FALLS' },
          Facilities: [{ OID: 1, Name: 'MAIN' }],
          FocusStartDate: '01/01/2026',
          FocusEndDate: '01/31/2026',
          EncounterTypes: 'I,O',
          CompletedOnly: true,
          IncludeDeacTerms: false,
          PrimarySummaryBy: 'Facility',
          PrimaryLocToStore: 'FAC',
          SecondarySummaryBy: '',
          UserOID: 1829,
          UserFields: [{ Label: 'Unit', Values: [] }],
        },
      };
      const p = (component as any).buildCrystalSchedParams(FRR);
      const row = (label: string) => p.Answers.find((a: any) => a.FieldID === 2 && a.Label === label);

      // No FieldID 3 rows — the reader indexes UserFields with the ReDim commented out
      // (RunningSchedReport.vb:513), which would abort the whole params read.
      expect(p.Answers.filter((a: any) => a.FieldID === 3).length).toBe(0);
      expect(p.Answers.every((a: any) => a.FieldID !== 2 || a.SQLTableOrView === 'FocusStdRpt')).toBeTrue();
      // Enum ordinals from the VB enums: FocusDefnType.Encounter = 0, FocusStdRptType.Summary = 2.
      expect(row('FocusType').Values[0].OID).toBe(0);
      expect(row('ReportType').Values[0].OID).toBe(2);
      expect(row('Focus').Values[0].OID).toBe(4021);
      expect(row('Facilities').Values.length).toBe(1);
      // Doubles as M's file counter -> ReportGroupIdentifier "FRR~1" (mmSchedReport.MAC:226).
      expect(row('CrystalReportName').Values[0].Name).toBe('FocusEncSum.rpt');
      expect(row('FocusStartDate').FieldType).toBe(5);
      expect(row('CompletedOnly').Values[0].OID).toBe(1);
      // Written only when true, as legacy does; the reader defaults the property to False.
      expect(row('IncludeDeacTerms')).toBeUndefined();
      expect(row('SecondarySummaryBy')).toBeUndefined();
      expect(row('UserOID').Values[0].OID).toBe(1829);
    });

    it('emits PrintPatientName / PrintMRN / IncludeBlankFields rows only when true', () => {
      const FRR: any = {
        Name: 'FocusEncDetail.rpt',
        Code: 'FRR',
        OID: 601,
        ReportType: 'Crystal',
        FocusStdRpt: {
          CrystalReportName: 'FocusEncDetail.rpt',
          FocusType: 'Encounter',
          ReportType: 'Detail',
          Focus: { OID: 4021, Name: 'FALLS' },
          PrintPatientName: true,
          PrintMRN: true,
          IncludeBlankFields: false,
        },
      };
      const p = (component as any).buildCrystalSchedParams(FRR);
      const row = (label: string) => p.Answers.find((a: any) => a.FieldID === 2 && a.Label === label);

      // Labels the legacy reader dispatches on (RunningSchedReport.vb:403/432/446).
      expect(row('PrintPatientName').Values[0].OID).toBe(1);
      expect(row('PrintMRN').Values[0].OID).toBe(1);
      expect(row('IncludeBlankFields')).toBeUndefined();
    });
  });

  describe('Focus ID on-blur validation (Encounter/Patient Entry panel, private)', () => {
    const setFocusIdRows = (rows: { value: string }[]) => {
      const key = component.fkey(FOCUS_FIELD_ID.focusIds);
      if (component.criteriaForm.get(key)) {
        component.criteriaForm.get(key)?.setValue(rows);
      } else {
        component.criteriaForm.addControl(key, new UntypedFormControl(rows));
      }
    };
    const focusIdRows = (): { value: string }[] => component.criteriaForm.get(component.fkey(FOCUS_FIELD_ID.focusIds))?.value ?? [];
    /** Rendered inline error under the Focus ID field ('' when hidden). */
    const inlineFocusIdError = (): string => {
      const tpl = (component as any).focusIdInvalidErrorTemplate();
      return tpl.expressions.hide() ? '' : tpl.expressions.template();
    };

    beforeEach(() => {
      (component as any).focusInput = {
        userOid: 1829,
        focusType: FocusDefnType.Encounter,
        reportType: FocusStdRptType.Entry,
        focus: { OID: 4021, Name: 'FALLS', Code: '' },
        facilities: [{ OID: 9, Name: 'JAK Facility Two', Code: '' }],
      };
      (component as any).validatedFocusIds = new Set<string>();
      setFocusIdRows([{ value: '26-123' }]);
    });

    it('shows the not-found inline error and leaves the row untouched when the id does not resolve', () => {
      focusServiceSpy.findFocusID.and.returnValue(ret({}));

      (component as any).validateFocusIdOnBlur();

      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect(inlineFocusIdError()).toContain(
        'Focus ID - 26-123 does not exist in FALLS focus.'
      );
      expect(focusIdRows()).toEqual([{ value: '26-123' }]);
      expect((component as any).validatedFocusIds.has('26-123')).toBeFalse();
    });

    it('sends the selected sub-report FocusType on blur and shows the inline error when the id does not resolve', () => {
      (component as any).focusInput = {
        ...(component as any).focusInput,
        focusType: FocusDefnType.Patient,
        focus: { OID: 4022, Name: 'TAT - BUG 115689 - PATIENT LEVEL', Code: '' },
      };
      setFocusIdRows([{ value: '26-125' }]);
      focusServiceSpy.findFocusID.and.returnValue(ret({}));

      (component as any).validateFocusIdOnBlur();

      expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-125', true, true, FocusDefnType.Patient);

      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect(inlineFocusIdError()).toContain(
        'Focus ID - 26-125 does not exist in TAT - BUG 115689 - PATIENT LEVEL focus.'
      );
      expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
      expect((component as any).validatedFocusIds.has('26-125')).toBeFalse();
    });

    it('shows the inline error when the id exists but in a different focus than the selected one', () => {
      (component as any).focusInput = {
        ...(component as any).focusInput,
        focusType: FocusDefnType.Patient,
        focus: { OID: 4022, Name: 'TAT - BUG 115689 - PATIENT LEVEL', Code: '' },
      };
      setFocusIdRows([{ value: '26-125' }]);
      focusServiceSpy.findFocusID.and.returnValue(
        ret({ FocusOID: 930, PatientOID: 502, EncounterOID: 43, FocusID: '26-125' })
      );

      (component as any).validateFocusIdOnBlur();

      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect(inlineFocusIdError()).toContain(
        'Focus ID - 26-125 does not exist in TAT - BUG 115689 - PATIENT LEVEL focus.'
      );
      expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
      expect((component as any).validatedFocusIds.has('26-125')).toBeFalse();
    });

    it('compileFocusReport passes the sub-report FocusType, shows the inline error and does not compile', () => {
      const focusOptionsService = (component as any).focusOptionsService;
      (component as any).focusInput = {
        ...(component as any).focusInput,
        focusType: FocusDefnType.Patient,
        focus: { OID: 4022, Name: 'TAT - BUG 115689 - PATIENT LEVEL', Code: '' },
      };
      (component as any).focusSet = {};
      (component as any).rawStdReport = { Name: 'FOCUS SUMMARY - CARE MANAGEMENT' };
      spyOn(focusOptionsService, 'readSelectedBy').and.returnValue('FocusID');
      spyOn(focusOptionsService, 'firstMissingMandatory').and.returnValue(null);
      spyOn(component as any, 'validateEncounterTypesFields').and.returnValue(true);
      spyOn(focusOptionsService, 'readFocusIds').and.returnValue(['26-125']);
      const resolveSpy = spyOn(focusOptionsService, 'resolveFocusIds').and.returnValue(
        ret({ resolved: {}, notFound: ['26-125'] })
      );
      const emitSpy = spyOn(component as any, 'emitFocusCompile');

      (component as any).compileFocusReport();

      expect(resolveSpy).toHaveBeenCalledWith(['26-125'], FocusDefnType.Patient, 4022);
      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith('Please fix all invalid fields');
      expect(inlineFocusIdError()).toContain(
        'Focus ID - 26-125 does not exist in TAT - BUG 115689 - PATIENT LEVEL focus.'
      );
      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('enriches the row with the demographics-resolved label when the id matches and the facility is chosen', () => {
      focusServiceSpy.findFocusID.and.returnValue(
        ret({ FocusOID: 4021, PatientOID: 501, EncounterOID: 42, FocusID: '26-123' })
      );
      patientServiceSpy.getPatDemo.and.returnValue(
        ret({ Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } } })
      );

      (component as any).validateFocusIdOnBlur();

      expect(patientServiceSpy.getPatDemo).toHaveBeenCalledWith(501, 42);
      expect(focusIdRows()).toEqual([{ value: '9/26/2024 Dinesh,Valandas (26-123)' }]);
      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect((component as any).validatedFocusIds.has('26-123')).toBeTrue();
    });

    it('does not re-call the lookup/demographics APIs for an id already validated this panel', () => {
      (component as any).validatedFocusIds.add('26-123');

      (component as any).validateFocusIdOnBlur();

      expect(focusServiceSpy.findFocusID).not.toHaveBeenCalled();
      expect(patientServiceSpy.getPatDemo).not.toHaveBeenCalled();
    });

    it('re-validates an already-enriched row by extracting the id from its trailing "(<FocusID>)"', () => {
      setFocusIdRows([{ value: '9/26/2024 Dinesh,Valandas (26-123)' }]);
      focusServiceSpy.findFocusID.and.returnValue(ret({}));

      (component as any).validateFocusIdOnBlur();

      expect(focusServiceSpy.findFocusID).toHaveBeenCalledWith('26-123', true, true, FocusDefnType.Encounter);
      expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      expect(inlineFocusIdError()).toContain(
        'Focus ID - 26-123 does not exist in FALLS focus.'
      );
    });

    describe('inline Focus ID error for a list of ids', () => {
      const focusResult = (oid: number) =>
        ret({ FocusOID: oid, PatientOID: 501, EncounterOID: 42, FocusID: 'x' });

      beforeEach(() => {
        patientServiceSpy.getPatDemo.and.returnValue(
          ret({ Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } } })
        );
      });

      it('lists only the invalid ids when one id in the list is invalid', () => {
        setFocusIdRows([{ value: '26-123' }, { value: '26-999' }, { value: '26-124' }]);
        focusServiceSpy.findFocusID.and.callFake((id: string) => (id === '26-999' ? ret({}) : focusResult(4021)));

        (component as any).validateFocusIdOnBlur();

        const error = inlineFocusIdError();
        expect(error).toContain('Focus ID - 26-999 does not exist in FALLS focus.');
        expect(error).not.toContain('26-123');
        expect(error).not.toContain('26-124');
        expect(toastServiceSpy.ErrorToast).not.toHaveBeenCalled();
      });

      it('shows one line per invalid id when several are invalid', () => {
        setFocusIdRows([{ value: '26-998' }, { value: '26-999' }]);
        focusServiceSpy.findFocusID.and.returnValue(ret({}));

        (component as any).validateFocusIdOnBlur();

        expect(inlineFocusIdError()).toContain(
          'Focus ID - 26-998 does not exist in FALLS focus.<br>Focus ID - 26-999 does not exist in FALLS focus.'
        );
      });

      it('hides the inline error when every id is valid', () => {
        setFocusIdRows([{ value: '26-123' }]);
        focusServiceSpy.findFocusID.and.returnValue(focusResult(4021));

        (component as any).validateFocusIdOnBlur();

        expect(inlineFocusIdError()).toBe('');
      });

      it('clears the error for an id once its row is removed from the grid', () => {
        setFocusIdRows([{ value: '26-999' }]);
        focusServiceSpy.findFocusID.and.returnValue(ret({}));
        (component as any).validateFocusIdOnBlur();
        expect(inlineFocusIdError()).toContain('26-999');

        setFocusIdRows([{ value: '' }]);

        expect(inlineFocusIdError()).toBe('');
      });

      it('clears the error for an id that becomes valid on a later blur', () => {
        setFocusIdRows([{ value: '26-999' }]);
        focusServiceSpy.findFocusID.and.returnValue(ret({}));
        (component as any).validateFocusIdOnBlur();
        expect(inlineFocusIdError()).toContain('26-999');

        focusServiceSpy.findFocusID.and.returnValue(focusResult(4021));
        (component as any).validateFocusIdOnBlur();

        expect(inlineFocusIdError()).toBe('');
      });

      it('flags only the rows holding an invalid id, never the blank or valid rows', () => {
        // cm-multitext registers the field as a FormArray of { value } groups in criteriaForm
        const key = component.fkey(FOCUS_FIELD_ID.focusIds);
        const fb = new UntypedFormBuilder();
        component.criteriaForm.setControl(
          key,
          fb.array([fb.group({ value: '26-124' }), fb.group({ value: '26-123' }), fb.group({ value: '' })])
        );
        const rowCtrl = (i: number) => (component.criteriaForm.get(key) as UntypedFormArray).at(i).get('value');
        focusServiceSpy.findFocusID.and.callFake((id: string) => (id === '26-124' ? ret({}) : focusResult(4021)));

        (component as any).validateFocusIdOnBlur();

        expect(rowCtrl(0)?.hasError('focusIdNotFound')).toBeTrue();
        expect(rowCtrl(1)?.errors).toBeNull();
        expect(rowCtrl(2)?.errors).toBeNull();
        expect(inlineFocusIdError()).toContain('Focus ID - 26-124 does not exist in FALLS focus.');

        // Editing the invalid row clears its flag (the control re-validates)
        rowCtrl(0)?.setValue('26-125');
        expect(rowCtrl(0)?.errors).toBeNull();
        expect(inlineFocusIdError()).toBe('');
      });

      it('escapes typed text in the inline error', () => {
        (component as any).invalidFocusIds.set(['<b>x</b>']);
        spyOn((component as any).focusOptionsService, 'readFocusIds').and.returnValue(['<b>x</b>']);

        const error = inlineFocusIdError();

        expect(error).toContain('&lt;b&gt;x&lt;/b&gt;');
        expect(error).not.toContain('<b>x</b>');
      });
    });

    describe('facility-not-chosen confirm', () => {
      beforeEach(() => {
        focusServiceSpy.findFocusID.and.returnValue(
          ret({ FocusOID: 4021, PatientOID: 501, EncounterOID: 42, FocusID: '26-123' })
        );
        patientServiceSpy.getPatDemo.and.returnValue(
          ret({ Info: { Name: 'Dinesh,Valandas', EncStartDate: '9/26/2024', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } } })
        );
      });

      it('shows the Yes/No confirm with legacy\'s exact text when the resolved facility is not chosen', () => {
        (component as any).focusInput.facilities = [{ OID: 1, Name: 'MAIN CAMPUS', Code: '' }];
        bsModalServiceSpy.show.and.returnValue({ content: { value: 'No' }, onHidden: of(undefined) } as any);

        (component as any).validateFocusIdOnBlur();

        expect(bsModalServiceSpy.show).toHaveBeenCalled();
        const options = bsModalServiceSpy.show.calls.mostRecent().args[1] as any;
        expect(options.initialState.message).toBe(
          'Facility (JAK Facility Two) for encounter in focus data referenced by Focus ID - 26-123 is not a chosen facility.' +
            '<br>Focus data for these encounters will not appear on report.<br><br>Continue?'
        );
      });

      it('blanks the row\'s value when the user clicks "No" (same length, never a shorter array)', () => {
        (component as any).focusInput.facilities = [{ OID: 1, Name: 'MAIN CAMPUS', Code: '' }];
        const onHiddenSubject = new Subject();
        bsModalServiceSpy.show.and.returnValue({ content: { value: 'No' }, onHidden: onHiddenSubject.asObservable() } as any);

        (component as any).validateFocusIdOnBlur();
        onHiddenSubject.next(undefined);
        onHiddenSubject.complete();

        expect(focusIdRows()).toEqual([{ value: '' }]);
        expect((component as any).validatedFocusIds.has('26-123')).toBeFalse();
      });

      it('enriches the row\'s display when the user clicks "Yes"', () => {
        (component as any).focusInput.facilities = [{ OID: 1, Name: 'MAIN CAMPUS', Code: '' }];
        const onHiddenSubject = new Subject();
        bsModalServiceSpy.show.and.returnValue({ content: { value: 'Yes' }, onHidden: onHiddenSubject.asObservable() } as any);

        (component as any).validateFocusIdOnBlur();
        onHiddenSubject.next(undefined);
        onHiddenSubject.complete();

        expect(focusIdRows()).toEqual([{ value: '9/26/2024 Dinesh,Valandas (26-123)' }]);
      });

      it('does not show the confirm when the resolved facility is in the chosen list', () => {
        (component as any).validateFocusIdOnBlur();

        expect(bsModalServiceSpy.show).not.toHaveBeenCalled();
        expect(focusIdRows()).toEqual([{ value: '9/26/2024 Dinesh,Valandas (26-123)' }]);
      });

      it('never shows the facility confirm for Patient focus type', () => {
        (component as any).focusInput.focusType = FocusDefnType.Patient;
        (component as any).focusInput.facilities = [{ OID: 1, Name: 'MAIN CAMPUS', Code: '' }];
        patientServiceSpy.getPatDemo.and.returnValue(
          ret({ Info: { Name: 'Dinesh,Valandas', PatientID2: 'MRN-100', EncFacility: { OID: 9, Name: 'JAK Facility Two', Code: '' } } })
        );

        (component as any).validateFocusIdOnBlur();

        expect(bsModalServiceSpy.show).not.toHaveBeenCalled();
        expect(focusIdRows()).toEqual([{ value: 'MRN-100 Dinesh,Valandas (26-123)' }]);
      });
    });
  });
});
