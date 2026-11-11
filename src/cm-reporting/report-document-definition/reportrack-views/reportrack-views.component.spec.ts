/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ReporTrackViewRow, ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ReporTrackViewsComponent } from './reportrack-views.component';
import { ReporTrackViewsTestIds } from './reportrack-views.testids';

describe('ReporTrackViewsComponent', () => {
  let component: ReporTrackViewsComponent;
  let fixture: ComponentFixture<ReporTrackViewsComponent>;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reporting: jasmine.SpyObj<ReportingService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;

  const makeRows = (count: number): ReporTrackViewRow[] =>
    Array.from({ length: count }, (_, i) => ({ oid: i + 1, name: `View_${i + 1}` }));

  /** Modal ref whose `onHidden` the test fires, with `content.value` as the clicked button. */
  const confirmRef = (value: string | undefined) => {
    const hidden = new Subject<unknown>();
    modalService.show.and.returnValue({ content: value === undefined ? undefined : { value }, onHidden: hidden } as any);
    return hidden;
  };

  const create = (rows: ReporTrackViewRow[] = makeRows(3), canDelete = true) => {
    reporting.loadReporTrackViews.and.returnValue(of(rows));
    fixture = TestBed.createComponent(ReporTrackViewsComponent);
    component = fixture.componentInstance;
    component.canDelete = canDelete;
    component.ngOnInit();
  };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    reporting = jasmine.createSpyObj('ReportingService', ['loadReporTrackViews', 'dropReporTrackView']);
    toast = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.show.and.returnValue(Promise.resolve(true));
    spinner.hide.and.returnValue(Promise.resolve(true));
    spinner.getSpinner.and.returnValue(EMPTY);

    await TestBed.configureTestingModule({
      imports: [ReporTrackViewsComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reporting },
        { provide: ToastNotificationService, useValue: toast },
        { provide: NgxSpinnerService, useValue: spinner },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  describe('INITIAL STATE', () => {
    it('has default signal values before load', () => {
      fixture = TestBed.createComponent(ReporTrackViewsComponent);
      component = fixture.componentInstance;
      expect(component.canDelete).toBeFalse();
      expect(component.rows()).toEqual([]);
      expect(component.loadFailed()).toBeFalse();
      expect(component.isBusy()).toBeFalse();
      expect(component.searchTerm()).toBe('');
      expect(component.pageSize()).toBe(10);
      expect(component.currentPage()).toBe(1);
      expect(component.spinnerName).toBe('reporTrackViewsSpinner');
    });

    it('hides the spinner when destroyed', () => {
      create();
      spinner.hide.calls.reset();
      fixture.destroy();
      expect(spinner.hide).toHaveBeenCalledWith('reporTrackViewsSpinner');
    });
  });

  describe('load', () => {
    it('ngOnInit loads the views and stores the rows', () => {
      create(makeRows(2));
      expect(reporting.loadReporTrackViews).toHaveBeenCalledTimes(1);
      expect(component.rows().length).toBe(2);
      expect(component.loadFailed()).toBeFalse();
    });

    it('shows then hides the spinner and clears busy', () => {
      create();
      expect(spinner.show).toHaveBeenCalledWith('reporTrackViewsSpinner', jasmine.objectContaining({ color: jasmine.any(String) }));
      expect(spinner.hide).toHaveBeenCalledWith('reporTrackViewsSpinner');
      expect(component.isBusy()).toBeFalse();
    });

    it('is busy while the request is outstanding', () => {
      const pending = new Subject<ReporTrackViewRow[]>();
      reporting.loadReporTrackViews.and.returnValue(pending);
      fixture = TestBed.createComponent(ReporTrackViewsComponent);
      component = fixture.componentInstance;
      component.load();
      expect(component.isBusy()).toBeTrue();
      pending.next([]);
      expect(component.isBusy()).toBeFalse();
    });

    it('treats a null result as an empty list', () => {
      reporting.loadReporTrackViews.and.returnValue(of(null as any));
      fixture = TestBed.createComponent(ReporTrackViewsComponent);
      component = fixture.componentInstance;
      component.load();
      expect(component.rows()).toEqual([]);
    });

    it('clamps the current page to the last page after a reload', () => {
      create(makeRows(25));
      component.currentPage.set(3);
      reporting.loadReporTrackViews.and.returnValue(of(makeRows(11)));
      component.load();
      expect(component.currentPage()).toBe(2);
    });

    it('keeps the current page when it is within range', () => {
      create(makeRows(25));
      component.currentPage.set(2);
      component.load();
      expect(component.currentPage()).toBe(2);
    });

    it('clamps to page 1 when the reload returns no rows', () => {
      create(makeRows(25));
      component.currentPage.set(3);
      reporting.loadReporTrackViews.and.returnValue(of([]));
      component.load();
      expect(component.currentPage()).toBe(1);
    });

    it('on error: flags failure, empties rows, resets page, toasts and ends busy', () => {
      create(makeRows(25));
      component.currentPage.set(3);
      reporting.loadReporTrackViews.and.returnValue(throwError(() => new Error('x')));
      component.load();
      expect(component.loadFailed()).toBeTrue();
      expect(component.rows()).toEqual([]);
      expect(component.currentPage()).toBe(1);
      expect(component.isBusy()).toBeFalse();
      expect(toast.ErrorToast).toHaveBeenCalledWith('Unable to load the view list');
    });

    it('clears loadFailed after a later successful load', () => {
      create();
      reporting.loadReporTrackViews.and.returnValue(throwError(() => new Error('x')));
      component.load();
      reporting.loadReporTrackViews.and.returnValue(of(makeRows(1)));
      component.load();
      expect(component.loadFailed()).toBeFalse();
    });
  });

  describe('COMPUTED SIGNALS', () => {
    beforeEach(() => create([{ oid: 1, name: 'Alpha' }, { oid: 2, name: 'beta' }, { oid: 3, name: 'ALPINE' }]));

    it('filteredRows returns all rows for a blank / whitespace term', () => {
      component.searchTerm.set('   ');
      expect(component.filteredRows().length).toBe(3);
    });

    it('filteredRows matches case-insensitively on the trimmed term', () => {
      component.searchTerm.set('  alp ');
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Alpha', 'ALPINE']);
    });

    it('totalCount reflects the filtered rows', () => {
      component.searchTerm.set('beta');
      expect(component.totalCount()).toBe(1);
    });

    it('pageCount rounds up', () => {
      create(makeRows(21));
      expect(component.pageCount()).toBe(3);
    });

    it('pageCount is 0 with no rows', () => {
      create([]);
      expect(component.pageCount()).toBe(0);
    });

    it('pagedRows returns the slice for the current page', () => {
      create(makeRows(25));
      expect(component.pagedRows().length).toBe(10);
      component.currentPage.set(3);
      expect(component.pagedRows().map((r) => r.oid)).toEqual([21, 22, 23, 24, 25]);
    });

    it('emptyMessage reports a load failure first', () => {
      component.loadFailed.set(true);
      component.searchTerm.set('x');
      expect(component.emptyMessage()).toBe('Unable to load the view list.');
    });

    it('emptyMessage reports no match when searching a non-empty list', () => {
      component.searchTerm.set('zzz');
      expect(component.emptyMessage()).toBe('No views match your search.');
    });

    it('emptyMessage reports none found when the list is empty, even with a term', () => {
      create([]);
      component.searchTerm.set('zzz');
      expect(component.emptyMessage()).toBe('No views found.');
    });

    it('emptyMessage reports none found with no search term', () => {
      component.rows.set([]);
      expect(component.emptyMessage()).toBe('No views found.');
    });
  });

  describe('search and paging', () => {
    beforeEach(() => {
      create(makeRows(25));
      component.currentPage.set(2);
    });

    it('onSearchChange accepts a string and resets the page', () => {
      component.onSearchChange('abc');
      expect(component.searchTerm()).toBe('abc');
      expect(component.currentPage()).toBe(1);
    });

    it('onSearchChange reads CustomEvent detail', () => {
      component.onSearchChange(new CustomEvent('symplvalue', { detail: 'det' }));
      expect(component.searchTerm()).toBe('det');
    });

    it('onSearchChange falls back to the event target value', () => {
      component.onSearchChange({ target: { value: 'tgt' } } as unknown as Event);
      expect(component.searchTerm()).toBe('tgt');
    });

    it('onSearchChange yields an empty term when there is no detail or target', () => {
      component.searchTerm.set('old');
      component.onSearchChange({} as Event);
      expect(component.searchTerm()).toBe('');
    });

    it('onSearchChange coerces a null detail to an empty term', () => {
      component.onSearchChange({ detail: null } as unknown as CustomEvent);
      expect(component.searchTerm()).toBe('');
    });

    it('onSearch resets the page only', () => {
      component.searchTerm.set('keep');
      component.onSearch();
      expect(component.currentPage()).toBe(1);
      expect(component.searchTerm()).toBe('keep');
    });

    it('onSearchCleared clears the term and resets the page', () => {
      component.searchTerm.set('x');
      component.onSearchCleared();
      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
    });

    it('onPageChange sets the page from the event detail', () => {
      component.onPageChange({ detail: { page: 3 } } as any);
      expect(component.currentPage()).toBe(3);
    });
  });

  describe('onDelete', () => {
    const row: ReporTrackViewRow = { oid: 1, name: 'View_1' };

    it('renders the row delete with the same si-trash-2 icon as the Report & Document list', () => {
      create(makeRows(2));
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll(`[data-testid="${ReporTrackViewsTestIds.rowDelete}"]`);
      expect(buttons.length).toBe(2);
      buttons.forEach((button: Element) => expect(button.getAttribute('icon')).toBe('si-trash-2'));
    });

    it('does nothing when deletion is not permitted', () => {
      create(makeRows(1), false);
      component.onDelete(row);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('does nothing while busy', () => {
      create(makeRows(1), true);
      component.isBusy.set(true);
      component.onDelete(row);
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the legacy confirm message with Yes / No buttons', () => {
      create(makeRows(1));
      confirmRef('No');
      component.onDelete(row);
      const state = modalService.show.calls.mostRecent().args[1]!.initialState as any;
      expect(state.title).toBe('Midas');
      expect(state.message).toBe('You are about to delete View_1.\nAre you sure you wish to proceed?');
      expect(state.responseButtons.map((b: any) => b.value)).toEqual(['No', 'Yes']);
    });

    it('does not delete when the answer is No', () => {
      create(makeRows(1));
      const hidden = confirmRef('No');
      component.onDelete(row);
      hidden.next(null);
      expect(reporting.dropReporTrackView).not.toHaveBeenCalled();
    });

    it('does not delete when the modal content is missing', () => {
      create(makeRows(1));
      const hidden = confirmRef(undefined);
      component.onDelete(row);
      hidden.next(null);
      expect(reporting.dropReporTrackView).not.toHaveBeenCalled();
    });

    it('does not throw when the modal ref has no onHidden', () => {
      create(makeRows(1));
      modalService.show.and.returnValue({} as any);
      expect(() => component.onDelete(row)).not.toThrow();
    });

    it('deletes on Yes, toasts success and reloads', () => {
      create(makeRows(1));
      reporting.dropReporTrackView.and.returnValue(of(true));
      const hidden = confirmRef('Yes');
      reporting.loadReporTrackViews.calls.reset();
      component.onDelete(row);
      hidden.next(null);
      expect(reporting.dropReporTrackView).toHaveBeenCalledWith('View_1');
      expect(toast.genericToast).toHaveBeenCalledWith('View_1 has been deleted.', '', 'success');
      expect(reporting.loadReporTrackViews).toHaveBeenCalledTimes(1);
    });

    it('toasts an error and ends busy when the server reports not deleted', () => {
      create(makeRows(1));
      reporting.dropReporTrackView.and.returnValue(of(false));
      const hidden = confirmRef('Yes');
      reporting.loadReporTrackViews.calls.reset();
      component.onDelete(row);
      hidden.next(null);
      expect(toast.ErrorToast).toHaveBeenCalledWith('View_1 has NOT been deleted.');
      expect(component.isBusy()).toBeFalse();
      expect(reporting.loadReporTrackViews).not.toHaveBeenCalled();
    });

    it('toasts an error and ends busy when the request fails', () => {
      create(makeRows(1));
      reporting.dropReporTrackView.and.returnValue(throwError(() => new Error('x')));
      const hidden = confirmRef('Yes');
      component.onDelete(row);
      hidden.next(null);
      expect(toast.ErrorToast).toHaveBeenCalledWith('View_1 has NOT been deleted.');
      expect(component.isBusy()).toBeFalse();
    });
  });

  describe('close', () => {
    it('hides the modal', () => {
      create();
      component.close();
      expect(modalRef.hide).toHaveBeenCalled();
    });
  });
});
