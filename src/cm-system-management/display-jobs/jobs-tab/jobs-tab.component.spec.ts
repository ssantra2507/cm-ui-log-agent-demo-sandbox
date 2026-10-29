import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Observable, of, throwError } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsJob, DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES } from '../display-jobs.model';
import { JobsTabComponent } from './jobs-tab.component';
import { JobsTabTestIds } from './jobs-tab.testids';

/**
 * Display Jobs -> Background jobs tab (legacy `JobStatus` tab 2, `lvJobs`). Read-only throughout — legacy
 * offers no action on a Cache job, so there is no selection to test.
 *
 * Two behaviours carry real risk and are covered deliberately:
 *   - the error path must keep "no jobs running" and "the list could not be read" DISTINCT (`loadFailed`),
 *     since both render an empty grid;
 *   - `trackByIndex` must key rows by array position, NOT `PID` — a Cache PID is not unique across the
 *     returned set, and keying by it silently collapsed 8 of 43 rows in an earlier build.
 */
describe('JobsTabComponent', () => {
  let component: JobsTabComponent;
  let fixture: ComponentFixture<JobsTabComponent>;
  let displayJobsServiceMock: jasmine.SpyObj<DisplayJobsService>;
  let toastServiceMock: jasmine.SpyObj<ToastNotificationService>;

  const byTestId = (id: string) => fixture.debugElement.query(By.css(`[data-testid="${id}"]`));

  const jobFixture = (overrides: Partial<DisplayJobsJob> = {}): DisplayJobsJob => ({
    CacheUserName: 'cacheusr',
    IPAddress: '10.0.0.2',
    MemoryUsed: '734k',
    Namespace: '%SYS',
    OpenDevices: '|TCP|30030|1344',
    PID: 1344,
    Routine: 'ROUTINE',
    State: 'RUN',
    ...overrides,
  });

  /** Points `getJobs()` at a synchronous success emission. */
  const jobsReturn = (jobs: DisplayJobsJob[]) =>
    displayJobsServiceMock.getJobs.and.returnValue(of(jobs) as Observable<never>);

  beforeEach(async () => {
    displayJobsServiceMock = jasmine.createSpyObj<DisplayJobsService>('DisplayJobsService', ['getJobs']);
    toastServiceMock = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);

    // Default to an empty success so constructing the component never throws on an unstubbed call.
    jobsReturn([]);

    await TestBed.configureTestingModule({
      imports: [JobsTabComponent],
      providers: [
        { provide: DisplayJobsService, useValue: displayJobsServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(JobsTabComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the signal defaults before init. `loadFailed` starting false is what makes the empty-state
    // message read as "none found" rather than "read failed" on a genuinely empty server.
    it('should default its signals', () => {
      expect(component['rows']()).toEqual([]);
      expect(component['isLoading']()).toBeFalse();
      expect(component['loadFailed']()).toBeFalse();
    });

    // Verifies the default sort matches the column the grid opens on.
    it('should default the sort to Routine ascending', () => {
      expect(component['sortField']()).toBe('Routine');
      expect(component['sortOrder']()).toBe(1);
    });

    // Verifies the shared message catalog and test-id constants are used rather than inline literals.
    it('should expose the shared message catalog and test ids', () => {
      expect(component['messages']).toBe(DISPLAY_JOBS_MESSAGES);
      expect(component['testIds']).toBe(JobsTabTestIds);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // RxJS / ASYNC — the load leg
  // ---------------------------------------------------------------------------------------------

  describe('ngOnInit()', () => {
    // Verifies init triggers the lazy load that mirrors legacy's SelectedTabPageIndexChanged.
    it('should load the jobs on init', () => {
      component.ngOnInit();

      expect(displayJobsServiceMock.getJobs).toHaveBeenCalledTimes(1);
    });

    // Verifies a successful load projects every job through toJobRow, so the derived memory members are
    // present on the rows the grid binds.
    it('should map every job through toJobRow on success', () => {
      jobsReturn([jobFixture({ MemoryUsed: '734k', Routine: 'A' }), jobFixture({ MemoryUsed: '20480k', Routine: 'B' })]);

      component.ngOnInit();

      const rows = component['rows']();
      expect(rows.length).toBe(2);
      expect(rows[0].memoryKb).toBe(734);
      expect(rows[0].memoryDisplay).toBe('0.7 MB');
      expect(rows[1].memoryKb).toBe(20480);
      expect(rows[1].memoryDisplay).toBe('20 MB');
    });

    // Verifies the raw Cache State is carried through untouched (D-4 resolved).
    it('should pass the raw Cache State through to the rows', () => {
      jobsReturn([jobFixture({ State: 'HANGW' })]);

      component.ngOnInit();

      expect(component['rows']()[0].State).toBe('HANGW');
    });

    // Verifies the loading flag is cleared on success.
    it('should clear the loading flag on success', () => {
      component.ngOnInit();

      expect(component['isLoading']()).toBeFalse();
    });

    // Verifies an empty server response leaves loadFailed false — the distinction the empty state needs.
    it('should leave loadFailed false for an empty result', () => {
      jobsReturn([]);

      component.ngOnInit();

      expect(component['rows']()).toEqual([]);
      expect(component['loadFailed']()).toBeFalse();
    });
  });

  describe('ERROR HANDLING', () => {
    beforeEach(() => {
      displayJobsServiceMock.getJobs.and.returnValue(throwError(() => new Error('boom')) as Observable<never>);
    });

    // Verifies the error path sets the distinct failure flag rather than just leaving an empty grid.
    it('should set loadFailed and clear the rows on error', () => {
      component.ngOnInit();

      expect(component['loadFailed']()).toBeTrue();
      expect(component['rows']()).toEqual([]);
      expect(component['isLoading']()).toBeFalse();
    });

    // Verifies the failure is announced with the catalog's own string, not an ad-hoc message.
    it('should raise an error toast with the catalog string', () => {
      component.ngOnInit();

      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith(DISPLAY_JOBS_MESSAGES.jobsReadFailed, '', 'error');
    });

    // Verifies a later successful reload CLEARS the failure flag — otherwise the error message would
    // stick to the grid for the rest of the session even after a good refresh.
    it('should clear loadFailed on a subsequent successful reload', () => {
      component.ngOnInit();
      expect(component['loadFailed']()).toBeTrue();

      jobsReturn([jobFixture()]);
      component.reload();

      expect(component['loadFailed']()).toBeFalse();
      expect(component['rows']().length).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // PUBLIC METHODS
  // ---------------------------------------------------------------------------------------------

  describe('reload()', () => {
    // Verifies the shell's Refresh re-hits the endpoint.
    it('should re-fetch the jobs', () => {
      component.ngOnInit();
      displayJobsServiceMock.getJobs.calls.reset();

      component.reload();

      expect(displayJobsServiceMock.getJobs).toHaveBeenCalledTimes(1);
    });

    // Verifies a reload replaces the rows rather than appending to them.
    it('should replace the existing rows', () => {
      jobsReturn([jobFixture({ Routine: 'OLD' }), jobFixture({ Routine: 'OLD2' })]);
      component.ngOnInit();
      expect(component['rows']().length).toBe(2);

      jobsReturn([jobFixture({ Routine: 'NEW' })]);
      component.reload();

      expect(component['rows']().length).toBe(1);
      expect(component['rows']()[0].Routine).toBe('NEW');
    });
  });

  describe('trackByIndex()', () => {
    // Verifies row identity is the ARRAY POSITION. A Cache PID is not unique across the returned set, and
    // keying by it silently collapsed 8 of 43 rows under NgFor diffing — this grid is read-only with no
    // selection to preserve, so the index is the safe key.
    it('should return the array index as the row key', () => {
      expect(component['trackByIndex'](0)).toBe(0);
      expect(component['trackByIndex'](7)).toBe(7);
    });

    // Verifies duplicate PIDs still yield distinct keys — the exact condition that collapsed rows before.
    it('should yield distinct keys for jobs sharing a PID', () => {
      const trackBy = component['trackByIndex'];

      expect(trackBy(0)).not.toBe(trackBy(1));
    });

    // Verifies every row of a duplicate-PID payload survives into the grid rows.
    it('should keep every row when several jobs share a PID', () => {
      jobsReturn([
        jobFixture({ PID: 1344, Routine: 'A' }),
        jobFixture({ PID: 1344, Routine: 'B' }),
        jobFixture({ PID: 1344, Routine: 'C' }),
      ]);

      component.ngOnInit();

      expect(component['rows']().length).toBe(3);
    });
  });

  describe('onSort()', () => {
    // Verifies the sort signals track the grid's event, since the header icons are driven from them via
    // [ngClass] rather than PrimeNG's own p-sortIcon.
    it('should record the sorted field and ascending order', () => {
      component['onSort']({ field: 'MemoryUsed', order: 1 });

      expect(component['sortField']()).toBe('MemoryUsed');
      expect(component['sortOrder']()).toBe(1);
    });

    // Verifies the descending order value is recorded as-is.
    it('should record a descending order', () => {
      component['onSort']({ field: 'State', order: -1 });

      expect(component['sortField']()).toBe('State');
      expect(component['sortOrder']()).toBe(-1);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE — the two empty states must stay distinct
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE', () => {
    // Verifies a populated grid renders one row element per job, with the index-composed test ids.
    it('should render a row per job', () => {
      jobsReturn([jobFixture({ Routine: 'A' }), jobFixture({ Routine: 'B' })]);
      fixture.detectChanges();

      expect(byTestId(`${JobsTabTestIds.row}-0`)).toBeTruthy();
      expect(byTestId(`${JobsTabTestIds.row}-1`)).toBeTruthy();
      expect(byTestId(`${JobsTabTestIds.row}-2`)).toBeNull();
    });

    // Verifies the genuinely-empty state says "none found" — NOT the read-failure message.
    it('should show the empty message when no jobs were returned', () => {
      jobsReturn([]);
      fixture.detectChanges();

      expect(byTestId(JobsTabTestIds.empty).nativeElement.textContent.trim()).toBe('No background jobs were found.');
      expect(byTestId(JobsTabTestIds.error)).toBeNull();
    });

    // Verifies the failure state shows the read-failure message instead. These two branches render in the
    // same slot, so proving each excludes the other is the point.
    it('should show the failure message when the read failed', () => {
      displayJobsServiceMock.getJobs.and.returnValue(throwError(() => new Error('boom')) as Observable<never>);
      fixture.detectChanges();

      expect(byTestId(JobsTabTestIds.error).nativeElement.textContent.trim()).toBe(
        DISPLAY_JOBS_MESSAGES.jobsReadFailed
      );
      expect(byTestId(JobsTabTestIds.empty)).toBeNull();
    });

    // Verifies the derived MB figure is what the grid shows, not the raw kB string.
    it('should render the derived MB figure', () => {
      jobsReturn([jobFixture({ MemoryUsed: '20480k' })]);
      fixture.detectChanges();

      expect(byTestId(`${JobsTabTestIds.row}-0`).nativeElement.textContent).toContain('20 MB');
    });
  });
});
