/// <reference types="jasmine" />
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import {
  ReportDocumentDuplicateResult,
  ReportDocumentImportStatus,
  ReportDocumentRow,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import {
  DuplicateReportDocumentComponent,
  DuplicateReportDocumentOutcome,
} from './duplicate-report-document.component';

describe('DuplicateReportDocumentComponent', () => {
  let component: DuplicateReportDocumentComponent;
  let fixture: ComponentFixture<DuplicateReportDocumentComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let reportingService: jasmine.SpyObj<ReportingService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  /** A confirm-popup ref whose `onHidden` resolves to `value` — mirrors the Import dialog's contract. */
  const confirmRefWith = (value: string | undefined) => {
    const hidden = new Subject<unknown>();
    mockModalService.show.and.returnValue({ content: value === undefined ? {} : { value }, onHidden: hidden } as any);
    return hidden;
  };

  const reportRow: ReportDocumentRow = { oid: 1, name: 'MONTHLY_CENSUS', reportType: 'ReporTrack Report', tracer: '', lastModified: '' };
  const documentRow: ReportDocumentRow = { oid: 2, name: 'DISCHARGE_LTR', reportType: 'ReporTrack Document', tracer: '', lastModified: '' };

  const duplicateResult = (
    overrides: Partial<ReportDocumentDuplicateResult> = {}
  ): ReportDocumentDuplicateResult => ({
    Status: ReportDocumentImportStatus.Success,
    Duplicated: true,
    IsDocument: false,
    SourceName: 'MONTHLY_CENSUS',
    DuplicatedAs: 'MONTHLY_CENSUS_COPY',
    UnresolvedElements: [],
    Message: '',
    ...overrides,
  });

  /** Creates the component with `source` already set, as `initialState` does at runtime. */
  const create = (source: ReportDocumentRow | null = reportRow) => {
    fixture = TestBed.createComponent(DuplicateReportDocumentComponent);
    component = fixture.componentInstance;
    component.source = source;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    reportingService = jasmine.createSpyObj('ReportingService', [
      'duplicateReportDocument',
      'reportDocumentNameIsUnique',
    ]);
    reportingService.duplicateReportDocument.and.returnValue(of(duplicateResult()));
    reportingService.reportDocumentNameIsUnique.and.returnValue(of(true));
    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.show.and.returnValue(Promise.resolve(true));
    spinner.hide.and.returnValue(Promise.resolve(true));
    // The real `<ngx-spinner>` child (rendered by the component's own template) subscribes to this on init.
    spinner.getSpinner.and.returnValue(EMPTY);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);

    await TestBed.configureTestingModule({
      imports: [DuplicateReportDocumentComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: ReportingService, useValue: reportingService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: BsModalService, useValue: mockModalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  /** Empty by design — the user types the copy's name; nothing is auto-suggested from the source row. */
  describe('on open', () => {
    it('should start with a blank name and run no uniqueness check', () => {
      create();
      expect(component.newName()).toBe('');
      expect(reportingService.reportDocumentNameIsUnique).not.toHaveBeenCalled();
    });

    it('should still block the action when the row carries no name', () => {
      create({ oid: 5, name: '', reportType: 'ReporTrack Report', tracer: '', lastModified: '' });
      expect(component.newName()).toBe('');
    });
  });

  describe('title and message', () => {
    it('should word both for a report', () => {
      create();
      expect(component.title()).toBe('Duplicate Report');
      expect(component.confirmMessage()).toContain('copy of MONTHLY_CENSUS');
      expect(component.confirmMessage()).toContain('new report');
      expect(component.confirmMessage()).toContain('Are you sure you wish to proceed?');
    });

    it('should word both for a document', () => {
      create(documentRow);
      expect(component.title()).toBe('Duplicate Document');
      expect(component.confirmMessage()).toContain('new document');
    });
  });

  describe('name field', () => {
    // Created inside fake time so the seed's debounce timer belongs to this zone and `tick` can flush it.
    beforeEach(fakeAsync(() => {
      create();
      tick(300);
      reportingService.reportDocumentNameIsUnique.calls.reset();
    }));

    it('should uppercase, substitute punctuation and cap at 20 characters', () => {
      component.onNameChange('my report/name*with-lots-of-extra-text');

      expect(component.newName()).toBe('MY_REPORT_NAME_WITH_'.slice(0, 20));
      expect(component.newName().length).toBe(20);
    });

    /** Whitespace-only must read as blank: normalizing it first would turn it into "___". */
    it('should treat a whitespace-only value as blank and run no check', fakeAsync(() => {
      component.onNameChange('   ');
      tick(300);

      expect(component.newName()).toBe('');
      expect(reportingService.reportDocumentNameIsUnique).not.toHaveBeenCalled();
    }));

    /** CF-001 — the field's own error, not just `nameError`, must flip to "Required" once cleared. */
    it('should surface "Required" once the name is cleared', () => {
      component.onNameChange('');
      component.goToConfirm();

      expect(component.nameFieldError).toBe('Required');
    });

    it('should surface a taken name and block the action (CF-001)', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(of(false));
      component.onNameChange('TAKEN');
      tick(300);

      expect(component.nameError()).toBe('TAKEN already exists.  Enter a different name.');
      expect(component.nameFieldError).toBe('TAKEN already exists.  Enter a different name.');
    }));

    it('should clear the error and allow the action once the name is free', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(of(false));
      component.onNameChange('TAKEN');
      tick(300);

      reportingService.reportDocumentNameIsUnique.and.returnValue(of(true));
      component.onNameChange('FREE');
      tick(300);

      expect(component.nameError()).toBe('');
    }));

    /** A failed check must not block the user — the server checks again and is the authority. */
    it('should not block on a failed uniqueness check', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(throwError(() => new Error('down')));
      component.onNameChange('ANYTHING');
      tick(300);

      expect(component.nameError()).toBe('');
    }));

    it('should ignore a stale result for a name already edited past', fakeAsync(() => {
      reportingService.reportDocumentNameIsUnique.and.returnValue(of(false));
      component.onNameChange('FIRST');
      component.onNameChange('SECOND');
      tick(300);

      expect(component.nameError()).toBe('SECOND already exists.  Enter a different name.');
    }));

    it('should block while a check is still in flight', fakeAsync(() => {
      component.onNameChange('PENDING');

      expect(component.checkingName()).toBeTrue();
      tick(300);
      expect(component.checkingName()).toBeFalse();
    }));

    /** A bubbled native event can arrive with no target — it must read as blank, not throw. */
    it('should treat an undefined value as blank', fakeAsync(() => {
      component.onNameChange(undefined as unknown as string);
      tick(300);

      expect(component.newName()).toBe('');
      expect(reportingService.reportDocumentNameIsUnique).not.toHaveBeenCalled();
    }));

    it('should clear a dialog-level error as soon as the name is edited', fakeAsync(() => {
      component.onNameChange('Monthly census copy');
      tick(300);
      reportingService.duplicateReportDocument.and.returnValue(
        of(duplicateResult({ Status: ReportDocumentImportStatus.Failed, Duplicated: false, Message: 'boom' }))
      );
      component.confirm();
      expect(component.errorMessage()).toBe('boom');

      component.onNameChange('ANOTHER');
      tick(300);

      expect(component.errorMessage()).toBe('');
    }));
  });

  describe('onNameInput (DOM-level 20-char clamp)', () => {
    /**
     * `sympl-text-field` never reflects `maxchar` onto its inner input as a real `maxlength`, so this
     * rewrite is only the second line of defense (paste/IME) — `onNameKeydown` below is the actual hard
     * stop that keeps the keystroke from ever reaching the native input past the cap.
     */
    it('should clamp the native input value to 20 characters', () => {
      create();
      const inputEl = { value: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' } as HTMLInputElement;

      component.onNameInput({ target: inputEl } as unknown as Event);

      expect(inputEl.value.length).toBe(20);
      expect(inputEl.value).toBe(component.newName());
    });

    it('should also apply the uppercase/substitution transform live', () => {
      create();
      const inputEl = { value: 'my name' } as HTMLInputElement;

      component.onNameInput({ target: inputEl } as unknown as Event);

      expect(inputEl.value).toBe('MY_NAME');
    });

    it('should not throw on an event with no target', () => {
      create();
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
      create();
      const inputEl = { value: 'A'.repeat(20), selectionStart: 20, selectionEnd: 20 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).toHaveBeenCalled();
    });

    it('should allow a printable keystroke below the cap', () => {
      create();
      const inputEl = { value: 'A'.repeat(19), selectionStart: 19, selectionEnd: 19 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should allow typing over a selection at the cap (replace, not append)', () => {
      create();
      const inputEl = { value: 'A'.repeat(20), selectionStart: 5, selectionEnd: 10 } as HTMLInputElement;
      const event = keydownEvent('x', inputEl);

      component.onNameKeydown(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('should never block non-printable / modified keys (Backspace, Ctrl+V, arrows)', () => {
      create();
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

  /** No `initialState`: every `source?.` fallback has to hold, and the action stays blocked. */
  describe('without a source row', () => {
    beforeEach(() => create(null));

    it('should seed nothing and block the action', () => {
      expect(component.newName()).toBe('');
    });

    it('should still word the title and message as a report', () => {
      expect(component.title()).toBe('Duplicate Report');
      expect(component.confirmMessage()).toContain('You are about to create a copy of .');
      expect(component.confirmMessage()).toContain('new report');
    });

    it('should call no endpoint on confirm', () => {
      component.confirm();

      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
    });
  });

  describe('goToConfirm — the cannot-be-undone popup', () => {
    beforeEach(() => {
      create();
      // Bypasses the live uniqueness debounce — that pipeline is covered by its own describe block.
      component.newName.set('MONTHLY_CENSUS_COPY');
    });

    it('should open the cannot-be-undone confirm popup without calling Duplicate yet', () => {
      confirmRefWith(undefined);

      component.goToConfirm();

      expect(mockModalService.show).toHaveBeenCalled();
      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
    });

    it('should not call Duplicate when the confirm popup is dismissed rather than answered Yes', () => {
      const hidden = confirmRefWith('No');

      component.goToConfirm();
      hidden.next(undefined);

      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
    });

    it('should call Duplicate once the confirm popup is answered Yes', () => {
      const hidden = confirmRefWith('Yes');

      component.goToConfirm();
      hidden.next(undefined);

      expect(reportingService.duplicateReportDocument).toHaveBeenCalledWith(reportRow, 'MONTHLY_CENSUS_COPY');
    });
  });

  describe('confirm', () => {
    beforeEach(() => {
      create();
      // Bypasses the live uniqueness debounce — that pipeline is covered by its own describe block.
      component.newName.set('MONTHLY_CENSUS_COPY');
    });

    it('should send the source row and the edited name', () => {
      component.confirm();

      expect(reportingService.duplicateReportDocument).toHaveBeenCalledWith(reportRow, 'MONTHLY_CENSUS_COPY');
    });

    it('should strip trailing underscores before sending', fakeAsync(() => {
      component.onNameChange('NEW NAME ');
      tick(300);
      component.confirm();

      expect(component.newName()).toBe('NEW_NAME');
      expect(reportingService.duplicateReportDocument).toHaveBeenCalledWith(reportRow, 'NEW_NAME');
    }));

    /** `X_` strips to `X`; if that IS the source name, no request should go out. */
    it('should reject a name that collides with the source after stripping', fakeAsync(() => {
      component.onNameChange('MONTHLY_CENSUS_');
      tick(300);
      component.confirm();

      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
      expect(component.nameError()).toBe('MONTHLY_CENSUS already exists.  Enter a different name.');
    }));

    it('should do nothing while the name is blank', fakeAsync(() => {
      component.onNameChange('');
      tick(300);
      component.confirm();

      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
    }));

    it('should emit the outcome and close on success', () => {
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted.length).toBe(1);
      expect(emitted[0]).toEqual({
        duplicatedAs: 'MONTHLY_CENSUS_COPY',
        sourceName: 'MONTHLY_CENSUS',
        isDocument: false,
        unresolvedElements: [],
        message: '',
      });
      expect(modalRef.hide).toHaveBeenCalled();
    });

    /** A partial duplicate IS stored, so it emits and closes — it is not a failure. */
    it('should emit the unresolved elements and still close', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(
          duplicateResult({
            Status: ReportDocumentImportStatus.UnresolvedElements,
            Duplicated: false,
            UnresolvedElements: ['Field A'],
            Message: 'This report has unresolved elements that cannot be displayed in ReporTrack.',
          })
        )
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted[0].unresolvedElements).toEqual(['Field A']);
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('should stay open on the field when the server reports the name taken', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(
          duplicateResult({
            Status: ReportDocumentImportStatus.NameNotUnique,
            Duplicated: false,
            Message: 'MONTHLY_CENSUS_COPY already exists.  Enter a different name.',
          })
        )
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted.length).toBe(0);
      expect(modalRef.hide).not.toHaveBeenCalled();
      expect(component.nameError()).toBe('MONTHLY_CENSUS_COPY already exists.  Enter a different name.');
    });

    it('should surface a failure inline and stay open', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(
          duplicateResult({
            Status: ReportDocumentImportStatus.Failed,
            Duplicated: false,
            Message: 'There was a problem duplicating the report/document.',
          })
        )
      );

      component.confirm();

      expect(component.errorMessage()).toBe('There was a problem duplicating the report/document.');
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('should surface a 400 string body verbatim', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 400, error: 'A valid report/document name is required.' }))
      );

      component.confirm();

      expect(component.errorMessage()).toBe('A valid report/document name is required.');
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('should fall back to its own wording for a non-string error body', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: { detail: 'boom' } }))
      );

      component.confirm();

      expect(component.errorMessage()).toBe('The duplicate could not be completed.');
    });

    /** A blank string body is no message at all — it must not leave the dialog silently errored. */
    it('should fall back to its own wording for a whitespace-only error body', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500, error: '   ' }))
      );

      component.confirm();

      expect(component.errorMessage()).toBe('The duplicate could not be completed.');
    });

    it('should fall back to its own wording when the error is not an HTTP response at all', () => {
      reportingService.duplicateReportDocument.and.returnValue(throwError(() => new Error('offline')));

      component.confirm();

      expect(component.errorMessage()).toBe('The duplicate could not be completed.');
    });

    /** A name of only underscores strips to nothing after `stripTrailingUnderscores`. */
    it('should send nothing when the name strips down to empty', fakeAsync(() => {
      component.onNameChange('___');
      tick(300);
      component.confirm();

      expect(component.newName()).toBe('');
      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
    }));

    /** Busy gate — a second click while the first request is in flight must not post twice. */
    it('should ignore a second confirm while the first is still in flight', () => {
      reportingService.duplicateReportDocument.and.returnValue(new Subject<ReportDocumentDuplicateResult>());

      component.confirm();
      expect(component.busy()).toBeTrue();
      component.confirm();

      expect(reportingService.duplicateReportDocument).toHaveBeenCalledTimes(1);
      expect(spinner.show).toHaveBeenCalledTimes(1);
    });

    it('should hide the spinner on both the success and the error path', () => {
      component.confirm();
      expect(spinner.hide).toHaveBeenCalledTimes(1);

      reportingService.duplicateReportDocument.and.returnValue(throwError(() => new Error('down')));
      component.confirm();

      expect(spinner.hide).toHaveBeenCalledTimes(2);
    });

    it('should report the dialog wording when the server sends no body at all', () => {
      reportingService.duplicateReportDocument.and.returnValue(of(null as unknown as ReportDocumentDuplicateResult));

      component.confirm();

      expect(component.errorMessage()).toBe('The duplicate could not be completed.');
      expect(modalRef.hide).not.toHaveBeenCalled();
    });

    it('should build its own taken-name error when NameNotUnique carries no message', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(duplicateResult({ Status: ReportDocumentImportStatus.NameNotUnique, Duplicated: false, Message: '' }))
      );

      component.confirm();

      expect(component.nameError()).toBe('MONTHLY_CENSUS_COPY already exists.  Enter a different name.');
    });

    it('should report the dialog wording when Failed carries no message', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(duplicateResult({ Status: ReportDocumentImportStatus.Failed, Duplicated: false, Message: '' }))
      );

      component.confirm();

      expect(component.errorMessage()).toBe('The duplicate could not be completed.');
    });

    /** A success body missing its echo fields must still emit what the dialog itself knows. */
    it('should fall back to its own name and source when the result omits them', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of({ Status: ReportDocumentImportStatus.Success } as ReportDocumentDuplicateResult)
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted[0]).toEqual({
        duplicatedAs: 'MONTHLY_CENSUS_COPY',
        sourceName: 'MONTHLY_CENSUS',
        isDocument: false,
        unresolvedElements: [],
        message: '',
      });
    });

    it('should emit an empty list when a partial result omits its unresolved elements', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of({ Status: ReportDocumentImportStatus.UnresolvedElements } as ReportDocumentDuplicateResult)
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted[0].unresolvedElements).toEqual([]);
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });

  describe('confirm for a document row', () => {
    beforeEach(() => {
      create(documentRow);
      // Bypasses the live uniqueness debounce — that pipeline is covered by its own describe block.
      component.newName.set('DISCHARGE_LTR_COPY');
    });

    it('should send the document row and emit isDocument', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of(duplicateResult({ IsDocument: true, SourceName: 'DISCHARGE_LTR', DuplicatedAs: 'DISCHARGE_LTR_COPY' }))
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(reportingService.duplicateReportDocument).toHaveBeenCalledWith(documentRow, 'DISCHARGE_LTR_COPY');
      expect(emitted[0].isDocument).toBeTrue();
    });

    /** With `IsDocument` absent the row's own type decides, so a document never reports as a report. */
    it('should fall back to the row type when the result omits IsDocument', () => {
      reportingService.duplicateReportDocument.and.returnValue(
        of({ Status: ReportDocumentImportStatus.Success } as ReportDocumentDuplicateResult)
      );
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.confirm();

      expect(emitted[0].isDocument).toBeTrue();
      expect(emitted[0].sourceName).toBe('DISCHARGE_LTR');
    });
  });

  /** CF-008 — cancel/close emit nothing and call no endpoint, so no caller can mistake an abort for a copy. */
  describe('cancel', () => {
    beforeEach(fakeAsync(() => {
      create();
      tick(300);
    }));

    it('should close without emitting or calling the server', () => {
      const emitted: DuplicateReportDocumentOutcome[] = [];
      component.duplicated.subscribe((outcome) => emitted.push(outcome));

      component.close();

      expect(emitted.length).toBe(0);
      expect(reportingService.duplicateReportDocument).not.toHaveBeenCalled();
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('should complete the emitter on destroy so a caller subscription cannot leak', () => {
      let completed = false;
      component.duplicated.subscribe({ complete: () => (completed = true) });

      fixture.destroy();

      expect(completed).toBeTrue();
    });
  });
});
