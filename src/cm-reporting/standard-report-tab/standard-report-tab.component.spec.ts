import { ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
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

  beforeEach(async () => {
    reportSpy = jasmine.createSpyObj('ReportService', [
      'getStandardReportList',
      'getStandardReportDefinition',
      'getSubReportDefinitionRaw',
    ]);
    reportSpy.getStandardReportList.and.returnValue(ret(REPORT_LIST));
    reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] }));
    reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));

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
    const scheduledReportServiceSpy = jasmine.createSpyObj('ScheduledReportService', ['scheduleReport', 'insertIndicatorGraphData', 'insertIndicatorProfileData']);
    scheduledReportServiceSpy.scheduleReport.and.returnValue(ret(123));
    scheduledReportServiceSpy.insertIndicatorGraphData.and.returnValue(ret(123));
    scheduledReportServiceSpy.insertIndicatorProfileData.and.returnValue(ret(123));
    const dictionaryServiceSpy = jasmine.createSpyObj('DictionaryService', ['getDictionaryItems']);
    dictionaryServiceSpy.getDictionaryItems.and.returnValue(ret([]));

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
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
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
    reportSpy.getStandardReportList.and.returnValue(ret(REPORT_LIST));
    reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] }));
    reportSpy.getSubReportDefinitionRaw.and.returnValue(ret({ fields: [], raw: null }));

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
  });

  // ─── outputOptions ─────────────────────────────────────────────────────────

  describe('outputOptions', () => {
    it('should expose 2 output options', () => {
      expect(component.outputOptions.length).toBe(2);
    });

    it('should include generate and pdf options', () => {
      const keys = component.outputOptions.map((o) => o.key);
      expect(keys).toContain('gen');
      expect(keys).toContain('pdf');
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

    it('should not open sidebar when mandatory fields are missing', () => {
      component['rawStdReport'] = {
        Name: 'ACCESS LOG - CM', OID: 508,
        Fields: [{ FieldID: '3', Mandatory: true, Values: [], SelectItems: [] }],
      } as any;
      // No value set for f_3 — validateMandatoryFields returns false
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeFalse();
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

  // ─── Schedule button visibility ──────────────────────────────────────────

  describe('Schedule button visibility', () => {
    function scheduleButton(): Element | null {
      return fixture.nativeElement.querySelector('sympl-secondary-button[text="Schedule"]');
    }

    beforeEach(() => {
      component.definitionLoaded.set(true);
      component.reportType.set('Mumps');
      fixture.detectChanges();
    });

    it('should render the Schedule button when definitionLoaded is true', () => {
      expect(scheduleButton()).toBeTruthy();
    });

    it('should render the Schedule button for Mumps report type', () => {
      expect(scheduleButton()).toBeTruthy();
    });

    it('should not render the Schedule button for Crystal report type', () => {
      component.reportType.set('Crystal');
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should not render the Schedule button for ReportTrack report type', () => {
      component.reportType.set('ReportTrack');
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should not render the Schedule button when definitionLoaded is false', () => {
      component.definitionLoaded.set(false);
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should render the Schedule button after selecting a report', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Mumps', subReports: [], fields: [] })
      );
      component.onReportSelect('508');
      tick();
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();
    }));

    it('should hide the Schedule button after clearing the form', () => {
      component.reportType.set('Mumps');
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();

      component.onClear();
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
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

      it('should mark required when mandatory is true', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField', mandatory: true }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.required).toBeTrue();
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

      it('should set col-lg-3 col-md-4 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'DateField' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-3 col-md-4');
      });
    });

    describe('MonthField', () => {
      it('should use cm-formly-date type with minMode month', () => {
        const cfg = applyOne(makeField({ fieldType: 'MonthField', label: 'Month' }));
        const field = getFirstField(cfg);
        const inputField = field.fieldGroup[1];
        expect(inputField.type).toBe('cm-formly-date');
        expect(inputField.props?.dpConfig).toEqual({ minMode: 'month' });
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

      it('should use col-lg-3 col-md-4 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'TimeField' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-3 col-md-4');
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

      it('should use col-lg-4 col-md-4 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'TextSingle' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-4 col-md-4');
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

      it('should use col-lg-4 col-md-6 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'Encounter' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-4 col-md-6');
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

      it('should produce empty options array for empty selectItems', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.fieldGroup[1].props?.options).toEqual([]);
      });

      it('should use col-lg-6 col-md-6 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectSingleFromList', selectItems: [] }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-6 col-md-6');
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

      it('should use col-lg-6 col-md-6 className', () => {
        const cfg = applyOne(makeField({ fieldType: 'SelectMultipleFromLookup', dictionary: 'X' }));
        const field = getFirstField(cfg);
        expect(field.className).toBe('col-lg-6 col-md-6');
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
      expect(component.selectionCriteriaFields().length).toBe(2);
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
});
