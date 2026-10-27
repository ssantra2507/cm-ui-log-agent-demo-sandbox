import { CommonModule } from '@angular/common';
import { Directive, forwardRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TableModule } from 'primeng/table';
import { IndicatorsGridComponent } from './indicators-grid.component';

/** Stands in for cm-dictionary / cm-text so rows render without CmCoreModule's service chain. */
@Directive({
  selector: '[formControlName]:not(input):not(select):not(textarea)',
  standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubValueAccessor), multi: true }],
})
class StubValueAccessor implements ControlValueAccessor {
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
}

/** Builds a row shaped like `IndicatorProfileEditorComponent.buildIndicatorRow`'s output. */
const buildRow = (
  opts: {
    isLabel?: boolean;
    indicatorValid?: boolean;
    color?: string;
    fontName?: string;
    fontStyle?: string;
    fontSize?: string;
  } = {}
): UntypedFormGroup =>
  new UntypedFormGroup({
    Indicator: new UntypedFormControl(
      opts.indicatorValid === false ? null : { OID: 1, Name: 'Falls', Code: 'FALLS' },
      opts.isLabel ? [] : [Validators.required]
    ),
    LinesToSkip: new UntypedFormControl(''),
    LabelText: new UntypedFormControl(''),
    FontName: new UntypedFormControl(opts.fontName ?? ''),
    FontStyle: new UntypedFormControl(opts.fontStyle ?? ''),
    FontSize: new UntypedFormControl(opts.fontSize ?? ''),
    Color: new UntypedFormControl(opts.color ?? ''),
    FontScript: new UntypedFormControl(''),
    SubHeading: new UntypedFormControl(''),
    __isLabel: new UntypedFormControl(opts.isLabel ?? false),
    __prevOID: new UntypedFormControl(0),
  });

