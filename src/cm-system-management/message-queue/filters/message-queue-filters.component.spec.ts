import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { MessageQueueFiltersComponent } from './message-queue-filters.component';

describe('MessageQueueFiltersComponent', () => {
  let component: MessageQueueFiltersComponent;
  let fixture: ComponentFixture<MessageQueueFiltersComponent>;
  let form: UntypedFormGroup;
  let variables: UntypedFormArray;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MessageQueueFiltersComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(MessageQueueFiltersComponent);
    component = fixture.componentInstance;

    variables = new UntypedFormArray([]);
    form = new UntypedFormGroup({
      Error: new UntypedFormControl(false),
      HighPriority: new UntypedFormControl(false),
      ContainsMode: new UntypedFormControl('contains'),
      ContainsText: new UntypedFormControl('', [Validators.maxLength(40)]),
      Variables: variables,
      StartDate: new UntypedFormControl('1/1/2026'),
      EndDate: new UntypedFormControl('1/1/2026'),
      WrapText: new UntypedFormControl(false),
    });

    fixture.componentRef.setInput('theForm', form);
    fixture.componentRef.setInput('variables', variables);
  });

  // INITIAL STATE
  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  it('should default the contains-mode radio options to Contains / Does not contain', () => {
    expect(component.containsModeOptions).toEqual([
      { key: 'contains', text: 'Contains' },
      { key: 'notContains', text: 'Does not contain' },
    ]);
  });

  // INPUT DEFAULTS
  describe('optional input defaults', () => {
    it('should default anyTypeChecked to false', () => {
      expect(component.anyTypeChecked()).toBeFalse();
    });

    it('should default canAddVariableRow to true', () => {
      expect(component.canAddVariableRow()).toBeTrue();
    });

    it('should default isLoading to false', () => {
      expect(component.isLoading()).toBeFalse();
    });

    it('should default submittedInvalid to false', () => {
      expect(component.submittedInvalid()).toBeFalse();
    });
  });

  // onContainsModeChange — accepts either a raw string or a CustomEvent<string>
  describe('onContainsModeChange', () => {
    it('should set ContainsMode from a raw string event', () => {
      component.onContainsModeChange('notContains');
      expect(form.get('ContainsMode').value).toBe('notContains');
    });

    it('should set ContainsMode from a CustomEvent detail', () => {
      const event = new CustomEvent<string>('symplvalue', { detail: 'contains' });
      component.onContainsModeChange(event);
      expect(form.get('ContainsMode').value).toBe('contains');
    });

    it('should fall back to contains when the event/detail is nullish', () => {
      component.onContainsModeChange(undefined as unknown as string);
      expect(form.get('ContainsMode').value).toBe('contains');
    });
  });

  // fieldError — delegates to Utilities.validationError
  describe('fieldError', () => {
    it('should return falsy for a valid control', () => {
      expect(component.fieldError('ContainsText', 'Text')).toBeFalsy();
    });

    it('should return an error message for an invalid control', () => {
      form.get('ContainsText').setValue('x'.repeat(41));
      expect(component.fieldError('ContainsText', 'Text')).toBeTruthy();
    });
  });

  // variableError / variableControl — operate on the Variables FormArray rows
  describe('variable row helpers', () => {
    beforeEach(() => {
      variables.push(new UntypedFormControl('abc', [Validators.maxLength(60)]));
      variables.push(new UntypedFormControl('x'.repeat(61), [Validators.maxLength(60)]));
    });

    it('should return the control at the given index', () => {
      expect(component.variableControl(0).value).toBe('abc');
    });

    it('should return falsy for a valid variable row', () => {
      expect(component.variableError(0)).toBeFalsy();
    });

    it('should return an error message for an over-length variable row (CF-021 / D-6 60-char limit)', () => {
      expect(component.variableError(1)).toBeTruthy();
    });
  });

  // dateRangeError — group-level startNotAfterEndValidator error (D-10)
  describe('dateRangeError', () => {
    it('should return an empty string when there is no dateRangeInvalid error', () => {
      expect(component.dateRangeError).toBe('');
    });

    it('should return the error message when dateRangeInvalid is set', () => {
      form.setErrors({ dateRangeInvalid: 'Start Date may not be after End Date' });
      expect(component.dateRangeError).toBe('Start Date may not be after End Date');
    });
  });

  // Message type rows — per-type counts are no longer shown in the sidebar
  describe('message type rows', () => {
    beforeEach(() => {
      ['LowPriority', 'Interface', 'Backup'].forEach((name) => form.addControl(name, new UntypedFormControl(false)));
      fixture.detectChanges();
    });

    it('should render all five message type labels', () => {
      const labels = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.filter-type-row-label')
      ).map((el) => el.textContent.trim());
      expect(labels).toEqual(['Error', 'High Priority', 'Low Priority', 'Interface', 'Backup']);
    });

    it('should not render a count next to any message type', () => {
      expect((fixture.nativeElement as HTMLElement).querySelectorAll('.filter-type-count').length).toBe(0);
    });

    it('should not expose a messageCounts input', () => {
      expect('messageCounts' in component).toBeFalse();
    });
  });
});
