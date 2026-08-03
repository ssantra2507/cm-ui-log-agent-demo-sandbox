import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, BehaviorSubject } from 'rxjs';
import { HCMPendingReview, HCMService } from 'projects/cm-midas-api';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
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
    ]);
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHidden: new EventEmitter(),
      onHide: new EventEmitter(),
    });
    patientService = jasmine.createSpyObj<PatientService>('PatientService', [], {
      patientLookupDetails: new BehaviorSubject(null),
    });
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'successToast',
      'ErrorToast',
    ]);

    await TestBed.configureTestingModule({
      imports: [StaffWorklistPendingReviewsComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: BsModalService, useValue: modalService },
        { provide: PatientService, useValue: patientService },
        { provide: ToastNotificationService, useValue: toastService },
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

  it('pendingCount should reflect the number of non-removed cases', () => {
    expect(component.pendingCount).toBe(0);
    component.pendingCases = [buildRow(), buildRow({ Remove: true }), buildRow()];
    component.markDirty();
    expect(component.pendingCount).toBe(2);
    expect(component.visibleCases.length).toBe(2);
  });

  describe('loadPendingCases', () => {
    it('should not call the API when no date is set', () => {
      component.loadPendingCases();
      expect(hcmService.hCMPendingReviewGet).not.toHaveBeenCalled();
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

    it('insertCase should add a blank row below the index and mark dirty', () => {
      component.insertCase(0);
      expect(component.pendingCases.length).toBe(3);
      expect(component.pendingCases[1].ReviewOID).toBe(0);
      expect(component.isDirty).toBeTrue();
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

    it('copyCase should fill the clipboard and mark dirty', () => {
      component.copyCase(component.pendingCases[0]);
      expect(component.clipboardEmpty).toBeFalse();
      expect(component.isDirty).toBeTrue();
    });

    it('cutCase should copy to clipboard then mark the row removed', () => {
      const target = component.pendingCases[0];
      component.cutCase(target);
      expect(component.clipboardEmpty).toBeFalse();
      expect(target.Remove).toBeTrue();
      expect(component.visibleCases).not.toContain(target);
    });

    it('pasteCase should do nothing when clipboard is empty', () => {
      const before = component.pendingCases.length;
      component.pasteCase(0);
      expect(component.pendingCases.length).toBe(before);
    });

    it('pasteCase should insert the clipboard row below the index', () => {
      component.copyCase(component.pendingCases[0]);
      const before = component.pendingCases.length;
      component.pasteCase(0);
      expect(component.pendingCases.length).toBe(before + 1);
      expect(component.isDirty).toBeTrue();
    });
  });

  describe('menu toggle', () => {
    it('toggleActions should open then close the same row', () => {
      const evt = new Event('click');
      const row = buildRow();
      component.toggleActions(1, row, evt);
      expect(component.openActionsIndex).toBe(1);
      expect(component.selectedCase).toBe(row);
      component.toggleActions(1, row, evt);
      expect(component.openActionsIndex).toBeNull();
    });

    it('closeActions should clear the open index', () => {
      component.openActionsIndex = 2;
      component.closeActions();
      expect(component.openActionsIndex).toBeNull();
    });

    it('onDocumentClick should close an open menu', () => {
      component.openActionsIndex = 0;
      component.onDocumentClick();
      expect(component.openActionsIndex).toBeNull();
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
  });

  describe('save', () => {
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

    it('should send an empty ReviewDate when no date is set', () => {
      hcmService.hCMPendingReviewSet.and.returnValue(of(1) as never);
      component.pendingCases = [buildRow()];
      component.save();
      const payload: HCMPendingReview = hcmService.hCMPendingReviewSet.calls.mostRecent().args[0];
      expect(payload.ReviewDate).toBe('');
    });
  });

  describe('loadPendingCases falsy response', () => {
    it('should leave state untouched when the response is falsy', () => {
      component.theForm.get('Date')?.setValue('01/01/2026');
      component.pendingCases = [buildRow()];
      component.casesLoaded = false;
      hcmService.hCMPendingReviewGet.and.returnValue(of(null) as never);

      component.loadPendingCases();

      expect(component.pendingCases.length).toBe(1);
      expect(component.casesLoaded).toBeFalse();
    });
  });

  describe('addCases', () => {
    it('should open the patient lookup modal', () => {
      component.addCases();
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should add a case row when an encounter is selected', () => {
      component.addCases();
      const before = component.pendingCases.length;
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'Smith, Ann',
        OID: 7,
        SelectedEncounter: { OID: 55, FacilityName: 'ER', StartDate: '02/02/2026' },
      });
      expect(component.pendingCases.length).toBe(before + 1);
      expect(component.pendingCases[0].PatientName).toBe('Smith, Ann');
      expect(component.pendingCases[0].EncounterOID).toBe(55);
      expect(component.selectedCase).toBe(component.pendingCases[0]);
      expect(component.isDirty).toBeTrue();
    });

    it('should ignore a selection without an encounter OID', () => {
      component.addCases();
      const before = component.pendingCases.length;
      (patientService.patientLookupDetails as BehaviorSubject<unknown>).next({
        Name: 'No Enc',
        SelectedEncounter: null,
      });
      expect(component.pendingCases.length).toBe(before);
    });
  });

  describe('openReviewerLookup', () => {
    it('should open the dictionary modal and set the selected case', () => {
      const dictRef = { content: { selectedData: [{ Name: 'Nurse Z' }] } };
      modalService.show.and.returnValue(dictRef as never);
      const row = buildRow({ Reviewer: 'Nurse A' });
      const evt = new Event('click');

      component.openReviewerLookup(row, evt);
      expect(component.selectedCase).toBe(row);
      expect(modalService.show).toHaveBeenCalled();

      modalService.onHide.emit();
      expect(row.Reviewer).toBe('Nurse Z');
      expect(component.isDirty).toBeTrue();
    });

    it('should not change the reviewer when nothing is selected', () => {
      const dictRef = { content: { selectedData: [] } };
      modalService.show.and.returnValue(dictRef as never);
      const row = buildRow({ Reviewer: 'Nurse A' });
      component.isDirty = false;

      component.openReviewerLookup(row, new Event('click'));
      modalService.onHide.emit();

      expect(row.Reviewer).toBe('Nurse A');
      expect(component.isDirty).toBeFalse();
    });
  });

  describe('ngOnDestroy', () => {
    it('should not throw when destroyed', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
