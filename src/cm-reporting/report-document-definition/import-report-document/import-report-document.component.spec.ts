/// <reference types="jasmine" />
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, Subject } from 'rxjs';
import {
  ReportDocumentImportInspectResult,
  ReportDocumentImportResult,
  ReportDocumentImportStatus,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import {
  ImportReportDocumentComponent,
  ImportReportDocumentOutcome,
} from './import-report-document.component';

describe('ImportReportDocumentComponent', () => {
  let component: ImportReportDocumentComponent;
  let fixture: ComponentFixture<ImportReportDocumentComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  /** A confirm-popup ref whose `onHidden` resolves to `value` — mirrors the sibling delete-confirm contract. */
  const confirmRefWith = (value: string | undefined) => {
    const hidden = new Subject<unknown>();
    mockModalService.show.and.returnValue({ content: value === undefined ? {} : { value }, onHidden: hidden } as any);
    return hidden;
  };

  /** A minimal `change` event carrying one file, as the native picker emits it. */
  const fileEvent = (name = 'report.xml'): Event =>
    ({
      target: { files: [new File(['<x/>'], name, { type: 'text/xml' })], value: name },
    }) as unknown as Event;

  const inspect = (
    overrides: Partial<ReportDocumentImportInspectResult> = {}
  ): ReportDocumentImportInspectResult => ({
    Status: ReportDocumentImportStatus.Success,
    IsDocument: false,
    OldReportFormat: false,
    NameInFile: 'Monthly census',
    SuggestedName: 'Monthly census',
    SuggestedNameIsUnique: true,
    FileDBVersion: '11.3',
    SystemDBVersion: '11.3',
    Message: '',
    ...overrides,
  });

  const importResult = (
    overrides: Partial<ReportDocumentImportResult> = {}
  ): ReportDocumentImportResult => ({
    Status: ReportDocumentImportStatus.Success,
    Imported: true,
    IsDocument: false,
    OldReportFormat: false,
    NameInFile: 'Monthly census',
    ImportedAs: 'Monthly census',
    FileDBVersion: '11.3',
    SystemDBVersion: '11.3',
    UnresolvedElements: [],
    Message: '',
    ...overrides,
  });

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    reportingService = jasmine.createSpyObj('ReportingService', [
      'inspectReportDocumentImport',
      'importReportDocument',
      'reportDocumentNameIsUnique',
    ]);
    reportingService.inspectReportDocumentImport.and.returnValue(of(inspect()));
    reportingService.importReportDocument.and.returnValue(of(importResult()));
    reportingService.reportDocumentNameIsUnique.and.returnValue(of(true));

    await TestBed.configureTestingModule({
      imports: [ImportReportDocumentComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: mockModalService },
        { provide: ReportingService, useValue: reportingService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportReportDocumentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and open on the file-selection step', () => {
    expect(component).toBeTruthy();
    expect(component.step()).toBe('select');
  });

  describe('file selection', () => {
    /** Verifies the picked file is inspected — never imported — on selection. */
    it('should inspect the chosen file without importing it', () => {
      component.onFileChosen(fileEvent());

      expect(reportingService.inspectReportDocumentImport).toHaveBeenCalled();
      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
      expect(component.selectedFileName()).toBe('report.xml');
    });

    /** Verifies a `change` with no file is inert — no request, no state change. */
    it('should ignore a change event carrying no file', () => {
      component.onFileChosen({ target: { files: [], value: '' } } as unknown as Event);

      expect(reportingService.inspectReportDocumentImport).not.toHaveBeenCalled();
      expect(component.step()).toBe('select');
    });
  });

  describe('ReportDocumentImportStatus branches — inspect', () => {
    /** InvalidFile: legacy's "Import Canceled." The file is dropped so only a NEW pick can proceed. */
    it('should surface an invalid file inline and clear the selection', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ Status: ReportDocumentImportStatus.InvalidFile, Message: 'Not a ReporTrack file.' }))
      );

      component.onFileChosen(fileEvent());

      expect(component.step()).toBe('select');
      expect(component.errorMessage()).toBe('Not a ReporTrack file.');
      expect(component.selectedFile()).toBeNull();
    });

    /** No server Message falls back to the generic "not a valid definition" wording. */
    it('should fall back to generic wording when an invalid file carries no message', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ Status: ReportDocumentImportStatus.InvalidFile, Message: '' }))
      );

      component.onFileChosen(fileEvent());

      expect(component.errorMessage()).toContain('does not appear to contain a valid ReporTrack');
    });

    /** VersionMismatchNewerBlocked: a hard block — the pane offers no way forward. */
    it('should block a newer-version file with no continue path', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(
          inspect({
            Status: ReportDocumentImportStatus.VersionMismatchNewerBlocked,
            Message: 'Reports exported from a newer version cannot be imported.',
          })
        )
      );

      component.onFileChosen(fileEvent());

      expect(component.step()).toBe('version');
      expect(component.versionBlocked()).toBeTrue();
      expect(component.versionMessage()).toContain('newer version');

      // Continue is inert even if invoked directly.
      component.onVersionContinue();
      expect(component.step()).toBe('version');
      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    });

    /** No server Message on the version gate leaves the pane blank rather than throwing on a nullish value. */
    it('should tolerate a missing version message', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ Status: ReportDocumentImportStatus.VersionMismatchNewerBlocked, Message: undefined as any }))
      );

      component.onFileChosen(fileEvent());

      expect(component.versionMessage()).toBe('');
    });

    /** VersionMismatchOlderNeedsConfirm: legacy's Yes/No prompt; Yes carries `confirmOverride`. */
    it('should confirm an older-version file and carry confirmOverride into the import', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(
          inspect({
            Status: ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm,
            Message: 'Do you wish to continue?',
          })
        )
      );

      component.onFileChosen(fileEvent());
      expect(component.step()).toBe('version');
      expect(component.versionBlocked()).toBeFalse();

      component.onVersionContinue();

      // Advanced to the name pane — pre-filled from SuggestedName, no second Inspect call.
      expect(component.step()).toBe('name');
      expect(component.newName()).toBe('MONTHLY_CENSUS');
      expect(reportingService.inspectReportDocumentImport).toHaveBeenCalledTimes(1);

      tick(300); // drain the auto-seed uniqueness check so checkingName() is false before confirm()

      component.newName.set('MONTHLY_CENSUS');
      component.confirm();

      expect(reportingService.importReportDocument).toHaveBeenCalledWith(
        jasmine.any(File),
        'MONTHLY_CENSUS',
        true
      );
    }));

    /** Continue is inert while a request is already in flight — not just while blocked. */
    it('should not advance while busy, even when not blocked', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(
          inspect({
            Status: ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm,
            Message: 'Do you wish to continue?',
          })
        )
      );

      component.onFileChosen(fileEvent());
      component.busy.set(true);
      component.onVersionContinue();

      expect(component.step()).toBe('version');
    });

    /** The name pane's Import button opens the "cannot be undone" confirm popup, not the server call itself. */
    it('should open the cannot-be-undone confirm popup without calling Import yet', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(of(inspect()));
      confirmRefWith(undefined);

      component.onFileChosen(fileEvent());
      tick(300); // drain auto-seed check so goToConfirm() is not blocked by checkingName
      component.newName.set('MONTHLY_CENSUS');
      component.goToConfirm();

      expect(mockModalService.show).toHaveBeenCalled();
      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    }));

    /** No (or a dismiss) on the confirm popup sends nothing. */
    it('should not call Import when the confirm popup is dismissed rather than answered Yes', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(of(inspect()));
      const hidden = confirmRefWith('No');

      component.onFileChosen(fileEvent());
      tick(300); // drain auto-seed check
      component.newName.set('MONTHLY_CENSUS');
      component.goToConfirm();
      hidden.next(undefined);

      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
      expect(modalRef.hide).toHaveBeenCalled(); // import dialog must also close — full cancel, not just confirmation dismiss
    }));

    /** Yes on the confirm popup proceeds to the actual import call. */
    it('should call Import once the confirm popup is answered Yes', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(of(inspect()));
      const hidden = confirmRefWith('Yes');

      component.onFileChosen(fileEvent());
      tick(300); // drain auto-seed check
      component.newName.set('MONTHLY_CENSUS');
      component.goToConfirm();
      hidden.next(undefined);

      expect(reportingService.importReportDocument).toHaveBeenCalled();
    }));

    /**
     * A name that is nothing BUT underscores (e.g. all-whitespace/punctuation before normalizing) still
     * passes the trimmed-name check in `goToConfirm`, but stripping trailing underscores at confirm-time
     * empties it — the popup must never open on an empty name.
     */
    it('should not open the confirm popup when stripping trailing underscores empties the name', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(of(inspect()));

      component.onFileChosen(fileEvent());
      component.onNameChange('___');
      tick(300);

      component.goToConfirm();

      expect(mockModalService.show).not.toHaveBeenCalled();
      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    }));

    /** A transport failure on Inspect is reported, not swallowed, and the file is dropped. */
    it('should report a failed inspect and clear the selection', () => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 400, error: '30 MB. The file size is too large.' }))
      );

      component.onFileChosen(fileEvent());

      expect(component.errorMessage()).toBe('30 MB. The file size is too large.');
      expect(component.selectedFile()).toBeNull();
      expect(component.busy()).toBeFalse();
    });
  });

  describe('live name re-check', () => {
    // Drain the auto-seed uniqueness check that enterNameStep() fires on every onFileChosen.
    beforeEach(fakeAsync(() => {
      component.onFileChosen(fileEvent());
      tick(300);
    }));

    /** Verifies the debounced re-check clears a collision as soon as a free name is typed. */
    it('should clear the collision when the edited name is unique', fakeAsync(() => {
      component.onNameChange('Fresh name');
      expect(component.checkingName()).toBeTrue();

      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).toHaveBeenCalledWith('FRESH_NAME', false);
      expect(component.checkingName()).toBeFalse();
      expect(component.nameError()).toBe('');
    }));

    /** Verifies a taken name is surfaced inline and keeps Import gated (CF-001). */
    it('should surface a taken edited name and keep Import gated', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(of(false));

      component.onNameChange('Taken name');
      tick(300);

      expect(component.nameError()).toContain('already exists');
      expect(component.nameFieldError).toContain('already exists');
    }));

    /** Verifies a blank name gates Import without firing a pointless uniqueness call. */
    it('should gate Import on a blank name without calling the server', fakeAsync(() => {
      // The beforeEach drain already called reportDocumentNameIsUnique once for the auto-seed;
      // reset so this test only counts calls from the blank-name interaction.
      reportingService.reportDocumentNameIsUnique.calls.reset();

      component.onNameChange('   ');
      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).not.toHaveBeenCalled();
      expect(component.newName().trim()).toBe('');
    }));

    /** CF-001 — a blank name must say why it blocks Import, not just block it. */
    it('should surface "Required" for a blank name', fakeAsync(() => {
      component.onNameChange('');
      component.goToConfirm();
      tick(300);

      expect(component.nameFieldError).toBe('Required');
    }));

    /** A document import must check uniqueness tagged as a document, not silently as a report. */
    it('should tag the uniqueness check as a document for a document import', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(of(inspect({ IsDocument: true })));
      component.onFileChosen(fileEvent());
      component.onNameChange('Fresh name');
      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).toHaveBeenCalledWith('FRESH_NAME', true);
    }));

    /** Verifies an unreachable check does not strand the user behind a stale error. */
    it('should not block on a failed uniqueness check', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(throwError(() => new Error('500')));

      component.onNameChange('Fresh name');
      tick(300);

      expect(component.nameError()).toBe('');
    }));
  });

  describe('name auto-seed from SuggestedName (AB#1770314)', () => {
    /** AB#1770314 — enterNameStep() now seeds newName from the Inspect result's SuggestedName. */
    it('should pre-fill the name field with the normalised SuggestedName and start the uniqueness check in-flight', fakeAsync(() => {
      component.onFileChosen(fileEvent());

      expect(component.step()).toBe('name');
      // 'Monthly census' (from the inspect() helper) normalises to 'MONTHLY_CENSUS'
      expect(component.newName()).toBe('MONTHLY_CENSUS');
      // Check must be in-flight immediately — the user should not see a brief "clear" state
      expect(component.checkingName()).toBeTrue();

      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).toHaveBeenCalledWith('MONTHLY_CENSUS', false);
      expect(component.checkingName()).toBeFalse();
      expect(component.nameError()).toBe('');
    }));

    /** When the file carries no usable name, the field stays blank — same as before the fix. */
    it('should leave the name field blank and not start a check when SuggestedName is empty', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ SuggestedName: '' }))
      );

      component.onFileChosen(fileEvent());

      expect(component.newName()).toBe('');
      expect(component.checkingName()).toBeFalse();

      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).not.toHaveBeenCalled();
    }));

    /** A taken SuggestedName surfaces the collision error inline, same as if the user had typed it. */
    it('should surface a taken SuggestedName inline, identical to a user-typed duplicate', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(of(false));

      component.onFileChosen(fileEvent());
      tick(300);

      expect(component.nameError()).toContain('already exists');
      expect(component.checkingName()).toBeFalse();
    }));

    /** Verifies resetForNewFile clears the stored result so a second pick starts fresh. */
    it('should clear the auto-filled name when a new file is chosen, then re-seed from the new result', fakeAsync(() => {
      component.onFileChosen(fileEvent());
      expect(component.newName()).toBe('MONTHLY_CENSUS');
      tick(300);

      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ SuggestedName: 'New Report', NameInFile: 'New Report' }))
      );
      component.onFileChosen(fileEvent());

      // normalizeReportDocumentName('New Report') = 'NEW_REPORT'
      expect(component.newName()).toBe('NEW_REPORT');
      tick(300);
    }));

    /** Version-continue path also inherits SuggestedName from the stored Inspect result. */
    it('should seed newName from SuggestedName after onVersionContinue', fakeAsync(() => {
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ Status: ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm, Message: 'Old version.' }))
      );

      component.onFileChosen(fileEvent());
      expect(component.step()).toBe('version');

      component.onVersionContinue();

      expect(component.step()).toBe('name');
      expect(component.newName()).toBe('MONTHLY_CENSUS');
      expect(component.checkingName()).toBeTrue();

      tick(300);

      expect(reportingService.reportDocumentNameIsUnique).toHaveBeenCalledWith('MONTHLY_CENSUS', false);
    }));
  });

  describe('onNameInput (DOM-level 20-char clamp)', () => {
    /**
     * `sympl-text-field` never reflects `maxchar` onto its inner input as a real `maxlength`, so this
     * rewrite is only the second line of defense (paste/IME) — `onNameKeydown` below is the actual hard
     * stop that keeps the keystroke from ever reaching the native input past the cap.
     */
    it('should clamp the native input value to 20 characters', () => {
      const inputEl = { value: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' } as HTMLInputElement;

      component.onNameInput({ target: inputEl } as unknown as Event);

      expect(inputEl.value.length).toBe(20);
      expect(inputEl.value).toBe(component.newName());
    });

    it('should also apply the uppercase/substitution transform live', () => {
      const inputEl = { value: 'my name' } as HTMLInputElement;

      component.onNameInput({ target: inputEl } as unknown as Event);

      expect(inputEl.value).toBe('MY_NAME');
    });

    it('should not throw on an event with no target', () => {
      expect(() => component.onNameInput({} as Event)).not.toThrow();
    });
  });

  describe('onNameKeydown (hard stop at the cap)', () => {
    function keydownEvent(key: string, inputEl: Partial<HTMLInputElement>): KeyboardEvent {
      return {
        key,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        target: inputEl,
        preventDefault: jasmine.createSpy('preventDefault'),
      } as unknown as KeyboardEvent;
    }

    it('should block a printable keystroke once the field is at the cap', () => {
      const inputEl = { value: 'A'.repeat(20), selectionStart: 20, selectionEnd: 20 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow a printable keystroke below the cap', () => {
      const inputEl = { value: 'A'.repeat(19), selectionStart: 19, selectionEnd: 19 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow typing over a selection at the cap (replace, not append)', () => {
      const inputEl = { value: 'A'.repeat(20), selectionStart: 5, selectionEnd: 10 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should never block non-printable / modified keys (Backspace, Ctrl+V, arrows)', () => {
      const inputEl = { value: 'A'.repeat(20), selectionStart: 20, selectionEnd: 20 } as HTMLInputElement;

      const backspace = keydownEvent('Backspace', inputEl);
      component.onNameKeydown(backspace);
      expect(backspace.preventDefault).not.toHaveBeenCalled();

      const arrow = keydownEvent('ArrowLeft', inputEl);
      component.onNameKeydown(arrow);
      expect(arrow.preventDefault).not.toHaveBeenCalled();

      const ctrlV = { ...keydownEvent('v', inputEl), ctrlKey: true } as unknown as KeyboardEvent;
      component.onNameKeydown(ctrlV);
      expect(ctrlV.preventDefault).not.toHaveBeenCalled();
    });
  });

  describe('ReportDocumentImportStatus branches — import', () => {
    let emitted: ImportReportDocumentOutcome[];

    // Drain the auto-seed uniqueness check so checkingName() is false before every import test.
    beforeEach(fakeAsync(() => {
      emitted = [];
      component.imported.subscribe((outcome) => emitted.push(outcome));
      component.onFileChosen(fileEvent());
      tick(300);
      component.newName.set('MONTHLY_CENSUS');
    }));

    /** Success: emit once and close, so the caller refreshes exactly once. */
    it('should emit the outcome and close on a clean import', () => {
      component.confirm();

      expect(reportingService.importReportDocument).toHaveBeenCalledWith(
        jasmine.any(File),
        'MONTHLY_CENSUS',
        false
      );
      // `importedAs` echoes the server's own `ImportedAs` (the fixture's literal casing), not our
      // locally-normalized `newName` — the server is the authority on what it actually stored the row as.
      expect(emitted).toEqual([
        { importedAs: 'Monthly census', isDocument: false, unresolvedElements: [], message: '' },
      ]);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    /** UnresolvedElements is a PARTIAL SUCCESS — the definition is stored, so the dialog still closes. */
    it('should emit and close on unresolved elements, carrying the list', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.UnresolvedElements,
            Imported: false,
            UnresolvedElements: ['Field A', 'Field B'],
            Message: 'This report has unresolved elements.',
          })
        )
      );

      component.confirm();

      expect(emitted.length).toBe(1);
      expect(emitted[0].unresolvedElements).toEqual(['Field A', 'Field B']);
      expect(emitted[0].message).toBe('This report has unresolved elements.');
      expect(modalRef.hide).toHaveBeenCalled();
    });

    /** No `UnresolvedElements` array from the server falls back to an empty one, not `undefined`. */
    it('should fall back to an empty unresolved-elements list when the server omits it', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.UnresolvedElements,
            Imported: false,
            UnresolvedElements: undefined as any,
          })
        )
      );

      component.confirm();

      expect(emitted[0].unresolvedElements).toEqual([]);
    });

    /** `IsDocument` missing from the response falls back to what Inspect parsed the file as. */
    it('should fall back to the inspected file type when the server omits IsDocument', fakeAsync(() => {
      // Use a different SuggestedName so distinctUntilChanged() in nameInput$ doesn't filter the push.
      reportingService.inspectReportDocumentImport.and.returnValue(
        of(inspect({ IsDocument: true, SuggestedName: 'Doc Report' }))
      );
      component.onFileChosen(fileEvent());
      tick(300); // drain auto-seed check for this second onFileChosen
      component.newName.set('MONTHLY_CENSUS');
      reportingService.importReportDocument.and.returnValue(of(importResult({ IsDocument: undefined as any })));

      component.confirm();

      expect(emitted[0].isDocument).toBeTrue();
    }));

    /** A name lost between Inspect and Import re-opens the name pane; nothing is emitted. */
    it('should re-prompt for the name on a NameNotUnique race and stay open', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.NameNotUnique,
            Imported: false,
            Message: 'Monthly census already exists.  Enter a different name.',
          })
        )
      );

      component.confirm();

      expect(component.step()).toBe('name');
      expect(component.nameError()).toContain('already exists');
      expect(emitted).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    /** No server Message on a NameNotUnique race falls back to the generic wording. */
    it('should fall back to generic wording when a NameNotUnique race carries no message', () => {
      reportingService.importReportDocument.and.returnValue(
        of(importResult({ Status: ReportDocumentImportStatus.NameNotUnique, Imported: false, Message: '' }))
      );

      component.confirm();

      expect(component.nameError()).toContain('already exists');
    });

    /** Defensive: a version confirm re-asked on import re-shows the pane rather than retrying silently. */
    it('should re-show the version confirm if the server asks again', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.VersionMismatchOlderNeedsConfirm,
            Imported: false,
            Message: 'Do you wish to continue?',
          })
        )
      );

      component.confirm();

      expect(component.step()).toBe('version');
      expect(component.versionBlocked()).toBeFalse();
      expect(emitted).toEqual([]);
    });

    /** A newer-version block arriving on import blocks the pane, with no continue path. */
    it('should block on a newer-version verdict returned by import', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.VersionMismatchNewerBlocked,
            Imported: false,
            Message: 'Cannot import.',
          })
        )
      );

      component.confirm();

      expect(component.step()).toBe('version');
      expect(component.versionBlocked()).toBeTrue();
      expect(emitted).toEqual([]);
    });

    /** Failed: inline error, dialog stays open, nothing emitted. */
    it('should report a failed import inline and stay open', () => {
      reportingService.importReportDocument.and.returnValue(
        of(
          importResult({
            Status: ReportDocumentImportStatus.Failed,
            Imported: false,
            Message: 'There was a problem importing the file.',
          })
        )
      );

      component.confirm();

      expect(component.errorMessage()).toBe('There was a problem importing the file.');
      expect(emitted).toEqual([]);
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    /** Failed with no server-provided Message falls back to the generic wording. */
    it('should fall back to generic wording when a failed import carries no message', () => {
      reportingService.importReportDocument.and.returnValue(
        of(importResult({ Status: ReportDocumentImportStatus.Failed, Imported: false, Message: '' }))
      );

      component.confirm();

      expect(component.errorMessage()).toBe('The import could not be completed.');
      expect(emitted).toEqual([]);
    });

    /** `ImportedAs` missing falls back to the name we sent, not to an empty string. */
    it('should fall back to the sent name when the server omits ImportedAs', () => {
      reportingService.importReportDocument.and.returnValue(of(importResult({ ImportedAs: '' })));

      component.confirm();

      expect(emitted[0].importedAs).toBe('MONTHLY_CENSUS');
    });

    /** A 400 body is a plain string and is surfaced verbatim. */
    it('should surface a 400 body verbatim', () => {
      reportingService.importReportDocument.and.returnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: 'A name for the imported report/document is required.',
            })
        )
      );

      component.confirm();

      expect(component.errorMessage()).toBe('A name for the imported report/document is required.');
      expect(component.busy()).toBeFalse();
      expect(emitted).toEqual([]);
    });

    /** A non-400 failure still leaves the dialog usable with a generic message. */
    it('should fall back to generic wording on a non-400 failure', () => {
      reportingService.importReportDocument.and.returnValue(throwError(() => new Error('500')));

      component.confirm();

      expect(component.errorMessage()).toBe('The import could not be completed.');
      expect(emitted).toEqual([]);
    });

    /** Import is inert while the name is known-taken — the gate is not advisory. */
    it('should not call the server while the name is gated', () => {
      component.nameError.set('Monthly census already exists.');

      component.confirm();

      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    });
  });

  describe('abort', () => {
    /** CF-008 — Cancel/X emit nothing and make no server call: an abort is a full abort. */
    it('should hide without emitting or calling the server', () => {
      const emitted: ImportReportDocumentOutcome[] = [];
      component.imported.subscribe((outcome) => emitted.push(outcome));

      component.close();

      expect(modalRef.hide).toHaveBeenCalled();
      expect(emitted).toEqual([]);
      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    });

    /** Confirm with no file chosen is inert — nothing to import. */
    it('should do nothing on confirm with no file', () => {
      component.confirm();

      expect(reportingService.importReportDocument).not.toHaveBeenCalled();
    });

    /** The emitter is completed on teardown so a late subscriber cannot be left hanging. */
    it('should complete the emitter on destroy', () => {
      let completed = false;
      component.imported.subscribe({ complete: () => (completed = true) });

      fixture.destroy();

      expect(completed).toBeTrue();
    });
  });
});
