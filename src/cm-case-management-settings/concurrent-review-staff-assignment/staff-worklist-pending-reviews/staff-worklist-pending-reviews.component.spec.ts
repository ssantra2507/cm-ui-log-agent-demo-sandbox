import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, BehaviorSubject } from 'rxjs';
import moment from 'moment';
import { HCMPendingReview, HCMService } from 'projects/cm-midas-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  PendingReviewRow,
  StaffWorklistPendingReviewsComponent,
} from './staff-worklist-pending-reviews.component';

describe('StaffWorklistPendingReviewsComponent', () => {
  let component: StaffWorklistPendingReviewsComponent;
  let fixture: ComponentFixture<StaffWorklistPendingReviewsComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let patientService: jasmine.SpyObj<PatientService>;
  let encounterService: jasmine.SpyObj<EncounterService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  const buildRow = (over: Partial<PendingReviewRow> = {}): PendingReviewRow => ({
    PatientName: 'Doe, John',
    EncounterNo: '100',
    Location: 'ICU',
    StartDate: '01/01/2026',
    Reviewer: 'Nurse A',
    ReviewerTerm: { Name: 'Nurse A' } as never,
    OriginalReviewerTerm: { Name: 'Nurse A' } as never,
    Remove: false,
    PatientOID: 1,
    EncounterOID: 100,
    ReviewDate: '01/01/2026',
    ReviewOID: 5,
    ReviewSubOID: 1,
    ...over,
  });

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMPendingReviewGet',
      'hCMPendingReviewSet',
      'hCMPendingReviewAddCase',
    ]);
    // save() re-reads the list, so every save test needs a benign default here
    hcmService.hCMPendingReviewGet.and.returnValue(of(null) as never);
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHidden: new EventEmitter(),
      onHide: new EventEmitter(),
    });
    patientService = jasmine.createSpyObj<PatientService>('PatientService', [], {
      patientLookupDetails: new BehaviorSubject(null),
    });
    encounterService = jasmine.createSpyObj<EncounterService>('EncounterService', ['getEncounter']);
    // A blank encounter response is a benign default - addCases tests that care about the hydrated
    // Encounter No./Location set their own return value.
    encounterService.getEncounter.and.returnValue(of(null) as never);
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    await TestBed.configureTestingModule({
      imports: [StaffWorklistPendingReviewsComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: BsModalService, useValue: modalService },
        { provide: PatientService, useValue: patientService },
        { provide: EncounterService, useValue: encounterService },
        { provide: ToastNotificationService, useValue: toastService },
        // overrideComponent replaces the component metadata (and its providers), so CMValidators
        // has to be reachable from the testing module.
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffWorklistPendingReviewsComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, FormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StaffWorklistPendingReviewsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with Date and Reviewer controls', () => {
    expect(component.theForm.get('Date')).toBeTruthy();
    expect(component.theForm.get('Reviewer')).toBeTruthy();
  });

  it('should default Date to today and leave Reviewer empty', () => {
    expect(component.theForm.get('Date')?.value).toBe(moment().format('MM/DD/YYYY'));
    expect(component.theForm.get('Reviewer')?.value).toBeNull();
  });

  it('pendingCount should reflect the number of non-removed cases', () => {
    expect(component.pendingCount).toBe(0);
    component.pendingCases = [buildRow(), buildRow({ Remove: true }), buildRow()];
    component.markDirty();
    expect(component.pendingCount).toBe(2);
    expect(component.visibleCases.length).toBe(2);
  });

  describe('Date validation', () => {
    it('should report Invalid date for a date that does not parse', () => {
      const dateControl = component.theForm.get('Date');
      dateControl?.setValue('13/45/2026');

      expect(dateControl?.invalid).toBeTrue();
      expect(component.hasError(dateControl)).toBeTrue();
      expect(component.validationError(dateControl, 'Date')).toBe('Invalid date');
    });

    // AB#1804925: a year >= 2700 used to get its own "Must be before 2700" message
    // (CMValidators.dateSyntaxValidator's yearTooHigh key); that key was removed, so it now falls
    // through to the same generic "Invalid date" as any other malformed date.
    it('should report the generic Invalid date (not "Must be before 2700") for a year of 2700 or later', () => {
      const dateControl = component.theForm.get('Date');
      dateControl?.setValue('01/01/2700');

      expect(dateControl?.invalid).toBeTrue();
      expect(component.validationError(dateControl, 'Date')).toBe('Invalid date');
    });

    it('should accept a valid date', () => {
      const dateControl = component.theForm.get('Date');
      dateControl?.setValue('01/01/2026');

      expect(dateControl?.valid).toBeTrue();
      expect(component.hasError(dateControl)).toBeFalse();
      expect(component.validationError(dateControl, 'Date')).toBe('');
    });

    it('should keep Save enabled (saveDisabled is always false) even while the date is invalid', () => {
      component.pendingCases = [buildRow()];
      component.markDirty();
      expect(component.saveDisabled()).toBeFalse();

      component.theForm.get('Date')?.setValue('01/01/2700');
      // save() itself guards against an invalid date, so the button is never disabled.
      expect(component.saveDisabled()).toBeFalse();
    });
  });

  describe('loadPendingCases', () => {
    it('should not call the API when no date is set', () => {
      component.theForm.get('Date')?.setValue('');
      component.loadPendingCases();
      expect(hcmService.hCMPendingReviewGet).not.toHaveBeenCalled();
    });

    it('should not call the API when the date is invalid', () => {
      component.theForm.get('Date')?.setValue('01/01/2700');
      component.loadPendingCases();
      expect(hcmService.hCMPendingReviewGet).not.toHaveBeenCalled();
      expect(component.theForm.get('Date')?.touched).toBeTrue();
    });

    it('should map the response into pendingCases and reset dirty flag', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.isDirty = true;
      hcmService.hCMPendingReviewGet.and.returnValue(
        of({
          ReviewDate: '01-01-2026',
          Cases: [{ PatientName: 'Doe', EncounterNumber: '9', ReviewOID: 3 }],
        }) as never
      );

      component.loadPendingCases();

      expect(component.pendingCases.length).toBe(1);
      expect(component.pendingCases[0].PatientName).toBe('Doe');
      expect(component.selectedCase).toBe(component.pendingCases[0]);
      expect(component.casesLoaded).toBeTrue();
      expect(component.isDirty).toBeFalse();
      expect(component.pendingCount).toBe(1);
      expect(component.visibleCases.length).toBe(1);
    });

    it('should pass the reviewer OID to the API and map back every case it returns', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.theForm.get('Reviewer')?.setValue({ OID: 10, Name: 'Nurse A' });
      hcmService.hCMPendingReviewGet.and.returnValue(
        of({
          ReviewDate: '01-01-2026',
          Cases: [
            { PatientName: 'Mine', Reviewer: { OID: 10, Name: 'Nurse A' } },
            { PatientName: 'Other', Reviewer: { OID: 20, Name: 'Nurse B' } },
            { PatientName: 'Unassigned', Reviewer: null },
          ],
        }) as never
      );

      component.loadPendingCases();

      // Filtering by reviewer is the API's job - the grid renders whatever comes back, so a
      // reviewer OID the client does not recognise can never blank out the result set.
      expect(hcmService.hCMPendingReviewGet).toHaveBeenCalledWith('01-01-2026', 10);
      expect(component.pendingCases.map((c) => c.PatientName)).toEqual(['Mine', 'Other', 'Unassigned']);
    });

    it('should show an empty grid rather than doing nothing when the API returns no result', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.pendingCases = [buildRow()];
      hcmService.hCMPendingReviewGet.and.returnValue(of(null) as never);

      component.loadPendingCases();

      expect(component.pendingCases).toEqual([]);
      expect(component.casesLoaded).toBeTrue();
      expect(component.pendingCount).toBe(0);
    });

    it('should keep every case when no reviewer filter is set', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      hcmService.hCMPendingReviewGet.and.returnValue(
        of({
          ReviewDate: '01-01-2026',
          Cases: [
            { PatientName: 'A', Reviewer: { OID: 10, Name: 'Nurse A' } },
            { PatientName: 'B', Reviewer: { OID: 20, Name: 'Nurse B' } },
          ],
        }) as never
      );

      component.loadPendingCases();

      expect(component.pendingCases.length).toBe(2);
    });

    it('should reset state on error', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.pendingCases = [buildRow()];
      hcmService.hCMPendingReviewGet.and.returnValue(throwError(() => new Error('fail')));

      component.loadPendingCases();

      expect(component.pendingCases).toEqual([]);
      expect(component.selectedCase).toBeNull();
      expect(component.casesLoaded).toBeFalse();
    });
  });

  describe('row actions', () => {
    beforeEach(() => {
      component.pendingCases = [buildRow({ ReviewOID: 1 }), buildRow({ ReviewOID: 2 })];
      component.isDirty = false;
    });

    it('removeCase should keep the object but mark Remove = true and mark dirty', () => {
      const target = component.pendingCases[0];
      component.removeCase(target);
      expect(component.pendingCases).toContain(target);
      expect(target.Remove).toBeTrue();
      expect(component.isDirty).toBeTrue();
    });

    it('removeCase should hide the removed row from visibleCases and drop the count', () => {
      const target = component.pendingCases[0];
      component.markDirty();
      expect(component.pendingCount).toBe(2);
      component.removeCase(target);
      expect(component.visibleCases).not.toContain(target);
      expect(component.pendingCount).toBe(1);
    });

    it('removeCase with false should set Remove = false (undo)', () => {
      const target = component.pendingCases[0];
      component.removeCase(target);
      expect(target.Remove).toBeTrue();
      component.removeCase(target, false);
      expect(target.Remove).toBeFalse();
      expect(component.visibleCases).toContain(target);
    });

  });

  describe('onReviewerChange', () => {
    it('should not mark dirty when the reviewer is unchanged', () => {
      const row = buildRow({ Reviewer: 'Nurse A' });
      component.isDirty = false;
      component.onReviewerChange(row, { Name: 'Nurse A' } as never);
      expect(component.isDirty).toBeFalse();
    });

    it('should update reviewer and mark dirty on a real change', () => {
      const row = buildRow({ Reviewer: 'Nurse A' });
      component.isDirty = false;
      component.onReviewerChange(row, { Name: 'Nurse B' } as never);
      expect(row.Reviewer).toBe('Nurse B');
      expect(component.isDirty).toBeTrue();
    });

    it('should clear the reviewer when the selection is removed', () => {
      const row = buildRow({ Reviewer: 'Nurse A' });
      component.onReviewerChange(row, null);
      expect(row.Reviewer).toBe('');
      expect(component.isDirty).toBeTrue();
    });
  });

  describe('confirmRemoveCase', () => {
    beforeEach(() => {
      component.pendingCases = [buildRow({ ReviewOID: 1 }), buildRow({ ReviewOID: 2 })];
      component.markDirty();
      component.isDirty = false;
    });

    it('should remove the row when the dialog is confirmed', () => {
      modalService.show.and.returnValue({ content: { value: 'Confirm' } } as never);
      const target = component.pendingCases[0];

      component.confirmRemoveCase(target);
      expect(modalService.show).toHaveBeenCalled();

      modalService.onHidden.emit();
      expect(target.Remove).toBeTrue();
      expect(component.isDirty).toBeTrue();
    });

    it('should leave the row alone when the dialog is cancelled', () => {
      modalService.show.and.returnValue({ content: { value: 'Cancel' } } as never);
      const target = component.pendingCases[0];

      component.confirmRemoveCase(target);
      modalService.onHidden.emit();

      expect(target.Remove).toBeFalse();
      expect(component.isDirty).toBeFalse();
    });

    it('should escape patient data in the dialog message', () => {
      modalService.show.and.returnValue({ content: { value: 'Cancel' } } as never);
      component.confirmRemoveCase(buildRow({ PatientName: '<img src=x>' }));

      const message: string = modalService.show.calls.mostRecent().args[1].initialState['message'];
      expect(message).toContain('&lt;img src=x&gt;');
      expect(message).not.toContain('<img');
    });
  });

  describe('sorting', () => {
    beforeEach(() => {
      component.pendingCases = [
        buildRow({ PatientName: 'Carter, Bob', StartDate: '03/01/2026' }),
        buildRow({ PatientName: 'Adams, Ann', StartDate: '01/15/2026' }),
        buildRow({ PatientName: 'Brown, Cid', StartDate: '02/20/2026' }),
      ];
      component['applySort']();
    });

    it('should sort by patient name ascending by default', () => {
      expect(component.pagedCases.map((r) => r.PatientName)).toEqual([
        'Adams, Ann',
        'Brown, Cid',
        'Carter, Bob',
      ]);
    });

    it('toggleSort should flip the direction of the active column', () => {
      component.toggleSort('PatientName');
      expect(component.sortAscending).toBeFalse();
      expect(component.pagedCases[0].PatientName).toBe('Carter, Bob');
    });

    it('toggleSort should switch column and reset to ascending', () => {
      component.toggleSort('PatientName');
      component.toggleSort('Location');
      expect(component.sortColumn).toBe('Location');
      expect(component.sortAscending).toBeTrue();
    });

    it('should sort start dates chronologically, not alphabetically', () => {
      component.toggleSort('StartDate');
      expect(component.pagedCases.map((r) => r.StartDate)).toEqual([
        '01/15/2026',
        '02/20/2026',
        '03/01/2026',
      ]);
    });

    it('sortIcon and sortDirection should reflect the active column', () => {
      expect(component.sortIcon('PatientName')).toBe('si-arrow-up');
      expect(component.sortDirection('PatientName')).toBe('ascending');
      expect(component.sortIcon('Location')).toBe('si-arrow-up-down');
      expect(component.sortDirection('Location')).toBe('none');

      component.toggleSort('PatientName');
      expect(component.sortIcon('PatientName')).toBe('si-arrow-down');
      expect(component.sortDirection('PatientName')).toBe('descending');
    });
  });

  describe('paging', () => {
    beforeEach(() => {
      // 12 rows so there is a second, partial page
      component.pendingCases = Array.from({ length: 12 }, (_, i) =>
        buildRow({ PatientName: `Patient ${String(i).padStart(2, '0')}`, ReviewOID: i })
      );
      component.markDirty();
    });

    it('should show only one page worth of rows', () => {
      expect(component.pagedCases.length).toBe(component.pageSize);
      expect(component.pagedCases[0].PatientName).toBe('Patient 00');
    });

    it('onPageChange should move to the requested page', () => {
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }));
      expect(component.currentPage).toBe(2);
      expect(component.pagedCases.length).toBe(2);
      expect(component.pagedCases[0].PatientName).toBe('Patient 10');
    });

    it('onPageChange should fall back to page one without a detail', () => {
      component.currentPage = 2;
      component.onPageChange(new CustomEvent('paginate'));
      expect(component.currentPage).toBe(1);
    });

    it('toggleSort should return to the first page', () => {
      component.currentPage = 2;
      component.toggleSort('Location');
      expect(component.currentPage).toBe(1);
    });

    it('should clamp the page when removals empty the last page', () => {
      component.currentPage = 2;
      component.pendingCases.slice(10).forEach((row) => component.removeCase(row));
      expect(component.currentPage).toBe(1);
    });
  });

  describe('save', () => {
    beforeEach(() => {
      // save() only persists when there are unsaved changes
      component.isDirty = true;
    });

    it('should call hCMPendingReviewSet with the mapped payload', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.pendingCases = [buildRow({ EncounterNo: '77', ReviewOID: 9 })];

      component.save();

      const payload: HCMPendingReview = hcmService.hCMPendingReviewSet.calls.mostRecent().args[0];
      expect(payload.ReviewDate).toBe('01-01-2026');
      expect(payload.Cases?.length).toBe(1);
      expect(payload.Cases?.[0].EncounterNumber).toBe('77');
      expect(payload.Cases?.[0].ReviewOID).toBe(9);
    });

    it('should return the observable from hCMPendingReviewSet', (done) => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(42) as never);
      component.save().subscribe((result) => {
        expect(result).toBe(42);
        done();
      });
    });

    it('should show success toast when response is 1', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
      component.save().subscribe();
      expect(toastService.successToast).toHaveBeenCalled();
      expect(toastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('should reload the filtered list after a successful save', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
      hcmService.hCMPendingReviewGet.and.returnValue(
        of({ ReviewDate: '01-01-2026', Cases: [] }) as never
      );
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.theForm.get('Reviewer')?.setValue({ OID: 10, Name: 'Nurse A' });
      // Reassigned to Nurse B, so the reload must not bring it back
      component.pendingCases = [buildRow({ ReviewerTerm: { OID: 20, Name: 'Nurse B' } as never })];

      component.save().subscribe();

      expect(hcmService.hCMPendingReviewGet).toHaveBeenCalledWith('01-01-2026', 10);
      expect(component.pendingCases.length).toBe(0);
      expect(component.pendingCount).toBe(0);
    });

    it('should not reload when the save fails', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(0) as never);
      component.save().subscribe();
      expect(hcmService.hCMPendingReviewGet).not.toHaveBeenCalled();
    });

    it('should show error toast when response is not 1', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(0) as never);
      component.save().subscribe();
      expect(toastService.ErrorToast).toHaveBeenCalled();
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('should show error toast when the API errors', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(throwError(() => new Error('fail')));
      component.save().subscribe({ error: () => undefined });
      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('should not save when the date is empty (required)', () => {
      component.theForm.get('Date')?.setValue('');
      expect(component.save()).toBeUndefined();
      expect(hcmService.hCMPendingReviewSet).not.toHaveBeenCalled();
    });

    it('should send an empty ReviewDate when no date is set and the control has no validators', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
      const dateControl = component.theForm.get('Date');
      dateControl?.clearValidators();
      dateControl?.setValue('');
      component.pendingCases = [buildRow()];
      component.save();
      const payload: HCMPendingReview = hcmService.hCMPendingReviewSet.calls.mostRecent().args[0];
      expect(payload.ReviewDate).toBe('');
    });
  });

  describe('addCases', () => {
    beforeEach(() => {
      component.theForm.get('Date')?.setValue('02/02/2026');
      component.theForm.get('Reviewer')?.setValue({ OID: 10, Name: 'Nurse A' });
      // addCases reads modalRef.onHidden (the ref this specific show() call returns), not the shared
      // modalService.onHidden, so the spy has to hand back something ref-shaped.
      modalService.show.and.returnValue({ onHidden: new EventEmitter() } as never);
    });

    it('should open the patient lookup modal', () => {
      component.addCases();
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should still open the lookup when no reviewer is selected', () => {
      component.theForm.get('Reviewer')?.setValue(null);
      component.addCases();
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should not open the lookup when the date is invalid', () => {
      component.theForm.get('Date')?.setValue('13/45/2026');
      component.addCases();
      expect(modalService.show).not.toHaveBeenCalled();
      expect(component.theForm.get('Date')?.touched).toBeTrue();
    });

    it('should add the case returned by hCMPendingReviewAddCase when an encounter is selected', () => {
      hcmService.hCMPendingReviewAddCase.and.returnValue(
        of({
          PatientName: 'Smith, Ann',
          EncounterNumber: 'A-9001',
          Location: '3 WEST',
          StartDate: '02/02/2026',
          EncounterOID: 55,
          ReviewOID: 3,
          ReviewSubOID: 1,
        }) as never
      );
      component.addCases();
      const before = component.pendingCases.length;
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });

      expect(hcmService.hCMPendingReviewAddCase).toHaveBeenCalledWith(7, 55, '02-02-2026', 10);
      expect(component.pendingCases.length).toBe(before + 1);
      expect(component.pendingCases[0].PatientName).toBe('Smith, Ann');
      expect(component.pendingCases[0].EncounterNo).toBe('A-9001');
      expect(component.pendingCases[0].Location).toBe('3 WEST');
      expect(component.pendingCases[0].EncounterOID).toBe(55);
      expect(component.selectedCase).toBe(component.pendingCases[0]);
      expect(component.isDirty).toBeTrue();
      // The add response carried no Reviewer, so the row defaults to the one selected in the filter bar.
      expect(component.pendingCases[0].Reviewer).toBe('Nurse A');
      expect(component.pendingCases[0].ReviewerTerm).toEqual({ OID: 10, Name: 'Nurse A' } as never);
    });

    it('should keep the server-assigned reviewer over the filter-bar default when the add response has one', () => {
      hcmService.hCMPendingReviewAddCase.and.returnValue(
        of({
          PatientName: 'Smith, Ann',
          EncounterOID: 55,
          Reviewer: { OID: 20, Name: 'Nurse B' },
        }) as never
      );
      component.addCases();
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });

      expect(component.pendingCases[0].Reviewer).toBe('Nurse B');
    });

    it('should hydrate a blank Encounter No./Location from getEncounter when the add response omits them', () => {
      hcmService.hCMPendingReviewAddCase.and.returnValue(
        of({
          PatientName: 'Smith, Ann',
          EncounterOID: 55,
          ReviewOID: 3,
          ReviewSubOID: 1,
        }) as never
      );
      encounterService.getEncounter.and.returnValue(
        of({ Data: { AccountNo: 'A-9001', Location: { Name: '3 WEST' } } }) as never
      );
      component.addCases();
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });

      expect(encounterService.getEncounter).toHaveBeenCalledWith(55, 7, 'URE' as never);
      expect(component.pendingCases[0].EncounterNo).toBe('A-9001');
      expect(component.pendingCases[0].Location).toBe('3 WEST');
    });

    it('should not call getEncounter when the add response already has Encounter No. and Location', () => {
      hcmService.hCMPendingReviewAddCase.and.returnValue(
        of({
          PatientName: 'Smith, Ann',
          EncounterNumber: 'A-9001',
          Location: '3 WEST',
          EncounterOID: 55,
        }) as never
      );
      component.addCases();
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });

      expect(encounterService.getEncounter).not.toHaveBeenCalled();
    });

    it('should ignore a selection without an encounter OID', () => {
      component.addCases();
      const before = component.pendingCases.length;
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'No Enc',
        SelectedEncounter: null,
      });
      expect(component.pendingCases.length).toBe(before);
      expect(hcmService.hCMPendingReviewAddCase).not.toHaveBeenCalled();
    });

    it('should toast and skip the row when the server rejects the add', () => {
      hcmService.hCMPendingReviewAddCase.and.returnValue(
        of({ Error: true, Message: 'Case already assigned.' }) as never
      );
      component.addCases();
      const before = component.pendingCases.length;
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });

      expect(component.pendingCases.length).toBe(before);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'Case already assigned.');
    });
  });

  describe('ngOnDestroy', () => {
    it('should not throw when destroyed', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('saveDisabled', () => {
    it('should enable Save button by default when form is valid', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.pendingCases = [buildRow()];
      component['applySort']();
      expect(component.saveDisabled()).toBeFalse();
    });
  });

  describe('state management', () => {
    it('getDataToStore should capture the filter bar, the grid and the unsaved flag', () => {
      component.theForm.get('Date')?.setValue('02/03/2026');
      component.theForm.get('Reviewer')?.setValue({ OID: 10, Name: 'Nurse A' });
      component.pendingCases = [buildRow(), buildRow({ Remove: true })];
      component.casesLoaded = true;
      component.markDirty();
      component.toggleSort('Location');
      component.toggleSort('Location');

      const state = component.getDataToStore();

      expect(state.Date).toBe('02/03/2026');
      expect(state.Reviewer).toEqual({ OID: 10, Name: 'Nurse A' } as never);
      expect(state.Cases.length).toBe(2);
      expect(state.CasesLoaded).toBeTrue();
      expect(state.IsDirty).toBeTrue();
      expect(state.SortColumn).toBe('Location');
      expect(state.SortAscending).toBeFalse();
      expect(state.CurrentPage).toBe(1);
    });

    it('assignDataFromStorage should reapply a snapshot and recompute the visible count', () => {
      const source = TestBed.createComponent(StaffWorklistPendingReviewsComponent).componentInstance;
      source.ngOnInit();
      source.theForm.get('Date')?.setValue('02/03/2026');
      source.theForm.get('Reviewer')?.setValue({ OID: 10, Name: 'Nurse A' });
      source.pendingCases = [buildRow(), buildRow({ Remove: true }), buildRow({ EncounterNo: '200' })];
      source.casesLoaded = true;
      source.markDirty();

      component.assignDataFromStorage(source.getDataToStore());

      expect(component.theForm.get('Date')?.value).toBe('02/03/2026');
      expect(component.theForm.get('Reviewer')?.value).toEqual({ OID: 10, Name: 'Nurse A' } as never);
      expect(component.pendingCases.length).toBe(3);
      expect(component.pendingCount).toBe(2);
      expect(component.casesLoaded).toBeTrue();
      expect(component.isDirty).toBeTrue();
      expect(component.selectedCase).toBe(component.pendingCases[0]);
    });

    it('assignDataFromStorage should not re-fetch the cases it is restoring', () => {
      hcmService.hCMPendingReviewGet.calls.reset();

      component.assignDataFromStorage({
        Date: '02/03/2026',
        Reviewer: { OID: 10, Name: 'Nurse A' } as never,
        Cases: [buildRow()],
        PatientEncDetails: [{ PatientOID: 1, EncounterOID: 100 }],
        CasesLoaded: true,
        IsDirty: false,
        CurrentPage: 1,
        SortColumn: 'PatientName',
        SortAscending: true,
      });

      expect(hcmService.hCMPendingReviewGet).not.toHaveBeenCalled();
      expect(component.patientEncDetails.length).toBe(1);
    });

    it('assignDataFromStorage should clamp a stored page that no longer has rows', () => {
      component.assignDataFromStorage({
        Date: '02/03/2026',
        Reviewer: null,
        Cases: [buildRow()],
        PatientEncDetails: [],
        CasesLoaded: true,
        IsDirty: false,
        CurrentPage: 4,
        SortColumn: 'PatientName',
        SortAscending: true,
      });

      expect(component.currentPage).toBe(1);
      expect(component.pagedCases.length).toBe(1);
    });

    it('assignDataFromStorage should leave the defaults alone when there is nothing stored', () => {
      component.assignDataFromStorage(null);

      expect(component.theForm.get('Date')?.value).toBe(moment().format('MM/DD/YYYY'));
      expect(component.casesLoaded).toBeFalse();
      expect(component.pendingCases.length).toBe(0);
    });

    it('should keep Save available after restoring unsaved edits', () => {
      component.assignDataFromStorage({
        Date: '02/03/2026',
        Reviewer: { OID: 10, Name: 'Nurse A' } as never,
        Cases: [buildRow()],
        PatientEncDetails: [],
        CasesLoaded: true,
        IsDirty: true,
        CurrentPage: 1,
        SortColumn: 'Location',
        SortAscending: false,
      });

      expect(component.sortColumn).toBe('Location');
      expect(component.sortAscending).toBeFalse();
      expect(component.saveDisabled()).toBeFalse();
    });
  });
  describe('additional coverage', () => {
    const lookup = {
      Name: 'Smith, Ann',
      OID: 7,
      SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
    };
    const emitLookup = (value: unknown): void =>
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next(value);

    describe('save guards', () => {
      it('should show a generic toast when there are no unsaved changes', () => {
        component.isDirty = false;
        expect(component.save()).toBeUndefined();
        expect(toastService.genericToast).toHaveBeenCalledWith(
          'No changes to save',
          'There are no unsaved changes to save.'
        );
        expect(hcmService.hCMPendingReviewSet).not.toHaveBeenCalled();
      });

      it('should refuse to save when a case has no reviewer', () => {
        component.pendingCases = [buildRow({ Reviewer: '  ' })];
        component.markDirty();
        expect(component.save()).toBeUndefined();
        expect(toastService.ErrorToast).toHaveBeenCalledWith(
          'Unable to save',
          'Reviewer must be assigned for all cases before saving.'
        );
        expect(hcmService.hCMPendingReviewSet).not.toHaveBeenCalled();
      });

      it('should toast an invalid date when the date becomes invalid between checks', () => {
        component.isDirty = true;
        const dateControl = component.theForm.get('Date');
        let reads = 0;
        Object.defineProperty(dateControl, 'invalid', { get: () => reads++ > 0, configurable: true });
        expect(component.save()).toBeUndefined();
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'The date is invalid.');
        expect(hcmService.hCMPendingReviewSet).not.toHaveBeenCalled();
      });

      it('should default nullable payload fields to null/false', () => {
        hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
        component.isDirty = true;
        component.theForm.get('Reviewer')?.setValue(undefined);
        component.pendingCases = [
          buildRow({ ReviewerTerm: undefined, OriginalReviewerTerm: undefined, Remove: undefined }),
        ];
        component.save();
        const payload: HCMPendingReview = hcmService.hCMPendingReviewSet.calls.mostRecent().args[0];
        expect(payload.Reviewer).toBeNull();
        expect(payload.Cases?.[0].Reviewer).toBeNull();
        expect(payload.Cases?.[0].OriginalReviewer).toBeNull();
        expect(payload.Cases?.[0].Remove).toBeFalse();
      });
    });

    describe('hasError / validationError', () => {
      it('should return false / empty for a missing field', () => {
        expect(component.hasError(null)).toBeFalse();
        expect(component.validationError(null)).toBe('');
      });

      it('should report required once the field is touched', () => {
        const dateControl = component.theForm.get('Date');
        dateControl?.setValue('');
        dateControl?.markAsTouched();
        expect(component.hasError(dateControl)).toBeTrue();
        expect(component.validationError(dateControl, 'Date')).toBe('Date is required');
        expect(component.validationError(dateControl)).toBe('Required');
      });

      it('should report required once the field is dirty', () => {
        const dateControl = component.theForm.get('Date');
        dateControl?.setValue('');
        dateControl?.markAsDirty();
        expect(component.hasError(dateControl)).toBeTrue();
        expect(component.validationError(dateControl, 'Date')).toBe('Date is required');
      });

      it('should defer to Utilities when required but pristine and untouched', () => {
        const dateControl = component.theForm.get('Date');
        dateControl?.setValue('');
        expect(component.hasError(dateControl)).toBeFalsy();
        expect(component.validationError(dateControl, 'Date')).toBe('Required');
      });
    });

    describe('sorting / paging edge cases', () => {
      it('should treat missing text values as empty when sorting', () => {
        component.pendingCases = [
          buildRow({ Location: undefined }),
          buildRow({ Location: 'B' }),
          buildRow({ Location: undefined }),
        ];
        component.toggleSort('Location');
        expect(component.pendingCases[2].Location).toBe('B');
      });

      it('should sort descending when toggled twice', () => {
        component.pendingCases = [buildRow({ PatientName: 'A' }), buildRow({ PatientName: 'B' })];
        component.toggleSort('PatientName');
        expect(component.sortAscending).toBeFalse();
        expect(component.pendingCases[0].PatientName).toBe('B');
        expect(component.sortIcon('PatientName')).toBe('si-arrow-down');
        expect(component.sortDirection('PatientName')).toBe('descending');
        expect(component.sortIcon('Location')).toBe('si-arrow-up-down');
        expect(component.sortDirection('Location')).toBe('none');
      });

      it('onPageChange should use detail.current when page is absent', () => {
        component.onPageChange({ detail: { current: 3 } } as never);
        expect(component.currentPage).toBe(3);
      });

      it('onPageChange should fall back to page one for a null event', () => {
        component.currentPage = 4;
        component.onPageChange(null);
        expect(component.currentPage).toBe(1);
      });

      it('updatePendingCount should cope with a null pendingCases', () => {
        component.pendingCases = null;
        component.markDirty();
        expect(component.visibleCases).toEqual([]);
        expect(component.pendingCount).toBe(0);
      });
    });

    describe('loadPendingCases edge cases', () => {
      it('should send reviewer OID 0 when no reviewer is selected', () => {
        component.theForm.get('Date')?.setValue('01/01/2026');
        component.theForm.get('Reviewer')?.setValue(null);
        component.loadPendingCases();
        expect(hcmService.hCMPendingReviewGet).toHaveBeenCalledWith('01-01-2026', 0);
      });

      it('should send reviewer OID 0 when the reviewer has no OID', () => {
        component.theForm.get('Date')?.setValue('01/01/2026');
        component.theForm.get('Reviewer')?.setValue({ Name: 'X' });
        component.loadPendingCases();
        expect(hcmService.hCMPendingReviewGet).toHaveBeenCalledWith('01-01-2026', 0);
      });

      it('should default every missing case field and drop removed cases', () => {
        component.theForm.get('Date')?.setValue('01/01/2026');
        hcmService.hCMPendingReviewGet.and.returnValue(
          of({ Cases: [{}, { Remove: true, PatientOID: 3, EncounterOID: 4 }] }) as never
        );
        component.loadPendingCases();
        expect(component.pendingCases.length).toBe(1);
        const row = component.pendingCases[0];
        expect(row.PatientName).toBe('');
        expect(row.EncounterNo).toBe('');
        expect(row.Location).toBe('');
        expect(row.StartDate).toBe('');
        expect(row.Reviewer).toBe('');
        expect(row.ReviewerTerm).toBeNull();
        expect(row.OriginalReviewerTerm).toBeNull();
        expect(row.Remove).toBeFalse();
        expect(row.PatientOID).toBe(0);
        expect(row.EncounterOID).toBe(0);
        expect(row.ReviewDate).toBe('');
        expect(row.ReviewOID).toBe(0);
        expect(row.ReviewSubOID).toBe(0);
        expect(component.selectedCase).toBe(row);
        expect(component.patientEncDetails).toEqual([
          { PatientOID: 0, EncounterOID: 0 },
          { PatientOID: 3, EncounterOID: 4 },
        ]);
      });

      it('should show the lock message popup and apply the cases only once it closes', () => {
        component.theForm.get('Date')?.setValue('01/01/2026');
        hcmService.hCMPendingReviewGet.and.returnValue(
          of({
            ReviewDate: '01-01-2026',
            LockMessages: ['<b>User A</b>', '', null],
            Cases: [{ PatientName: 'Doe', EncounterNumber: '1' }],
          }) as never
        );
        component.loadPendingCases();

        expect(modalService.show).toHaveBeenCalled();
        const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
        expect(options.initialState.message).toContain('Record(s) currently being processed by:');
        expect(options.initialState.message).toContain('&lt;b&gt;User A&lt;/b&gt;');
        expect(component.casesLoaded).toBeFalse();

        modalService.onHidden.emit();
        expect(component.casesLoaded).toBeTrue();
        expect(component.pendingCases.length).toBe(1);
        expect(component.pendingCases[0].ReviewDate).toBe('01-01-2026');
      });
    });

    describe('addCases edge cases', () => {
      beforeEach(() => {
        component.theForm.get('Date')?.setValue('02/02/2026');
        modalService.show.and.returnValue({ onHidden: new EventEmitter() } as never);
      });

      it('should mark the date touched and stop when no date is set', () => {
        component.theForm.get('Date')?.setValue('');
        component.addCases();
        expect(modalService.show).not.toHaveBeenCalled();
        expect(component.theForm.get('Date')?.touched).toBeTrue();
      });

      it('should pass reviewer OID 0 and fall back to lookup details when the response is sparse', () => {
        component.theForm.get('Reviewer')?.setValue(null);
        hcmService.hCMPendingReviewAddCase.and.returnValue(of({ EncounterNumber: 'E1', Location: 'L1' }) as never);
        component.addCases();
        emitLookup(lookup);

        expect(hcmService.hCMPendingReviewAddCase).toHaveBeenCalledWith(7, 55, '02-02-2026', 0);
        const row = component.pendingCases[0];
        expect(row.PatientName).toBe('Smith, Ann');
        expect(row.Reviewer).toBe('');
        expect(row.ReviewerTerm).toBeNull();
        expect(row.OriginalReviewerTerm).toBeNull();
        expect(row.StartDate).toBe('');
        expect(row.Remove).toBeFalse();
        expect(row.EncounterOID).toBe(55);
        expect(row.ReviewOID).toBe(0);
        expect(row.ReviewSubOID).toBe(0);
        expect(row.ReviewDate).toBe('02/02/2026');
        expect(encounterService.getEncounter).not.toHaveBeenCalled();
      });

      it('should default name and patient OID when neither source has them', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(of({ Location: 'L1' }) as never);
        component.addCases();
        emitLookup({ SelectedEncounter: { OID: 55 } });
        const row = component.pendingCases[0];
        expect(row.PatientName).toBe('');
        expect(row.PatientOID).toBe(0);
        expect(row.EncounterOID).toBe(55);
        // PatientOID is 0, so the encounter cannot be hydrated
        expect(encounterService.getEncounter).not.toHaveBeenCalled();
      });

      it('should toast a default message when the add response is empty', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(of(null) as never);
        component.addCases();
        emitLookup(lookup);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'The review could not be added.');
        expect(component.pendingCases.length).toBe(0);
      });

      it('should toast a default message when the server errors without a message', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(of({ Error: true }) as never);
        component.addCases();
        emitLookup(lookup);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'The review could not be added.');
      });

      it('should toast the error message when the add call fails', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(throwError(() => new Error('boom')));
        component.addCases();
        emitLookup(lookup);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'boom');
      });

      it('should toast with an undefined message when the error is empty', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(throwError(() => null));
        component.addCases();
        emitLookup(lookup);
        expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', undefined);
      });

      it('should stop listening once the lookup modal closes', () => {
        const onHidden = new EventEmitter();
        modalService.show.and.returnValue({ onHidden } as never);
        component.addCases();
        onHidden.emit();
        emitLookup(lookup);
        expect(hcmService.hCMPendingReviewAddCase).not.toHaveBeenCalled();
      });

      it('should leave the row blank when getEncounter returns nothing', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(of({ EncounterOID: 55 }) as never);
        encounterService.getEncounter.and.returnValue(of(null) as never);
        component.addCases();
        emitLookup(lookup);
        expect(encounterService.getEncounter).toHaveBeenCalled();
        expect(component.pendingCases[0].EncounterNo).toBe('');
        expect(component.pendingCases[0].Location).toBe('');
      });

      it('should keep an existing Encounter No. and only hydrate the missing Location', () => {
        hcmService.hCMPendingReviewAddCase.and.returnValue(of({ EncounterOID: 55, EncounterNumber: 'KEEP' }) as never);
        encounterService.getEncounter.and.returnValue(of({ Data: { AccountNo: 'NEW', Location: null } }) as never);
        component.addCases();
        emitLookup(lookup);
        expect(component.pendingCases[0].EncounterNo).toBe('KEEP');
        expect(component.pendingCases[0].Location).toBe('');
      });
    });

    describe('hydrateEncounterDetails', () => {
      it('should do nothing without an encounter OID', () => {
        component['hydrateEncounterDetails'](buildRow({ EncounterOID: 0 }));
        expect(encounterService.getEncounter).not.toHaveBeenCalled();
      });

      it('should fall back to empty strings when the encounter lacks the fields', () => {
        const row = buildRow({ EncounterNo: '', Location: '' });
        encounterService.getEncounter.and.returnValue(of({ Data: {} }) as never);
        component['hydrateEncounterDetails'](row);
        expect(row.EncounterNo).toBe('');
        expect(row.Location).toBe('');
      });
    });

    describe('confirmRemoveCase / removeCase edge cases', () => {
      it('should not remove when the modal has no content', () => {
        const row = buildRow();
        component.pendingCases = [row];
        modalService.show.and.returnValue({} as never);
        component.confirmRemoveCase(row);
        modalService.onHidden.emit();
        expect(row.Remove).toBeFalse();
      });

      it('should escape missing values as empty strings', () => {
        const row = buildRow({ PatientName: undefined, Location: 'A&B "x"' });
        modalService.show.and.returnValue({ content: {} } as never);
        component.confirmRemoveCase(row);
        const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
        expect(options.initialState.message).toContain('<strong>Patient:</strong> </div>');
        expect(options.initialState.message).toContain('A&amp;B &quot;x&quot;');
      });

      it('removeCase should still mark dirty when the row is not in the grid', () => {
        component.pendingCases = [buildRow()];
        component.removeCase(buildRow());
        expect(component.pendingCases[0].Remove).toBeFalse();
        expect(component.isDirty).toBeTrue();
      });
    });

    describe('storage edge cases', () => {
      it('assignDataFromStorage should fall back to defaults for missing fields', () => {
        component.assignDataFromStorage({} as never);
        expect(component.theForm.get('Date')?.value).toBe(moment().format('MM/DD/YYYY'));
        expect(component.theForm.get('Reviewer')?.value).toBeNull();
        expect(component.pendingCases).toEqual([]);
        expect(component.patientEncDetails).toEqual([]);
        expect(component.casesLoaded).toBeFalse();
        expect(component.isDirty).toBeFalse();
        expect(component.sortColumn).toBe('PatientName');
        expect(component.sortAscending).toBeTrue();
        expect(component.currentPage).toBe(1);
        expect(component.selectedCase).toBeNull();
      });

      it('getDataToStore should default the filter bar when the form is missing', () => {
        component.theForm = undefined;
        const state = component.getDataToStore();
        expect(state.Date).toBe('');
        expect(state.Reviewer).toBeNull();
      });

      it('getDataToStore should default empty form values', () => {
        component.theForm.get('Date')?.setValue(null);
        component.theForm.get('Reviewer')?.setValue(undefined);
        const state = component.getDataToStore();
        expect(state.Date).toBe('');
        expect(state.Reviewer).toBeNull();
      });
    });

    describe('onReviewerChange edge cases', () => {
      it('should treat a term without a name as clearing the reviewer', () => {
        const row = buildRow();
        component.onReviewerChange(row, {} as never);
        expect(row.Reviewer).toBe('');
        expect(component.isDirty).toBeTrue();
      });
    });
  });
});
