/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { By } from '@angular/platform-browser';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { UserReportDefn } from 'projects/cm-midas-api/model/userReportDefn';
import { ReportingService, UserReportDefnRow } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DictionaryConfigs } from 'src/cm-core/classes/dictionaries';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { QuestionPreviewComponent } from '../question-preview/question-preview.component';
import { DefinitionDetailComponent, DefinitionDetailData } from './definition-detail.component';

describe('DefinitionDetailComponent', () => {
  let component: DefinitionDetailComponent;
  let fixture: ComponentFixture<DefinitionDetailComponent>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  /** The component resolves the real BsModalService via CmCoreModule's ModalModule.forRoot(). */
  let showSpy: jasmine.Spy;

  /** Set `data()` and flush the effect that seeds the form. */
  const setData = (data: DefinitionDetailData) => {
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
  };

  /** A modal ref whose confirm resolves to `value`. */
  const modalRefWith = (value: string | undefined) => {
    const hidden = new Subject<unknown>();
    showSpy.and.returnValue({ content: value === undefined ? {} : { value }, onHidden: hidden });
    return hidden;
  };

  /** Push a row straight onto a live `cm-dictionarymultr` FormArray, in the control's own row shape. */
  const pushRow = (
    fgName: 'crystalReports' | 'users',
    key: 'Report' | 'User',
    term: { OID?: number; Name: string; Code?: string }
  ) => {
    const fa = component.theForm.get(fgName) as UntypedFormArray;
    fa.push(
      new UntypedFormGroup({
        [key]: new UntypedFormControl(term),
        [`${key}Name`]: new UntypedFormControl(term.Name),
      })
    );
  };

  /**
   * Code is mandatory, so any test that expects the save to actually run needs one seeded. Called AFTER
   * `setData`, which resets the form.
   */
  const seedCode = (code = 'C1') => component.theForm.get('code')?.setValue(code);

  beforeEach(async () => {
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'isDuplicateDefinitionName',
      'saveUserReportDefinition',
      'getDocumentInfo',
      'getQuestionFieldDataType',
      'primeSqlColumns',
      'getReportSqlType',
      'reserveCode',
      'commitCode',
      'cancelCode',
      'codeDuplicateOwner',
    ]);
    mockReportingService.isDuplicateDefinitionName.and.returnValue(of(false));
    // `''` = the code is free. Every save runs this gate, so the default has to let saves through.
    mockReportingService.codeDuplicateOwner.and.returnValue(of(''));
    mockReportingService.saveUserReportDefinition.and.returnValue(of(42));
    mockReportingService.getReportSqlType.and.returnValue(of(''));
    mockReportingService.getDocumentInfo.and.returnValue(of({ LockID: 0, LockMessage: '' } as any));
    mockReportingService.getQuestionFieldDataType.and.returnValue(of(''));
    mockReportingService.primeSqlColumns.and.returnValue(of(true));
    mockReportingService.reserveCode.and.returnValue(of(''));
    mockReportingService.commitCode.and.returnValue(of(''));
    mockReportingService.cancelCode.and.returnValue(of(''));
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);

    await TestBed.configureTestingModule({
      // cm-dictionary / cm-dictionarymultr pull DictionaryService -> CoreService -> HttpClient through CmCoreModule.
      imports: [DefinitionDetailComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: CoreService, useValue: { dictionaryLookup: () => of({}) } },
        { provide: DictionaryService, useValue: {} },
      ],
    })
      // cm-app-grid's ngAfterViewInit (grid.component.ts:145) writes tableHeight right after the view was
      // checked with 'none', so any Crystal-mode render throws NG0100. Stripped — NO_ERRORS_SCHEMA then
      // tolerates the unknown tag, and nothing here asserts grid internals.
      .overrideComponent(DefinitionDetailComponent, { remove: { imports: [GridComponent] } })
      .compileComponents();

    fixture = TestBed.createComponent(DefinitionDetailComponent);
    component = fixture.componentInstance;
    showSpy = spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show');
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('checkDuplicateName (private, via onNameEntered)', () => {
    const rows: UserReportDefnRow[] = [
      { oid: 1, name: 'Alpha', code: '', reportType: '' } as UserReportDefnRow,
      { oid: 2, name: 'beta', code: '', reportType: '' } as UserReportDefnRow,
    ];

    it('should answer from existingRows with zero service calls', () => {
      fixture.componentRef.setInput('existingRows', rows);
      setData({ mode: 'create', definition: null });
      modalRefWith(undefined); // give show() a real ref so confirmDuplicateName's onHidden access doesn't throw

      component.theForm.get('name')?.setValue('BETA');
      component.onNameEntered();

      expect(mockReportingService.isDuplicateDefinitionName).not.toHaveBeenCalled();
      expect(showSpy).toHaveBeenCalled(); // duplicate confirm modal
    });

    it("should match trimmed, case-insensitively, excluding the record's own OID", () => {
      fixture.componentRef.setInput('existingRows', rows);
      setData({ mode: 'edit', definition: { OID: 1, Name: 'Alpha' } as UserReportDefn });

      component.theForm.get('name')?.setValue('  alpha  ');
      component.onNameEntered();

      // Own OID (1) matches its own row, so no duplicate and no confirm modal.
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should fall back to the server when existingRows is empty', () => {
      setData({ mode: 'create', definition: null });
      modalRefWith(undefined);
      mockReportingService.isDuplicateDefinitionName.and.returnValue(of(true));

      component.theForm.get('name')?.setValue('Gamma');
      component.onNameEntered();

      expect(mockReportingService.isDuplicateDefinitionName).toHaveBeenCalledWith('Gamma', 0);
      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('onSave', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.theForm.get('name')?.setValue('A New Report');
      // Code is mandatory, and these tests do not go through the Name focus-out that would assign one.
      component.theForm.get('code')?.setValue('C1');
      // Routed through the public API, not a direct control write: the mode signals (`isGroup()` etc.)
      // that `buildPayload` reads are driven by `commitReportType`, not by the control's own value.
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });
    });

    it('should call saveUserReportDefinition without a preceding list fetch', () => {
      // The rows the host already holds are what remove the round-trip; with none, onSave still has to ask
      // the server (checkDuplicateName's fallback).
      fixture.componentRef.setInput('existingRows', [
        { oid: 1, name: 'Something Else', code: '', reportType: '' } as UserReportDefnRow,
      ]);

      component.onSave(false);
      expect(mockReportingService.isDuplicateDefinitionName).not.toHaveBeenCalled();
      expect(mockReportingService.saveUserReportDefinition).toHaveBeenCalled();
    });

    it('should emit saved with the returned oid and the close flag', () => {
      const emitted: Array<{ oid: number; close: boolean }> = [];
      component.saved.subscribe((r) => emitted.push(r));
      component.onSave(true);
      expect(emitted).toEqual([{ oid: 42, close: true }]);
    });

    it('should block the save and toast when the form is invalid', () => {
      component.theForm.get('name')?.setValue('');
      component.onSave(false);
      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should block a Crystal save with no report rows', () => {
      component.onReportTypeChanged('Crystal');
      component.onSave(false);
      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(component.reportsError()).toBe('Required');
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should toast an error when the save call fails', () => {
      mockReportingService.saveUserReportDefinition.and.returnValue(throwError(() => new Error('boom')));
      component.onSave(false);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to save A New Report', 'Please try again.');
    });
  });

  describe('commitReportType (private, via onReportTypeChanged)', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should clear reportName, group, reportsSeed and the live crystalReports array on Report -> Document', () => {
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      pushRow('crystalReports', 'Report', { Name: 'Stray.rpt' });

      component.onReportTypeChanged('ReporTrack Document');

      expect(component.theForm.get('reportName')?.value).toBeNull();
      expect(component.reportName()).toBe('');
      expect(component.reportsSeed()).toEqual([]);
      expect((component.theForm.get('crystalReports') as UntypedFormArray).length).toBe(0);
    });

    it('should clear on the way into Group mode', () => {
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });

      component.onReportTypeChanged('ReporTrack Group');

      expect(component.theForm.get('reportName')?.value).toBeNull();
      expect(component.isGroup()).toBeTrue();
    });

    it('should clear on the way into Crystal mode', () => {
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 0, Name: 'Group One', Code: '' });

      component.onReportTypeChanged('Crystal');

      expect(component.theForm.get('group')?.value).toBeNull();
      expect(component.isCrystal()).toBeTrue();
    });
  });

  describe('layout gates', () => {
    const panels = () => ({
      reports: fixture.debugElement.query(By.css('[data-testid="' + component.testIds.detailReportsPanel + '"]')),
      users: fixture.debugElement.query(By.css('[data-testid="' + component.testIds.detailUsersPanel + '"]')),
    });

    /** The rule closing off the identity row (Name · Code · Report Type). */
    it('should draw a separator under the identity row', () => {
      setData({ mode: 'create', definition: null });
      expect(fixture.debugElement.query(By.css('.definition-detail > sympl-separator.form-separator'))).toBeTruthy();
    });

    /** Nothing below the separator has a meaning until a Report Type picks the mode. */
    it('should hide both multi-select frames until a Report Type is chosen', () => {
      setData({ mode: 'create', definition: null });
      expect(panels().reports).toBeNull();
      expect(panels().users).toBeNull();
    });

    it('should show User/Role but not Report in Group mode', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Group');
      fixture.detectChanges();

      expect(panels().users).toBeTruthy();
      expect(panels().reports).toBeNull();
    });

    it('should show both frames in Crystal mode', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
      fixture.detectChanges();

      expect(panels().reports).toBeTruthy();
      expect(panels().users).toBeTruthy();
    });

    /**
     * The frames are hidden again when the form is reseeded blank (the post-save clear), so a hidden frame
     * has no control left to rebuild its rows — the live arrays have to be emptied by the reseed itself or
     * the previous record's rows ride into the next payload.
     */
    it('should clear the live report and user arrays on a reseed', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
      pushRow('crystalReports', 'Report', { Name: 'R1' });
      pushRow('users', 'User', { OID: 4, Name: 'U1' });
      component.reportsError.set('Required');

      setData({ mode: 'create', definition: null });

      expect((component.theForm.get('crystalReports') as UntypedFormArray).length).toBe(0);
      expect((component.theForm.get('users') as UntypedFormArray).length).toBe(0);
      expect(component.reportsError()).toBe('');
    });
  });

  describe('sqlTypeLabel / showSqlType / refreshSqlType', () => {
    it('should be empty before anything is derived', () => {
      setData({ mode: 'create', definition: null });
      expect(component.sqlTypeLabel()).toBe('');
    });

    it('should render KBSQL for "KB"', () => {
      mockReportingService.getReportSqlType.and.returnValue(of('KB'));
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      component.onReportNameChanged();
      expect(component.sqlTypeLabel()).toBe('KBSQL');
    });

    it('should render CSQL for an empty answer', () => {
      mockReportingService.getReportSqlType.and.returnValue(of(''));
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Document');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Doc One', Code: '' });
      component.onReportNameChanged();
      expect(component.sqlTypeLabel()).toBe('CSQL');
    });

    it('should render CSQL for any other value', () => {
      mockReportingService.getReportSqlType.and.returnValue(of('CUSTOM'));
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      component.onReportNameChanged();
      expect(component.sqlTypeLabel()).toBe('CSQL');
    });

    it('should show for ReporTrack Report once a report is chosen', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Report');
      expect(component.showSqlType()).toBeFalse();
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      component.onReportNameChanged();
      expect(component.showSqlType()).toBeTrue();
    });

    it('should show for ReporTrack Document once a document is chosen', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Document');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Doc One', Code: '' });
      component.onReportNameChanged();
      expect(component.showSqlType()).toBeTrue();
    });

    it('should go back to empty outside ReporTrack modes', () => {
      mockReportingService.getReportSqlType.and.returnValue(of('KB'));
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      component.onReportNameChanged();
      expect(component.sqlTypeLabel()).toBe('KBSQL');

      component.onReportTypeChanged('Crystal');
      expect(component.sqlTypeLabel()).toBe('');
    });
  });

  describe('crystalReports / users FormArrays', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      seedCode();
      component.onReportTypeChanged('Crystal');
    });

    it('should flag duplicate report rows', () => {
      // noDuplicateValidator compares `item[key].OID` (validators.ts:633) — a row carrying only a Name is
      // skipped, so the OIDs are what the check actually sees.
      pushRow('crystalReports', 'Report', { OID: 4, Name: 'Same.rpt' });
      pushRow('crystalReports', 'Report', { OID: 4, Name: 'Same.rpt' });
      expect(component.theForm.get('crystalReports')?.hasError('duplicates')).toBeTrue();
    });

    it('should flag duplicate user rows', () => {
      pushRow('users', 'User', { OID: 1, Name: 'Adams, Joann', Code: 'AJ' });
      pushRow('users', 'User', { OID: 1, Name: 'Adams, Joann', Code: 'AJ' });
      expect(component.theForm.get('users')?.hasError('duplicates')).toBeTrue();
    });

    it('should map report/user rows into CrystalReportNames and Users on buildPayload (via onSave)', () => {
      component.theForm.get('name')?.setValue('Crystal Def');
      pushRow('crystalReports', 'Report', { Name: 'Employee.rpt' });
      pushRow('users', 'User', { OID: 5, Name: 'Adams, Joann', Code: 'AJ' });

      component.onSave(false);

      const payload = mockReportingService.saveUserReportDefinition.calls.mostRecent().args[0] as UserReportDefn;
      expect(payload.CrystalReportNames).toEqual([{ Name: 'Employee.rpt' } as any]);
      expect(payload.Users).toEqual([{ User: { OID: 5, Name: 'Adams, Joann', Code: 'AJ' } } as any]);
    });

    it('should send an empty CrystalReportNames array outside Crystal mode', () => {
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('name')?.setValue('Group Def');
      component.theForm.get('group')?.setValue({ OID: 3, Name: 'Group One', Code: '' });

      component.onSave(false);

      const payload = mockReportingService.saveUserReportDefinition.calls.mostRecent().args[0] as UserReportDefn;
      expect(payload.CrystalReportNames).toEqual([]);
    });
  });

  describe('currentReportRows / currentUserRows — trailing empty row (CF-016)', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      seedCode();
      component.onReportTypeChanged('Crystal');
    });

    it('should filter out a row with no Name, not just short arrays', () => {
      pushRow('crystalReports', 'Report', { Name: 'Real.rpt' });
      pushRow('crystalReports', 'Report', { Name: '' }); // the trailing empty row cm-dictionarymultr keeps

      component.theForm.get('name')?.setValue('Crystal Def');
      component.onSave(false);

      const payload = mockReportingService.saveUserReportDefinition.calls.mostRecent().args[0] as UserReportDefn;
      expect(payload.CrystalReportNames).toEqual([{ Name: 'Real.rpt' } as any]);
    });
  });

  describe('restore — pill rehydration', () => {
    it('should rehydrate reportsSeed and usersSeed from the restored state', () => {
      const reports = [{ Report: { Name: 'Restored.rpt', Code: '' }, ReportName: 'Restored.rpt' }];
      const users = [{ User: { OID: 7, Name: 'Adams, Joann', Code: 'AJ' }, UserName: 'Adams, Joann' }];

      setData({
        mode: 'edit',
        definition: { OID: 9 } as UserReportDefn,
        restoredState: {
          formValue: { name: 'A43', code: '731', reportType: 'ReporTrack Group', reportName: null, group: null },
          reports,
          users,
          reservedCode: '',
          submittedInvalid: false,
        },
      });

      expect(component.reportsSeed()).toEqual(reports as any);
      expect(component.usersSeed()).toEqual(users as any);
      expect(component.theForm.get('name')?.value).toBe('A43');
    });
  });

  describe('dictionaryMaxToReturn binding', () => {
    // A signal input on the real cm-dictionary / cm-dictionarymultr (`commondictionary.component.ts`:110),
    // so it lands on the instance as a callable — not as a DOM property.
    const inputsOf = (selector: string): unknown[] =>
      fixture.debugElement
        .queryAll(By.css(selector))
        .map((de) => (de.componentInstance as { maxToReturn: () => unknown }).maxToReturn());

    it('should bind maxToReturn on both multi-select frames', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal'); // renders the Report panel alongside the always-present User/Role one
      fixture.detectChanges();

      const bound = inputsOf('cm-dictionarymultr');
      expect(bound.length).toBe(2);
      bound.forEach((value) => expect(value).toBe(DictionaryConfigs.MaxToReturn));
    });

    it('should bind maxToReturn on the ReporTrack report/document lookup', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Report');
      fixture.detectChanges();

      expect(inputsOf('#rpd-report-name')).toEqual([DictionaryConfigs.MaxToReturn]);
    });

    it('should bind maxToReturn on the Group lookup', () => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Group');
      fixture.detectChanges();

      expect(inputsOf('#rpd-group')).toEqual([DictionaryConfigs.MaxToReturn]);
    });
  });

  describe('footer removed from this template', () => {
    it('should not render cm-form-footer here', () => {
      setData({ mode: 'create', definition: null });
      expect(fixture.nativeElement.querySelector('cm-form-footer')).toBeNull();
    });

    it('should expose onSave and onCancel as public entry points', () => {
      setData({ mode: 'create', definition: null });
      expect(typeof component.onSave).toBe('function');
      expect(typeof component.onCancel).toBe('function');
      expect((component as any).onFooterSave).toBeUndefined();
    });
  });

  // --- question grid ------------------------------------------------------------------------------

  describe('question grid rows', () => {
    /** cm-app-grid's Add does not mutate the array — it dispatches and the consumer pushes. */
    const dispatchAdd = (pTableId = 'UserReportQuestions', length = 0) =>
      TestBed.inject(CmCaseManagementService).setNewRow({ length, pTableId });

    const firstRow = () => component.userQuestions.at(0) as UntypedFormGroup;

    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
    });

    it('should push a row for its own table id and refresh the count', () => {
      dispatchAdd();
      expect(component.userQuestions.length).toBe(1);
      expect(component.questionCount()).toBe(1);
      expect(firstRow().get('isNew')?.value).toBeTrue();
      expect(firstRow().get('FieldID')?.value).toBe(0);
    });

    it('should ignore an Add dispatched by another grid', () => {
      dispatchAdd('SomeOtherGrid');
      expect(component.userQuestions.length).toBe(0);
    });

    it('should refresh the count and republish on row delete', () => {
      dispatchAdd();
      // cm-app-grid removes the row itself; subscribe after that so only this handler's publish is counted.
      component.userQuestions.removeAt(0);
      const states: unknown[] = [];
      component.stateChanged.subscribe((s) => states.push(s));

      component.onQuestionRowDeleted();

      expect(component.questionCount()).toBe(0);
      expect(states.length).toBe(1);
    });

    it('should track the expanded row', () => {
      component.onExpandedRowChanged({ ID: 2, Status: true });
      expect(component.expandedRowIndex).toEqual({ ID: 2, Status: true });

      component.onExpandedRowChanged({ ID: null, Status: null });
      expect(component.expandedRowIndex).toEqual({ ID: -1, Status: false });
    });

    it('should gate Preview on Crystal mode plus at least one row', () => {
      expect(component.canPreview()).toBeFalse();
      dispatchAdd();
      expect(component.canPreview()).toBeTrue();
    });
  });

  describe('onQuestionFieldChanged (grdQuestions_AfterColUpdate port)', () => {
    /**
     * The prompt type as the dictionary actually returns it: the OID carries `1`..`5` and the `Code` is a
     * WORD, shared between 4 and 5 (`DictEnumLoad^mmUserReportDefn`:196-200). Every legacy branch reads the
     * OID, so that is what these rows vary — a row whose Code held the number would pass against a
     * component that reads the wrong member.
     */
    const PROMPT_TYPE_CODES: Record<string, string> = {
      '1': 'ComboYN',
      '2': 'Label',
      '3': 'List',
      '4': 'Text Box',
      '5': 'Text Box',
    };

    const addRow = (promptTypeOid: string) => {
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const row = component.userQuestions.at(0) as UntypedFormGroup;
      row.get('PromptType')?.setValue({
        OID: Number(promptTypeOid),
        Name: `Type ${promptTypeOid}`,
        Code: PROMPT_TYPE_CODES[promptTypeOid] ?? '',
      });
      return row;
    };

    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
    });

    it('should clear and lock both SQL lookups for Prompt Type 2', () => {
      const row = addRow('2');
      row.get('DataType')?.setValue('CHAR');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });

      component.onQuestionFieldChanged(row);

      expect(row.get('DataType')?.value).toBe('');
      expect(row.get('SQLViewName')?.value).toBeNull();
      expect(row.get('SQLViewName')?.disabled).toBeTrue();
      expect(row.get('SQLColumnName')?.disabled).toBeTrue();
      expect(mockReportingService.getQuestionFieldDataType).not.toHaveBeenCalled();
    });

    it('should fix the Data Type to UP for Prompt Type 5', () => {
      const row = addRow('5');
      component.onQuestionFieldChanged(row);
      expect(row.get('DataType')?.value).toBe('UP');
      expect(row.get('SQLViewName')?.disabled).toBeTrue();
    });

    it('should re-enable the lookups when the prompt type stops being 2/5', () => {
      const row = addRow('2');
      component.onQuestionFieldChanged(row);
      expect(row.get('SQLViewName')?.disabled).toBeTrue();

      row.get('PromptType')?.setValue({ OID: 1, Name: 'Type 1', Code: 'ComboYN' });
      component.onQuestionFieldChanged(row);

      expect(row.get('SQLViewName')?.enabled).toBeTrue();
      // The COLUMN stays disabled, and that is the second lock, not a failure of the first: the 2/5 lock
      // cleared the view on its way in, and without a view the column dictionary is never built
      // (`UserReportDefn.vb`:1484-1500), so there is nothing to pick. It re-enables as soon as a view is.
      expect(row.get('SQLColumnName')?.disabled).toBeTrue();

      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      component.onQuestionFieldChanged(row);

      expect(row.get('SQLColumnName')?.enabled).toBeTrue();
    });

    it('should not look up a data type until both the view and the column are present', () => {
      const row = addRow('1');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });

      component.onQuestionFieldChanged(row);

      expect(mockReportingService.getQuestionFieldDataType).not.toHaveBeenCalled();
    });

    it('should resolve the data type and default New Line', () => {
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('CHAR'));
      const row = addRow('1');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);

      expect(mockReportingService.getQuestionFieldDataType).toHaveBeenCalledWith('V', 'C');
      expect(row.get('DataType')?.value).toBe('CHAR');
      expect(row.get('NewLine')?.value).toBe('New Line');
    });

    it('should leave an existing New Line value alone', () => {
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('CHAR'));
      const row = addRow('1');
      row.get('NewLine')?.setValue('Same Line');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);

      expect(row.get('NewLine')?.value).toBe('Same Line');
    });

    it('should rewrite a dictionary data type to the MDICT form for Prompt Type 3', () => {
      // The rewrite target is the DATA TYPE, not the view name (`UserReportDefn.vb`:1244-1258).
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('DICT\\7'));
      const row = addRow('3');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);

      expect(row.get('DataType')?.value).toBe('MDICT\\7');
      expect(row.get('SQLViewName')?.value).toEqual({ Name: 'V', Code: '' });
    });

    it('should offer a paired To: row for a Prompt Type 4 DATE and append it on Yes', () => {
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('DATE'));
      const hidden = modalRefWith('Yes');
      const row = addRow('4');
      row.get('Prompt')?.setValue('Admit date');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);
      hidden.next({});

      expect(component.userQuestions.length).toBe(2);
      const paired = component.userQuestions.at(1) as UntypedFormGroup;
      expect(paired.get('Prompt')?.value).toBe('To: Admit date');
      expect(paired.get('NewLine')?.value).toBe('New Line');
      expect(paired.get('isNew')?.value).toBeTrue();
      // Legacy moves the FIRST date onto the same line (`:1234-1236`).
      expect(row.get('NewLine')?.value).toBe('Same Line');
      expect(component.isDirty()).toBeTrue();
    });

    it('should append nothing when the date-range prompt is dismissed', () => {
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('DATE'));
      const hidden = modalRefWith(undefined); // CF-008 — a dismiss leaves `value` unset
      const row = addRow('4');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);
      hidden.next({});

      expect(component.userQuestions.length).toBe(1);
    });

    it('should not re-ask the date-range question on a spurious re-fire for the same row (AB#1755478)', () => {
      // `cm-dictionary`/`cm-dictionarylocal` fire `changed` on their OWN initial `writeValue`, not just on
      // a real pick — so the SQLColumnName lookup re-firing for a row that was already asked (e.g. simply
      // expanding it again) must not re-open the "Date Range" confirm and append another paired row.
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('DATE'));
      const hidden = modalRefWith('Yes');
      const row = addRow('4');
      row.get('Prompt')?.setValue('Admit date');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row);
      hidden.next({});
      expect(component.userQuestions.length).toBe(2);
      showSpy.calls.reset();

      component.onQuestionFieldChanged(row, 'SQLColumnName');
      component.onQuestionFieldChanged(row, 'SQLColumnName');

      expect(showSpy).not.toHaveBeenCalled();
      expect(component.userQuestions.length).toBe(2);
    });

    it('should not ask the date-range question for a row that already carries a resolved DATE type (duplicated/loaded row)', () => {
      // `cm-app-grid`'s `duplicateRow` clones control VALUES directly, bypassing `buildQuestionRow` (so
      // `lastSqlView`/`dateRangeOffered` are never seeded for the clone) — opening the duplicate still
      // fires `onQuestionFieldChanged` once via the SQLColumnName control's own initial `changed`, but the
      // row's `DataType` is ALREADY `'DATE'` (copied from the original), which is the signal that this is
      // not a genuine pick.
      const row = addRow('4');
      row.get('SQLViewName')?.setValue({ Name: 'V', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });
      row.get('DataType')?.setValue('DATE');

      component.onQuestionFieldChanged(row, 'SQLColumnName');

      expect(showSpy).not.toHaveBeenCalled();
      expect(component.userQuestions.length).toBe(1);
    });

    it('should offer the date-range question again after a genuine change to a different DATE view', () => {
      mockReportingService.getQuestionFieldDataType.and.returnValue(of('DATE'));
      const row = addRow('4');
      row.get('Prompt')?.setValue('Admit date');
      row.get('SQLViewName')?.setValue({ Name: 'V1', Code: '' });
      component.onQuestionFieldChanged(row, 'SQLViewName'); // baselines the row at V1
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });
      const hidden1 = modalRefWith('Yes');
      component.onQuestionFieldChanged(row);
      hidden1.next({});
      expect(component.userQuestions.length).toBe(2);

      row.get('SQLViewName')?.setValue({ Name: 'V2', Code: '' });
      component.onQuestionFieldChanged(row, 'SQLViewName');
      row.get('SQLColumnName')?.setValue({ Name: 'C2', Code: '' });
      const hidden2 = modalRefWith('Yes');
      component.onQuestionFieldChanged(row);
      hidden2.next({});

      expect(component.userQuestions.length).toBe(3);
    });

    it('should clear SQL Column Name and re-prime the session when the view actually changes', () => {
      const row = addRow('1');
      row.get('SQLViewName')?.setValue({ Name: 'V1', Code: '' });
      component.onQuestionFieldChanged(row, 'SQLViewName'); // baselines the row at V1
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });
      mockReportingService.primeSqlColumns.calls.reset();

      row.get('SQLViewName')?.setValue({ Name: 'V2', Code: '' });
      component.onQuestionFieldChanged(row, 'SQLViewName');

      expect(row.get('SQLColumnName')?.value).toBeNull();
      expect(mockReportingService.primeSqlColumns).toHaveBeenCalledWith('V2');
    });

    it('should not clear SQL Column Name when re-selecting the same view', () => {
      const row = addRow('1');
      row.get('SQLViewName')?.setValue({ Name: 'V1', Code: '' });
      component.onQuestionFieldChanged(row, 'SQLViewName'); // baselines the row at V1
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row, 'SQLViewName');

      expect(row.get('SQLColumnName')?.value).toEqual({ Name: 'C', Code: '' });
    });

    it('should not clear SQL Column Name when the column control itself is the one that changed', () => {
      const row = addRow('1');
      row.get('SQLViewName')?.setValue({ Name: 'V1', Code: '' });
      row.get('SQLColumnName')?.setValue({ Name: 'C', Code: '' });

      component.onQuestionFieldChanged(row, 'SQLColumnName');

      expect(row.get('SQLColumnName')?.value).toEqual({ Name: 'C', Code: '' });
    });
  });

  describe('onQuestionFieldChanged — loaded row baseline', () => {
    const saved = {
      OID: 12,
      Name: 'Saved Def',
      Code: 'SD',
      ReportType: 'Crystal',
      ReporTrackName: '',
      CrystalReportNames: [],
      Users: [],
      UserQuestions: [
        {
          Prompt: 'dsfsdf',
          PromptType: { OID: 3, Name: 'List (multiple items)', Code: 'List' },
          SQLViewName: 'DJH_EMP_HLTH_VIEW',
          SQLColumnName: 'Employee_Name',
          DataType: 'MDICT\\7',
          NewLine: 'New Line',
        },
      ],
    } as unknown as UserReportDefn;

    it('should NOT clear SQL Column Name on the load-time `changed` emission from cm-dictionary', () => {
      // `cm-dictionary`'s value setter emits `changed` on its own initial `writeValue`
      // (`dictionary.component.ts`:164-179), not only on a genuine user edit, so the saved row's
      // load-time patch fires this same handler with `changedControl: 'SQLViewName'` (AB#1755478 follow-up).
      setData({ mode: 'edit', definition: saved });
      const row = component.userQuestions.at(0) as UntypedFormGroup;

      component.onQuestionFieldChanged(row, 'SQLViewName');

      expect(row.get('SQLColumnName')?.value).toEqual({ Name: 'Employee_Name', Code: '' });
    });
  });

  describe('onSqlColumnFocus', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
    });

    it('should refuse and toast when no view has been chosen', () => {
      component.onSqlColumnFocus(component.userQuestions.at(0) as UntypedFormGroup);

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('A view name must be entered before choosing a column name.');
      expect(mockReportingService.primeSqlColumns).not.toHaveBeenCalled();
    });

    it('should not prime on focus — the lookup primes via sqlColumnBeforeLookup', () => {
      const row = component.userQuestions.at(0) as UntypedFormGroup;
      row.get('SQLViewName')?.setValue({ Name: 'MyView', Code: '' });
      mockReportingService.primeSqlColumns.calls.reset();

      component.onSqlColumnFocus(row);

      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
      expect(mockReportingService.primeSqlColumns).not.toHaveBeenCalled();
    });
  });

  describe('sqlColumnBeforeLookup', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
    });

    it('should prime the column dictionary for the CURRENT view of the row each time the lookup runs', () => {
      const row = component.userQuestions.at(0) as UntypedFormGroup;
      row.get('SQLViewName')?.setValue({ Name: 'MyView', Code: '' });
      mockReportingService.primeSqlColumns.calls.reset();
      const hook = component.sqlColumnBeforeLookup(row);

      let primed: boolean | undefined;
      hook().subscribe((result) => (primed = result));
      expect(mockReportingService.primeSqlColumns).toHaveBeenCalledWith('MyView');
      expect(primed).toBeTrue();

      row.get('SQLViewName')?.setValue({ Name: 'OtherView', Code: '' });
      hook().subscribe();
      expect(mockReportingService.primeSqlColumns).toHaveBeenCalledWith('OtherView');
    });

    it('should return the same hook for the same row so the template binding is stable', () => {
      const row = component.userQuestions.at(0) as UntypedFormGroup;

      expect(component.sqlColumnBeforeLookup(row)).toBe(component.sqlColumnBeforeLookup(row));
    });
  });

  // --- report type ---------------------------------------------------------------------------------

  describe('onReportTypeChanged guards', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should ignore a re-selection of the current type', () => {
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 1, Name: 'Group One', Code: '' });

      component.onReportTypeChanged('ReporTrack Group');

      // No clear ran, so the value the user picked survives.
      expect(component.theForm.get('group')?.value).toEqual({ OID: 1, Name: 'Group One', Code: '' });
    });

    it('should confirm before discarding question rows and clear them on Continue', () => {
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const hidden = modalRefWith('Continue');

      component.onReportTypeChanged('ReporTrack Group');
      // Nothing changes until the modal closes.
      expect(component.isCrystal()).toBeTrue();
      hidden.next({});

      expect(component.userQuestions.length).toBe(0);
      expect(component.questionCount()).toBe(0);
      expect(component.isGroup()).toBeTrue();
    });

    it('should restore the previous type when the discard is refused', () => {
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const hidden = modalRefWith('Cancel');

      component.onReportTypeChanged('ReporTrack Group');
      hidden.next({});

      expect(component.isCrystal()).toBeTrue();
      expect(component.theForm.get('reportType')?.value).toBe('Crystal');
      expect(component.userQuestions.length).toBe(1);
    });

    /**
     * AB#1808881 — `sympl-dropdown` self-mutates its own displayed value on click, bypassing the Angular
     * model entirely; since the model never actually changed in this flow, the normal `[value]` binding
     * never re-fires on Cancel, so the restore must force the native element directly via `forceValue`.
     */
    it('should force the native dropdown element back to the previous type on Cancel', () => {
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const hidden = modalRefWith('Cancel');
      const forceValue = jasmine.createSpy('forceValue');
      (component as any).reportTypeDropdown = { forceValue };

      component.onReportTypeChanged('ReporTrack Group');
      hidden.next({});

      expect(forceValue).toHaveBeenCalledWith('Crystal');
    });

    it('should switch straight out of Crystal when there are no question rows', () => {
      component.onReportTypeChanged('Crystal');

      component.onReportTypeChanged('ReporTrack Report');

      expect(showSpy).not.toHaveBeenCalled();
      expect(component.isReporTrackReport()).toBeTrue();
    });

    it('should expose the mode-driven report label and dictionary', () => {
      component.onReportTypeChanged('ReporTrack Report');
      expect(component.reportNameLabel()).toBe('Report');
      expect(component.reportNameDictionary()).toBe('ReporTrackReportsOnly');

      component.onReportTypeChanged('ReporTrack Document');
      expect(component.reportNameLabel()).toBe('Document');
      expect(component.reportNameDictionary()).toBe('ReporTrackDocumentsOnly');
    });

    it('should make reportName mandatory in ReporTrack modes and group mandatory in Group mode', () => {
      component.onReportTypeChanged('ReporTrack Report');
      expect(component.theForm.get('reportName')?.hasError('required')).toBeTrue();
      expect(component.theForm.get('group')?.hasError('required')).toBeFalse();

      component.onReportTypeChanged('ReporTrack Group');
      expect(component.theForm.get('reportName')?.hasError('required')).toBeFalse();
      expect(component.theForm.get('group')?.hasError('required')).toBeTrue();

      component.onReportTypeChanged('Crystal');
      expect(component.theForm.get('reportName')?.hasError('required')).toBeFalse();
      expect(component.theForm.get('group')?.hasError('required')).toBeFalse();
    });
  });

  describe('onReportNameChanged — document lock', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('ReporTrack Document');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Doc One', Code: '' });
    });

    it('should hold the document lock id the service returns', () => {
      mockReportingService.getDocumentInfo.and.returnValue(of({ LockID: 77, LockMessage: '' } as any));

      component.onReportNameChanged();

      expect(mockReportingService.getDocumentInfo).toHaveBeenCalledWith('Doc One');
      expect(component.documentLockId()).toBe(77);
      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should surface a LockMessage', () => {
      mockReportingService.getDocumentInfo.and.returnValue(of({ LockID: 0, LockMessage: 'In use by AJ' } as any));

      component.onReportNameChanged();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('In use by AJ');
    });

    it('should toast when the document cannot be resolved', () => {
      mockReportingService.getDocumentInfo.and.returnValue(throwError(() => new Error('boom')));

      component.onReportNameChanged();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to resolve the selected document');
    });

    it('should not ask for document info in Report mode', () => {
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });
      mockReportingService.getDocumentInfo.calls.reset();

      component.onReportNameChanged();

      expect(mockReportingService.getDocumentInfo).not.toHaveBeenCalled();
    });
  });

  // --- load ---------------------------------------------------------------------------------------

  describe('applyIncoming — loading a saved record', () => {
    const saved = {
      OID: 12,
      Name: 'Saved Def',
      Code: 'SD',
      ReportType: 'Crystal',
      ReporTrackName: '',
      CrystalReportNames: [{ Name: 'Employee.rpt' }],
      Users: [{ User: { OID: 5, Name: 'Adams, Joann', Code: 'AJ' } }],
      UserQuestions: [
        {
          Prompt: 'Admit date',
          // OID 2 = the Label prompt type, which is what the lock keys on. The `Code` is the WORD
          // `Label` (`DictEnumLoad^mmUserReportDefn`:197) — it is never the OID, which is exactly why
          // the lock has to read `OID`.
          PromptType: { OID: 2, Name: 'Descriptive Text (Label)', Code: 'Label' },
          SQLViewName: 'V',
          SQLColumnName: 'C',
          DataType: 'DATE',
          NewLine: 'New Line',
        },
      ],
    } as unknown as UserReportDefn;

    it('should seed the header, the collections and the question rows', () => {
      setData({ mode: 'edit', definition: saved });

      expect(component.theForm.get('name')?.value).toBe('Saved Def');
      expect(component.theForm.get('code')?.value).toBe('SD');
      expect(component.isCrystal()).toBeTrue();
      expect(component.reportsSeed()).toEqual([{ Report: { Name: 'Employee.rpt', Code: '' }, ReportName: 'Employee.rpt' }] as any);
      expect(component.usersSeed().length).toBe(1);
      // CF-025 — sub-level access survives the DTO→row mapping.
      expect((component.usersSeed()[0].User as any).IsSecured).toBeFalse();
      expect(component.userQuestions.length).toBe(1);
      expect(component.questionCount()).toBe(1);
      // A DictTermItem, never the bare name string, or the expanded editor renders empty.
      expect((component.userQuestions.at(0) as UntypedFormGroup).get('SQLViewName')?.value).toEqual({ Name: 'V', Code: '' });
      // Prompt Type 2 lock re-applied on LOAD, not just on edit.
      expect((component.userQuestions.at(0) as UntypedFormGroup).get('SQLColumnName')?.disabled).toBeTrue();
      expect(component.theForm.pristine).toBeTrue();
    });

    it('should never read ReportSQLType back off the record', () => {
      setData({ mode: 'edit', definition: { ...saved, ReportSQLType: 'KB' } as UserReportDefn });
      expect(component.theForm.get('reportSqlType')?.value).toBe('');
      expect(component.sqlTypeLabel()).toBe('');
    });

    it('should move ReporTrackName onto the group control in Group mode', () => {
      setData({
        mode: 'edit',
        definition: { OID: 3, Name: 'G', ReportType: 'ReporTrack Group', ReporTrackName: 'Group One' } as UserReportDefn,
      });

      expect(component.theForm.get('group')?.value).toEqual({ Name: 'Group One', Code: '' });
      expect(component.theForm.get('reportName')?.value).toBeNull();
    });

    it('should title itself by mode', () => {
      setData({ mode: 'create', definition: null });
      expect(component.primaryTitle()).toBe('New user report definition');

      setData({ mode: 'edit', definition: saved });
      expect(component.primaryTitle()).toBe('User report definition');
    });
  });

  // --- name entry / code reservation --------------------------------------------------------------

  describe('onNameEntered', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should blank an all-whitespace entry without checking anything', () => {
      component.theForm.get('name')?.setValue('   ');

      component.onNameEntered();

      expect(component.theForm.get('name')?.value).toBe('');
      expect(mockReportingService.isDuplicateDefinitionName).not.toHaveBeenCalled();
      expect(mockReportingService.reserveCode).not.toHaveBeenCalled();
    });

    it('should not re-check an unchanged name, but still assign a code', () => {
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      component.theForm.get('name')?.setValue('Alpha');
      component.onNameEntered();
      mockReportingService.isDuplicateDefinitionName.calls.reset();

      component.onNameEntered();

      expect(mockReportingService.isDuplicateDefinitionName).not.toHaveBeenCalled();
    });

    it('should reserve and write the auto code for a new record', () => {
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      component.theForm.get('name')?.setValue('Alpha');

      component.onNameEntered();

      expect(component.reservedCode()).toBe('C9');
      expect(component.theForm.get('code')?.value).toBe('C9');
    });

    it('should keep the code empty when the reservation returns nothing', () => {
      component.theForm.get('name')?.setValue('Alpha');

      component.onNameEntered();

      expect(component.reservedCode()).toBe('');
      expect(component.theForm.get('code')?.value).toBe('');
    });

    it('should toast when the reservation fails', () => {
      mockReportingService.reserveCode.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('name')?.setValue('Alpha');

      component.onNameEntered();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to reserve a code');
    });

    it('should not reserve a code when one was hand-typed', () => {
      component.theForm.get('name')?.setValue('Alpha');
      component.theForm.get('code')?.setValue('MINE');

      component.onNameEntered();

      expect(mockReportingService.reserveCode).not.toHaveBeenCalled();
    });

    it('should not reserve a code in edit mode', () => {
      setData({ mode: 'edit', definition: { OID: 4, Name: 'Alpha' } as UserReportDefn });
      component.theForm.get('name')?.setValue('Renamed');

      component.onNameEntered();

      expect(mockReportingService.reserveCode).not.toHaveBeenCalled();
    });

    it('should clear the name when the duplicate prompt is answered No', () => {
      mockReportingService.isDuplicateDefinitionName.and.returnValue(of(true));
      const hidden = modalRefWith('No');
      component.theForm.get('name')?.setValue('Alpha');

      component.onNameEntered();
      hidden.next({});

      expect(component.theForm.get('name')?.value).toBe('');
      expect(mockReportingService.reserveCode).not.toHaveBeenCalled();
    });

    it('should let the duplicate stand and assign a code on Yes', () => {
      mockReportingService.isDuplicateDefinitionName.and.returnValue(of(true));
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      const hidden = modalRefWith('Yes');
      component.theForm.get('name')?.setValue('Alpha');

      component.onNameEntered();
      hidden.next({});

      expect(component.theForm.get('name')?.value).toBe('Alpha');
      expect(component.theForm.get('code')?.value).toBe('C9');
    });
  });

  describe('onCodeEdited', () => {
    beforeEach(() => {
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      setData({ mode: 'create', definition: null });
      component.theForm.get('name')?.setValue('Alpha');
      component.onNameEntered();
    });

    it('should release the reservation once the code is hand-edited', () => {
      component.theForm.get('code')?.setValue('MINE');

      component.onCodeEdited();

      expect(mockReportingService.cancelCode).toHaveBeenCalled();
      expect(component.reservedCode()).toBe('');
    });

    it('should keep the reservation when the code still matches', () => {
      component.onCodeEdited();

      expect(mockReportingService.cancelCode).not.toHaveBeenCalled();
      expect(component.reservedCode()).toBe('C9');
    });

    it('should cancel a still-open reservation on destroy', () => {
      fixture.destroy();

      expect(mockReportingService.cancelCode).toHaveBeenCalled();
    });
  });

  // --- mandatory code + duplicate-code gate -------------------------------------------------------

  describe('code — mandatory', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    /** Product direction: Code is required on this form, unlike `UserReportDefn.vb`:103's local override. */
    it('should treat an empty code as invalid', () => {
      component.theForm.get('name')?.setValue('Alpha');
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });

      component.onSave(false);

      expect(component.theForm.get('code')?.hasError('required')).toBeTrue();
      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
    });

    /** Legacy's own `MaxLength = 15` (`MaintenanceBaseForm.vb`:110), enforced as a validator too. */
    it('should reject a code longer than 15 characters', () => {
      component.theForm.get('code')?.setValue('1234567890123456');

      expect(component.theForm.get('code')?.hasError('maxlength')).toBeTrue();
    });
  });

  describe('duplicate code', () => {
    beforeEach(() => {
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      setData({ mode: 'create', definition: null });
      component.theForm.get('name')?.setValue('Alpha');
      component.onNameEntered(); // assigns the auto code C9
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });
    });

    /** The gate runs against the dictionary the definitions live in, excluding the record's own OID. */
    it('should check the typed code before saving', () => {
      component.theForm.get('code')?.setValue('MINE');

      component.onSave(false);

      expect(mockReportingService.codeDuplicateOwner).toHaveBeenCalledWith(
        jasmine.anything() as never,
        'MINE',
        0
      );
      expect(mockReportingService.saveUserReportDefinition).toHaveBeenCalled();
    });

    /**
     * The refusal, with legacy's two messages: `Utilities.vb`:909 then the stop-save line
     * (`MaintenanceBaseForm.vb`:240 + `Utilities.vb`:1115).
     */
    it('should refuse the save, clear the code and use the legacy messages', () => {
      mockReportingService.codeDuplicateOwner.and.returnValue(of('Another Definition'));
      component.theForm.get('code')?.setValue('TAKEN');

      component.onSave(false);

      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(component.isSaving()).toBeFalse();
      expect(component.theForm.get('code')?.value).toBe('');
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Code already assigned to', 'Another Definition');
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'Duplicate code not allowed. Restoring original code.\nAny changes made to the data on this form were not saved.',
        'error'
      );
    });

    /** The cleared field is mandatory, so the refusal has to be visible on the field itself. */
    it('should surface the mandatory error on the cleared code', () => {
      mockReportingService.codeDuplicateOwner.and.returnValue(of('Another Definition'));
      component.theForm.get('code')?.setValue('TAKEN');

      component.onSave(false);

      expect(component.hasError(component.theForm.get('code'))).toBeTrue();
    });

    /** A check that could not run must not be read as "free" — the save is refused, not waved through. */
    it('should refuse the save when the duplicate check fails', () => {
      mockReportingService.codeDuplicateOwner.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('code')?.setValue('MINE');

      component.onSave(false);

      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(component.isSaving()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to verify the code', 'Please try again.');
    });

    /** The generated code comes back on the next focus-out of Name, and with it the reservation. */
    it('should restore the generated code on the next focus-out of Name', () => {
      mockReportingService.codeDuplicateOwner.and.returnValue(of('Another Definition'));
      component.theForm.get('code')?.setValue('TAKEN');
      component.onCodeEdited(); // hand-edited, so the reservation was released
      component.onSave(false);
      expect(component.theForm.get('code')?.value).toBe('');

      component.onNameEntered();

      expect(component.theForm.get('code')?.value).toBe('C9');
      expect(component.reservedCode()).toBe('C9');
    });

    /** An existing record restores what it LOADED with, not an auto-assigned code (`:244`). */
    it('should restore the loaded code on an existing record', () => {
      setData({
        mode: 'edit',
        definition: { OID: 12, Name: 'Alpha', Code: 'ORIG', ReportType: 'ReporTrack Group', ReporTrackName: 'G' } as UserReportDefn,
      });
      component.theForm.get('code')?.setValue('');

      component.onNameEntered();

      expect(component.theForm.get('code')?.value).toBe('ORIG');
    });

    /** A code the user typed themselves is never overwritten by the restore. */
    it('should leave a non-empty code alone', () => {
      component.theForm.get('code')?.setValue('MINE');

      component.onNameEntered();

      expect(component.theForm.get('code')?.value).toBe('MINE');
    });
  });

  // --- exit ---------------------------------------------------------------------------------------

  describe('onCancel / requestDiscard', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should close straight away when nothing is dirty', () => {
      let closed = false;
      component.closed.subscribe(() => (closed = true));

      component.onCancel();

      expect(closed).toBeTrue();
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should confirm, then discard on Discard Changes', () => {
      /** onCancel with dirty form → modal → "Discard Changes" → closed emitted */
      let closed = false;
      component.closed.subscribe(() => (closed = true));
      component.theForm.get('name')?.setValue('Alpha');
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Discard');

      component.onCancel();
      expect(closed).toBeFalse();
      hidden.next({});

      expect(closed).toBeTrue();
    });

    it('should keep the edits when the discard is cancelled', () => {
      /** onCancel with dirty form → modal → "Cancel" → nothing proceeds */
      let closed = false;
      component.closed.subscribe(() => (closed = true));
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Cancel');

      component.onCancel();
      hidden.next({});

      expect(closed).toBeFalse();
    });

    it('should trigger the save callback when Save Changes is selected', () => {
      /** requestDiscard with a save callback → modal → "Save Changes" → save() invoked, proceed() not */
      let proceeded = false;
      let saved = false;
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Save');

      component.requestDiscard(() => (proceeded = true), () => (saved = true));
      hidden.next({});

      expect(saved).toBeTrue();
      expect(proceeded).toBeFalse();
    });

    it("should route the host's own exit through the same guard", () => {
      /** requestDiscard without save callback → "Discard Changes" → proceed() called */
      let proceeded = false;
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Discard');

      component.requestDiscard(() => (proceeded = true));
      hidden.next({});

      expect(proceeded).toBeTrue();
    });
  });

  // --- save ---------------------------------------------------------------------------------------

  describe('onSave — duplicate-name safety net', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('existingRows', [
        { oid: 1, name: 'Alpha', code: '', reportType: '' } as UserReportDefnRow,
      ]);
      setData({ mode: 'create', definition: null });
      seedCode();
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('name')?.setValue('Alpha');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });
    });

    it('should ask before saving a name that is already taken', () => {
      const hidden = modalRefWith('Yes');

      component.onSave(false);
      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(component.isSaving()).toBeFalse();
      hidden.next({});

      expect(mockReportingService.saveUserReportDefinition).toHaveBeenCalled();
    });

    it('should clear the name and toast when the duplicate is refused', () => {
      const hidden = modalRefWith('No');

      component.onSave(false);
      hidden.next({});

      expect(mockReportingService.saveUserReportDefinition).not.toHaveBeenCalled();
      expect(component.theForm.get('name')?.value).toBe('');
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    it('should not re-ask about a duplicate the user already accepted', () => {
      const hidden = modalRefWith('Yes');
      component.onSave(false);
      hidden.next({});
      showSpy.calls.reset();

      component.onSave(false);

      expect(showSpy).not.toHaveBeenCalled();
      expect(mockReportingService.saveUserReportDefinition).toHaveBeenCalledTimes(2);
    });
  });

  describe('performSave', () => {
    beforeEach(() => {
      mockReportingService.reserveCode.and.returnValue(of('C9'));
      setData({ mode: 'create', definition: null });
      component.theForm.get('name')?.setValue('Alpha');
      component.onNameEntered();
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });
    });

    it('should commit the reserved code, go pristine and toast on success', () => {
      const dirtyStates: boolean[] = [];
      component.dirtyChanged.subscribe((d) => dirtyStates.push(d));

      component.onSave(false);

      expect(mockReportingService.commitCode).toHaveBeenCalled();
      expect(component.reservedCode()).toBe('');
      expect(component.theForm.pristine).toBeTrue();
      expect(component.isSaving()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Saved successfully', 'Alpha saved.', 'success');
      expect(dirtyStates.pop()).toBeFalse();
    });

    it('should send the new-record flag off the OID', () => {
      component.onSave(false);
      expect(mockReportingService.saveUserReportDefinition.calls.mostRecent().args[1]).toBeTrue();
    });

    it('should fall back to the incoming OID when the save returns none', () => {
      mockReportingService.saveUserReportDefinition.and.returnValue(of(0));
      setData({
        mode: 'edit',
        // Code is mandatory, so the loaded record has to carry one — `setData` reseeds the whole form.
        definition: { OID: 12, Name: 'Alpha', Code: 'C1', ReportType: 'ReporTrack Group', ReporTrackName: 'G' } as UserReportDefn,
      });
      const emitted: number[] = [];
      component.saved.subscribe((r) => emitted.push(r.oid));

      component.onSave(true);

      expect(emitted).toEqual([12]);
      expect(mockReportingService.saveUserReportDefinition.calls.mostRecent().args[1]).toBeFalse();
    });

    it('should clear isSaving when the save fails', () => {
      mockReportingService.saveUserReportDefinition.and.returnValue(throwError(() => new Error('boom')));

      component.onSave(false);

      expect(component.isSaving()).toBeFalse();
    });
  });

  describe('buildPayload', () => {
    const payload = () => mockReportingService.saveUserReportDefinition.calls.mostRecent().args[0] as UserReportDefn;

    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      seedCode();
    });

    it('should send the full four-value ReportType, never the bare ReporTrack literal', () => {
      component.onReportTypeChanged('ReporTrack Report');
      component.theForm.get('name')?.setValue('  Alpha  ');
      component.theForm.get('reportName')?.setValue({ OID: 0, Name: 'Report One', Code: '' });

      component.onSave(false);

      expect(payload().ReportType).toBe('ReporTrack Report');
      // Trimmed, and the report name lands in the shared ReporTrackName slot.
      expect(payload().Name).toBe('Alpha');
      expect(payload().ReporTrackName).toBe('Report One');
    });

    it('should put the group name in the ReporTrackName slot in Group mode', () => {
      component.onReportTypeChanged('ReporTrack Group');
      component.theForm.get('name')?.setValue('Alpha');
      component.theForm.get('group')?.setValue({ OID: 9, Name: 'Group One', Code: '' });

      component.onSave(false);

      expect(payload().ReporTrackName).toBe('Group One');
      expect(payload().UserQuestions).toEqual([]);
    });

    it('should send an empty ReporTrackName in Crystal mode', () => {
      component.onReportTypeChanged('Crystal');
      component.theForm.get('name')?.setValue('Alpha');
      pushRow('crystalReports', 'Report', { Name: 'Employee.rpt' });

      component.onSave(false);

      expect(payload().ReporTrackName).toBe('');
    });

    it('should send question rows with PromptType carrying Name as well as OID, and bare SQL names', () => {
      component.onReportTypeChanged('Crystal');
      component.theForm.get('name')?.setValue('Alpha');
      pushRow('crystalReports', 'Report', { Name: 'Employee.rpt' });
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const row = component.userQuestions.at(0) as UntypedFormGroup;
      row.patchValue({
        Prompt: 'Admit date',
        PromptType: { OID: 3, Name: 'Date', Code: '4' },
        SQLViewName: { Name: 'V', Code: '' },
        SQLColumnName: { Name: 'C', Code: '' },
        DataType: 'DATE',
        NewLine: 'New Line',
      });

      component.onSave(false);

      expect(payload().UserQuestions).toEqual([
        {
          Prompt: 'Admit date',
          PromptType: { OID: 3, Name: 'Date', Code: '4' },
          DataType: 'DATE',
          SQLViewName: 'V',
          SQLColumnName: 'C',
          NewLine: 'New Line',
        } as any,
      ]);
    });
  });

  // --- misc ---------------------------------------------------------------------------------------

  describe('collection change handlers', () => {
    beforeEach(() => {
      setData({ mode: 'create', definition: null });
      component.onReportTypeChanged('Crystal');
    });

    it('should clear the collection-level report error once a row exists', () => {
      component.theForm.get('name')?.setValue('Alpha');
      component.onSave(false);
      expect(component.reportsError()).toBeTruthy();

      pushRow('crystalReports', 'Report', { Name: 'Employee.rpt' });
      component.onReportsChanged();

      expect(component.reportsError()).toBe('');
    });

    it('should republish state on a user-list change', () => {
      const states: unknown[] = [];
      component.stateChanged.subscribe((s) => states.push(s));

      component.onUsersChanged();

      expect(states.length).toBe(1);
    });

    it('should publish reports, users and the reserved code in its state', () => {
      pushRow('crystalReports', 'Report', { Name: 'Employee.rpt' });
      pushRow('users', 'User', { OID: 5, Name: 'Adams, Joann', Code: 'AJ' });
      let state: any;
      component.stateChanged.subscribe((s) => (state = s));

      component.onReportsChanged();

      expect(state.reports.length).toBe(1);
      expect(state.users.length).toBe(1);
      expect(state.reservedCode).toBe('');
      expect(state.submittedInvalid).toBeFalse();
    });
  });

  describe('onPreview', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should do nothing outside Crystal mode with no rows', () => {
      component.onPreview();
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should show the question preview with the rows mapped', () => {
      component.onReportTypeChanged('Crystal');
      TestBed.inject(CmCaseManagementService).setNewRow({ length: 0, pTableId: 'UserReportQuestions' });
      const row = component.userQuestions.at(0) as UntypedFormGroup;
      row.patchValue({
        Prompt: 'Admit date',
        PromptType: { OID: 4, Name: 'Text Box (includes dates)', Code: 'Text Box' },
        DataType: 'DATE',
        NewLine: 'New Line',
      });

      component.onPreview();

      expect(showSpy).toHaveBeenCalled();
      expect(showSpy.calls.mostRecent().args[0]).toBe(QuestionPreviewComponent);
      const initialState = showSpy.calls.mostRecent().args[1].initialState;
      // The OID reaches the preview, because that is what its field-type mapping branches on.
      expect(initialState.questions).toEqual([
        {
          prompt: 'Admit date',
          promptTypeOid: 4,
          promptTypeName: 'Text Box (includes dates)',
          dataType: 'DATE',
          newLine: true,
        },
      ]);
    });
  });

  describe('error surfacing', () => {
    beforeEach(() => setData({ mode: 'create', definition: null }));

    it('should stay quiet until a save has been attempted', () => {
      expect(component.hasError(component.theForm.get('name'))).toBeFalsy();

      component.onSave(false);

      expect(component.submittedInvalid()).toBeTrue();
      expect(component.hasError(component.theForm.get('name'))).toBeTruthy();
      expect(component.validationError(component.theForm.get('name'))).toBeTruthy();
    });
  });
});
