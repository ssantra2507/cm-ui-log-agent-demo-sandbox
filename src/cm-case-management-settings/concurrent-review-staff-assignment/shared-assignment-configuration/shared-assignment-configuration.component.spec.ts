import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { HCMService } from 'projects/cm-midas-api';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SharedAssignmentConfigurationComponent } from './shared-assignment-configuration.component';

describe('SharedAssignmentConfigurationComponent', () => {
  let component: SharedAssignmentConfigurationComponent;
  let fixture: ComponentFixture<SharedAssignmentConfigurationComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMStaffAssignMethodGet',
      'hCMStaffAssignMethodSet',
    ]);
    // An unset method: the form stays on its defaults, which is where the required-field tests start.
    hcmService.hCMStaffAssignMethodGet.and.returnValue(of(null) as never);
    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(
      of({
        Results: { Dict: [{ OID: 1, Name: 'Location' }, { OID: 2, Name: 'Attending Physician' }] },
      }) as never
    );
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'successToast',
      'ErrorToast',
    ]);

    await TestBed.configureTestingModule({
      imports: [SharedAssignmentConfigurationComponent, ReactiveFormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(SharedAssignmentConfigurationComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SharedAssignmentConfigurationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Second Assignment required message', () => {
    /** Picks "Two Encounter Fields", which is what reveals the second dropdown. */
    const assignOnTwoFields = (): void => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(1);
    };

    it('says nothing while the field has only just been revealed', () => {
      assignOnTwoFields();

      expect(component.showSecondAssignment).toBeTrue();
      expect(component.secondAssignmentError).toBe('');
    });

    it('reports "Required" once the field has been left empty', () => {
      assignOnTwoFields();
      component.onSecondAssignmentBlur();

      expect(component.secondAssignmentError).toBe('Required');
    });

    it('says nothing once the field is answered', () => {
      assignOnTwoFields();
      component.onSecondAssignmentBlur();
      component.onAssignmentFieldChange('SecondAssignment', 2);

      expect(component.secondAssignmentError).toBe('');
    });

    it('starts clean again after dropping back to one field', () => {
      assignOnTwoFields();
      component.onSecondAssignmentBlur();

      component.theForm.get('AssignBy').setValue('single');
      expect(component.secondAssignmentTouched).toBeFalse();

      // Back on two fields the field is unanswered again, but not by this user's doing.
      component.theForm.get('AssignBy').setValue('two');
      expect(component.secondAssignmentError).toBe('');
    });

    it('does not report the stored setup read back after a save as an empty field', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(
        of({
          MultipleAssignment: false,
          Assignments: [
            {
              SingleAssignment: { OID: 0 },
              FirstAssignment: { OID: 1 },
              SecondAssignment: { OID: 2 },
            },
          ],
        }) as never
      );
      hcmService.hCMStaffAssignMethodSet.and.returnValue(of(1) as never);
      component.onSecondAssignmentBlur();

      component.save().subscribe();

      expect(component.secondAssignmentTouched).toBeFalse();
      expect(component.secondAssignmentError).toBe('');
    });
  });

  describe('stored method', () => {
    const storedMethod = (multipleAssignment: boolean) =>
      of({
        MultipleAssignment: multipleAssignment,
        Assignments: [{ SingleAssignment: { OID: 2 }, FirstAssignment: { OID: 0 }, SecondAssignment: { OID: 0 } }],
      }) as never;

    beforeEach(() => {
      hcmService.hCMStaffAssignMethodSet.and.returnValue(of(1) as never);
    });

    it('leaves First Assignment empty on the initial load even with a site-wide method', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(storedMethod(false));

      component.ngOnInit();

      expect(component.theForm.get('FirstAssignment').value).toBeNull();
      expect(component.theForm.get('AssignBy').value).toBe('single');
    });

    it('fills First Assignment from a site-wide method read back after a save', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(storedMethod(false));

      component.save().subscribe();

      expect(component.theForm.get('FirstAssignment').value).toBe(2);
    });

    it('leaves First Assignment empty when the method read back after a save is per facility', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(storedMethod(true));

      component.save().subscribe();

      expect(component.theForm.get('FirstAssignment').value).toBeNull();
      expect(component.theForm.get('AssignBy').value).toBe('single');
    });
  });
});
