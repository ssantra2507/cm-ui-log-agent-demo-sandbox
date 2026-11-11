import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Directive, forwardRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  FormGroup,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { BehaviorSubject } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  INDICATOR_NOTES_MAX,
  IndicatorDefinitionSidebarDetails,
  IndicatorSettingsSidebarDetails,
} from 'src/cm-model/indicator-definition';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { SmarTrackDefinitionSidebarComponent } from './smartrack-definition-sidebar.component';
import { TruncationCheckDirective } from 'src/cm-core/directives/truncation-check.directive';
import { SelectFirstInvalidDirective } from 'src/cm-core/directives/select-first-invalid.directive';

@Directive({
  selector: 'cm-dictionary[formControlName], cm-text[formControlName], cm-comment[formControlName], sympl-check-box[formControlName]',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubValueAccessorDirective), multi: true }],
})
class StubValueAccessorDirective implements ControlValueAccessor {
  value: unknown;
  onChange: (value: unknown) => void = () => {};
  writeValue(value: unknown): void {
    this.value = value;
  }
  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(): void {}
}

describe('SmarTrackDefinitionSidebarComponent', () => {
  let fixture: ComponentFixture<SmarTrackDefinitionSidebarComponent>;
  let component: SmarTrackDefinitionSidebarComponent;
  let details$: BehaviorSubject<IndicatorDefinitionSidebarDetails | null>;
  let sidebarService: jasmine.SpyObj<SidebarCommentsService>;

  const buildForm = (): FormGroup =>
    new FormGroup({
      DefaultFunction: new FormControl(null),
      ReferenceDateVar: new FormControl(null, Validators.required),
      CrosstabulateVariable: new FormControl(null),
      ReferenceProviderVar: new FormControl(null),
      DisplaySymbol: new FormControl('', Validators.pattern(/^\d*$/)),
      Notes: new FormControl(''),
    });

  const buildSettings = (
    overrides: Partial<IndicatorSettingsSidebarDetails> = {}
  ): IndicatorSettingsSidebarDetails => ({
    form: buildForm(),
    functionCode: 'STDF',
    readOnly: false,
    showErrors: false,
    revealTick: 0,
    showAccessFunction: true,
    showReferenceDate: true,
    showCrosstab: true,
    showProvider: true,
    showDisplay: true,
    showNotes: true,
    defaultFunctionFilter: 'filter',
    referenceDateRequired: true,
    referenceDateReadOnly: false,
    referenceDateRequiredMessage: 'Pick a reference date',
    displayWhereOptions: [{ label: 'Before', value: 'B' } as any],
    displayWhere: 'B',
    restrictions: ['Unit A'],
    restrictionsData: [{ IndicatorRestrictions: { OID: 1, Name: 'Unit A' } }],
    canEditRestrictions: true,
    ...overrides,
  });

  const settingsDetails = (
    overrides: Partial<IndicatorSettingsSidebarDetails> = {}
  ): IndicatorDefinitionSidebarDetails => ({
    view: 'settings',
    title: 'Settings',
    settings: buildSettings(overrides),
  });

  const summaryDetails: IndicatorDefinitionSidebarDetails = {
    view: 'summary',
    title: 'Summary',
    sections: [
      { heading: 'Numerator', lines: ['Line 1'], emptyText: 'None' },
      { heading: '', lines: [], emptyText: 'No denominator' },
    ],
    dividedAfter: 0,
  };

  const query = (testId: string): HTMLElement | null =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  const render = (): void => {
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    details$ = new BehaviorSubject<IndicatorDefinitionSidebarDetails | null>(null);
    sidebarService = jasmine.createSpyObj<SidebarCommentsService>('SidebarCommentsService', [
      'getSmarTrackDefinitionDetails',
      'requestSmarTrackDefinitionAction',
    ]);
    sidebarService.getSmarTrackDefinitionDetails.and.returnValue(details$.asObservable());

    await TestBed.configureTestingModule({
      imports: [SmarTrackDefinitionSidebarComponent],
      providers: [{ provide: SidebarCommentsService, useValue: sidebarService }],
    })
      .overrideComponent(SmarTrackDefinitionSidebarComponent, {
        set: {
          imports: [
            CommonModule,
            ReactiveFormsModule,
            StubValueAccessorDirective,
            TruncationCheckDirective,
            SelectFirstInvalidDirective,
          ],
          schemas: [CUSTOM_ELEMENTS_SCHEMA],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SmarTrackDefinitionSidebarComponent);
    component = fixture.componentInstance;
    render();
  });

  it('renders nothing until details arrive', () => {
    expect(component.details).toBeNull();
    expect(component.settings).toBeNull();
    expect(component.sections).toEqual([]);
    expect(component.dividedAfter).toBe(-1);
    expect(query('indicator-definition-sidebar')).toBeNull();
  });

  it('exposes the settings view', () => {
    const details = settingsDetails();
    details$.next(details);
    render();

    expect(component.settings).toBe((details as any).settings);
    expect(component.sections).toEqual([]);
    expect(component.dividedAfter).toBe(-1);
    expect(query('indicator-definition-sidebar-title')?.textContent?.trim()).toBe('Settings');
    expect(query('indicator-definition-settings')).not.toBeNull();
    expect(query('indicator-definition-restriction-multiselect')).not.toBeNull();
  });

  it('hides optional settings sections when read-only', () => {
    details$.next(
      settingsDetails({
        readOnly: true,
        showAccessFunction: false,
        showReferenceDate: false,
        showCrosstab: false,
        showProvider: false,
        showDisplay: false,
        restrictions: [],
        canEditRestrictions: false,
      })
    );
    render();

    expect(query('indicator-definition-access-function')).toBeNull();
    expect(query('indicator-definition-reference-date')).toBeNull();
    expect(query('indicator-definition-crosstab')).toBeNull();
    expect(query('indicator-definition-display-symbol')).toBeNull();
    expect(query('indicator-definition-restriction-list')).toBeNull();
  });

  describe('notes', () => {
    const notes = (): HTMLElement => query('indicator-definition-settings-notes');

    it('renders the shared comment box last, set up as Medical Records sets up Comments', () => {
      details$.next(settingsDetails());
      render();

      const sections = fixture.nativeElement.querySelectorAll(
        '[data-testid="indicator-definition-settings"] > .idsb-section'
      );
      const box = notes() as any;
      expect(box.tagName.toLowerCase()).toBe('cm-comment');
      expect(sections[sections.length - 1].contains(box)).toBeTrue();
      expect(box.id).toBe('idsbNotes');
      expect(box.secure).toBeFalse();
      expect(box.override).toBeFalse();
      expect(box.commentRows).toBe(4);
      expect(box.viewonly).toBeFalse();
      expect(box.inquire).toBeFalse();
      expect(box.getAttribute('commentsCSS') ?? box.commentsCSS).toBe('form-control');
    });

    it('is bound to the Notes control', () => {
      const details = settingsDetails();
      details$.next(details);
      render();

      const control = (details as any).settings.form.get('Notes');
      const accessor = fixture.debugElement
        .query((de) => de.nativeElement === notes())
        .injector.get(StubValueAccessorDirective);
      control.setValue('Revised 06/2026');
      expect(accessor.value).toBe('Revised 06/2026');
      accessor.onChange('Typed by the user');
      expect(control.value).toBe('Typed by the user');
    });

    it('caps the notes at the comment box limit, as Medical Records does', () => {
      const details = settingsDetails();
      details$.next(details);
      render();

      const control = (details as any).settings.form.get('Notes');
      control.setValue('x'.repeat(INDICATOR_NOTES_MAX));
      expect(control.hasError('maxlength')).toBeFalse();
      control.setValue('x'.repeat(INDICATOR_NOTES_MAX + 1));
      expect(control.hasError('maxlength')).toBeTrue();
    });

    it('is view-only in inquiry mode', () => {
      details$.next(settingsDetails({ readOnly: true }));
      render();
      expect((notes() as any).viewonly).toBeTrue();
      expect((notes() as any).inquire).toBeTrue();
    });

    it('is hidden when the type has no notes', () => {
      details$.next(settingsDetails({ showNotes: false }));
      render();
      expect(notes()).toBeNull();
    });
  });

  it('exposes the summary view', () => {
    details$.next(summaryDetails);
    render();

    expect(component.settings).toBeNull();
    expect(component.sections).toBe((summaryDetails as any).sections);
    expect(component.dividedAfter).toBe(0);
    expect(query('indicator-definition-summary').textContent).toContain('Line 1');
    expect(query('indicator-definition-summary').textContent).toContain('No denominator');
    expect(fixture.nativeElement.querySelector('.idsb-divided')).not.toBeNull();
  });

  describe('rule summary', () => {
    const ruleDetails = (items: any[]): IndicatorDefinitionSidebarDetails => ({
      view: 'rule',
      title: 'Rule summary',
      fieldPrefix: 'Encounter',
      summary: { operator: 'And', items },
    });

    const leaf = (overrides: object = {}) => ({
      not: false,
      field: 'Event type',
      verb: 'has a value of',
      values: ['Fall', 'Near Miss'],
      joiner: 'or',
      expectsValues: true,
      ...overrides,
    });

    it('renders conditions as chips joined by the root operator', () => {
      details$.next(
        ruleDetails([
          { kind: 'condition', index: 0, condition: leaf() },
          { kind: 'condition', index: 1, condition: leaf({ field: 'Unit', values: ['ICU'] }) },
        ])
      );
      render();

      const first = query('indicator-definition-rule-summary-item-0');
      expect(component.rule).not.toBeNull();
      expect(component.sections).toEqual([]);
      expect(first.querySelector('.idsb-chip--field').textContent.trim()).toBe('Encounter: Event type');
      expect(first.querySelector('.idsb-chip--verb').textContent.trim()).toBe('has a value of');
      expect(first.querySelectorAll('.idsb-chip-or').length).toBe(1);
      expect(query('indicator-definition-rule-summary').querySelector('.idsb-rule-connector').textContent.trim()).toBe(
        'And'
      );
    });

    it('joins Does not have value values with nor, at the root and inside a group', () => {
      const excluded = leaf({
        verb: 'does not have a value of',
        values: ['Minor', 'Moderate', 'Major'],
        joiner: 'nor',
      });
      details$.next(
        ruleDetails([
          { kind: 'condition', index: 0, condition: excluded },
          { kind: 'group', index: 1, name: 'G', not: false, operator: 'And', members: [excluded] },
        ])
      );
      render();

      const joiners = (i: number) =>
        Array.from(query(`indicator-definition-rule-summary-item-${i}`).querySelectorAll('.idsb-chip-or')).map((el) =>
          el.textContent.trim()
        );
      expect(joiners(0)).toEqual(['nor', 'nor']);
      expect(joiners(1)).toEqual(['nor', 'nor']);
    });

    it('shows placeholders for a missing field or value, and no value for Is Not Entered', () => {
      details$.next(
        ruleDetails([
          { kind: 'condition', index: 0, condition: leaf({ field: '', values: [] }) },
          {
            kind: 'condition',
            index: 1,
            condition: leaf({ verb: 'is not entered', values: [], expectsValues: false }),
          },
        ])
      );
      render();

      const placeholders = (i: number) =>
        Array.from(
          query(`indicator-definition-rule-summary-item-${i}`).querySelectorAll('.idsb-chip--placeholder')
        ).map((el) => el.textContent.trim());
      expect(placeholders(0)).toEqual(['field name', 'value']);
      expect(placeholders(1)).toEqual([]);
    });

    it('renders a NOT group with its members and inner operator', () => {
      details$.next(
        ruleDetails([
          {
            kind: 'group',
            index: 0,
            name: 'High risk',
            not: true,
            operator: 'Or',
            members: [leaf(), leaf({ not: true, field: 'Unit' })],
          },
        ])
      );
      render();

      const group = query('indicator-definition-rule-summary-item-0');
      expect(group.classList).toContain('idsb-rule-group--not');
      expect(group.querySelector('.idsb-rule-group-name').textContent.trim()).toBe('High risk');
      expect(group.querySelectorAll('.idsb-rule-row').length).toBe(2);
      expect(group.querySelectorAll('.idsb-chip-not').length).toBe(2);
      expect(group.querySelector('.idsb-rule-connector--inner').textContent.trim()).toBe('Or');
    });

    it('adds a tooltip only to a chip whose text is cut off', async () => {
      const longField = 'Injury severity '.repeat(30).trim();
      fixture.nativeElement.style.display = 'block';
      fixture.nativeElement.style.width = '400px';
      details$.next(
        ruleDetails([{ kind: 'condition', index: 0, condition: leaf({ field: longField, values: ['ICU'] }) }])
      );
      render();
      await fixture.whenStable();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      render();

      const card = query('indicator-definition-rule-summary-item-0');
      const field = card.querySelector('.idsb-chip--field');
      const tooltips = Array.from(card.querySelectorAll('sympl-tooltip'));
      expect(field.getBoundingClientRect().width).toBeLessThanOrEqual(card.getBoundingClientRect().width / 2);
      expect(tooltips.length).toBe(1);
      expect(field.contains(tooltips[0])).toBeTrue();
      expect(tooltips[0].getAttribute('text') ?? (tooltips[0] as any).text).toBe(`Encounter: ${longField}`);
    });

    it('shows the empty state without conditions', () => {
      details$.next(ruleDetails([]));
      render();

      expect(query('indicator-definition-rule-summary-empty')).not.toBeNull();
      expect(query('indicator-definition-rule-summary-item-0')).toBeNull();
    });

    it('asks the editor to navigate to the clicked item', () => {
      details$.next(
        ruleDetails([
          { kind: 'condition', index: 0, condition: leaf() },
          { kind: 'group', index: 1, name: 'G', not: false, operator: 'And', members: [leaf()] },
        ])
      );
      render();

      query('indicator-definition-rule-summary-item-1').click();
      const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
      query('indicator-definition-rule-summary-item-0').dispatchEvent(enter);

      expect(enter.defaultPrevented).toBeTrue();
      expect(sidebarService.requestSmarTrackDefinitionAction.calls.allArgs()).toEqual([
        [{ type: 'navigate', index: 1 }],
        [{ type: 'navigate', index: 0 }],
      ]);
    });
  });

  it('closes with the X only, with no Apply / Cancel footer', () => {
    details$.next(settingsDetails());
    render();

    query('indicator-definition-sidebar-close').click();

    expect(sidebarService.requestSmarTrackDefinitionAction.calls.allArgs()).toEqual([[{ type: 'close' }]]);
    expect(query('indicator-definition-settings-apply')).toBeNull();
    expect(query('indicator-definition-settings-cancel')).toBeNull();
    expect(fixture.nativeElement.querySelector('.idsb-footer')).toBeNull();
  });

  describe('errors on a blocked Save, as Medical Records shows them', () => {
    const withError = (overrides: Partial<IndicatorSettingsSidebarDetails> = {}): IndicatorDefinitionSidebarDetails => {
      const details = settingsDetails({ showErrors: true, ...overrides });
      const form = (details as any).settings.form as FormGroup;
      form.get('ReferenceDateVar').setValue({ OID: 1, Name: 'Admit date' });
      form.get('DisplaySymbol').setValue('abc');
      return details;
    };

    const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

    const invalidInputIn = (testId: string): HTMLInputElement => {
      const input = document.createElement('input');
      input.className = 'form-icon-field-invalid';
      query(testId).appendChild(input);
      return input;
    };

    it('puts the red invalid class on the errored input only', () => {
      details$.next(withError());
      render();

      expect((query('indicator-definition-display-symbol') as any).cmclass).toBe('form-icon-field-invalid');
      expect((query('indicator-definition-reference-date') as any).cmclass).toBe('form-icon-field');
      expect((query('indicator-definition-access-function') as any).cmclass).toBe('form-icon-field');
      expect((query('indicator-definition-crosstab') as any).cmclass).toBe('form-icon-field');
      expect((query('indicator-definition-reference-provider') as any).cmclass).toBe('form-icon-field');
    });

    it('marks an empty required field red only once Save has been tried', () => {
      details$.next(settingsDetails());
      render();
      expect((query('indicator-definition-reference-date') as any).cmclass).toBe('form-icon-field');

      details$.next(settingsDetails({ showErrors: true }));
      render();
      expect((query('indicator-definition-reference-date') as any).cmclass).toBe('form-icon-field-invalid');
    });

    it('wraps the fields in a form that focuses the first invalid input', () => {
      details$.next(withError());
      render();
      const form = query('indicator-definition-settings');
      expect(form.tagName.toLowerCase()).toBe('form');
      expect(form.contains(query('indicator-definition-display-symbol'))).toBeTrue();
    });

    it('focuses the first invalid input on a blocked Save, then resets', async () => {
      details$.next(withError({ revealTick: 0 }));
      render();
      await nextTask();
      const input = invalidInputIn('indicator-definition-display-symbol');
      const focus = spyOn(input, 'focus');

      details$.next(withError({ revealTick: 1 }));
      render();
      await nextTask();

      expect(focus).toHaveBeenCalled();
      expect((component as any).selectInvalidField()).toBeFalse();
    });

    it('focuses once per blocked Save, not on every refresh', async () => {
      details$.next(withError({ revealTick: 0 }));
      render();
      await nextTask();
      const focus = spyOn(invalidInputIn('indicator-definition-display-symbol'), 'focus');

      details$.next(withError({ revealTick: 1 }));
      render();
      await nextTask();
      details$.next(withError({ revealTick: 1 }));
      render();
      await nextTask();

      expect(focus).toHaveBeenCalledTimes(1);
    });

    it('does not focus without a blocked Save', async () => {
      details$.next(withError({ revealTick: 0 }));
      render();
      await nextTask();
      const focus = spyOn(invalidInputIn('indicator-definition-display-symbol'), 'focus');
      details$.next(withError({ revealTick: 0 }));
      render();
      await nextTask();
      await nextTask();
      expect(focus).not.toHaveBeenCalled();
    });
  });

  describe('fieldError', () => {
    it('returns empty without settings or for an unknown control', () => {
      expect(component.fieldError('ReferenceDateVar', 'Reference date')).toBe('');
      expect(component.hasError('ReferenceDateVar')).toBeFalse();

      details$.next(settingsDetails());
      expect(component.fieldError('Missing', 'Missing')).toBe('');
    });

    it('returns empty when the control is valid or disabled', () => {
      const details = settingsDetails({ showErrors: true });
      details$.next(details);
      const form = (details as any).settings.form as FormGroup;

      expect(component.fieldError('DefaultFunction', 'Access function')).toBe('');

      form.get('ReferenceDateVar').disable();
      expect(component.fieldError('ReferenceDateVar', 'Reference date')).toBe('');
    });

    it('keeps a required error hidden until Save, even when touched', () => {
      const details = settingsDetails();
      details$.next(details);
      (details as any).settings.form.get('ReferenceDateVar').markAsTouched();
      expect(component.fieldError('ReferenceDateVar', 'Reference date')).toBe('');
    });

    it('uses the reference-date message once Save has been tried', () => {
      details$.next(settingsDetails({ showErrors: true }));
      render();

      expect(component.fieldError('ReferenceDateVar', 'Reference date')).toBe('Pick a reference date');
      expect(query('indicator-definition-reference-date-error').textContent.trim()).toBe('Pick a reference date');
    });

    it('reports other errors as soon as they occur', () => {
      const details = settingsDetails();
      details$.next(details);
      (details as any).settings.form.get('DisplaySymbol').setValue('days');

      expect(component.fieldError('DisplaySymbol', 'Display symbol')).toBe('Enter a number');
    });

    it('returns empty when the validator gives no message', () => {
      const details = settingsDetails();
      details$.next(details);
      (details as any).settings.form.get('DisplaySymbol').setErrors({ custom: true });
      spyOn(Utilities, 'validationError').and.returnValue(false);

      expect(component.fieldError('DisplaySymbol', 'Display symbol')).toBe('');
    });
  });

  it('routes a worklist-settings view to its own branch, not the Indicator ones', () => {
    const form = new FormGroup({
      AccessFunction: new FormControl(null),
      ReferenceDate: new FormControl(null),
      FollowupDays: new FormControl(''),
      FollowupAttribute: new FormControl(''),
      SampleRate: new FormControl('100'),
      AllowRemove: new FormControl(true),
      AppearMoreThanOnce: new FormControl(false),
      AutoComplete: new FormControl(false),
      Instructions: new FormControl(''),
      Notes: new FormControl(''),
    });
    const settings = {
      form,
      functionCode: 'STDW',
      readOnly: false,
      showErrors: false,
      revealTick: 0,
      showAccessFunction: true,
      accessFunctionRequired: true,
      defaultFunctionFilter: 'SmarTrackDefnDefaultFunctions',
      showReferenceDate: true,
      showFollowup: true,
      followupAttributeOptions: [],
      followupAttribute: '',
      removeDisabled: false,
      dupsDisabled: false,
      dupsInvalid: false,
      showAutoComplete: true,
      showInstructions: true,
      secureInstructions: true,
      secureOverride: false,
      notesMaxLength: 32500,
      instructionsMaxLength: 32500,
    };
    details$.next({ view: 'worklist-settings', title: 'Settings', settings } as any);
    render();
    expect(component.worklistSettings?.form).toBe(form);
    expect(component.settings).toBeNull();
    expect(component.rule).toBeNull();
    expect(component.sections).toEqual([]);
    expect(fixture.nativeElement.querySelector('[data-testid="indicator-definition-summary"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="indicator-definition-settings"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="worklist-rule-settings"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="worklist-rule-instructions"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="worklist-rule-notes"]')).not.toBeNull();

    // A required Worklist setting shows the short "Required", not "<label> is required".
    form.get('SampleRate').setValidators(Validators.required);
    form.get('SampleRate').setValue('');
    settings.showErrors = true;
    expect(component.fieldError('SampleRate', 'Sample rate %')).toBe('Required');
  });

  describe('"Create one entry per qualifying occurrence" check box blocked by the AHRQ PSO target', () => {
    const form = new FormGroup({
      AccessFunction: new FormControl(null),
      SampleRate: new FormControl('100'),
      AllowRemove: new FormControl(true),
      AppearMoreThanOnce: new FormControl(false),
      AutoComplete: new FormControl(false),
      Notes: new FormControl(''),
    });
    const details = (dupsInvalid: boolean, revealTick = 0) =>
      ({
        view: 'worklist-settings',
        title: 'Settings',
        settings: {
          form,
          functionCode: 'STDW',
          readOnly: false,
          showErrors: false,
          revealTick,
          showAccessFunction: true,
          followupAttributeOptions: [],
          dupsInvalid,
          notesMaxLength: 32500,
          instructionsMaxLength: 32500,
        },
      }) as any;
    const box = (): HTMLElement & { invalid?: boolean; componentOnReady?: () => Promise<unknown> } =>
      query('worklist-rule-appear-more-than-once') as any;
    const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));
    const settle = async (): Promise<void> => {
      await nextTask();
      await box()?.componentOnReady?.();
      await nextTask();
    };

    it('marks the box invalid and gives it the red focus ring class while dupsInvalid is set', () => {
      details$.next(details(true));
      render();
      expect(box().invalid).toBeTrue();
      expect(box().classList).toContain('idsb-check-invalid');

      details$.next(details(false));
      render();
      expect(box().invalid).toBeFalse();
      expect(box().classList).not.toContain('idsb-check-invalid');
    });

    it('focuses the box on a blocked Save', async () => {
      details$.next(details(true, 1));
      render();
      await settle();
      expect(box().contains(document.activeElement)).toBeTrue();
    });

    it('gives the focused box the same red focus shadow as an invalid field', async () => {
      const field = document.createElement('input');
      field.className = 'form-icon-field-invalid';
      document.body.appendChild(field);
      field.focus();
      const fieldShadow = getComputedStyle(field).boxShadow;
      field.remove();

      details$.next(details(true, 1));
      render();
      await settle();
      const ring = box().querySelector('.sympl-virtual-checkbox');
      expect(fieldShadow).not.toBe('none');
      expect(getComputedStyle(ring).boxShadow).toBe(fieldShadow);
    });

    it('keeps the standard focus ring once the box is no longer invalid', async () => {
      details$.next(details(false, 1));
      render();
      await settle();
      (box().querySelector('[tabindex="0"]') as HTMLElement).focus();
      const ring = box().querySelector('.sympl-virtual-checkbox');
      expect(getComputedStyle(ring).boxShadow).not.toContain('0px 0px 4px 0px');
    });

    it('does not focus the box on a refresh without a blocked Save', async () => {
      details$.next(details(true, 0));
      render();
      await settle();
      expect(box().contains(document.activeElement)).toBeFalse();
    });
  });

  it('gives the worklist Instructions and Notes the same box as the Indicator Notes', () => {
    details$.next(settingsDetails());
    render();
    expect(query('indicator-definition-settings-notes').classList).toContain('idsb-notes');

    const form = new FormGroup({
      AccessFunction: new FormControl(null),
      ReferenceDate: new FormControl(null),
      FollowupDays: new FormControl(''),
      FollowupAttribute: new FormControl(''),
      SampleRate: new FormControl('100'),
      AllowRemove: new FormControl(true),
      AppearMoreThanOnce: new FormControl(false),
      AutoComplete: new FormControl(false),
      Instructions: new FormControl(''),
      Notes: new FormControl(''),
    });
    const settings = {
      form,
      functionCode: 'STDW',
      readOnly: false,
      showErrors: false,
      revealTick: 0,
      showAccessFunction: false,
      showReferenceDate: false,
      showFollowup: false,
      followupAttributeOptions: [],
      followupAttribute: '',
      showAutoComplete: false,
      showInstructions: true,
      secureInstructions: false,
      secureOverride: false,
      notesMaxLength: 32500,
      instructionsMaxLength: 32500,
    };
    details$.next({ view: 'worklist-settings', title: 'Settings', settings } as any);
    render();

    for (const testId of ['worklist-rule-instructions', 'worklist-rule-notes']) {
      const box = query(testId) as any;
      expect(box.classList).toContain('idsb-notes');
      expect(box.commentRows).toBe(4);
      expect(box.getAttribute('commentsCSS') ?? box.commentsCSS).toBe('form-control');
    }
  });

  it('stops listening on destroy', () => {
    fixture.destroy();
    details$.next(summaryDetails);

    expect(component.details).toBeNull();
  });
});
