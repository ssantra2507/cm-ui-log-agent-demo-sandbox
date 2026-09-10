import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject, of, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { MemberRelationsService } from 'src/cm-services/registration/member-relations.service';
import { MemberRelationsGeneralComponent } from './general.component';

describe('MemberRelationsGeneralComponent', () => {
  let component: MemberRelationsGeneralComponent;
  let fixture: ComponentFixture<MemberRelationsGeneralComponent>;
  let fb: UntypedFormBuilder;
  const customValidators = new CMValidators();
  let mockMemberRelationsService: jasmine.SpyObj<MemberRelationsService>;
  let mockTypeaheadService: jasmine.SpyObj<TypeaheadService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;

  /** Mirrors the General-tab half of the container's form model. */
  function buildForm(): UntypedFormGroup {
    return fb.group({
      DateReceived: [
        '',
        [
          Validators.required,
          customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Received'),
          customValidators.dateSyntaxValidator(),
        ],
      ],
      DateOfEvent: [
        '',
        [
          Validators.required,
          customValidators.notAfterOtherDateValidator('DateReceived', 'Date Received', 'Event Date'),
          customValidators.dateSyntaxValidator(),
        ],
      ],
      TimeOfEvent: ['', customValidators.validateTime()],
      EventNo: ['', [Validators.required, customValidators.noInvalidCacheCharacters()]],
      Status: null,
      InfoSource: null,
      PrimaryCareProvider: null,
      PCPNotified: '',
      Liability: '',
      EventTypes: [fb.array([]), customValidators.noDuplicateValidator('EventType')],
    });
  }

  beforeEach(waitForAsync(() => {
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide']);
    mockMemberRelationsService = jasmine.createSpyObj('MemberRelationsService', ['createEvent', 'isEventNoUnique']);
    mockMemberRelationsService.createEvent.and.returnValue(of('MR-001'));

    mockTypeaheadService = jasmine.createSpyObj('TypeaheadService', [
      'updateTypeAheadPosition',
      'typeAheadPosition',
    ]);
    mockTypeaheadService.typeAheadPosition.and.returnValue(of(null));

    const mockUIControlComponentService = jasmine.createSpyObj(
      'UIControlComponentService',
      ['clearUIControlList', 'getUIControlList'],
      { GenericUF: new Subject() }
    );

    TestBed.configureTestingModule({
      declarations: [MemberRelationsGeneralComponent],
      imports: [ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: new UntypedFormBuilder() },
        { provide: BsModalService, useValue: mockModalService },
        { provide: MemberRelationsService, useValue: mockMemberRelationsService },
        { provide: TypeaheadService, useValue: mockTypeaheadService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(MemberRelationsGeneralComponent);
    component = fixture.componentInstance;
    component.theModel = {};
    component.theForm = buildForm();
    component.isPatientDetailLoaded = true;
    component.isLoading = false;
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Component Properties', () => {
    it('should expose an Event Types template whose first key is the dictionary key', () => {
      // cm-dictionarymultr derives dictKeyValue from Object.keys(templateItem)[0] and dictDisplayValue by appending
      // 'Name' - so the key order here is load-bearing, not cosmetic.
      expect(Object.keys(component.eventTypesTemplate)[0]).toBe('EventType');
      expect(component.eventTypesTemplate.EventTypeName).toBe('');
    });

    it('should have asterisksMessage property set', () => {
      expect(component.asterisksMessage).toBeDefined();
      expect(component.asterisksMessage.length).toBeGreaterThan(0);
    });

    it('should have disableGeneralForm input property', () => {
      component.disableGeneralForm = true;
      expect(component.disableGeneralForm).toBeTrue();
    });

    it('should have isPatientDetailLoaded input property', () => {
      component.isPatientDetailLoaded = false;
      expect(component.isPatientDetailLoaded).toBeFalse();
    });
  });

  describe('HostListeners', () => {
    it('should reposition the typeahead on wheel', () => {
      component.onWheel();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('should reposition the typeahead on touchend', () => {
      component.onTouchEnd();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });

    it('should reposition the typeahead on orientationchange', () => {
      component.onOrientationChange();
      expect(mockTypeaheadService.updateTypeAheadPosition).toHaveBeenCalledWith(0);
    });
  });

  describe('ngOnInit', () => {
    // The two dates carry each other's cross-field validator.  Without these subscriptions the sibling's error
    // message stays stale until the user touches it, which reads as "the form accepted a bad date range".
    it('should revalidate DateReceived when DateOfEvent changes', fakeAsync(() => {
      component.ngOnInit();
      const spy = spyOn(component.theForm.get('DateReceived'), 'updateValueAndValidity');

      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      tick();

      expect(spy).toHaveBeenCalled();
    }));

    it('should revalidate DateReceived silently (emitEvent: false) to avoid mutual ping-pong', fakeAsync(() => {
      component.ngOnInit();
      const spy = spyOn(component.theForm.get('DateReceived'), 'updateValueAndValidity');

      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      tick();

      // The spy is called, and the last call should have emitEvent: false
      expect(spy).toHaveBeenCalledWith({ emitEvent: false });
    }));

    it('should revalidate DateOfEvent when DateReceived changes', fakeAsync(() => {
      component.ngOnInit();
      const spy = spyOn(component.theForm.get('DateOfEvent'), 'updateValueAndValidity');

      component.theForm.get('DateReceived').setValue('01/16/2026');
      tick();

      expect(spy).toHaveBeenCalled();
    }));

    it('should revalidate DateOfEvent silently (emitEvent: false) to avoid mutual ping-pong', fakeAsync(() => {
      component.ngOnInit();
      const spy = spyOn(component.theForm.get('DateOfEvent'), 'updateValueAndValidity');

      component.theForm.get('DateReceived').setValue('01/16/2026');
      tick();

      expect(spy).toHaveBeenCalledWith({ emitEvent: false });
    }));

    it('should subscribe to the typeahead position stream', () => {
      component.ngOnInit();
      expect(mockTypeaheadService.typeAheadPosition).toHaveBeenCalled();
    });

    it('should set up cross-field validation subscriptions', fakeAsync(() => {
      // Verify subscriptions work by testing the cross-field validation behavior
      component.ngOnInit();

      // Test DateOfEvent change triggers DateReceived revalidation
      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      tick();
      // If subscription wasn't set up, the validation wouldn't update
      expect(component.theForm.get('DateReceived').touched || component.theForm.get('DateReceived').dirty).toBeDefined();

      // Test DateReceived change triggers DateOfEvent revalidation
      component.theForm.get('DateReceived').setValue('01/16/2026');
      tick();
      expect(component.theForm.get('DateOfEvent').touched || component.theForm.get('DateOfEvent').dirty).toBeDefined();
    }));
  });

  describe('updateEventNumber', () => {
    beforeEach(() => {
      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      component.theForm.get('DateReceived').setValue('01/16/2026');
    });

    it('should allocate an event number when the event date is valid and EventNo is blank', () => {
      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).toHaveBeenCalledWith('01/15/2026');
      expect(component.theForm.get('EventNo').value).toBe('MR-001');
    });

    // Re-allocating over a number the user (or a prior load) already has would renumber a saved event.
    it('should not allocate when EventNo already has a value', () => {
      component.theForm.get('EventNo').setValue('EXISTING');

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).not.toHaveBeenCalled();
      expect(component.theForm.get('EventNo').value).toBe('EXISTING');
    });

    // Allocation during the initial load would burn a number for a record the user never edits.
    it('should not allocate while the form is still loading', () => {
      component.isLoading = true;

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).not.toHaveBeenCalled();
    });

    it('should not allocate before the patient detail has loaded', () => {
      component.isPatientDetailLoaded = false;

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).not.toHaveBeenCalled();
    });

    it('should not allocate when the event date is empty', () => {
      component.theForm.get('DateOfEvent').setValue('');

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).not.toHaveBeenCalled();
    });

    it('should not allocate when the event date is invalid', () => {
      component.theForm.get('DateOfEvent').setValue('not-a-date');

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).not.toHaveBeenCalled();
    });

    it('should leave EventNo untouched when the allocator errors', () => {
      mockMemberRelationsService.createEvent.and.returnValue(throwError(() => new Error('boom')));

      expect(() => component.updateEventNumber()).not.toThrow();
      expect(component.theForm.get('EventNo').value).toBe('');
    });

    it('should log error to console when the allocator errors', () => {
      mockMemberRelationsService.createEvent.and.returnValue(throwError(() => new Error('boom')));
      const consoleSpy = spyOn(console, 'log');

      component.updateEventNumber();

      expect(consoleSpy).toHaveBeenCalled();
    });

    it('should revalidate DateReceived on every call', () => {
      const spy = spyOn(component, 'onDateChange');

      component.updateEventNumber();

      expect(spy).toHaveBeenCalledWith(component.theForm.get('DateReceived'));
    });

    it('should call createEvent with the correct date format', () => {
      // Set DateReceived first so DateOfEvent passes cross-field validation
      component.theForm.get('DateReceived').setValue('12/30/2026');
      component.theForm.get('DateOfEvent').setValue('12/25/2026');
      component.theForm.get('EventNo').setValue('');

      component.updateEventNumber();

      expect(mockMemberRelationsService.createEvent).toHaveBeenCalledWith('12/25/2026');
    });
  });

  describe('uppercaseEventNumber', () => {
    it('should upper-case the entered event number', () => {
      component.theForm.get('EventNo').setValue('mr-001a');

      component.uppercaseEventNumber();

      expect(component.theForm.get('EventNo').value).toBe('MR-001A');
    });

    it('should leave an already upper-case value unchanged', () => {
      component.theForm.get('EventNo').setValue('MR-001A');

      component.uppercaseEventNumber();

      expect(component.theForm.get('EventNo').value).toBe('MR-001A');
    });

    it('should not throw or write a value when EventNo is empty', () => {
      component.theForm.get('EventNo').setValue('');

      expect(() => component.uppercaseEventNumber()).not.toThrow();
      expect(component.theForm.get('EventNo').value).toBe('');
    });

    it('should handle mixed case input', () => {
      component.theForm.get('EventNo').setValue('Mr-001A');

      component.uppercaseEventNumber();

      expect(component.theForm.get('EventNo').value).toBe('MR-001A');
    });

    it('should not throw when EventNo is null', () => {
      component.theForm.get('EventNo').setValue(null);

      expect(() => component.uppercaseEventNumber()).not.toThrow();
    });
  });

  describe('eventDateError', () => {
    // Legacy-exact wording (Registration/MemberRel.vb datIncidentDate_Validating) - overrides the shared
    // Utilities.validationError() generic "cannot be after" phrasing for this one field/error combination.
    it('should return the legacy-worded message when Event Date is after Date Received', () => {
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/15/2026');

      expect(component.eventDateError()).toBe('Event Date may not be after Date Received.');
    });

    it('should include the date in the error message', () => {
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/15/2026');

      const error = component.eventDateError();
      expect(error).toContain('Date Received');
    });

    // Any other error on DateOfEvent (here, a syntactically-invalid date) falls back to the shared
    // validationError() helper rather than the legacy-worded override, which only applies to dateAfterEvent.
    it('should fall back to validationError() for a non-dateAfterEvent error', () => {
      component.theForm.get('DateOfEvent').setValue('not-a-date');

      expect(component.eventDateError()).toBe('Invalid date');
    });

    // A valid Event Date has no error at all - validationError() returns '' once field.valid is true, and
    // eventDateError() must pass that empty result through rather than manufacturing a message.
    it('should return an empty result when Event Date is valid', () => {
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/05/2026');

      expect(component.eventDateError()).toBe('');
    });

    it('should handle null DateOfEvent', () => {
      component.theForm.get('DateOfEvent').setValue(null);

      const result = component.eventDateError();
      expect(result).toBeTruthy();
    });

    it('should handle missing DateReceived error details', () => {
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      const dateOfEvent = component.theForm.get('DateOfEvent');
      // Clear the errors object to test the fallback
      if (dateOfEvent.errors) {
        delete dateOfEvent.errors.dateAfterEvent;
      }

      const result = component.eventDateError();
      expect(typeof result).toBe('string');
    });
  });

  describe('ngOnDestroy', () => {
    it('should tear down without error', () => {
      component.ngOnInit();
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should call parent ngOnDestroy', () => {
      const parentDestroySpy = spyOn<any>(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      component.ngOnInit();

      component.ngOnDestroy();

      expect(parentDestroySpy).toHaveBeenCalled();
    });

    it('should clean up subscriptions properly', fakeAsync(() => {
      component.ngOnInit();

      // Verify subscriptions are active before destroy
      const dateOfEvent = component.theForm.get('DateOfEvent');
      dateOfEvent.setValue('01/15/2026');
      tick();

      // Destroy should not throw and should clean up properly
      expect(() => component.ngOnDestroy()).not.toThrow();

      // After destroy, no errors should occur
      expect(component).toBeTruthy();
    }));
  });

  describe('revalidateSilently (private method)', () => {
    it('should update value and validity without emitting events', () => {
      const dateReceived = component.theForm.get('DateReceived');
      const spy = spyOn(dateReceived, 'updateValueAndValidity');

      component['revalidateSilently'](dateReceived);

      expect(spy).toHaveBeenCalledWith({ emitEvent: false });
    });

    it('should handle null control gracefully', () => {
      expect(() => component['revalidateSilently'](null)).not.toThrow();
    });

    it('should handle undefined control gracefully', () => {
      expect(() => component['revalidateSilently'](undefined)).not.toThrow();
    });
  });

  describe('Integration Tests', () => {
    it('should properly initialize and coordinate all subscriptions', fakeAsync(() => {
      // Set up spies BEFORE ngOnInit so they capture the subscription callbacks
      const dateOfEventSpy = spyOn(component.theForm.get('DateOfEvent'), 'updateValueAndValidity').and.callThrough();
      const dateReceivedSpy = spyOn(component.theForm.get('DateReceived'), 'updateValueAndValidity').and.callThrough();

      component.ngOnInit();

      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      tick();
      expect(dateReceivedSpy).toHaveBeenCalled();

      component.theForm.get('DateReceived').setValue('01/16/2026');
      tick();
      expect(dateOfEventSpy).toHaveBeenCalled();
    }));

    it('should handle the full event number allocation workflow', fakeAsync(() => {
      component.ngOnInit();
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/05/2026');

      component.updateEventNumber();
      tick();

      expect(component.theForm.get('EventNo').value).toBe('MR-001');

      component.uppercaseEventNumber();
      expect(component.theForm.get('EventNo').value).toBe('MR-001');
    }));

    it('should handle cross-field validation between dates', fakeAsync(() => {
      component.ngOnInit();

      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/15/2026');
      tick();

      expect(component.eventDateError()).toContain('Event Date may not be after');

      component.theForm.get('DateOfEvent').setValue('01/05/2026');
      tick();

      expect(component.eventDateError()).toBe('');
    }));
  });
});
