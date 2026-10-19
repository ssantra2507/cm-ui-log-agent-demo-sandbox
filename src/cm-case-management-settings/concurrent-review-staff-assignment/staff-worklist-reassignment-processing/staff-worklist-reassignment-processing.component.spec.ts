import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import moment from 'moment';
import { DictTerm, HCMService } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import {
  ReviewerBatchRow,
  StaffWorklistReassignmentProcessingComponent,
} from './staff-worklist-reassignment-processing.component';

describe('StaffWorklistReassignmentProcessingComponent', () => {
  let component: StaffWorklistReassignmentProcessingComponent;
  let fixture: ComponentFixture<StaffWorklistReassignmentProcessingComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let onHide: EventEmitter<unknown>;

  const today = (): string => moment().format('MM/DD/YYYY');
  const term = (OID: number, Name?: string, Code?: string): DictTerm => ({ OID, Name, Code }) as DictTerm;
  const row = (over: Partial<ReviewerBatchRow> = {}): ReviewerBatchRow => ({ reviewer: term(1, 'Bell, Jason'), ...over });

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMStaffWorkReassignSet']);
    onHide = new EventEmitter();
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHide,
      onHidden: new EventEmitter(),
    });
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'ErrorToast',
      'genericToast',
    ]);

    await TestBed.configureTestingModule({
      imports: [StaffWorklistReassignmentProcessingComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toastService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffWorklistReassignmentProcessingComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, FormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StaffWorklistReassignmentProcessingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('defaults Start Date to today, which is valid', () => {
      expect(component.theForm.get('StartDate').value).toBe(today());
      expect(component.theForm.get('StartDate').valid).toBeTrue();
      expect(component.theForm.get('ReviewerLookup').value).toBeNull();
    });

    it('starts with an empty batch sorted by reviewer ascending', () => {
      expect(component.batchRows).toEqual([]);
      expect(component.sortColumn).toBe('reviewer');
      expect(component.sortAscending).toBeTrue();
      expect(component.hasRows).toBeFalse();
      expect(component.hasResults).toBeFalse();
      expect(component.canReassign).toBeFalse();
    });
  });

  describe('Start Date validation', () => {
    it('rejects a date in the past', () => {
      const control = component.theForm.get('StartDate');
      control.setValue(moment().subtract(5, 'days').format('MM/DD/YYYY'));
      expect(control.hasError('pastDate')).toBeTrue();
    });

    it('accepts a date in the future', () => {
      const control = component.theForm.get('StartDate');
      control.setValue(moment().add(5, 'days').format('MM/DD/YYYY'));
      expect(control.valid).toBeTrue();
    });

    it('requires a value', () => {
      const control = component.theForm.get('StartDate');
      control.setValue('');
      expect(control.hasError('required')).toBeTrue();
    });

    it('skips the past-date rule when no past-date validator is available', () => {
      component.customValidators = {
        dateSyntaxValidator: () => () => null,
        noPastDateValidator: () => undefined,
      } as never;
      component.ngOnInit();
      const control = component.theForm.get('StartDate');
      control.setValue(moment().subtract(5, 'days').format('MM/DD/YYYY'));
      expect(control.valid).toBeTrue();
    });
  });

  describe('getDataToStore / assignDataFromStorage', () => {
    it('snapshots the tab state', () => {
      component.batchRows = [row()];
      component.sortColumn = 'evaluated';
      component.sortAscending = false;
      component.theForm.markAsDirty();

      expect(component.getDataToStore()).toEqual({
        StartDate: today(),
        Batch: component.batchRows,
        SortColumn: 'evaluated',
        SortAscending: false,
        IsDirty: true,
      });
    });

    it('falls back to defaults when there is no form', () => {
      component.theForm = undefined as never;
      expect(component.getDataToStore()).toEqual({
        StartDate: '',
        Batch: [],
        SortColumn: 'reviewer',
        SortAscending: true,
        IsDirty: false,
      });
    });

    it('falls back to an empty Start Date when its value is null', () => {
      component.theForm.get('StartDate').setValue(null);
      expect(component.getDataToStore().StartDate).toBe('');
    });

    it('ignores an empty state', () => {
      component.batchRows = [row()];
      component.assignDataFromStorage(null as never);
      expect(component.batchRows.length).toBe(1);
    });

    it('restores a dirty snapshot', () => {
      const batch = [row()];
      component.assignDataFromStorage({
        StartDate: '12/31/2099',
        Batch: batch,
        SortColumn: 'reassigned',
        SortAscending: false,
        IsDirty: true,
      });

      expect(component.theForm.get('StartDate').value).toBe('12/31/2099');
      expect(component.batchRows).toBe(batch);
      expect(component.sortColumn).toBe('reassigned');
      expect(component.sortAscending).toBeFalse();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('restores a pristine snapshot with defaults for missing fields', () => {
      component.theForm.markAsDirty();
      component.assignDataFromStorage({ IsDirty: false } as never);

      expect(component.theForm.get('StartDate').value).toBe(today());
      expect(component.batchRows).toEqual([]);
      expect(component.sortColumn).toBe('reviewer');
      expect(component.sortAscending).toBeTrue();
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  describe('formattedDate', () => {
    it('returns a dash when there is no date', () => {
      component.theForm.get('StartDate').setValue('');
      expect(component.formattedDate).toBe('—');
    });

    it('returns the formatted date when it parses', () => {
      component.theForm.get('StartDate').setValue('01/02/2099');
      expect(component.formattedDate).toBe('01/02/2099');
    });

    it('returns the raw text when it does not parse', () => {
      component.theForm.get('StartDate').setValue('not a date');
      expect(component.formattedDate).toBe('not a date');
    });
  });

  describe('row getters', () => {
    it('pendingRows / hasResults / reviewerNames distinguish processed rows', () => {
      const pending = row({ reviewer: term(1, 'Alpha') });
      const noName = row({ reviewer: null });
      const done = row({ reviewer: term(2, 'Beta'), evaluated: 1, reassigned: 1, notReassigned: 0 });
      component.batchRows = [pending, noName, done];

      expect(component.pendingRows).toEqual([pending, noName]);
      expect(component.hasRows).toBeTrue();
      expect(component.hasResults).toBeTrue();
      expect(component.reviewerNames).toEqual(['Alpha']);
      expect(component.isProcessed(done)).toBeTrue();
      expect(component.isProcessed(pending)).toBeFalse();
    });

    it('canReassign is true with a pending row and a valid date', () => {
      component.batchRows = [row()];
      expect(component.canReassign).toBeTrue();
    });

    it('canReassign is false with a pending row and an invalid date', () => {
      component.batchRows = [row()];
      component.theForm.get('StartDate').setValue('');
      expect(component.canReassign).toBeFalse();
    });

    it('canReassign is false without a form', () => {
      component.batchRows = [row()];
      component.theForm = undefined as never;
      expect(component.canReassign).toBeFalse();
    });

    it('reviewerName falls back to Code and then empty', () => {
      expect(component.reviewerName(term(1, 'N', 'C'))).toBe('N');
      expect(component.reviewerName(term(1, undefined, 'C'))).toBe('C');
      expect(component.reviewerName(term(1))).toBe('');
      expect(component.reviewerName(null)).toBe('');
    });
  });

  describe('sorting', () => {
    const a = (): ReviewerBatchRow => ({ reviewer: term(1, 'Alpha'), evaluated: 5, reassigned: 1, notReassigned: 4 });
    const b = (): ReviewerBatchRow => ({ reviewer: term(2, 'Beta'), evaluated: 2, reassigned: 3, notReassigned: 0 });
    const c = (): ReviewerBatchRow => ({ reviewer: term(3, 'Cara') });

    const names = (): string[] => component.sortedBatchRows.map((r) => r.reviewer?.Name);

    beforeEach(() => {
      component.batchRows = [b(), c(), a()];
    });

    it('sorts by reviewer ascending and descending', () => {
      expect(names()).toEqual(['Alpha', 'Beta', 'Cara']);
      component.sortAscending = false;
      expect(names()).toEqual(['Cara', 'Beta', 'Alpha']);
    });

    it('sorts by evaluated with unset counts first', () => {
      component.sortColumn = 'evaluated';
      expect(names()).toEqual(['Cara', 'Beta', 'Alpha']);
    });

    it('sorts by reassigned', () => {
      component.sortColumn = 'reassigned';
      expect(names()).toEqual(['Cara', 'Alpha', 'Beta']);
    });

    it('sorts by not reassigned', () => {
      component.sortColumn = 'notReassigned';
      expect(names()).toEqual(['Cara', 'Beta', 'Alpha']);
    });

    it('breaks numeric ties alphabetically', () => {
      component.batchRows = [
        { reviewer: term(2, 'Zed'), evaluated: 1 },
        { reviewer: term(1, 'Amy'), evaluated: 1 },
      ];
      component.sortColumn = 'evaluated';
      expect(names()).toEqual(['Amy', 'Zed']);
    });

    it('does not mutate the batch array', () => {
      const before = [...component.batchRows];
      void component.sortedBatchRows;
      expect(component.batchRows).toEqual(before);
    });

    it('sortIcon / sortDirection / nextSortDirection reflect state', () => {
      expect(component.sortIcon('evaluated')).toBe('si-arrow-up-down');
      expect(component.sortDirection('evaluated')).toBe('none');
      expect(component.nextSortDirection('evaluated')).toBe('ascending');

      expect(component.sortIcon('reviewer')).toBe('si-arrow-up');
      expect(component.sortDirection('reviewer')).toBe('ascending');
      expect(component.nextSortDirection('reviewer')).toBe('descending');

      component.sortAscending = false;
      expect(component.sortIcon('reviewer')).toBe('si-arrow-down');
      expect(component.sortDirection('reviewer')).toBe('descending');
      expect(component.nextSortDirection('reviewer')).toBe('ascending');
    });

    it('toggleSort flips direction on the active column', () => {
      component.toggleSort('reviewer');
      expect(component.sortAscending).toBeFalse();
      component.toggleSort('reviewer');
      expect(component.sortAscending).toBeTrue();
    });

    it('toggleSort switches column and resets to ascending', () => {
      component.sortAscending = false;
      component.toggleSort('evaluated');
      expect(component.sortColumn).toBe('evaluated');
      expect(component.sortAscending).toBeTrue();
    });

    it('toggleSort does nothing on an empty grid', () => {
      component.batchRows = [];
      component.toggleSort('evaluated');
      expect(component.sortColumn).toBe('reviewer');
    });
  });

  describe('onReviewerSelected / removeReviewer / handleClear', () => {
    it('adds a reviewer and resets the lookup', () => {
      component.theForm.get('ReviewerLookup').setValue(term(5, 'X'));
      spyOn(component.theForm, 'markAsDirty').and.callThrough();
      component.onReviewerSelected(term(5, 'X'));

      expect(component.batchRows).toEqual([{ reviewer: term(5, 'X') }]);
      expect(component.theForm.markAsDirty).toHaveBeenCalled();
      expect(component.theForm.get('ReviewerLookup').value).toBeNull();
      // Note: resetting the lookup after markAsDirty() recomputes the parent's pristine state, so the
      // form ends up pristine here (reported as a suspected source bug).
    });

    it('ignores a reviewer without an OID', () => {
      component.onReviewerSelected(term(0, 'X'));
      component.onReviewerSelected(null as never);
      expect(component.batchRows).toEqual([]);
    });

    it('ignores a reviewer already in the batch', () => {
      component.batchRows = [{ reviewer: null }, row({ reviewer: term(5, 'X') })];
      component.onReviewerSelected(term(5, 'X'));
      expect(component.batchRows.length).toBe(2);
      expect(component.theForm.dirty).toBeFalse();
    });

    it('removes a row by reference', () => {
      const first = row();
      const second = row({ reviewer: term(2, 'Two') });
      component.batchRows = [first, second];
      component.removeReviewer(first);
      expect(component.batchRows).toEqual([second]);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('ignores removing a row not in the batch', () => {
      component.batchRows = [row()];
      component.removeReviewer(row());
      expect(component.batchRows.length).toBe(1);
      expect(component.theForm.dirty).toBeFalse();
    });

    it('handleClear empties the batch and marks pristine', () => {
      component.batchRows = [row()];
      component.theForm.markAsDirty();
      component.handleClear();
      expect(component.batchRows).toEqual([]);
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  describe('handleConfirmReassign', () => {
    const modalRef = (value: string | undefined) => ({ content: { value } }) as never;

    it('toasts and stops on an invalid Start Date', () => {
      component.batchRows = [row()];
      component.theForm.get('StartDate').setValue('');
      component.handleConfirmReassign();

      expect(component.submittedInvalid).toBeTrue();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Invalid Date', jasmine.anything());
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('toasts and stops when no reviewer is pending', () => {
      component.handleConfirmReassign();

      expect(component.submittedInvalid).toBeFalse();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Original Reviewer Required', jasmine.any(String));
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the confirmation with singular wording for one reviewer', () => {
      component.batchRows = [row()];
      modalService.show.and.returnValue(modalRef(undefined));
      component.handleConfirmReassign();

      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent as never);
      expect(options.initialState.message).toContain('Bell, Jason');
      expect(options.initialState.message).toContain('this reviewer');
      expect((options as { ignoreBackdropClick?: boolean }).ignoreBackdropClick).toBeTrue();
    });

    it('uses plural wording for several reviewers', () => {
      component.batchRows = [row(), row({ reviewer: term(2, 'Two') })];
      modalService.show.and.returnValue(modalRef(undefined));
      component.handleConfirmReassign();

      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toContain('these reviewers');
    });

    it('does not reassign when the dialog is cancelled', () => {
      component.batchRows = [row()];
      modalService.show.and.returnValue(modalRef('Cancel'));
      component.handleConfirmReassign();
      onHide.emit();

      expect(hcmService.hCMStaffWorkReassignSet).not.toHaveBeenCalled();
    });

    it('does not reassign when there is no modal ref', () => {
      component.batchRows = [row()];
      modalService.show.and.returnValue(undefined as never);
      component.handleConfirmReassign();
      onHide.emit();

      expect(hcmService.hCMStaffWorkReassignSet).not.toHaveBeenCalled();
    });

    it('reassigns pending rows and applies results on OK', () => {
      const done = row({ reviewer: term(9, 'Done'), evaluated: 1, reassigned: 1, notReassigned: 0 });
      const bell = row({ reviewer: term(1, 'Bell, Jason') });
      const missing = row({ reviewer: term(2, 'Missing') });
      const partial = row({ reviewer: term(3, 'Partial') });
      component.batchRows = [done, bell, missing, partial];
      component.theForm.markAsDirty();
      hcmService.hCMStaffWorkReassignSet.and.returnValue(
        of({
          Reviews: [
            { Reviewer: 'Bell,Jason', Evaluated: 4, Reassigned: 3, NotReassigned: 1 },
            { Reviewer: 'Partial' },
            { Reviewer: '' },
            null,
          ],
        }) as never
      );
      modalService.show.and.returnValue(modalRef('OK'));

      component.handleConfirmReassign();
      onHide.emit();

      const request = hcmService.hCMStaffWorkReassignSet.calls.mostRecent().args[0];
      expect(request.StartDate).toBe(today().replace(/\//g, '-'));
      expect(request.Reviewers).toEqual([
        { Reviewer: bell.reviewer },
        { Reviewer: missing.reviewer },
        { Reviewer: partial.reviewer },
      ]);
      expect(component.batchRows[0]).toBe(done);
      expect(component.batchRows[1]).toEqual({ ...bell, evaluated: 4, reassigned: 3, notReassigned: 1 });
      expect(component.batchRows[2]).toBe(missing);
      expect(component.batchRows[3]).toEqual({ ...partial, evaluated: 0, reassigned: 0, notReassigned: 0 });
      expect(component.theForm.pristine).toBeTrue();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Reassignment Complete',
        jasmine.any(String),
        'success'
      );
    });

    it('leaves rows queued when the response has no Reviews', () => {
      component.batchRows = [row()];
      hcmService.hCMStaffWorkReassignSet.and.returnValue(of(null) as never);
      modalService.show.and.returnValue(modalRef('OK'));

      component.handleConfirmReassign();
      onHide.emit();

      expect(component.pendingRows.length).toBe(1);
      expect(toastService.genericToast).toHaveBeenCalled();
    });

    it('toasts the error message when the reassignment fails', () => {
      component.batchRows = [row()];
      hcmService.hCMStaffWorkReassignSet.and.returnValue(throwError(() => ({ message: 'nope' })) as never);
      modalService.show.and.returnValue(modalRef('OK'));

      component.handleConfirmReassign();
      onHide.emit();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to reassign', 'nope');
    });

    it('toasts a generic message when the error has none', () => {
      component.batchRows = [row()];
      hcmService.hCMStaffWorkReassignSet.and.returnValue(throwError(() => null) as never);
      modalService.show.and.returnValue(modalRef('OK'));

      component.handleConfirmReassign();
      onHide.emit();

      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to reassign', 'An error occurred');
    });

    it('unsubscribes from onHide after the first hide', () => {
      component.batchRows = [row()];
      hcmService.hCMStaffWorkReassignSet.and.returnValue(of(null) as never);
      modalService.show.and.returnValue(modalRef('OK'));

      component.handleConfirmReassign();
      onHide.emit();
      onHide.emit();

      expect(hcmService.hCMStaffWorkReassignSet).toHaveBeenCalledTimes(1);
    });
  });

  describe('ngOnDestroy', () => {
    it('unsubscribes the reassignment subscription', () => {
      const sink = component['reassignSubSink'];
      spyOn(sink, 'unsubscribe');
      component.ngOnDestroy();
      expect(sink.unsubscribe).toHaveBeenCalled();
    });
  });
});
