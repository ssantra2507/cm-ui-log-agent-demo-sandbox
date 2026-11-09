/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { DictionaryConfigs } from 'src/cm-core/classes/dictionaries';
import { GroupSheetComponent, GroupSheetData } from './group-sheet.component';

describe('GroupSheetComponent', () => {
  let component: GroupSheetComponent;
  let fixture: ComponentFixture<GroupSheetComponent>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  /** The component resolves the real BsModalService via CmCoreModule's ModalModule.forRoot(). */
  let showSpy: jasmine.Spy;

  const existingGroup: ReporTrackGroupItemList = {
    GroupName: 'Alpha Group',
    FunctionName: 'Risk Entry',
    FocusName: '',
    FocusOID: 0,
    Items: [
      { GroupName: 'Alpha Group', ReportName: 'Doc One', ReportOID: 11, FunctionCode: 'RE' as never },
      { GroupName: 'Alpha Group', ReportName: 'Doc Two', ReportOID: 12, FunctionCode: 'RE' as never },
    ],
  };

  /** Set `data()` and flush the effect that seeds the form. */
  const setData = (data: GroupSheetData) => {
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
  };

  /** A modal ref whose confirm resolves to `value`. */
  const modalRefWith = (value: string | undefined) => {
    const hidden = new Subject<unknown>();
    showSpy.and.returnValue({ content: value === undefined ? {} : { value }, onHidden: hidden });
    return hidden;
  };

  /**
   * Push a row straight onto the live `documents` FormArray, in `cm-dictionarymultr`'s own row shape
   * (`{ Document: DictTerm, DocumentName: string }`) — the same shape `buildControl()` would produce.
   * Bypasses the real control entirely so these tests don't depend on its typeahead/modal internals,
   * mirroring how Function/Focus are driven directly through `theForm.get('functionTerm')` rather than
   * through the rendered `cm-dictionary`.
   */
  const pushDocumentRow = (row: { ReportName: string; ReportOID: number }) => {
    const fa = component.theForm.get('documents') as UntypedFormArray;
    fa.push(
      new UntypedFormGroup({
        Document: new UntypedFormControl({ OID: row.ReportOID, Name: row.ReportName, Code: '' }),
        DocumentName: new UntypedFormControl(row.ReportName),
      })
    );
  };

  /** Reads the live document rows the same way the component does — `currentDocumentRows()` is private. */
  const currentRows = (): ReporTrackGroupItem[] =>
    (component as unknown as { currentDocumentRows(): ReporTrackGroupItem[] }).currentDocumentRows();

  beforeEach(async () => {
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'isDuplicateGroupName',
      'getFunctionCode',
      'setCareManagementDocsLookup',
      'saveDocumentGroup',
    ]);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    mockReportingService.isDuplicateGroupName.and.returnValue(of(false));
    mockReportingService.getFunctionCode.and.returnValue(of('RE'));
    mockReportingService.setCareManagementDocsLookup.and.returnValue(of(true));
    mockReportingService.saveDocumentGroup.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      // cm-dictionary / cm-dictionarymultr pull DictionaryService -> CoreService -> HttpClient through CmCoreModule.
      imports: [GroupSheetComponent, HttpClientTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        // cm-dictionary resolves DictionaryService -> the generated CoreService, which is
        // `@Injectable()` with no `providedIn`, so it must be supplied explicitly.
        { provide: CoreService, useValue: { dictionaryLookup: () => of({}) } },
        { provide: DictionaryService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GroupSheetComponent);
    component = fixture.componentInstance;
    showSpy = spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show');
  });

  it('should create the component', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('create mode', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should start empty with a Create button', () => {
      expect(component.mode()).toBe('create');
      expect(component.primaryButtonText()).toBe('Create');
      expect(currentRows()).toEqual([]);
      expect(component.theForm.get('groupName')?.value).toBe('');
    });

    it('should leave the Name editable', () => {
      expect(component.nameReadOnly()).toBeFalse();
    });

    it('should make the Name mandatory', () => {
      expect(component.theForm.get('groupName')?.hasError('required')).toBeTrue();
    });

    // AB#1732687 — Function must never be mandatory, in either mode (legacy never sets it so).
    it('should NOT make the Function mandatory', () => {
      expect(component.theForm.get('functionTerm')?.hasError('required')).toBeFalse();
      expect(component.theForm.get('functionTerm')?.valid).toBeTrue();
    });

    // D-9 — codebase standard for Cache-bound free text.
    it('should reject invalid Cache characters in the Name', () => {
      component.theForm.get('groupName')?.setValue('Bad^Name');
      expect(component.theForm.get('groupName')?.hasError('invalidCacheCharacters')).toBeTrue();
    });

    /**
     * AB#1735799 — the message is held in the `nameDuplicateError` SIGNAL, not in the control's `errors`.
     * A validator-keyed error was erased by `updateFormValidity` on the very Save click that needed it
     * (see the dedicated describe below), so the assertion is deliberately on the signal + the two
     * name-specific accessors, and NOT on `errors.duplicate`.
     */
    it('should reject a duplicate name on blur with the legacy message', () => {
      mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
      component.theForm.get('groupName')?.setValue('Alpha Group');
      component.onNameBlur();
      expect(component.nameDuplicateError()).toBe('Alpha Group group is already defined.');
      expect(component.nameHasError()).toBeTrue();
      expect(component.nameError()).toBe('Alpha Group group is already defined.');
    });

    // The duplicate message and a concurrent validator error are now independent stores, so clearing one
    // cannot touch the other — the case the old `delete rest.duplicate` dance existed to protect.
    it('should clear only the duplicate message when the name becomes unique', () => {
      component.theForm.get('groupName')?.setValue('Bad^Name');
      component.nameDuplicateError.set('x group is already defined.');
      mockReportingService.isDuplicateGroupName.and.returnValue(of(false));
      component.onNameBlur();
      expect(component.nameDuplicateError()).toBe('');
      expect(component.theForm.get('groupName')?.hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should not check for duplicates when the name is blank', () => {
      component.onNameBlur();
      expect(mockReportingService.isDuplicateGroupName).not.toHaveBeenCalled();
    });

    // A message about a name the user has since deleted must not outlive the value it was about.
    it('should drop a stale duplicate message when the name is emptied', () => {
      component.nameDuplicateError.set('Alpha Group group is already defined.');
      component.theForm.get('groupName')?.setValue('   ');
      component.onNameBlur();
      expect(mockReportingService.isDuplicateGroupName).not.toHaveBeenCalled();
      expect(component.nameDuplicateError()).toBe('');
    });

    it('should ignore a stale duplicate response for a name the field no longer holds', () => {
      const response = new Subject<boolean>();
      mockReportingService.isDuplicateGroupName.and.returnValue(response.asObservable());
      component.theForm.get('groupName')?.setValue('Alpha Group');
      component.onNameBlur(); // focusout, fired while the value is still 'Alpha Group'
      component.theForm.get('groupName')?.setValue('');
      component.onNameBlur(); // cleared, fired once the value is actually empty
      expect(component.nameDuplicateError()).toBe('');
      response.next(true); // the stale focusout response arrives after the clear
      expect(component.nameDuplicateError()).toBe('');
    });

    // Edit mode keeps its own (read-only) name, which would always match itself.
    it('should not check for duplicates in edit mode', () => {
      setData({ mode: 'edit', group: existingGroup });
      mockReportingService.isDuplicateGroupName.calls.reset();
      component.onNameBlur();
      expect(mockReportingService.isDuplicateGroupName).not.toHaveBeenCalled();
    });
  });

  describe('edit mode', () => {
    beforeEach(() => setData({ mode: 'edit', group: existingGroup }));

    // CF-016 — the collection grows to the saved count.
    it('should patch every saved document row', () => {
      expect(currentRows().length).toBe(2);
      expect(currentRows().map((r) => r.ReportOID)).toEqual([11, 12]);
    });

    // AB#1733726/1721696 — seeded rows feed cm-dictionarymultr's [parentArray], in its own row shape.
    it('should seed documentsSeed in the {Document, DocumentName} shape cm-dictionarymultr expects', () => {
      expect(component.documentsSeed()).toEqual([
        { Document: { OID: 11, Name: 'Doc One', Code: '' } as never, DocumentName: 'Doc One' },
        { Document: { OID: 12, Name: 'Doc Two', Code: '' } as never, DocumentName: 'Doc Two' },
      ]);
    });

    it('should seed name, function and function code', () => {
      expect(component.theForm.get('groupName')?.value).toBe('Alpha Group');
      expect(component.theForm.get('functionTerm')?.value?.Name).toBe('Risk Entry');
      expect(component.functionCode()).toBe('RE');
    });

    // AB#1732687 — Function stays optional once a group is opened too, not just on create.
    it('should NOT make the Function mandatory in edit mode', () => {
      expect(component.theForm.get('functionTerm')?.hasError('required')).toBeFalse();
    });

    /**
     * D-7 — legacy locks the Name on an existing group (`dicName_Validated`:275) and leaves Function
     * and documents editable (:276-277). The task file's stated D-7 (Function read-only) describes
     * `FormDataLoad`:79-80, which is the initial blank form only.
     */
    it('should lock the Name but not the Function', () => {
      expect(component.nameReadOnly()).toBeTrue();
      expect(component.theForm.get('functionTerm')?.disabled).toBeFalse();
    });

    it('should drop the required rule on the locked Name', () => {
      expect(component.theForm.get('groupName')?.hasError('required')).toBeFalse();
    });

    it('should show a Save button', () => {
      expect(component.primaryButtonText()).toBe('Save');
      expect(component.sheetTitle()).toBe('Alpha Group');
    });

    it('should not re-seed when the same data() object is re-emitted', () => {
      const sameData = component.data();
      (component.theForm.get('documents') as UntypedFormArray).clear();
      // Re-emitting the SAME data() reference (not a fresh literal) must not re-trigger the seed —
      // seededFrom compares identity, since the parent hands a fresh object per open.
      fixture.componentRef.setInput('data', sameData);
      fixture.detectChanges();
      expect(currentRows()).toEqual([]);
    });

    it('should leave functionTerm null when the group has no FunctionName', () => {
      // The outer beforeEach already seeded from existingGroup (which has a FunctionName), calling the
      // lookup once — reset before asserting this second seed's own behaviour.
      mockReportingService.setCareManagementDocsLookup.calls.reset();
      const noFunction: ReporTrackGroupItemList = { GroupName: 'Beta', FunctionName: '', FocusName: '', FocusOID: 0, Items: [] };
      fixture.componentRef.setInput('data', { mode: 'edit', group: noFunction });
      fixture.detectChanges();
      // `cm-dictionary` is rendered here and its CVA normalizes a null write into its empty term
      // (`dictionary.component.ts`:129-134), so assert "no term selected", not literal null.
      expect(Number((component.theForm.get('functionTerm')?.value as { OID?: number })?.OID ?? 0)).toBe(0);
      expect(mockReportingService.setCareManagementDocsLookup).not.toHaveBeenCalled();
    });

    it('should seed focusTerm when the group carries a FocusOID', () => {
      const focusGroup: ReporTrackGroupItemList = {
        GroupName: 'Gamma',
        FunctionName: 'Employee Focus',
        FocusName: 'Falls',
        FocusOID: 55,
        Items: [{ GroupName: 'Gamma', ReportName: 'Doc', ReportOID: 1, FunctionCode: 'FEE' as never }],
      };
      mockReportingService.getFunctionCode.and.returnValue(of('FEE'));
      fixture.componentRef.setInput('data', { mode: 'edit', group: focusGroup });
      fixture.detectChanges();
      expect(component.theForm.get('focusTerm')?.value?.Name).toBe('Falls');
      expect(component.theForm.get('focusTerm')?.value?.OID).toBe(55);
    });

    it('should fall back to the row-level FocusName/FocusOID when the parent has none', () => {
      const rowFocusGroup: ReporTrackGroupItemList = {
        GroupName: 'Delta',
        FunctionName: 'Employee Focus',
        FocusName: '',
        FocusOID: 0,
        Items: [
          { GroupName: 'Delta', ReportName: 'Doc', ReportOID: 1, FunctionCode: 'FEE' as never, FocusName: 'Falls', FocusOID: 55 } as never,
        ],
      };
      fixture.componentRef.setInput('data', { mode: 'edit', group: rowFocusGroup });
      fixture.detectChanges();
      expect(component.theForm.get('focusTerm')?.value?.Name).toBe('Falls');
      expect(component.theForm.get('focusTerm')?.value?.OID).toBe(55);
    });
  });

  describe('function change', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should resolve the code and rebuild the lookup with no rows to lose', () => {
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      expect(showSpy).not.toHaveBeenCalled();
      expect(mockReportingService.getFunctionCode).toHaveBeenCalledWith('Risk Entry');
      expect(component.functionCode()).toBe('RE');
      expect(mockReportingService.setCareManagementDocsLookup).toHaveBeenCalledWith('RE', '', 0);
    });

    it('should clear the code when the Function is cleared', () => {
      // Select through the real flow first so knownFunctionName tracks 'Risk Entry' — forcing
      // functionCode directly leaves knownFunctionName at its initial '', which equals the incoming
      // '' from the clear and makes the replay guard swallow the clear before it reaches functionCode.
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      expect(component.functionCode()).toBe('RE');
      mockReportingService.getFunctionCode.calls.reset();

      component.theForm.get('functionTerm')?.setValue(null);
      component.onFunctionChanged();
      expect(component.functionCode()).toBe('');
      expect(mockReportingService.getFunctionCode).not.toHaveBeenCalled();
    });

    it('should clear the rows after a confirmed change', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      const hidden = modalRefWith('Continue');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      hidden.next(null);
      // documentsSeed clearing is a signal write — it only reaches the live FormArray (which
      // cm-dictionarymultr owns) on the next change-detection pass.
      fixture.detectChanges();
      expect(currentRows()).toEqual([]);
      expect(component.documentsSeed()).toEqual([]);
      expect(mockReportingService.getFunctionCode).toHaveBeenCalled();
    });

    // CF-008 — a cancelled confirm must not clear anything.
    it('should keep the rows and restore the term when the change is cancelled', () => {
      fixture.componentRef.setInput('data', { mode: 'edit', group: existingGroup });
      fixture.detectChanges();
      const hidden = modalRefWith('Cancel');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Something Else', Code: '' });
      component.onFunctionChanged();
      hidden.next(null);
      expect(currentRows().length).toBe(2);
      expect(component.theForm.get('functionTerm')?.value?.Name).toBe('Risk Entry');
    });

    it('should toast when the code cannot be resolved', () => {
      mockReportingService.getFunctionCode.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to resolve the selected Function');
    });

    it('should ignore a changed emission that replays the value this component already wrote', () => {
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      mockReportingService.getFunctionCode.calls.reset();
      // Same Name as already recorded — a replayed writeValue, not a user pick.
      component.onFunctionChanged();
      expect(mockReportingService.getFunctionCode).not.toHaveBeenCalled();
    });

    it('should restore to null when cancelling and the loaded group had no FunctionName', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      const hidden = modalRefWith('Cancel');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      hidden.next(null);
      expect(component.theForm.get('functionTerm')?.value).toBeNull();
    });
  });

  describe('focus', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should hide Focus for a non-Focus function', () => {
      component.functionCode.set('RE');
      expect(component.showFocus()).toBeFalse();
    });

    it('should show Focus for each Focus function code', () => {
      for (const code of ReportingService.FocusFunctionCodes) {
        component.functionCode.set(code);
        expect(component.showFocus()).withContext(code).toBeTrue();
      }
    });

    it('should not rebuild the lookup until a Focus is chosen', () => {
      mockReportingService.getFunctionCode.and.returnValue(of('FEE'));
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Employee Focus', Code: '' });
      component.onFunctionChanged();
      expect(component.showFocus()).toBeTrue();
      expect(mockReportingService.setCareManagementDocsLookup).not.toHaveBeenCalled();
    });

    it('should rebuild the lookup scoped to the Focus and clear the rows', () => {
      component.functionCode.set('FEE');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      component.onFocusChanged();
      // Same signal-to-FormArray propagation timing as the Function-change case above.
      fixture.detectChanges();
      expect(currentRows()).toEqual([]);
      expect(component.documentsSeed()).toEqual([]);
      expect(mockReportingService.setCareManagementDocsLookup).toHaveBeenCalledWith('FEE', 'Falls', 55);
    });

    it('should pass the legacy filter parameter for the Focus lookup', () => {
      component.functionCode.set('FPE');
      expect(component.focusFilterParameter()).toBe('P^');
    });

    it('should ignore a changed emission that replays the OID this component already wrote', () => {
      component.functionCode.set('FEE');
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      component.onFocusChanged();
      mockReportingService.setCareManagementDocsLookup.calls.reset();
      component.onFocusChanged();
      expect(mockReportingService.setCareManagementDocsLookup).not.toHaveBeenCalled();
    });
  });

  describe('document section title, dictionary and lookup size (AB#1722260)', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should default to the ReporTrack caption with no function', () => {
      expect(component.documentSectionTitle()).toBe('ReporTrack Documents/Reports');
      expect(component.documentDictionary()).toBe('UserReportDefnReporTrackQueries');
    });

    it('should use the function name once a function is chosen', () => {
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      expect(component.functionCode()).toBe('RE');
      expect(component.documentSectionTitle()).toBe('Risk Entry Documents');
      expect(component.documentDictionary()).toBe('CareManagementDocuments');
    });

    /**
     * Regression: the caption used to be a computed() reading the form control directly, so its only
     * signal dependency was showFocus(). Going from no function to a non-Focus one leaves showFocus()
     * at false, the computed never invalidated, and the caption stayed on the default.
     */
    it('should refresh the caption across two non-Focus function changes', () => {
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      expect(component.documentSectionTitle()).toBe('Risk Entry Documents');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'QM Entry', Code: '' });
      component.onFunctionChanged();
      expect(component.documentSectionTitle()).toBe('QM Entry Documents');
    });

    it('should use the focus name for a Focus function', () => {
      component.functionCode.set('FEE');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Employee Focus', Code: '' });
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      component.onFocusChanged();
      expect(component.documentSectionTitle()).toBe('Falls Documents');
    });

    // AB#1722260 — the search-icon modal has no MaxToReturn of its own and fell back to the app-wide
    // 1000-row default; this override (fed to cm-dictionarymultr's [maxToReturn]) is what fixes it.
    it('should override MaxToReturn with the repo-wide "return everything" constant', () => {
      expect(component.documentMaxToReturn).toBe(DictionaryConfigs.MaxToReturn);
    });
  });

  describe('save', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    // Legacy ReportItemsBuildFromGrid:98.
    it('should block a save with no documents and surface the legacy message', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.saveForm();
      expect(component.documentsError()).toBe('At least one document must be chosen for the group.');
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      // AB#1722252 issue 4 — the repo-standard two-line validation toast, not a single-line ErrorToast.
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
    });

    it('should block a save with no name and mark the form submitted', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      expect(component.validationError(component.theForm.get('groupName'))).toBe('Required');
    });

    // AB#1732687 — a group with no Function must still save when a name and at least one document exist.
    it('should NOT block a save for a missing Function', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      expect(component.theForm.get('functionTerm')?.hasError('required')).toBeFalse();
      expect(mockReportingService.saveDocumentGroup).toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalledWith('Cannot Save Form', jasmine.anything(), 'error');
    });

    it('should drop rows with no resolved OID', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      pushDocumentRow({ ReportName: 'Ghost', ReportOID: 0 });
      component.saveForm();
      const payload = mockReportingService.saveDocumentGroup.calls.mostRecent().args[0];
      expect(payload.Items?.length).toBe(1);
    });

    /**
     * Legacy stamps GroupName / FunctionCode / Focus onto every child row
     * (`ReportItemsBuildFromGrid`:116-134). Without that the row loads back blank in the WinForms app.
     */
    it('should stamp the group values onto every child row', () => {
      component.theForm.get('groupName')?.setValue('  New Group  ');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.functionCode.set('RE');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      pushDocumentRow({ ReportName: 'Doc Two', ReportOID: 12 });
      component.saveForm();
      const [payload, isNew] = mockReportingService.saveDocumentGroup.calls.mostRecent().args;
      expect(isNew).toBeTrue();
      expect(payload.GroupName).toBe('New Group');
      expect(payload.FunctionName).toBe('Risk Entry');
      expect(payload.Items?.length).toBe(2);
      for (const row of payload.Items ?? []) {
        expect(row.GroupName).toBe('New Group');
        expect(row.FunctionCode).toBe('RE');
        expect(row.FocusName).toBe('');
        expect(row.FocusOID).toBe(0);
      }
    });

    it('should stamp Focus onto every row for a Focus function', () => {
      component.theForm.get('groupName')?.setValue('Focus Group');
      component.functionCode.set('FEE');
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      const payload = mockReportingService.saveDocumentGroup.calls.mostRecent().args[0];
      expect(payload.FocusName).toBe('Falls');
      expect(payload.FocusOID).toBe(55);
      expect(payload.Items?.[0].FocusName).toBe('Falls');
      expect(payload.Items?.[0].FocusOID).toBe(55);
    });

    it('should never send a Focus for a non-Focus function', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.functionCode.set('RE');
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      const payload = mockReportingService.saveDocumentGroup.calls.mostRecent().args[0];
      expect(payload.FocusName).toBe('');
      expect(payload.FocusOID).toBe(0);
    });

    it('should emit saved on success', () => {
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      expect(spy).toHaveBeenCalled();
    });

    it('should not emit saved when the server returns false', () => {
      mockReportingService.saveDocumentGroup.and.returnValue(of(false));
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      expect(spy).not.toHaveBeenCalled();
      // A second line so a server refusal is not a single-line toast either (AB#1722252 issue 4).
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Unable to save New Group',
        'The server rejected the save.'
      );
      expect(component.isSaving()).toBeFalse();
    });

    it('should clear the saving flag after an error', () => {
      mockReportingService.saveDocumentGroup.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.saveForm();
      expect(component.isSaving()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to save New Group', 'Please try again.');
    });

    it('should save an existing group as not-new', () => {
      fixture.componentRef.setInput('data', { mode: 'edit', group: existingGroup });
      fixture.detectChanges();
      component.saveForm();
      expect(mockReportingService.saveDocumentGroup.calls.mostRecent().args[1]).toBeFalse();
    });

    /**
     * AB#1735799 — the duplicate message is a save gate in its own right, alongside `theForm.invalid` and
     * `documentsError`. Legacy `dicName_Validating`:362-365 cancels the event so a duplicate can never
     * reach the save at all.
     */
    it('should block a save while a duplicate-name message is showing', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.nameDuplicateError.set('New Group group is already defined.');
      component.saveForm();
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
      // The message must survive the click that was blocked by it — this is the bug in one assertion:
      // `updateFormValidity` runs first in saveForm and would have erased a validator-keyed error.
      expect(component.nameDuplicateError()).toBe('New Group group is already defined.');
      expect(component.nameHasError()).toBeTrue();
    });

    /**
     * The blur check alone cannot guarantee the gate above: clicking Create does fire `focusout`, but its
     * response is still in flight when `saveForm` runs, so the gate sees no message yet. Create mode
     * therefore re-verifies before committing.
     */
    it('should re-check for a duplicate before committing a create, and refuse when it is one', () => {
      component.theForm.get('groupName')?.setValue('  New Group  ');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
      component.saveForm();
      // Trimmed, matching what the payload would have carried.
      expect(mockReportingService.isDuplicateGroupName).toHaveBeenCalledWith('New Group');
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      expect(component.nameDuplicateError()).toBe('New Group group is already defined.');
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Cannot Save Form',
        'One or more problems found',
        'error'
      );
      // The button must come back — the save never started.
      expect(component.isSaving()).toBeFalse();
    });

    it('should commit the create when the re-check comes back unique', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      mockReportingService.isDuplicateGroupName.and.returnValue(of(false));
      component.saveForm();
      expect(mockReportingService.isDuplicateGroupName).toHaveBeenCalledWith('New Group');
      expect(mockReportingService.saveDocumentGroup).toHaveBeenCalled();
      expect(component.nameDuplicateError()).toBe('');
      expect(component.isSaving()).toBeFalse();
    });

    // An existing group keeps its own read-only name, which would always match itself.
    it('should skip the pre-save re-check in edit mode', () => {
      fixture.componentRef.setInput('data', { mode: 'edit', group: existingGroup });
      fixture.detectChanges();
      mockReportingService.isDuplicateGroupName.calls.reset();
      component.saveForm();
      expect(mockReportingService.isDuplicateGroupName).not.toHaveBeenCalled();
      expect(mockReportingService.saveDocumentGroup).toHaveBeenCalled();
    });
  });

  /**
   * AB#1735799 — the inline duplicate-Name error is retained across a Save click and a pill restore.
   *
   * Root cause covered here: the message used to be `control.setErrors({ duplicate })`, and `saveForm`
   * opens with `updateFormValidity(theForm)`, which is `updateValueAndValidity()` per control and so
   * recomputes `errors` from the registered validators alone — erasing a server-produced error on the
   * one click that had to show it.
   */
  describe('duplicate-name message store (AB#1735799)', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should not write the duplicate message into the control errors', () => {
      mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
      component.theForm.get('groupName')?.setValue('Alpha Group');
      component.onNameBlur();
      expect(component.theForm.get('groupName')?.hasError('duplicate')).toBeFalse();
      expect(component.nameDuplicateError()).toBe('Alpha Group group is already defined.');
    });

    // The regression itself: a validator recompute must not be able to reach the message.
    it('should survive updateFormValidity', () => {
      mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
      component.theForm.get('groupName')?.setValue('Alpha Group');
      component.onNameBlur();
      component.theForm.get('groupName')?.updateValueAndValidity();
      expect(component.nameDuplicateError()).toBe('Alpha Group group is already defined.');
      expect(component.nameError()).toBe('Alpha Group group is already defined.');
    });

    describe('nameHasError / nameError', () => {
      it('should be clean with no duplicate and a valid control', () => {
        component.theForm.get('groupName')?.setValue('Fine Name');
        expect(component.nameHasError()).toBeFalse();
        expect(component.nameError()).toBeFalsy();
      });

      // Falls through to the generic accessors when there is no duplicate message.
      it('should report the control validator error when no duplicate message is set', () => {
        component.submittedInvalid.set(true);
        component.theForm.get('groupName')?.setValue('');
        expect(component.nameHasError()).toBeTrue();
        expect(component.nameError()).toBe('Required');
      });

      // Legacy raises the duplicate before anything else can proceed.
      it('should let the duplicate message win over a concurrent control error', () => {
        component.submittedInvalid.set(true);
        component.theForm.get('groupName')?.setValue('Bad^Name');
        component.nameDuplicateError.set('Bad^Name group is already defined.');
        expect(component.nameHasError()).toBeTrue();
        expect(component.nameError()).toBe('Bad^Name group is already defined.');
      });

      // Not a computed(): a form control is not a signal, so a computed would cache its first read.
      it('should re-evaluate on every call rather than caching the first result', () => {
        component.submittedInvalid.set(true);
        component.theForm.get('groupName')?.setValue('');
        expect(component.nameHasError()).toBeTrue();
        component.theForm.get('groupName')?.setValue('Fine Name');
        expect(component.nameHasError()).toBeFalse();
      });
    });

    describe('publication', () => {
      // Single writer: the parent's stored copy can never lag behind the message on screen.
      it('should push the message up through stateChanged', () => {
        const pushed = jasmine.createSpy('stateChanged');
        component.stateChanged.subscribe(pushed);
        mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
        component.theForm.get('groupName')?.setValue('Alpha Group');
        component.onNameBlur();
        expect(pushed.calls.mostRecent().args[0].nameDuplicateError).toBe('Alpha Group group is already defined.');
      });

      /**
       * Deliberately `stateChanged` alone: a duplicate message does not change `isDirty()`, so re-emitting
       * `dirtyChanged` would push an unchanged flag through `setItemIsDirty` on a path that never emitted
       * at all before.
       */
      it('should not emit dirtyChanged for a message change', () => {
        const dirty = jasmine.createSpy('dirtyChanged');
        component.theForm.get('groupName')?.setValue('Alpha Group');
        component.dirtyChanged.subscribe(dirty);
        mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
        component.onNameBlur();
        expect(dirty).not.toHaveBeenCalled();
      });

      it('should not re-publish when the message is unchanged', () => {
        mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
        component.theForm.get('groupName')?.setValue('Alpha Group');
        component.onNameBlur();
        const pushed = jasmine.createSpy('stateChanged');
        component.stateChanged.subscribe(pushed);
        component.onNameBlur();
        expect(pushed).not.toHaveBeenCalled();
      });
    });

    describe('round-trip', () => {
      it('should carry the message in the stored state', () => {
        component.nameDuplicateError.set('Alpha Group group is already defined.');
        expect(component.getStateForStorage().nameDuplicateError).toBe('Alpha Group group is already defined.');
      });

      // It cannot be re-derived on restore: the check is a server call keyed off a blur nothing replays.
      it('should re-apply the message from a restored state', () => {
        setData({
          mode: 'create',
          group: null,
          restoredState: {
            groupName: 'Alpha Group',
            functionTerm: null,
            focusTerm: null,
            functionCode: '',
            documents: [],
            submittedInvalid: true,
            documentsError: '',
            nameDuplicateError: 'Alpha Group group is already defined.',
            isDirty: true,
          },
        });
        expect(component.nameDuplicateError()).toBe('Alpha Group group is already defined.');
        expect(component.nameHasError()).toBeTrue();
      });

      it('should default the message to empty when a restored state omits it', () => {
        setData({
          mode: 'create',
          group: null,
          restoredState: {
            groupName: 'Alpha Group',
            functionTerm: null,
            focusTerm: null,
            functionCode: '',
            documents: [],
            submittedInvalid: false,
            documentsError: '',
            isDirty: false,
          } as never,
        });
        expect(component.nameDuplicateError()).toBe('');
      });

      // A fresh seed is a different record — the previous group's message must not carry over.
      it('should clear the message on a fresh seed', () => {
        component.nameDuplicateError.set('Alpha Group group is already defined.');
        setData({ mode: 'edit', group: existingGroup });
        expect(component.nameDuplicateError()).toBe('');
      });
    });
  });

  describe('cancel', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should close immediately when nothing changed', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      component.onCancel();
      expect(showSpy).not.toHaveBeenCalled();
      expect(spy).toHaveBeenCalled();
    });

    it('should confirm and close when the form is dirty', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      component.theForm.get('groupName')?.setValue('New Group');
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Close');
      component.onCancel();
      hidden.next(null);
      expect(spy).toHaveBeenCalled();
    });

    it('should stay open when the confirm is cancelled', () => {
      const spy = jasmine.createSpy('closed');
      component.closed.subscribe(spy);
      component.theForm.get('groupName')?.setValue('Changed');
      const hidden = modalRefWith('Cancel');
      component.onCancel();
      hidden.next(null);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should confirm when only the document rows changed', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      const hidden = modalRefWith('Close');
      component.onCancel();
      hidden.next(null);
      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('document rows (AB#1733726 / AB#1721696 — cm-dictionarymultr FormArray)', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    // Regression guard for the FormBuilder shorthand bug: `documents: [array, validator]` inside
    // `.group({...})` built a plain FormControl whose *value* was the FormArray object, not an array —
    // `currentDocumentRows()` then threw "filter is not a function" the first time it ran.
    it('should build "documents" as a real FormArray, not a FormControl wrapping one', () => {
      expect(component.theForm.get('documents')).toBeInstanceOf(UntypedFormArray);
      expect(Array.isArray(component.theForm.get('documents')?.value)).toBeTrue();
    });

    it('should take the child rows and clear the collection error', () => {
      component.documentsError.set('At least one document must be chosen for the group.');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.onDocumentsChanged();
      expect(currentRows().length).toBe(1);
      expect(component.documentsError()).toBe('');
    });

    it('should keep the error when the rows go empty', () => {
      component.documentsError.set('At least one document must be chosen for the group.');
      component.onDocumentsChanged();
      expect(component.documentsError()).not.toBe('');
    });

    // CF-016 — cm-dictionarymultr always keeps one empty trailing row; it must never count as a document.
    it('should filter out the template/empty row', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      const fa = component.theForm.get('documents') as UntypedFormArray;
      fa.push(new UntypedFormGroup({ Document: new UntypedFormControl(['']), DocumentName: new UntypedFormControl('') }));
      expect(currentRows().length).toBe(1);
    });

    it('should filter out a row with a zero OID', () => {
      const fa = component.theForm.get('documents') as UntypedFormArray;
      fa.push(
        new UntypedFormGroup({
          Document: new UntypedFormControl({ OID: 0, Name: 'No OID', Code: '' }),
          DocumentName: new UntypedFormControl('No OID'),
        })
      );
      expect(currentRows()).toEqual([]);
    });

    it('should stamp the current functionCode onto every live row', () => {
      component.functionCode.set('RE');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      expect(currentRows()[0].FunctionCode).toBe('RE' as never);
    });

    // The FormArray-level validator cm-dictionarymultr reapplies on every rebuild (buildControl()
    // reads the control's own validator before replacing it) — keyed 'Document' to match documentTemplate.
    it('should flag duplicate documents on the FormArray', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      expect(component.theForm.get('documents')?.hasError('duplicates')).toBeTrue();
    });

    it('should NOT flag distinct documents as duplicates', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      pushDocumentRow({ ReportName: 'Doc Two', ReportOID: 12 });
      expect(component.theForm.get('documents')?.hasError('duplicates')).toBeFalse();
    });

    // PR review — documentsSeed.set([]) alone only reaches the FormArray on the next change-detection
    // pass; syncDocumentsFormArray() makes the clear immediate, so a publishState() called synchronously
    // right after (no fixture.detectChanges() in between) must already see zero rows.
    it('should clear the live FormArray synchronously on a Function change, with no change detection in between', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      const hidden = modalRefWith('Continue');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      hidden.next(null);
      expect(currentRows()).toEqual([]);
    });

    it('should clear the live FormArray synchronously on a Focus change, with no change detection in between', () => {
      component.functionCode.set('FEE');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      component.onFocusChanged();
      expect(currentRows()).toEqual([]);
    });

    // PR review — documents live inside theForm, so theForm.valueChanges already publishes on every
    // FormArray mutation; onDocumentsChanged() must not publish a second time for the same edit.
    it('should not double-publish stateChanged for a single document add', () => {
      const pushed = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(pushed);
      pushed.calls.reset();
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.onDocumentsChanged();
      expect(pushed.calls.count()).toBe(1);
    });

    // The one case onDocumentsChanged() must still publish itself: clearing a stale collection error is
    // a signal-only change theForm.valueChanges cannot see.
    it('should publish exactly once more when clearing a stale collection error', () => {
      component.documentsError.set('At least one document must be chosen for the group.');
      const pushed = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(pushed);
      pushed.calls.reset();
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.onDocumentsChanged();
      expect(pushed.calls.count()).toBe(2);
      expect(pushed.calls.mostRecent().args[0].documentsError).toBe('');
    });
  });

  describe('hasError', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should be false for a null field', () => {
      expect(component.hasError(null)).toBeFalse();
    });

    it('should be false for a valid field', () => {
      const field = component.theForm.get('groupName');
      field?.setValue('Ok Name');
      expect(component.hasError(field)).toBeFalse();
    });

    it('should be false for an untouched required field before submit', () => {
      const field = component.theForm.get('groupName');
      expect(component.hasError(field)).toBeFalsy();
    });

    it('should be true for a required field once submitted invalid', () => {
      component.submittedInvalid.set(true);
      const field = component.theForm.get('groupName');
      expect(component.hasError(field)).toBeTrue();
    });

    it('should be true for a non-required error regardless of submittedInvalid', () => {
      const field = component.theForm.get('groupName');
      field?.setValue('Bad^Name');
      expect(component.hasError(field)).toBeTrue();
    });
  });

  /**
   * AB#1722252 issue 1 — the dirty signal the parent turns into the footer pill's save badge.
   *
   * The editable form lives here, not in the pill-owning parent, and the parent extends `OpenComponent`
   * which does none of `ModuleComponent`'s automatic dirty tracking — so this output is the only path.
   */
  describe('dirtyChanged output (AB#1722252 issue 1)', () => {
    let dirty: jasmine.Spy;

    beforeEach(() => {
      setData({ mode: 'create', group: null });
      dirty = jasmine.createSpy('dirtyChanged');
      component.dirtyChanged.subscribe(dirty);
    });

    it('should report dirty when a form field is edited', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.theForm.get('groupName')?.markAsDirty();
      expect(dirty).toHaveBeenCalledWith(true);
    });

    // The document collection is outside `theForm`, so `valueChanges` cannot see it — the handler
    // publishes explicitly or a documents-only edit never lights the badge.
    it('should report dirty when documents are added', () => {
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.onDocumentsChanged();
      expect(dirty).toHaveBeenCalledWith(true);
    });

    // Dirty is measured by comparing against the values seeded at load, so an edit that puts a field back
    // to what it started as reports clean again — the badge tracks whether anything is actually unsaved.
    it('should report NOT dirty once an edit is reverted to the seeded value', () => {
      const name = component.theForm.get('groupName');
      name?.setValue('Typed');
      name?.markAsDirty();
      expect(dirty).toHaveBeenCalledWith(true);
      dirty.calls.reset();
      name?.setValue('');
      expect(dirty).toHaveBeenCalledWith(false);
    });

    /**
     * Regression, found by these tests: `{ emitEvent: false }` keeps the change *handlers* quiet but does
     * NOT keep the form pristine — `cm-dictionary` is a ControlValueAccessor and dirties its control from
     * its own value setter. `onRowClick` seeds twice by design (from the row, then again when
     * `DocumentGroupGet` lands), so without an explicit `markAsPristine` merely OPENING a group lit the
     * save badge with nothing unsaved.
     */
    it('should NOT report dirty merely because a group was loaded', () => {
      dirty.calls.reset();
      setData({ mode: 'edit', group: existingGroup });
      expect(component.theForm.dirty).toBeFalse();
      // cm-dictionarymultr's own buildControl() rebuild can push a transient true mid-seed (its
      // multi-step FormArray patch fires theForm.valueChanges before every row lands) — synchronous
      // within the same change-detection pass, so the badge settles on the last emission, checked here.
      expect(dirty.calls.mostRecent().args[0]).toBeFalse();
    });

    // The double seed is the real path a row click takes, so it gets its own assertion.
    it('should NOT report dirty when the same group is seeded twice', () => {
      setData({ mode: 'edit', group: { GroupName: 'Alpha Group', FunctionName: 'Risk Entry', Items: [] } });
      dirty.calls.reset();
      setData({ mode: 'edit', group: existingGroup });
      expect(component.theForm.dirty).toBeFalse();
      expect(dirty.calls.mostRecent().args[0]).toBeFalse();
    });

    it('should clear the dirty flag after a successful save', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.theForm.get('groupName')?.markAsDirty();
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      dirty.calls.reset();
      component.saveForm();
      expect(dirty).toHaveBeenCalledWith(false);
      expect(component.theForm.dirty).toBeFalse();
    });
  });

  /**
   * AB#1722252 issue 2 — the state the parent round-trips through the pill's session storage.
   *
   * Pushed up via `stateChanged` rather than pulled from a `viewChild` at destroy time, because the
   * parent's `ngOnDestroy` can run before this child's.
   */
  describe('state round-trip (AB#1722252 issue 2)', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should snapshot every persisted field', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.functionCode.set('RE');
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.submittedInvalid.set(true);
      const state = component.getStateForStorage();
      expect(state.groupName).toBe('New Group');
      expect(state.functionTerm?.Name).toBe('Risk Entry');
      expect(state.functionCode).toBe('RE');
      expect(state.documents.length).toBe(1);
      expect(state.submittedInvalid).toBeTrue();
    });

    it('should push state up whenever a form field changes', () => {
      const pushed = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(pushed);
      component.theForm.get('groupName')?.setValue('New Group');
      expect(pushed).toHaveBeenCalled();
      expect(pushed.calls.mostRecent().args[0].groupName).toBe('New Group');
    });

    it('should push state up when documents change', () => {
      const pushed = jasmine.createSpy('stateChanged');
      component.stateChanged.subscribe(pushed);
      pushDocumentRow({ ReportName: 'Doc One', ReportOID: 11 });
      component.onDocumentsChanged();
      expect(pushed.calls.mostRecent().args[0].documents.length).toBe(1);
    });

    it('should re-apply restored values over the loaded record', () => {
      setData({
        mode: 'edit',
        group: existingGroup,
        restoredState: {
          groupName: 'Alpha Group',
          functionTerm: { OID: 0, Name: 'Risk Entry', Code: '' },
          focusTerm: null,
          functionCode: 'RE',
          // One row, where the saved record has two — the user had removed one before navigating away.
          documents: [{ ReportName: 'Doc One', ReportOID: 11 }],
          submittedInvalid: true,
          documentsError: 'At least one document must be chosen for the group.',
          nameDuplicateError: '',
          isDirty: true,
        },
      });
      expect(currentRows().length).toBe(1);
      expect(component.documentsSeed()).toEqual([
        { Document: { OID: 11, Name: 'Doc One', Code: '' } as never, DocumentName: 'Doc One' },
      ]);
      expect(component.functionCode()).toBe('RE');
      expect(component.submittedInvalid()).toBeTrue();
      // NOT asserting documentsError here: the restored row set is non-empty, and cm-dictionarymultr's
      // own rebuild fires (changed) -> onDocumentsChanged(), which correctly clears a stale collection
      // error once a row exists. The restored fixture pairs a row with the error message purely to
      // exercise both restore paths together; see the next test for the error surviving alone.
    });

    it('should keep a restored collection error when the restored documents are actually empty', () => {
      setData({
        mode: 'edit',
        group: existingGroup,
        restoredState: {
          groupName: 'Alpha Group',
          functionTerm: { OID: 0, Name: 'Risk Entry', Code: '' },
          focusTerm: null,
          functionCode: 'RE',
          documents: [],
          submittedInvalid: true,
          documentsError: 'At least one document must be chosen for the group.',
          nameDuplicateError: '',
          isDirty: true,
        },
      });
      expect(currentRows()).toEqual([]);
      expect(component.documentsError()).toBe('At least one document must be chosen for the group.');
    });

    /**
     * The restore writes are all `{ emitEvent: false }` (they have to be — `cm-dictionary` emits `changed`
     * from its own value setter regardless, which would pop the Change Function confirm and clear the very
     * documents being restored), so neither the form's dirty tracking nor `valueChanges` notices them.
     * `markAsDirty` is what keeps the restored pill's badge.
     */
    it('should mark a restored form dirty so the pill keeps its badge', () => {
      const dirty = jasmine.createSpy('dirtyChanged');
      component.dirtyChanged.subscribe(dirty);
      setData({
        mode: 'create',
        group: null,
        restoredState: {
          groupName: 'Half Typed',
          functionTerm: null,
          focusTerm: null,
          functionCode: '',
          documents: [],
          submittedInvalid: false,
          documentsError: '',
          nameDuplicateError: '',
          isDirty: true,
        },
      });
      expect(component.theForm.get('groupName')?.value).toBe('Half Typed');
      expect(component.theForm.dirty).toBeTrue();
      expect(dirty).toHaveBeenCalledWith(true);
    });

    it('should not mark a restored form dirty when the persisted state was clean', () => {
      const dirty = jasmine.createSpy('dirtyChanged');
      component.dirtyChanged.subscribe(dirty);
      setData({
        mode: 'edit',
        group: existingGroup,
        restoredState: {
          groupName: 'Alpha Group',
          functionTerm: { OID: 0, Name: 'Risk Entry', Code: '' },
          focusTerm: null,
          functionCode: 'RE',
          documents: existingGroup.Items ?? [],
          submittedInvalid: false,
          documentsError: '',
          nameDuplicateError: '',
          isDirty: false,
        },
      });
      // Asserted through the published flag rather than `theForm.dirty`: the control flag is not the
      // authority here (see `isDirty` in the component) — the persisted `isDirty` is. Last emission wins
      // over any transient true from cm-dictionarymultr's own multi-step rebuild — see the comment above.
      expect(dirty.calls.mostRecent().args[0]).toBeFalse();
    });

    // A restore that clears the Function must not leave a stale resolved code behind.
    it('should tolerate a restored state with empty values', () => {
      setData({
        mode: 'create',
        group: null,
        restoredState: {
          groupName: '',
          functionTerm: null,
          focusTerm: null,
          functionCode: '',
          documents: [],
          submittedInvalid: false,
          documentsError: '',
          nameDuplicateError: '',
          isDirty: false,
        },
      });
      expect(component.theForm.get('groupName')?.value).toBe('');
      expect(component.functionCode()).toBe('');
      expect(currentRows()).toEqual([]);
      expect(component.documentsSeed()).toEqual([]);
    });

    it('should seed normally when no restored state is supplied', () => {
      setData({ mode: 'edit', group: existingGroup });
      expect(currentRows().length).toBe(2);
      expect(component.theForm.dirty).toBeFalse();
    });
  });
});
