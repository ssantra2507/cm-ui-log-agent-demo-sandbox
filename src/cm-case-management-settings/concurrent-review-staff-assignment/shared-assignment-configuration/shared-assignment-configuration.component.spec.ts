import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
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

  describe('First Assignment required message', () => {
    it('says nothing until the field has been left', () => {
      expect(component.firstAssignmentError).toBe('');
    });

    it('reports "Required" once the field has been left empty', () => {
      component.onFirstAssignmentBlur();
      expect(component.firstAssignmentTouched).toBeTrue();
      expect(component.firstAssignmentError).toBe('Required');
    });

    it('says nothing once the field is answered', () => {
      component.onFirstAssignmentBlur();
      component.onAssignmentFieldChange('FirstAssignment', '1');
      expect(component.firstAssignmentError).toBe('');
    });

    it('reportUnanswered flags both dropdowns', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.reportUnanswered();
      expect(component.firstAssignmentError).toBe('Required');
      expect(component.secondAssignmentError).toBe('Required');
    });

    it('second assignment says nothing on a single-field setup even when touched', () => {
      component.reportUnanswered();
      expect(component.showSecondAssignment).toBeFalse();
      expect(component.secondAssignmentError).toBe('');
    });
  });

  describe('getters without a form', () => {
    it('fall back safely', () => {
      component.theForm = undefined as never;
      expect(component.assignByMode).toBeUndefined();
      expect(component.showSecondAssignment).toBeFalse();
      expect(component.secondAssignmentError).toBe('');
      expect(component.firstAssignmentError).toBe('');
      expect(component.secondAssignmentOptions.length).toBe(2);
      expect(component.secondAssignmentOptionsKey).toEqual(['']);
    });
  });

  describe('second assignment options', () => {
    it('excludes the field chosen first', () => {
      component.onAssignmentFieldChange('FirstAssignment', 1);
      expect(component.secondAssignmentOptions.map((o) => o.key)).toEqual([2]);
      expect(component.secondAssignmentOptionsKey).toEqual(['1']);
    });

    it('offers every field when nothing is chosen first', () => {
      expect(component.secondAssignmentOptions.map((o) => o.key)).toEqual([1, 2]);
      expect(component.secondAssignmentOptionsKey).toEqual(['']);
    });
  });

  describe('onAssignmentFieldChange', () => {
    it('writes the number and marks the form dirty', () => {
      component.onAssignmentFieldChange('SecondAssignment', '2');
      expect(component.theForm.get('SecondAssignment').value).toBe(2);
      expect(component.isDirty).toBeTrue();
    });

    it('writes null for a cleared field', () => {
      component.onAssignmentFieldChange('FirstAssignment', 1);
      component.onAssignmentFieldChange('FirstAssignment', null);
      expect(component.theForm.get('FirstAssignment').value).toBeNull();
    });

    it('drops a second assignment that the new first assignment takes', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('SecondAssignment').setValue(2);
      component.onAssignmentFieldChange('FirstAssignment', 2);
      expect(component.theForm.get('SecondAssignment').value).toBeNull();
    });

    it('keeps a second assignment that differs from the first', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('SecondAssignment').setValue(2);
      component.onAssignmentFieldChange('FirstAssignment', 1);
      expect(component.theForm.get('SecondAssignment').value).toBe(2);
    });

    it('does not touch the second assignment when the second itself changes', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(2);
      component.onAssignmentFieldChange('SecondAssignment', 2);
      expect(component.theForm.get('SecondAssignment').value).toBe(2);
    });
  });

  describe('validation', () => {
    it('requires the first assignment', () => {
      expect(component.theForm.errors).toEqual({ firstAssignmentRequired: true });
      expect(component.saveDisabled).toBeTrue();
      expect(component.saveIncomplete).toBeTrue();
    });

    it('is valid with one field chosen', () => {
      component.theForm.get('FirstAssignment').setValue(1);
      expect(component.theForm.errors).toBeNull();
      expect(component.saveDisabled).toBeFalse();
      expect(component.saveIncomplete).toBeFalse();
    });

    it('requires the second assignment on two fields', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(1);
      expect(component.theForm.errors).toEqual({ secondAssignmentRequired: true });
    });

    it('rejects the same field twice', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(1);
      component.theForm.get('SecondAssignment').setValue(1);
      expect(component.theForm.errors).toEqual({ duplicateAssignment: true });
    });

    it('is valid with two different fields', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(1);
      component.theForm.get('SecondAssignment').setValue(2);
      expect(component.theForm.errors).toBeNull();
    });

    it('validator tolerates a group without controls', () => {
      expect(component['configurationValidator'](new FormGroup({}))).toEqual({ firstAssignmentRequired: true });
    });
  });

  describe('getConfiguration', () => {
    it('writes a single field as SingleAssignment', () => {
      component.theForm.get('FirstAssignment').setValue(1);
      expect(component.getConfiguration()).toEqual({
        MultipleAssignment: false,
        Assignments: [
          {
            Facility: { OID: 1, Name: null },
            SingleAssignment: { OID: 1, Name: 'Location' },
            FirstAssignment: { OID: 0, Name: null },
            SecondAssignment: { OID: 0, Name: null },
          },
        ],
      });
    });

    it('writes two fields as First/SecondAssignment', () => {
      component.theForm.get('AssignBy').setValue('two');
      component.theForm.get('FirstAssignment').setValue(1);
      component.theForm.get('SecondAssignment').setValue(2);
      expect(component.getConfiguration().Assignments[0]).toEqual({
        Facility: { OID: 1, Name: null },
        SingleAssignment: { OID: 0, Name: null },
        FirstAssignment: { OID: 1, Name: 'Location' },
        SecondAssignment: { OID: 2, Name: 'Attending Physician' },
      });
    });
  });

  describe('loading', () => {
    it('loads the options without filling the form', () => {
      expect(component.assignmentFieldsLoaded).toBeTrue();
      expect(component.assignmentFieldOptions.length).toBe(2);
      expect(toastService.ErrorToast).not.toHaveBeenCalled();
    });

    it('toasts when no assignment fields are available', () => {
      spyOn(console, 'warn');
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }) as never);
      component.ngOnInit();
      expect(component.assignmentFieldOptions).toEqual([]);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('No assignment fields are available', jasmine.any(String));
    });

    it('toasts when the assignment method read fails', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(throwError(() => new Error('x')) as never);
      component.assignmentFieldsLoaded = false;
      component.ngOnInit();
      expect(component.assignmentFieldsLoaded).toBeTrue();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Failed to load the assignment configuration',
        'Please try again.'
      );
    });
  });

  describe('save', () => {
    beforeEach(() => {
      hcmService.hCMStaffAssignMethodSet.and.returnValue(of(1) as never);
    });

    it('posts the configuration and marks the form pristine', () => {
      component.onAssignmentFieldChange('FirstAssignment', 1);
      component.save().subscribe();
      expect(hcmService.hCMStaffAssignMethodSet).toHaveBeenCalledWith(component.getConfiguration());
      expect(component.isDirty).toBeFalse();
    });

    it('leaves the form on its defaults when the method read back is null', () => {
      component.save().subscribe();
      expect(component.theForm.get('FirstAssignment').value).toBeNull();
      expect(component.theForm.get('AssignBy').value).toBe('single');
    });

    it('leaves the form on its defaults when the method has no assignments', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: false, Assignments: [] }) as never);
      component.save().subscribe();
      expect(component.theForm.get('FirstAssignment').value).toBeNull();
    });

    it('fills a two-field method and marks it pristine afterwards', fakeAsync(() => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(
        of({
          MultipleAssignment: false,
          Assignments: [{ SingleAssignment: { OID: 0 }, FirstAssignment: { OID: 1 }, SecondAssignment: { OID: 2 } }],
        }) as never
      );
      component.save().subscribe();
      component.theForm.markAsDirty();
      tick();
      expect(component.theForm.get('AssignBy').value).toBe('two');
      expect(component.theForm.get('FirstAssignment').value).toBe(1);
      expect(component.theForm.get('SecondAssignment').value).toBe(2);
      expect(component.theForm.pristine).toBeTrue();
    }));

    it('fills a two-field method with a missing second term as null', fakeAsync(() => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(
        of({ MultipleAssignment: false, Assignments: [{ FirstAssignment: { OID: 1 } }] }) as never
      );
      component.save().subscribe();
      tick();
      expect(component.theForm.get('AssignBy').value).toBe('two');
      expect(component.theForm.get('SecondAssignment').value).toBeNull();
    }));

    it('fills a single-field method with no second value', fakeAsync(() => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(
        of({ MultipleAssignment: false, Assignments: [{ SingleAssignment: { OID: 2 } }] }) as never
      );
      component.save().subscribe();
      tick();
      expect(component.theForm.get('AssignBy').value).toBe('single');
      expect(component.theForm.get('FirstAssignment').value).toBe(2);
      expect(component.theForm.get('SecondAssignment').value).toBeNull();
    }));
  });
});