describe('IndicatorsGridComponent', () => {
  let component: IndicatorsGridComponent;

  // No injected services on this component — a plain instance is enough to exercise its logic.
  beforeEach(() => {
    component = new IndicatorsGridComponent();
  });

  // ---------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------
  describe('initial state', () => {
    // Default Input values before anything is bound.
    it('should default isInquiry, submittedInvalid, selectedIndex, and arrayError', () => {
      expect(component.isInquiry).toBeFalse();
      expect(component.submittedInvalid).toBeFalse();
      expect(component.selectedIndex).toBe(-1);
      expect(component.arrayError).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC / PROTECTED METHODS
  // ---------------------------------------------------------------------------
  describe('asGroup', () => {
    // Trivial cast helper used by the template to type a row control as a FormGroup.
    it('should return the same control it was given', () => {
      const row = buildRow();
      expect(component['asGroup'](row)).toBe(row);
    });
  });

  describe('isLabel', () => {
    // A row flagged __isLabel: true.
    it('should return true for a label row', () => {
      expect(component['isLabel'](buildRow({ isLabel: true }))).toBeTrue();
    });

    // A normal indicator row.
    it('should return false for a non-label row', () => {
      expect(component['isLabel'](buildRow())).toBeFalse();
    });

    // Null row — the optional-chaining guard must not throw.
    it('should return false for a null row', () => {
      expect(component['isLabel'](null as unknown as UntypedFormGroup)).toBeFalse();
    });
  });

  describe('showError / errorText', () => {
    // A valid, untouched control shows no error regardless of submittedInvalid.
    it('should not show an error for a valid control', () => {
      const row = buildRow();
      expect(component['showError'](row.get('Indicator'))).toBeFalse();
    });

    // An invalid control only surfaces once submittedInvalid (or blockedRowErrors) forces it.
    it('should show an error for an invalid control once submittedInvalid is true', () => {
      const row = buildRow({ indicatorValid: false });
      component.submittedInvalid = true;
      expect(component['showError'](row.get('Indicator'))).toBeTrue();
      expect(component['errorText'](row.get('Indicator'), 'Indicator')).not.toBe('');
    });

    // blockedRowErrors (CF-021's force-surfaced path) also forces the error to show, independent of submittedInvalid.
    it('should show an error for an invalid control when blockedRowErrors is true', () => {
      const row = buildRow({ indicatorValid: false });
      component['blockedRowErrors'] = true;
      expect(component['showError'](row.get('Indicator'))).toBeTrue();
    });
  });

  describe('hasFormatting', () => {
    // Color set.
    it('should return true when the row has a Color value', () => {
      expect(component['hasFormatting'](buildRow({ color: '&hff0000' }))).toBeTrue();
    });

    // FontName set.
    it('should return true when the row has a FontName value', () => {
      expect(component['hasFormatting'](buildRow({ fontName: 'Tahoma' }))).toBeTrue();
    });

    // Neither set.
    it('should return false when the row has neither Color nor FontName', () => {
      expect(component['hasFormatting'](buildRow())).toBeFalse();
    });
  });

  describe('hasHiddenInvalidRow', () => {
    // No rows at all.
    it('should return false when rows is undefined', () => {
      component.rows = undefined as unknown as UntypedFormArray;
      expect(component['hasHiddenInvalidRow']()).toBeFalse();
    });

    // Every row valid.
    it('should return false when every row is valid', () => {
      component.rows = new UntypedFormArray([buildRow(), buildRow()]);
      expect(component['hasHiddenInvalidRow']()).toBeFalse();
    });

    // At least one row invalid.
    it('should return true when at least one row is invalid', () => {
      component.rows = new UntypedFormArray([buildRow(), buildRow({ indicatorValid: false })]);
      expect(component['hasHiddenInvalidRow']()).toBeTrue();
    });
  });

  describe('onAdd (CF-021 Add containment)', () => {
    // Inquiry mode refuses Add outright, regardless of row validity.
    it('should do nothing when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([]);
      spyOn(component.addIndicator, 'emit');
      spyOn(component.addLabel, 'emit');
      component['onAdd']('indicator');
      expect(component.addIndicator.emit).not.toHaveBeenCalled();
      expect(component.addLabel.emit).not.toHaveBeenCalled();
    });

    // An invalid row in hand blocks Add, revalidates/touches that row, and sets blockedRowErrors.
    it('should block Add and surface the invalid row when one exists', () => {
      const invalidRow = buildRow({ indicatorValid: false });
      component.rows = new UntypedFormArray([invalidRow]);
      spyOn(component.addIndicator, 'emit');
      component['onAdd']('indicator');
      expect(component.addIndicator.emit).not.toHaveBeenCalled();
      expect(component['blockedRowErrors']).toBeTrue();
      expect(invalidRow.touched).toBeTrue();
    });

    // No invalid row, kind 'label' — emits addLabel and clears any prior blockedRowErrors.
    it('should emit addLabel and clear blockedRowErrors when every row is valid', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      component['blockedRowErrors'] = true;
      spyOn(component.addLabel, 'emit');
      component['onAdd']('label');
      expect(component.addLabel.emit).toHaveBeenCalled();
      expect(component['blockedRowErrors']).toBeFalse();
    });

    // No invalid row, kind 'indicator' — emits addIndicator.
    it('should emit addIndicator when every row is valid', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      spyOn(component.addIndicator, 'emit');
      component['onAdd']('indicator');
      expect(component.addIndicator.emit).toHaveBeenCalled();
    });
  });

  describe('onRemove', () => {
    // The row-level click must never bubble into the row-select handler.
    it('should stop event propagation', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component['onRemove'](0, event);
      expect(event.stopPropagation).toHaveBeenCalled();
    });

    // Inquiry mode refuses the removal.
    it('should not emit removeRow when isInquiry is true', () => {
      component.isInquiry = true;
      component.rows = new UntypedFormArray([buildRow()]);
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      spyOn(component.removeRow, 'emit');
      component['onRemove'](0, event);
      expect(component.removeRow.emit).not.toHaveBeenCalled();
    });

    // Not inquiry — emits removeRow with the given index, and clears blockedRowErrors once no invalid row remains.
    it('should emit removeRow and clear blockedRowErrors when no invalid row remains', () => {
      component.rows = new UntypedFormArray([buildRow()]);
      component['blockedRowErrors'] = true;
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      spyOn(component.removeRow, 'emit');
      component['onRemove'](0, event);
      expect(component.removeRow.emit).toHaveBeenCalledWith(0);
      expect(component['blockedRowErrors']).toBeFalse();
    });

    // If another invalid row remains after this removal, blockedRowErrors must stay set.
    it('should leave blockedRowErrors set when another invalid row remains', () => {
      component.rows = new UntypedFormArray([buildRow({ indicatorValid: false }), buildRow()]);
      component['blockedRowErrors'] = true;
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component['onRemove'](1, event);
      expect(component['blockedRowErrors']).toBeTrue();
    });
  });

  describe('onRowClick', () => {
    // Emits the clicked row's index for the parent to open Display properties.
    it('should emit rowSelected with the clicked index', () => {
      spyOn(component.rowSelected, 'emit');
      component['onRowClick'](2);
      expect(component.rowSelected.emit).toHaveBeenCalledWith(2);
    });
  });

  describe('otherIndicatorOids', () => {
    it("should list other rows' indicator OIDs, excluding this row, labels and empty rows", () => {
      const withOid = (oid: number): UntypedFormGroup => {
        const row = buildRow();
        row.get('Indicator')?.setValue({ OID: oid, Name: `I${oid}`, Code: '' });
        return row;
      };
      const empty = buildRow();
      empty.get('Indicator')?.setValue({ OID: 0, Name: '', Code: '' });
      component.rows = new UntypedFormArray([withOid(5), withOid(7), buildRow({ isLabel: true }), empty]);
      expect(component['otherIndicatorOids'](0)).toEqual([7]);
      expect(component['otherIndicatorOids'](3)).toEqual([5, 7]);
    });
  });

  // ---------------------------------------------------------------------------
  // RENDERED TEMPLATE — indicator rows: cm-dictionary lookup; label rows: cm-text; each followed by a
  // Display properties button (the only way to open the panel). No drag-reorder handle.
  // ---------------------------------------------------------------------------
  describe('rendered rows', () => {
    let fixture: ComponentFixture<IndicatorsGridComponent>;
    let host: IndicatorsGridComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [IndicatorsGridComponent] })
        .overrideComponent(IndicatorsGridComponent, {
          set: {
            imports: [CommonModule, ReactiveFormsModule, TableModule, TooltipModule, StubValueAccessor],
            schemas: [NO_ERRORS_SCHEMA],
          },
        })
        .compileComponents();
      fixture = TestBed.createComponent(IndicatorsGridComponent);
      host = fixture.componentInstance;
    });

    const click = (el: HTMLElement): void => {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();
    };

    it('should render the indicator cell as a cm-dictionary lookup on the indicator dictionary', () => {
      host.rows = new UntypedFormArray([buildRow()]);
      fixture.detectChanges();

      const cell = fixture.debugElement.query(By.css('.ipd-grid__indicator-cell'));
      const lookup = cell.query(By.css('.ipd-grid__field.form-icon-wrapper cm-dictionary'));
      expect(lookup).not.toBeNull();
      expect(lookup.nativeElement.dictionary).toBe('SmarTrackRules');
    });

    it('should render the label cell as a cm-text field bound to LabelText', () => {
      host.rows = new UntypedFormArray([buildRow({ isLabel: true })]);
      fixture.detectChanges();

      const cell = fixture.debugElement.query(By.css('.ipd-grid__label-cell'));
      expect(cell.query(By.css('.ipd-grid__field.form-icon-wrapper cm-text'))).not.toBeNull();
      expect(cell.query(By.css('cm-dictionary'))).toBeNull();
    });

    for (const isLabel of [false, true]) {
      it(`should open Display properties from the button after the ${isLabel ? 'label' : 'indicator'} field`, () => {
        host.rows = new UntypedFormArray([buildRow({ isLabel })]);
        fixture.detectChanges();
        spyOn(host.rowSelected, 'emit');

        const button = fixture.debugElement.query(By.css('sympl-tertiary-button.ipd-grid__props-btn'));
        expect(button).not.toBeNull();
        expect(button.nativeElement.getAttribute('icon')).toBe('si-palette');
        expect(button.nativeElement.getAttribute('text')).toBe('Display properties');
        expect(button.nativeElement.getAttribute('size')).toBe('sm');
        click(button.nativeElement);
        expect(host.rowSelected.emit).toHaveBeenCalledOnceWith(0);
      });

      it(`should place the Display properties button directly after the ${isLabel ? 'label' : 'indicator'} field`, () => {
        host.rows = new UntypedFormArray([buildRow({ isLabel })]);
        fixture.detectChanges();

        const field: HTMLElement = fixture.nativeElement.querySelector('.ipd-grid__field');
        const button: HTMLElement = fixture.nativeElement.querySelector('.ipd-grid__props-btn');
        expect(field.nextElementSibling).toBe(button);
        expect(button.classList).toContain('text-nowrap');
      });
    }

    it('should render one Display properties button per row', () => {
      host.rows = new UntypedFormArray([buildRow(), buildRow({ isLabel: true }), buildRow()]);
      fixture.detectChanges();
      expect(fixture.debugElement.queryAll(By.css('.ipd-grid__props-btn')).length).toBe(3);
    });

    it('should open Display properties for the row whose button was clicked', () => {
      host.rows = new UntypedFormArray([buildRow(), buildRow({ isLabel: true })]);
      fixture.detectChanges();
      spyOn(host.rowSelected, 'emit');
      click(fixture.debugElement.queryAll(By.css('.ipd-grid__props-btn'))[1].nativeElement);
      expect(host.rowSelected.emit).toHaveBeenCalledOnceWith(1);
    });

    it('should not open Display properties when clicking the fields or the row itself', () => {
      host.rows = new UntypedFormArray([buildRow(), buildRow({ isLabel: true })]);
      fixture.detectChanges();
      spyOn(host.rowSelected, 'emit');

      for (const css of ['.ipd-grid__indicator-cell', '.ipd-grid__label-cell', '.ipd-grid__skip-col', '.ipd-grid__row']) {
        click(fixture.debugElement.query(By.css(css)).nativeElement);
      }
      expect(host.rowSelected.emit).not.toHaveBeenCalled();
    });

    it('should not render a drag-reorder handle', () => {
      host.rows = new UntypedFormArray([buildRow(), buildRow({ isLabel: true })]);
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.ipd-grid__handle-col'))).toBeNull();
      expect(fixture.debugElement.query(By.css('.si-grip-vertical'))).toBeNull();
      expect(fixture.debugElement.queryAll(By.css('thead th')).length).toBe(3);
    });
  });
});
