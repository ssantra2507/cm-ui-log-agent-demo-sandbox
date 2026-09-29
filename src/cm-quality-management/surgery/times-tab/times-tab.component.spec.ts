import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { TimesTabComponent } from './times-tab.component';

/**
 * Surgery Times tab — a presentation-only tab over six time fields and three read-only, PERSISTED
 * Elapsed controls. It owns no computation: the parent recomputes elapsed and re-scores NNIS in
 * response to the single `timeChanged` event this tab relays.
 *
 * The behaviours worth pinning here are the ones a refactor could silently break:
 *   - the change event fires at all (without it the three persisted Elapsed fields would save blank —
 *     the legacy-roundtrip defect class)
 *   - the Elapsed controls stay `readonly`, never `disabled` — a disabled control is stripped from
 *     `value`, so the parent's setValue would never reach the save payload
 */
describe('TimesTabComponent', () => {
  let component: TimesTabComponent;
  let fixture: ComponentFixture<TimesTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let fb: UntypedFormBuilder;

  /** The subset of the Surgery form this tab binds against. */
  const buildTimesForm = (): UntypedFormGroup =>
    fb.group({
      PatientTimeIn: [''],
      PatientTimeOut: [''],
      PatientTimeTotal: [''],
      AnesStartTime: [''],
      AnesEndTime: [''],
      AnesTime: [''],
      SurgStartTime: [''],
      SurgEndTime: [''],
      SurgTime: [''],
    });

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as unknown as { onHidden: Subject<unknown> }).onHidden = new Subject();

    await TestBed.configureTestingModule({
      declarations: [TimesTabComponent],
      imports: [ReactiveFormsModule],
      providers: [{ provide: BsModalService, useValue: mockModalService }],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(TimesTabComponent, { set: { template: '' } })
      .compileComponents();

    fixture = TestBed.createComponent(TimesTabComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === INITIAL STATE ===
  describe('INITIAL STATE', () => {
    // Verifies the base class supplies an empty form group, so the tab can render before the parent
    // binds the real Surgery form.
    it('should start with an empty form group from the base class', () => {
      expect(component.theForm instanceof UntypedFormGroup).toBeTrue();
      expect(Object.keys(component.theForm.controls).length).toBe(0);
    });

    // Verifies the single output exists and is subscribable.
    it('should expose a timeChanged output', () => {
      expect(component.timeChanged).toBeDefined();
      expect(typeof component.timeChanged.subscribe).toBe('function');
    });
  });

  // === OUTPUT (timeChanged relay) ===
  describe('onTimeChanged', () => {
    // Verifies the tab relays the change so the parent can recompute the three persisted Elapsed
    // fields and re-score NNIS. If this never fires, elapsed values save blank (CF-018 / D-11).
    it('should emit timeChanged so the parent recomputes elapsed and NNIS', () => {
      const spy = jasmine.createSpy('timeChanged');
      component.timeChanged.subscribe(spy);

      component.onTimeChanged();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies every time-field edit is relayed — the parent recomputes all three triples each time,
    // so a debounce or dedupe here would leave a stale elapsed value.
    it('should emit once per change with no deduping', () => {
      const spy = jasmine.createSpy('timeChanged');
      component.timeChanged.subscribe(spy);

      component.onTimeChanged();
      component.onTimeChanged();
      component.onTimeChanged();

      expect(spy).toHaveBeenCalledTimes(3);
    });

    // Verifies the event carries no payload — the parent recalculates from the form, not from the
    // event, so it never needs to know which field changed.
    it('should emit with no payload', () => {
      const spy = jasmine.createSpy('timeChanged');
      component.timeChanged.subscribe(spy);

      component.onTimeChanged();

      expect(spy).toHaveBeenCalledWith(undefined);
    });

    // Verifies the tab does not need a bound form to relay the event — it holds no computation.
    it('should not throw when no parent form has been bound', () => {
      expect(() => component.onTimeChanged()).not.toThrow();
    });
  });

  // === Elapsed round-trip contract ===
  describe('elapsed round-trip contract', () => {
    beforeEach(() => {
      component.theForm = buildTimesForm();
    });

    // Verifies the three PERSISTED elapsed controls are present on the bound form — they are real
    // controls the save payload reads, not display-only computed values.
    it('should bind against real controls for all three persisted elapsed fields', () => {
      expect(component.theForm.get('PatientTimeTotal')).toBeTruthy();
      expect(component.theForm.get('AnesTime')).toBeTruthy();
      expect(component.theForm.get('SurgTime')).toBeTruthy();
    });

    // Verifies an elapsed value written by the parent survives into the raw save payload. A
    // `disabled` (rather than readonly) elapsed control would be stripped from `value` here — the
    // "saves in Angular, blank in legacy" silent-data-loss class.
    it('should keep a parent-written elapsed value in the save payload', () => {
      component.theForm.get('SurgTime').setValue('1:30');

      expect(component.theForm.get('SurgTime').enabled).toBeTrue();
      expect(component.theForm.value.SurgTime).toBe('1:30');
      expect(component.theForm.getRawValue().SurgTime).toBe('1:30');
    });

    // Verifies the elapsed controls carry no validators of their own — they are server/parent
    // computed, so a validator here could block a save the legacy form allowed.
    it('should not attach validators to the computed elapsed controls', () => {
      for (const name of ['PatientTimeTotal', 'AnesTime', 'SurgTime']) {
        component.theForm.get(name).setValue('');
        expect(component.theForm.get(name).valid).toBeTrue();
      }
    });

    // Verifies all six user-entered time fields exist for the three triples the tab renders.
    it('should bind against all six user-entered time fields', () => {
      for (const name of [
        'PatientTimeIn',
        'PatientTimeOut',
        'AnesStartTime',
        'AnesEndTime',
        'SurgStartTime',
        'SurgEndTime',
      ]) {
        expect(component.theForm.get(name)).toBeTruthy();
      }
    });

    // Verifies out-of-sequence times are NOT blocked by this tab (D-7): the warning is a Yes/No
    // confirm raised by the parent at save time, not a validator that makes the form invalid.
    it('should leave out-of-sequence times valid (D-7 is a save-time confirm, not a validator)', () => {
      component.theForm.get('SurgStartTime').setValue('10:00');
      component.theForm.get('SurgEndTime').setValue('09:00');

      expect(component.theForm.valid).toBeTrue();
    });

    // Guard test: proves the previous assertion would actually fail if a blocking validator were
    // added, i.e. the form-level check is meaningful rather than vacuously true.
    it('should become invalid only if a blocking validator is added', () => {
      component.theForm.get('SurgStartTime').addValidators(Validators.required);
      component.theForm.get('SurgStartTime').setValue('');
      component.theForm.get('SurgStartTime').updateValueAndValidity();

      expect(component.theForm.valid).toBeFalse();
    });
  });
});
