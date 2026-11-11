import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { FieldPropertiesPopoverComponent } from './field-properties-popover.component';
import { ARGB_BLACK, FontStyleFlag, ReportItemType } from '../../../../services/report-canvas-data';

// eslint-disable-next-line no-bitwise
const ARGB_DARK_GRAY = ARGB_BLACK | 0xa9a9a9;
// eslint-disable-next-line no-bitwise
const ARGB_NAVY = ARGB_BLACK | 0x000080;
// eslint-disable-next-line no-bitwise
const ARGB_RED = ARGB_BLACK | 0xff0000;
// eslint-disable-next-line no-bitwise
const ARGB_BLUE = ARGB_BLACK | 0x0000ff;

describe('FieldPropertiesPopoverComponent (anchored overlay, replaces the field-properties dialog)', () => {
  let fixture: ComponentFixture<FieldPropertiesPopoverComponent>;
  let component: FieldPropertiesPopoverComponent;

  const rect = (overrides: Partial<DOMRect> = {}): DOMRect =>
    ({ left: 100, top: 100, bottom: 120, right: 200, width: 100, height: 20, x: 100, y: 100, toJSON: () => ({}), ...overrides } as DOMRect);

  const label: ReporTrackReportItem = { OID: 1, Type: ReportItemType.Label, DisplayName: 'Name', Font: 'Arial', FontSize: 10 };
  const data: ReporTrackReportItem = { OID: 2, Type: ReportItemType.SqlDataField, DisplayName: 'Name', Font: 'Arial', FontSize: 10 };

  const create = (item: ReporTrackReportItem, anchor: DOMRect = rect()): FieldPropertiesPopoverComponent => {
    fixture.componentRef.setInput('item', item);
    fixture.componentRef.setInput('anchor', anchor);
    fixture.componentRef.setInput('fieldName', item.DisplayName);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [FieldPropertiesPopoverComponent] }).compileComponents();
    fixture = TestBed.createComponent(FieldPropertiesPopoverComponent);
    component = create(label);
  });

  it('shows Display name only for Label / FreeText items', () => {
    expect(component.showDisplayName()).toBeTrue();
    component = create(data);
    expect(component.showDisplayName()).toBeFalse();
  });

  it('maps item type to its read-out text', () => {
    component = create(data);
    expect(component.typeLabel()).toBe('Data');
    component = create({ ...data, Type: ReportItemType.FormulaField });
    expect(component.typeLabel()).toBe('Formula');
    component = create(label);
    expect(component.typeLabel()).toBe('Label');
    component = create({ ...label, Type: ReportItemType.FreeText });
    expect(component.typeLabel()).toBe('Text');
    component = create({ ...label, Type: ReportItemType.SpecialFieldPageNumber });
    expect(component.typeLabel()).toBe('Special');
  });

  it('appends a Custom entry to familyOptions for an out-of-list stored font', () => {
    component = create({ ...label, Font: 'Comic Sans MS' });
    const keys = component.familyOptions().map((o) => o.key);
    expect(keys).toContain('Comic Sans MS');
  });

  it('appends a Custom entry to sizeOptions for an out-of-list stored size', () => {
    component = create({ ...label, FontSize: 13 });
    const keys = component.sizeOptions().map((o) => o.key);
    expect(keys).toContain(13);
  });

  it('is dirty only once family, size, style, color or display name differ from the item', () => {
    expect(component.dirty()).toBeFalse();
    component.onFamily(detail('Verdana'));
    expect(component.dirty()).toBeTrue();
  });

  it('apply does nothing when readOnly or not dirty', () => {
    const applied: unknown[] = [];
    component.applied.subscribe((p) => applied.push(p));
    component.apply(); // not dirty
    expect(applied.length).toBe(0);

    fixture.componentRef.setInput('readOnly', true);
    component.onFamily(detail('Verdana'));
    component.apply();
    expect(applied.length).toBe(0);
  });

  it('rejects a display name containing ~ ^ or \\ without emitting', () => {
    component.onDisplayName(detail('bad~name'));
    const applied: unknown[] = [];
    component.applied.subscribe((p) => applied.push(p));
    component.apply();
    expect(component.errorMessage()).toBe('Display name cannot contain ~');
    expect(applied.length).toBe(0);
  });

  it('the dropdown handlers ignore an empty family and a non-positive or non-numeric size', () => {
    component.onFamily(detail(''));
    component.onFamily(detail(5));
    component.onSize(detail(0));
    component.onSize(detail('abc'));
    expect(component.family()).toBe('Arial');
    expect(component.size()).toBe(10);
  });

  it('rejects a blank font family or a non-positive size', () => {
    // The handlers never set these, so set the signals directly to reach apply()'s own guard.
    component.family.set('   ');
    component.apply();
    expect(component.errorMessage()).toBe('Choose a font and a size greater than zero.');

    component.family.set('Arial');
    component.size.set(0);
    component.apply();
    expect(component.errorMessage()).toBe('Choose a font and a size greater than zero.');
  });

  it('applies Font/FontSize/FontStyle/FontColor, and DisplayName only when the item shows it', () => {
    /** apply() always emits all four font properties; DisplayName is added for Label/FreeText only */
    const applied: Array<Partial<ReporTrackReportItem>> = [];
    component.applied.subscribe((p) => applied.push(p));
    component.onFamily(detail('Verdana'));
    component.onSize(detail(14));
    component.onDisplayName(detail('New Name'));
    component.apply();
    expect(applied).toEqual([{ Font: 'Verdana', FontSize: 14, FontStyle: FontStyleFlag.Regular, FontColor: ARGB_BLACK, DisplayName: 'New Name' }]);
  });

  it('omits DisplayName from the patch for a non-Label/FreeText item', () => {
    component = create(data);
    const applied: Array<Partial<ReporTrackReportItem>> = [];
    component.applied.subscribe((p) => applied.push(p));
    component.onFamily(detail('Verdana'));
    component.apply();
    expect(applied[0].DisplayName).toBeUndefined();
  });

  it('re-seeds display name, family, size, style and color when a different item is shown', () => {
    /** Changing item resets all font signals to the new item's values */
    component.onFamily(detail('Verdana'));
    component.onStyle(detail('bold'));
    component.onColor(detail('red'));
    fixture.componentRef.setInput('item', data);
    fixture.detectChanges();
    expect(component.family()).toBe(data.Font);
    expect(component.style()).toBe(FontStyleFlag.Regular);
    expect(component.color()).toBe(ARGB_BLACK);
    expect(component.dirty()).toBeFalse();
  });

  it('positions below the anchor when there is room, and above it when there is not', () => {
    component = create(label, rect({ bottom: 20 }));
    const below = component.position();
    expect(below['top']).toBeDefined();

    component = create(label, rect({ top: window.innerHeight - 10, bottom: window.innerHeight }));
    const above = component.position();
    expect(above['bottom']).toBeDefined();
  });

  it('onDocumentMouseDown emits closed for a click outside the popover host', () => {
    const closed: unknown[] = [];
    component.closed.subscribe(() => closed.push(true));
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    component.onDocumentMouseDown({ target: outside } as unknown as MouseEvent);
    expect(closed.length).toBe(1);
    outside.remove();
  });

  describe('styleOptions (static) and fontStyleKey()', () => {
    it('styleOptions has exactly 4 entries: Regular, Bold, Italic, Bold italic', () => {
      /** The style dropdown offers the same four options as layout-settings-modal */
      const keys = component.styleOptions.map((o) => o.key);
      expect(keys).toEqual(['regular', 'bold', 'italic', 'bold-italic']);
      expect(component.styleOptions.map((o) => o.text)).toEqual(['Regular', 'Bold', 'Italic', 'Bold italic']);
    });

    it('fontStyleKey() returns "regular" when FontStyle is 0 or absent', () => {
      /** Items with no FontStyle default to Regular */
      component = create({ ...label, FontStyle: undefined });
      expect(component.fontStyleKey()).toBe('regular');
      component = create({ ...label, FontStyle: FontStyleFlag.Regular });
      expect(component.fontStyleKey()).toBe('regular');
    });

    it('fontStyleKey() returns "bold" when only Bold is set', () => {
      component = create({ ...label, FontStyle: FontStyleFlag.Bold });
      expect(component.fontStyleKey()).toBe('bold');
    });

    it('fontStyleKey() returns "italic" when only Italic is set', () => {
      component = create({ ...label, FontStyle: FontStyleFlag.Italic });
      expect(component.fontStyleKey()).toBe('italic');
    });

    it('fontStyleKey() returns "bold-italic" when both Bold and Italic are set', () => {
      // eslint-disable-next-line no-bitwise
      component = create({ ...label, FontStyle: FontStyleFlag.Bold | FontStyleFlag.Italic });
      expect(component.fontStyleKey()).toBe('bold-italic');
    });

    it('fontStyleKey() maps Bold+Underline to "bold" (Underline is not in the offered dropdown)', () => {
      /** Underline/Strikeout bits are preserved in apply() but the dropdown only shows Bold/Italic */
      // eslint-disable-next-line no-bitwise
      component = create({ ...label, FontStyle: FontStyleFlag.Bold | FontStyleFlag.Underline });
      expect(component.fontStyleKey()).toBe('bold');
    });
  });

  describe('onStyle()', () => {
    it('sets style to Bold when "bold" is selected', () => {
      component.onStyle(detail('bold'));
      expect(component.style()).toBe(FontStyleFlag.Bold);
    });

    it('sets style to Italic when "italic" is selected', () => {
      component.onStyle(detail('italic'));
      expect(component.style()).toBe(FontStyleFlag.Italic);
    });

    it('sets style to Bold|Italic when "bold-italic" is selected', () => {
      component.onStyle(detail('bold-italic'));
      // eslint-disable-next-line no-bitwise
      expect(component.style()).toBe(FontStyleFlag.Bold | FontStyleFlag.Italic);
    });

    it('sets style back to Regular when "regular" is selected', () => {
      component.onStyle(detail('bold'));
      component.onStyle(detail('regular'));
      expect(component.style()).toBe(FontStyleFlag.Regular);
    });

    it('ignores an unknown style key and leaves style unchanged', () => {
      component.onStyle(detail('bold'));
      component.onStyle(detail('strikeout')); // not an offered key
      expect(component.style()).toBe(FontStyleFlag.Bold);
    });

    it('makes dirty() true when style differs from the item', () => {
      expect(component.dirty()).toBeFalse();
      component.onStyle(detail('bold'));
      expect(component.dirty()).toBeTrue();
    });

    it('does not make dirty() true when style is set back to the item value', () => {
      component.onStyle(detail('bold'));
      component.onStyle(detail('regular')); // back to the default
      expect(component.dirty()).toBeFalse();
    });
  });

  describe('colorOptions() and fontColorKey()', () => {
    it('colorOptions() has 5 named entries when the stored color is in the list', () => {
      /** No Custom entry when color is a recognised named ARGB */
      component = create({ ...label, FontColor: ARGB_BLACK });
      expect(component.colorOptions().length).toBe(5);
      const keys = component.colorOptions().map((o) => o.key);
      expect(keys).toEqual(['black', 'dark-gray', 'navy', 'red', 'blue']);
    });

    it('colorOptions() appends a Custom entry when the stored color is not in the named list', () => {
      /** A report item with an arbitrary ARGB color gets a Custom fallback option */
      component = create({ ...label, FontColor: 0x12345678 });
      expect(component.colorOptions().length).toBe(6);
      expect(component.colorOptions().at(-1)!.key).toBe('custom');
    });

    it('fontColorKey() returns "black" for ARGB_BLACK', () => {
      component = create({ ...label, FontColor: ARGB_BLACK });
      expect(component.fontColorKey()).toBe('black');
    });

    it('fontColorKey() returns the correct key for each named color', () => {
      component = create({ ...label, FontColor: ARGB_DARK_GRAY });
      expect(component.fontColorKey()).toBe('dark-gray');
      component = create({ ...label, FontColor: ARGB_NAVY });
      expect(component.fontColorKey()).toBe('navy');
      component = create({ ...label, FontColor: ARGB_RED });
      expect(component.fontColorKey()).toBe('red');
      component = create({ ...label, FontColor: ARGB_BLUE });
      expect(component.fontColorKey()).toBe('blue');
    });

    it('fontColorKey() returns "custom" for an unrecognised ARGB value', () => {
      component = create({ ...label, FontColor: 0x12345678 });
      expect(component.fontColorKey()).toBe('custom');
    });

    it('fontColorKey() returns "black" when FontColor is absent (defaults to ARGB_BLACK)', () => {
      component = create({ ...label, FontColor: undefined });
      expect(component.fontColorKey()).toBe('black');
    });
  });

  describe('onColor()', () => {
    it('sets color to Red when "red" is selected', () => {
      component.onColor(detail('red'));
      expect(component.color()).toBe(ARGB_RED);
    });

    it('sets color to each named color correctly', () => {
      component.onColor(detail('dark-gray'));
      expect(component.color()).toBe(ARGB_DARK_GRAY);
      component.onColor(detail('navy'));
      expect(component.color()).toBe(ARGB_NAVY);
      component.onColor(detail('blue'));
      expect(component.color()).toBe(ARGB_BLUE);
      component.onColor(detail('black'));
      expect(component.color()).toBe(ARGB_BLACK);
    });

    it('ignores an unknown color key (including "custom") and leaves color unchanged', () => {
      /** "custom" is displayed as a fallback but is not selectable — it has no ARGB in FONT_COLOR_OPTIONS */
      component = create({ ...label, FontColor: ARGB_RED });
      component.onColor(detail('custom'));
      expect(component.color()).toBe(ARGB_RED);
      component.onColor(detail('unknown-key'));
      expect(component.color()).toBe(ARGB_RED);
    });

    it('makes dirty() true when color differs from the item', () => {
      component = create({ ...label, FontColor: ARGB_BLACK });
      expect(component.dirty()).toBeFalse();
      component.onColor(detail('red'));
      expect(component.dirty()).toBeTrue();
    });

    it('does not make dirty() true when color is set back to the item value', () => {
      component = create({ ...label, FontColor: ARGB_BLACK });
      component.onColor(detail('red'));
      component.onColor(detail('black')); // back to the item value
      expect(component.dirty()).toBeFalse();
    });
  });

  describe('apply() includes FontStyle and FontColor in the patch', () => {
    it('emits FontStyle and FontColor even when they have not been changed', () => {
      /** Every apply() always includes all four font properties in the patch */
      component = create({ ...label, FontStyle: FontStyleFlag.Bold, FontColor: ARGB_NAVY });
      const applied: Array<Partial<ReporTrackReportItem>> = [];
      component.applied.subscribe((p) => applied.push(p));
      component.onFamily(detail('Verdana')); // make dirty via family only
      component.apply();
      expect(applied[0].FontStyle).toBe(FontStyleFlag.Bold);
      expect(applied[0].FontColor).toBe(ARGB_NAVY);
    });

    it('emits the updated FontStyle when style was changed before applying', () => {
      const applied: Array<Partial<ReporTrackReportItem>> = [];
      component.applied.subscribe((p) => applied.push(p));
      component.onStyle(detail('italic'));
      component.apply();
      expect(applied[0].FontStyle).toBe(FontStyleFlag.Italic);
    });

    it('emits the updated FontColor when color was changed before applying', () => {
      const applied: Array<Partial<ReporTrackReportItem>> = [];
      component.applied.subscribe((p) => applied.push(p));
      component.onColor(detail('red'));
      component.apply();
      expect(applied[0].FontColor).toBe(ARGB_RED);
    });
  });

  describe('branch coverage', () => {
    it('seeds defaults for an item with no font, size, style, color or display name', () => {
      component = create({ OID: 9, Type: ReportItemType.Label });
      expect(component.displayName()).toBe('');
      expect(component.family()).toBe('');
      expect(component.size()).toBe(10);
      expect(component.style()).toBe(FontStyleFlag.Regular);
      expect(component.color()).toBe(ARGB_BLACK);
      expect(component.dirty()).toBeFalse();
    });

    it('offers the standard lists without a Custom entry for a blank font or a listed size', () => {
      component = create({ ...label, Font: '  ', FontSize: 12 });
      expect(component.familyOptions().length).toBe(6);
      expect(component.sizeOptions().length).toBe(10);
      component = create({ ...label, FontSize: undefined });
      expect(component.sizeOptions().length).toBe(10);
    });

    it('keeps the stored size in ascending order with the standard sizes', () => {
      component = create({ ...label, FontSize: 13 });
      const keys = component.sizeOptions().map((o) => o.key);
      expect(keys.indexOf(13)).toBe(keys.indexOf(12) + 1);
    });

    it('a non-string display-name event keeps the current draft', () => {
      component.onDisplayName(detail('Draft'));
      component.onDisplayName(detail(5));
      expect(component.displayName()).toBe('Draft');
    });

    it('a display-name change alone makes a Label dirty, but not a data field', () => {
      component.onDisplayName(detail('Changed'));
      expect(component.dirty()).toBeTrue();
      component = create(data);
      component.onDisplayName(detail('Changed'));
      expect(component.dirty()).toBeFalse();
    });

    it('rejects ^ and \\ in a display name too', () => {
      component.onDisplayName(detail('a^b'));
      component.apply();
      expect(component.errorMessage()).toBe('Display name cannot contain ^');
      component.onDisplayName(detail('a\\b'));
      component.apply();
      expect(component.errorMessage()).toBe('Display name cannot contain \\');
    });

    it('a size change alone is enough to apply — patch includes all four font properties', () => {
      /** Updated: apply() now always includes FontStyle and FontColor */
      const applied: Array<Partial<ReporTrackReportItem>> = [];
      component.applied.subscribe((p) => applied.push(p));
      component.onSize(detail('14'));
      component.apply();
      expect(applied[0]).toEqual({ Font: 'Arial', FontSize: 14, FontStyle: FontStyleFlag.Regular, FontColor: ARGB_BLACK, DisplayName: 'Name' });
    });

    it('a click inside the popover does not close it', () => {
      const closed: unknown[] = [];
      component.closed.subscribe(() => closed.push(true));
      const inside = fixture.nativeElement as HTMLElement;
      component.onDocumentMouseDown({ target: inside } as unknown as MouseEvent);
      expect(closed.length).toBe(0);
    });

    it('clamps the popover inside the viewport on both sides', () => {
      component = create(label, rect({ left: -50, bottom: 20 }));
      expect(component.position()['left']).toBe('8px');
      component = create(label, rect({ left: window.innerWidth + 100, bottom: 20 }));
      expect(component.position()['left']).toBe(`${window.innerWidth - 272 - 8}px`);
      expect(component.position()['width']).toBe('272px');
    });
  });

  describe('Underline / Strikeout (legacy Font dialog Effects)', () => {
    it('reads the Underline / Strikeout bits and toggles each without touching Bold / Italic', () => {
      // eslint-disable-next-line no-bitwise
      component = create({ ...label, FontStyle: FontStyleFlag.Bold | FontStyleFlag.Underline });
      expect(component.underline()).toBeTrue();
      expect(component.strikeout()).toBeFalse();
      component.onEffect(FontStyleFlag.Strikeout, detail(true));
      component.onEffect(FontStyleFlag.Underline, detail(false));
      // eslint-disable-next-line no-bitwise
      expect(component.style()).toBe(FontStyleFlag.Bold | FontStyleFlag.Strikeout);
    });

    it('choosing a Style keeps the Underline / Strikeout bits', () => {
      // eslint-disable-next-line no-bitwise
      component = create({ ...label, FontStyle: FontStyleFlag.Underline | FontStyleFlag.Strikeout });
      component.onStyle(detail('italic'));
      // eslint-disable-next-line no-bitwise
      expect(component.style()).toBe(FontStyleFlag.Italic | FontStyleFlag.Underline | FontStyleFlag.Strikeout);
    });

    it('apply() sends the effect bits in FontStyle', () => {
      const patches: Partial<ReporTrackReportItem>[] = [];
      component.applied.subscribe((p) => patches.push(p));
      component.onEffect(FontStyleFlag.Underline, detail(true));
      component.apply();
      expect(patches[0].FontStyle).toBe(FontStyleFlag.Underline);
      expect(patches[0].CustomFormats).toBeUndefined();
    });
  });

  describe('Numeric / Date / Time tabs (legacy ReportItemProperties tabs)', () => {
    const numberItem: ReporTrackReportItem = { ...data, DataType: 2, CustomFormats: { NbrType: 'Numeric', CustomNumber: false, DateTimeFormat: '' } };
    const patchOf = (): Partial<ReporTrackReportItem> => {
      const patches: Partial<ReporTrackReportItem>[] = [];
      component.applied.subscribe((p) => patches.push(p));
      component.apply();
      return patches[0];
    };

    it('shows the tabs by data type, and none for a String field', () => {
      expect(component.formatTabs()).toEqual([]);
      component = create({ ...data, DataType: 1 });
      expect(component.formatTabs()).toEqual(['numeric']);
      component = create({ ...data, DataType: 3 });
      expect(component.formatTabs()).toEqual(['date']);
      component = create({ ...data, DataType: 4 });
      expect(component.formatTabs()).toEqual(['date', 'time']);
      component = create({ ...data, DataType: 5 });
      expect(component.formatTabs()).toEqual(['time']);
      expect(component.tabName('time')).toBe('Time');
      expect(component.position()['width']).toBe('420px');
    });

    it('an untouched tab is not dirty and Apply never rewrites CustomFormats', () => {
      component = create(numberItem);
      expect(component.formatsDirty()).toBeFalse();
      expect(component.dirty()).toBeFalse();
      component.family.set('Verdana');
      expect(patchOf().CustomFormats).toBeUndefined();
    });

    it('Numeric: an uncustomised field starts at 2 digits; Apply writes the numeric members and CustomNumber', () => {
      component = create(numberItem);
      expect(component.numeric().digits).toBe(2);
      component.onNumericDigits(detail(3));
      component.onNumericOption('useParen', detail('Yes'));
      const patch = patchOf();
      expect(patch.CustomFormats).toEqual(
        jasmine.objectContaining({ NbrType: 'Numeric', NbrDigits: 3, LeadingZero: 'Yes', UseParen: 'Yes', GrpDigit: 'Default', CustomNumber: true })
      );
      expect(component.numericSamples().map((s) => s.text)).toEqual(['(12.000)', '0.470', '12,345.670']);
    });

    it('Numeric: Integer locks digits and leading zero; User Defined needs a mask before Apply', () => {
      component = create(numberItem);
      component.onNumericType(detail('Integer'));
      expect(component.numeric()).toEqual(jasmine.objectContaining({ type: 'Integer', digits: 0, leadingZero: 'No' }));
      expect(component.numericLocked().digits).toBeTrue();

      component.onNumericType(detail('User_Defined'));
      expect(component.isUserDefined()).toBeTrue();
      expect(component.canApply()).toBeFalse();
      component.apply();
      component.onNumericMask(detail('#,##0.0'));
      expect(component.canApply()).toBeTrue();
      component.checkMask();
      expect(component.numericSamples().map((s) => s.text)).toEqual(['-12.0', '0.5', '12,345.7']);
      expect(patchOf().CustomFormats).toEqual(jasmine.objectContaining({ NbrType: 'User_Defined', UsrDefNbrFmtMask: '#,##0.0', CustomNumber: true }));
    });

    it('Date: builds legacy DateTimeFormat from order, parts and quoted separators', () => {
      component = create({ ...data, DataType: 3, CustomFormats: { DateOrder: 'MDY', MonthFormat: 'MM', DayFormat: 'dd', YearFormat: 'yyyy', SeparatorFirst: '/', SeparatorSecond: '/', DayofWeekType: 'None' } });
      component.onDateOption('order', detail('YMD'));
      component.onDateText('first', detail('-'));
      component.onDateText('second', detail('-'));
      expect(patchOf().CustomFormats).toEqual(
        jasmine.objectContaining({ DateOrder: 'YMD', DateTimeFormat: "yyyy'-'MM'-'dd", SeparatorFirst: '-' })
      );
    });

    it('Date / Time text refuses a single quote, as legacy does', () => {
      component = create({ ...data, DataType: 3, CustomFormats: {} });
      component.onDateText('prefix', detail('a\'b'));
      expect(component.date().prefix).toBe('ab');
      expect(component.errorMessage()).toContain('is not a valid character');
    });

    it('Moment: DateTimeFormat is the date code, a space, then the time code (12 hour → tt)', () => {
      component = create({ ...data, DataType: 4, CustomFormats: { DateOrder: 'MDY', MonthFormat: 'M', DayFormat: 'd', YearFormat: 'yyyy', SeparatorFirst: '/', SeparatorSecond: '/', DayofWeekType: 'None', ClockType: '24hr', HourFormat: 'hh', MinuteFormat: 'mm', SecondFormat: 'None', SeparatorHourMinute: ':' } });
      component.onTimeOption('clock', detail('12hr'));
      const patch = patchOf();
      expect(patch.CustomFormats).toEqual(
        jasmine.objectContaining({ ClockType: '12hr', ClockTypeSymbol: 'AM/PM', DateTimeFormat: "M'/'d'/'yyyy hh':'mm tt" })
      );
      expect(component.timeSample()).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
    });

    it('Time: 24 hour writes H and drops the clock symbol', () => {
      component = create({ ...data, DataType: 5, CustomFormats: { ClockType: '12hr', ClockTypeSymbol: 'A/P', HourFormat: 'h', MinuteFormat: 'mm', SecondFormat: 'ss', SeparatorHourMinute: ':', SeparatorMinuteSecond: ':' } });
      component.onTimeOption('clock', detail('24hr'));
      component.onTimeText('minuteSecondSeparator', detail('.'));
      expect(patchOf().CustomFormats).toEqual(jasmine.objectContaining({ ClockType: '24hr', ClockTypeSymbol: '', DateTimeFormat: "H':'mm'.'ss" }));
    });
  });
});
