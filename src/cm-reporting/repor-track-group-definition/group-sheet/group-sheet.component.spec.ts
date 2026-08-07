/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { GroupSheetComponent, GroupSheetData } from './group-sheet.component';
import { DocumentListComponent } from './document-list/document-list.component';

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
      // cm-dictionary pulls DictionaryService -> CoreService -> HttpClient through CmCoreModule.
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
    })
      .overrideComponent(GroupSheetComponent, { remove: { imports: [DocumentListComponent] } })
      .compileComponents();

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
      expect(component.documents()).toEqual([]);
      expect(component.theForm.get('groupName')?.value).toBe('');
    });

    it('should leave the Name editable', () => {
      expect(component.nameReadOnly()).toBeFalse();
    });

    it('should make the Name mandatory', () => {
      expect(component.theForm.get('groupName')?.hasError('required')).toBeTrue();
    });

    // D-9 — codebase standard for Cache-bound free text.
    it('should reject invalid Cache characters in the Name', () => {
      component.theForm.get('groupName')?.setValue('Bad^Name');
      expect(component.theForm.get('groupName')?.hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should reject a duplicate name on blur with the legacy message', () => {
      mockReportingService.isDuplicateGroupName.and.returnValue(of(true));
      component.theForm.get('groupName')?.setValue('Alpha Group');
      component.onNameBlur();
      expect(component.theForm.get('groupName')?.errors?.duplicate).toBe('Alpha Group group is already defined.');
      expect(component.validationError(component.theForm.get('groupName'))).toBe(
        'Alpha Group group is already defined.'
      );
    });

    it('should clear only the duplicate error when the name becomes unique', () => {
      component.theForm.get('groupName')?.setValue('Bad^Name');
      component.theForm.get('groupName')?.setErrors({ invalidCacheCharacters: '^', duplicate: 'x' });
      mockReportingService.isDuplicateGroupName.and.returnValue(of(false));
      component.onNameBlur();
      expect(component.theForm.get('groupName')?.hasError('duplicate')).toBeFalse();
      expect(component.theForm.get('groupName')?.hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should not check for duplicates when the name is blank', () => {
      component.onNameBlur();
      expect(mockReportingService.isDuplicateGroupName).not.toHaveBeenCalled();
    });
  });

  describe('edit mode', () => {
    beforeEach(() => setData({ mode: 'edit', group: existingGroup }));

    // CF-016 — the collection grows to the saved count.
    it('should patch every saved document row', () => {
      expect(component.documents().length).toBe(2);
      expect(component.documents().map((r) => r.ReportOID)).toEqual([11, 12]);
    });

    it('should seed name, function and function code', () => {
      expect(component.theForm.get('groupName')?.value).toBe('Alpha Group');
      expect(component.theForm.get('functionTerm')?.value?.Name).toBe('Risk Entry');
      expect(component.functionCode()).toBe('RE');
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
      component.documents.set([]);
      // Re-emitting the SAME data() reference (not a fresh literal) must not re-trigger the seed —
      // seededFrom compares identity, since the parent hands a fresh object per open.
      fixture.componentRef.setInput('data', sameData);
      fixture.detectChanges();
      expect(component.documents()).toEqual([]);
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
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      const hidden = modalRefWith('Continue');
      component.theForm.get('functionTerm')?.setValue({ OID: 0, Name: 'Risk Entry', Code: '' });
      component.onFunctionChanged();
      hidden.next(null);
      expect(component.documents()).toEqual([]);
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
      expect(component.documents().length).toBe(2);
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
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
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
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.theForm.get('focusTerm')?.setValue({ OID: 55, Name: 'Falls', Code: '' });
      component.onFocusChanged();
      expect(component.documents()).toEqual([]);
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

  describe('document section title and dictionary', () => {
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
  });

  describe('save', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    // Legacy ReportItemsBuildFromGrid:98.
    it('should block a save with no documents and surface the legacy message', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.saveForm();
      expect(component.documentsError()).toBe('At least one document must be chosen for the group.');
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to save the form');
    });

    it('should block a save with no name and mark the form submitted', () => {
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.saveForm();
      expect(component.submittedInvalid()).toBeTrue();
      expect(mockReportingService.saveDocumentGroup).not.toHaveBeenCalled();
      expect(component.validationError(component.theForm.get('groupName'))).toBe('Required');
    });

    it('should drop rows with no resolved OID', () => {
      component.theForm.get('groupName')?.setValue('New Group');
      component.documents.set([
        { ReportName: 'Doc One', ReportOID: 11 },
        { ReportName: 'Ghost', ReportOID: 0 },
      ]);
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
      component.documents.set([
        { ReportName: 'Doc One', ReportOID: 11 },
        { ReportName: 'Doc Two', ReportOID: 12 },
      ]);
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
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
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
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.saveForm();
      const payload = mockReportingService.saveDocumentGroup.calls.mostRecent().args[0];
      expect(payload.FocusName).toBe('');
      expect(payload.FocusOID).toBe(0);
    });

    it('should emit saved on success', () => {
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.theForm.get('groupName')?.setValue('New Group');
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.saveForm();
      expect(spy).toHaveBeenCalled();
    });

    it('should not emit saved when the server returns false', () => {
      mockReportingService.saveDocumentGroup.and.returnValue(of(false));
      const spy = jasmine.createSpy('saved');
      component.saved.subscribe(spy);
      component.theForm.get('groupName')?.setValue('New Group');
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.saveForm();
      expect(spy).not.toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to save New Group');
      expect(component.isSaving()).toBeFalse();
    });

    it('should clear the saving flag after an error', () => {
      mockReportingService.saveDocumentGroup.and.returnValue(throwError(() => new Error('boom')));
      component.theForm.get('groupName')?.setValue('New Group');
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      component.saveForm();
      expect(component.isSaving()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to save New Group');
    });

    it('should save an existing group as not-new', () => {
      fixture.componentRef.setInput('data', { mode: 'edit', group: existingGroup });
      fixture.detectChanges();
      component.saveForm();
      expect(mockReportingService.saveDocumentGroup.calls.mostRecent().args[1]).toBeFalse();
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
      component.theForm.markAsDirty();
      const hidden = modalRefWith('Cancel');
      component.onCancel();
      hidden.next(null);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should confirm when only the document rows changed', () => {
      component.documents.set([{ ReportName: 'Doc One', ReportOID: 11 }]);
      const hidden = modalRefWith('Close');
      component.onCancel();
      hidden.next(null);
      expect(showSpy).toHaveBeenCalled();
    });
  });

  describe('document rows', () => {
    beforeEach(() => setData({ mode: 'create', group: null }));

    it('should take the child rows and clear the collection error', () => {
      component.documentsError.set('At least one document must be chosen for the group.');
      component.onDocumentsChanged([{ ReportName: 'Doc One', ReportOID: 11 }]);
      expect(component.documents().length).toBe(1);
      expect(component.documentsError()).toBe('');
    });

    it('should keep the error when the rows go empty', () => {
      component.documentsError.set('At least one document must be chosen for the group.');
      component.onDocumentsChanged([]);
      expect(component.documentsError()).not.toBe('');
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
});
