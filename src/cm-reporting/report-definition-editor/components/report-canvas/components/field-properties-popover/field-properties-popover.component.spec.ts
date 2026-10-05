import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { FieldPropertiesPopoverComponent } from './field-properties-popover.component';
import { ReportItemType } from '../../../../services/report-canvas-data';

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

  it('is dirty only once family, size or display name differ from the item', () => {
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

  it('applies Font/FontSize, and DisplayName only when the item shows it', () => {
    const applied: Array<Partial<ReporTrackReportItem>> = [];
    component.applied.subscribe((p) => applied.push(p));
    component.onFamily(detail('Verdana'));
    component.onSize(detail(14));
    component.onDisplayName(detail('New Name'));
    component.apply();
    expect(applied).toEqual([{ Font: 'Verdana', FontSize: 14, DisplayName: 'New Name' }]);
  });

  it('omits DisplayName from the patch for a non-Label/FreeText item', () => {
    component = create(data);
    const applied: Array<Partial<ReporTrackReportItem>> = [];
    component.applied.subscribe((p) => applied.push(p));
    component.onFamily(detail('Verdana'));
    component.apply();
    expect(applied[0].DisplayName).toBeUndefined();
  });

  it('re-seeds display name, family and size when a different item is shown', () => {
    component.onFamily(detail('Verdana'));
    fixture.componentRef.setInput('item', data);
    fixture.detectChanges();
    expect(component.family()).toBe(data.Font);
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

  describe('branch coverage', () => {
    it('seeds defaults for an item with no font, size or display name', () => {
      component = create({ OID: 9, Type: ReportItemType.Label });
      expect(component.displayName()).toBe('');
      expect(component.family()).toBe('');
      expect(component.size()).toBe(10);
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

    it('a size change alone is enough to apply', () => {
      const applied: Array<Partial<ReporTrackReportItem>> = [];
      component.applied.subscribe((p) => applied.push(p));
      component.onSize(detail('14'));
      component.apply();
      expect(applied).toEqual([{ Font: 'Arial', FontSize: 14, DisplayName: 'Name' }]);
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
});
