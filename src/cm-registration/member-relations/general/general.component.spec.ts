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
          customValidators.noFutureDateValidator(),
          customValidators.notBeforeOtherDateValidator('DateOfEvent', 'Event Date', 'Date Received'),
          customValidators.dateSyntaxValidator(),
        ],
      ],
      DateOfEvent: [
        '',
        [
          Validators.required,
          customValidators.noFutureDateValidator(),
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

  it('should expose an Event Types template whose first key is the dictionary key', () => {
    // cm-dictionarymultr derives dictKeyValue from Object.keys(templateItem)[0] and dictDisplayValue by appending
    // 'Name' - so the key order here is load-bearing, not cosmetic.
    expect(Object.keys(component.eventTypesTemplate)[0]).toBe('EventType');
    expect(component.eventTypesTemplate.EventTypeName).toBe('');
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

    it('should revalidate DateOfEvent when DateReceived changes', fakeAsync(() => {
      component.ngOnInit();
      const spy = spyOn(component.theForm.get('DateOfEvent'), 'updateValueAndValidity');

      component.theForm.get('DateReceived').setValue('01/16/2026');
      tick();

      expect(spy).toHaveBeenCalled();
    }));

    it('should subscribe to the typeahead position stream', () => {
      component.ngOnInit();
      expect(mockTypeaheadService.typeAheadPosition).toHaveBeenCalled();
    });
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

    it('should revalidate DateReceived on every call', () => {
      const spy = spyOn(component.theForm.get('DateReceived'), 'updateValueAndValidity');

      component.updateEventNumber();

      expect(spy).toHaveBeenCalled();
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
  });

  describe('eventDateError', () => {
    // Legacy-exact wording (Registration/MemberRel.vb datIncidentDate_Validating) - overrides the shared
    // Utilities.validationError() generic "cannot be after" phrasing for this one field/error combination.
    it('should return the legacy-worded message when Event Date is after Date Received', () => {
      component.theForm.get('DateReceived').setValue('01/10/2026');
      component.theForm.get('DateOfEvent').setValue('01/15/2026');

      expect(component.eventDateError()).toBe('Event Date may not be after Date Received.');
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
  });

  describe('ngOnDestroy', () => {
    it('should tear down without error', () => {
      component.ngOnInit();
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
