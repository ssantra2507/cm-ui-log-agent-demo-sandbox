import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { IndicatorsGridComponent } from './indicators-grid.component';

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

  describe('rowStyle', () => {
    // Decodes the row's hidden Color/FontStyle/FontSize columns (CF-018) into the inline style its text cell
    // renders with — Display properties writes those columns live, so the grid cell changes with it.
    it('should decode a hex Color to the inline color', () => {
      expect(component['rowStyle'](buildRow({ color: '&hff0000' }))).toEqual(
        jasmine.objectContaining({ color: '#ff0000' })
      );
    });

    it('should default to black when Color is empty', () => {
      expect(component['rowStyle'](buildRow())).toEqual(jasmine.objectContaining({ color: '#000000' }));
    });

    it('should map a Bold FontStyle to font-weight 700', () => {
      expect(component['rowStyle'](buildRow({ fontStyle: 'Bold' }))).toEqual(
        jasmine.objectContaining({ 'font-weight': '700' })
      );
    });

    it('should map a non-Bold FontStyle to font-weight 400', () => {
      expect(component['rowStyle'](buildRow({ fontStyle: 'Italic' }))).toEqual(
        jasmine.objectContaining({ 'font-weight': '400' })
      );
    });

    it('should convert FontSize from points to pixels at 4/3', () => {
      expect(component['rowStyle'](buildRow({ fontSize: '12' }))).toEqual(
        jasmine.objectContaining({ 'font-size': '16px' })
      );
    });

    it('should fall back to the default 8.25pt font size when FontSize is empty', () => {
      expect(component['rowStyle'](buildRow())).toEqual(jasmine.objectContaining({ 'font-size': '11px' }));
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

  describe('onRowReorder', () => {
    // PrimeNG has already mutated rows.controls in place; this just forwards the drag/drop indices (D-26).
    it('should emit reordered with the drag/drop indices', () => {
      spyOn(component.reordered, 'emit');
      const event = { dragIndex: 0, dropIndex: 2 };
      component['onRowReorder'](event);
      expect(component.reordered.emit).toHaveBeenCalledWith(event);
    });
  });

  describe('stop', () => {
    // An editable cell's own click must not bubble into the row-select handler.
    it('should stop event propagation', () => {
      const event = jasmine.createSpyObj<Event>('Event', ['stopPropagation']);
      component['stop'](event);
      expect(event.stopPropagation).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // RENDERED TEMPLATE — the indicator cell is plain text now, not `cm-dictionary`, and (unlike LabelText/
  // LinesToSkip) carries no `stop($event)`, so a click on it bubbles to the row and opens Display properties.
  // ---------------------------------------------------------------------------
  describe('indicator cell (rendered)', () => {
    let fixture: ComponentFixture<IndicatorsGridComponent>;
    let host: IndicatorsGridComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [IndicatorsGridComponent] }).compileComponents();
      fixture = TestBed.createComponent(IndicatorsGridComponent);
      host = fixture.componentInstance;
    });

    it('should render the Indicator term\'s Name as plain text, with no cm-dictionary lookup', () => {
      host.rows = new UntypedFormArray([buildRow()]);
      fixture.detectChanges();

      const cell = fixture.debugElement.query(By.css('.ipd-grid__indicator-cell'));
      expect(cell).not.toBeNull();
      expect(cell.nativeElement.textContent).toContain('Falls');
      expect(fixture.debugElement.query(By.css('cm-dictionary'))).toBeNull();
    });

    // The behavior fix: this cell no longer calls `stop($event)`, so the row's own (click) — onRowClick —
    // receives the bubbled event and emits rowSelected (opens Display properties).
    it('should emit rowSelected when the indicator cell itself is clicked', () => {
      host.rows = new UntypedFormArray([buildRow()]);
      fixture.detectChanges();
      spyOn(host.rowSelected, 'emit');

      const cell = fixture.debugElement.query(By.css('.ipd-grid__indicator-cell'));
      cell.nativeElement.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();

      expect(host.rowSelected.emit).toHaveBeenCalledWith(0);
    });

    // Label cell is plain text too (prototype's bold "New Label" default), not an inline cm-text input —
    // editing moved to the Display properties panel, same as the indicator cell's own fix.
    it('should render the label cell as plain text (no cm-text), falling back to "New Label" when blank', () => {
      host.rows = new UntypedFormArray([buildRow({ isLabel: true })]);
      fixture.detectChanges();

      const cell = fixture.debugElement.query(By.css('.ipd-grid__label-cell'));
      expect(cell).not.toBeNull();
      expect(cell.nativeElement.textContent).toContain('New Label');
      expect(cell.query(By.css('cm-text'))).toBeNull();
    });

    // Label row path matches the indicator cell's own fix: the label cell is plain text with no
    // stop($event), so its click bubbles to the row handler and opens Display properties too.
    it('should emit rowSelected when a label row\'s label cell is clicked', () => {
      host.rows = new UntypedFormArray([buildRow({ isLabel: true })]);
      fixture.detectChanges();
      spyOn(host.rowSelected, 'emit');

      const cell = fixture.debugElement.query(By.css('.ipd-grid__label-cell'));
      cell.nativeElement.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();

      expect(host.rowSelected.emit).toHaveBeenCalledWith(0);
    });

    // The skip-column cell still calls stop($event) too — unaffected by this change.
    it('should NOT emit rowSelected when the "No. of lines to skip" cell is clicked', () => {
      host.rows = new UntypedFormArray([buildRow()]);
      fixture.detectChanges();
      spyOn(host.rowSelected, 'emit');

      const cell = fixture.debugElement.query(By.css('.ipd-grid__skip-col'));
      cell.nativeElement.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();

      expect(host.rowSelected.emit).not.toHaveBeenCalled();
    });
  });
});
