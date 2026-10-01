import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { LayoutSettingsModalComponent, LayoutSettingsResult } from './layout-settings-modal.component';

describe('LayoutSettingsModalComponent (Phase 11, legacy PageLayout)', () => {
  let modalRef: jasmine.SpyObj<BsModalRef>;

  const create = (report = {}): LayoutSettingsModalComponent => {
    const fixture = TestBed.createComponent(LayoutSettingsModalComponent);
    fixture.componentInstance.report = report;
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    await TestBed.configureTestingModule({
      imports: [LayoutSettingsModalComponent],
      providers: [{ provide: BsModalRef, useValue: modalRef }, provideNoopAnimations()],
    }).compileComponents();
  });

  it('keeps an out-of-list line spacing and page size as Custom entries (D-30)', () => {
    const component = create({ LineSpacing: 1.25, PageWidth: 7, PageLength: 9 });
    expect(component.spacingOptions().some((o) => o.text === 'Custom (1.25)')).toBeTrue();
    expect(component.pageSizeKey()).toBe('custom');
  });

  it('resets a preview sample of 1 to 0 with legacy message', () => {
    const component = create({});
    component.onNumber('previewSample', detail(1));
    component.onPreviewBlur();
    expect(component.previewSample()).toBe(0);
    expect(component.info()).toContain('zero or a number greater than one');
  });

  it('emits report members with margins snapped to 1/16 and font style flags', () => {
    const component = create({ DataFont: 'Arial', LabelFont: 'Arial', PageWidth: 8.5, PageLength: 11 });
    const results: LayoutSettingsResult[] = [];
    component.applied.subscribe((r) => results.push(r));
    component.onMargin('left', detail(0.3));
    component.onFontStyle('data', 1, detail(true));
    component.onFontStyle('data', 2, detail(true));
    component.onPageSize(detail('legal'));
    component.apply();
    expect(results.length).toBe(1);
    expect(results[0].report.MarginLeft).toBe(0.3125);
    expect(results[0].report.DataFontStyle).toBe(3);
    expect(results[0].report.PageLength).toBe(14);
    expect(results[0].report.ReportStyle).toBe(0); // Tabular default
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('refuses margins that leave no room', () => {
    const component = create({ DataFont: 'Arial', LabelFont: 'Arial', PageWidth: 8.5, PageLength: 11 });
    component.onMargin('left', detail(5));
    component.onMargin('right', detail(4));
    component.apply();
    expect(component.errorMessage()).toContain('no room');
  });

  it('recognises Triple (3) as a standard vertical-spacing option with no Custom entry', () => {
    const component = create({ LineSpacing: 3 });
    expect(component.spacingOptions().some((o) => o.text?.toString().startsWith('Custom'))).toBeFalse();
    expect(component.spacingOptions().some((o) => o.text === 'Triple')).toBeTrue();
  });

  it('keeps a stored line-spacing of 1.5 (removed option) as a Custom entry', () => {
    const component = create({ LineSpacing: 1.5 });
    expect(component.spacingOptions().some((o) => o.text === 'Custom (1.5)')).toBeTrue();
  });

  it('switches to Worksheet mode when report style dropdown changes to Worksheet', () => {
    const component = create({});
    component.onReportStyle(detail('Worksheet'));
    expect(component.isWorksheet()).toBeTrue();
    expect(component.reportStyleText()).toBe('Worksheet');
  });

  it('switches back to Tabular mode when report style dropdown changes to Tabular', () => {
    const component = create({ ReportStyle: 1 });
    component.onReportStyle(detail('Tabular'));
    expect(component.isWorksheet()).toBeFalse();
    expect(component.reportStyleText()).toBe('Tabular');
  });

  it('emits ReportStyle Worksheet when switched via dropdown before Apply', () => {
    const component = create({ DataFont: 'Arial', LabelFont: 'Arial', PageWidth: 8.5, PageLength: 11 });
    const results: LayoutSettingsResult[] = [];
    component.applied.subscribe((r) => results.push(r));
    component.onReportStyle(detail('Worksheet'));
    component.apply();
    expect(results[0].report.ReportStyle).toBe(1);
  });

  it('no longer blocks Apply when preview sample is 1 (validation removed with hidden field)', () => {
    const component = create({ DataFont: 'Arial', LabelFont: 'Arial', PageWidth: 8.5, PageLength: 11 });
    component.onNumber('previewSample', detail(1));
    component.apply();
    expect(component.errorMessage()).toBe('');
  });

  it('displays A4 with metric dimensions (210 × 297 mm)', () => {
    const component = create({});
    const a4 = component.pageSizeOptions().find((o) => o.key === 'a4');
    expect(a4?.text).toBe('A4 (210 × 297 mm)');
  });

  it('provides Portrait and Landscape as orientation dropdown options', () => {
    const component = create({});
    const keys = component.orientationOptions.map((o) => o.key);
    expect(keys).toContain('portrait');
    expect(keys).toContain('landscape');
  });

  it('sets landscape when orientation dropdown selects Landscape', () => {
    const component = create({});
    component.onOrientation(detail('landscape'));
    expect(component.landscape()).toBeTrue();
  });

  it('clears landscape when orientation dropdown selects Portrait', () => {
    const component = create({ Landscape: true });
    component.onOrientation(detail('portrait'));
    expect(component.landscape()).toBeFalse();
  });

  it('fontFamilyOptions includes all 6 standard fonts and no Custom for a known family', () => {
    const component = create({ DataFont: 'Arial' });
    const keys = component.fontFamilyOptions(component.data()).map((o) => o.key);
    expect(keys).toContain('Arial');
    expect(keys).toContain('Courier New');
    expect(keys).toContain('Helvetica');
    expect(keys.some((k) => String(k).startsWith('Custom'))).toBeFalse();
  });

  it('fontFamilyOptions appends a Custom entry for an out-of-list font family', () => {
    const component = create({ DataFont: 'Comic Sans MS' });
    const opt = component.fontFamilyOptions(component.data()).find((o) => String(o.text).startsWith('Custom'));
    expect(opt).toBeDefined();
    expect(opt?.key).toBe('Comic Sans MS');
  });

  it('fontStyleKey maps Bold+Italic bitmask to bold-italic and Bold-only to bold', () => {
    const component = create({});
    expect(component.fontStyleKey({ family: '', size: 10, style: 3, color: 0, applyToExisting: false })).toBe('bold-italic');
    expect(component.fontStyleKey({ family: '', size: 10, style: 1, color: 0, applyToExisting: false })).toBe('bold');
    expect(component.fontStyleKey({ family: '', size: 10, style: 5, color: 0, applyToExisting: false })).toBe('bold');
    expect(component.fontStyleKey({ family: '', size: 10, style: 0, color: 0, applyToExisting: false })).toBe('regular');
  });

  it('onFontStyleDropdown sets style to 3 for bold-italic and 0 for regular', () => {
    const component = create({});
    component.onFontStyleDropdown('data', detail('bold-italic'));
    expect(component.data().style).toBe(3);
    component.onFontStyleDropdown('data', detail('regular'));
    expect(component.data().style).toBe(0);
  });

  it('fontSizeOptions includes 9 standard sizes and no Custom for a standard size', () => {
    const component = create({ DataFontSize: 10 });
    const texts = component.fontSizeOptions(component.data()).map((o) => o.text);
    expect(texts).toContain('8');
    expect(texts).toContain('24');
    expect(texts.some((t) => String(t).startsWith('Custom'))).toBeFalse();
  });

  it('fontSizeOptions appends a Custom entry for an out-of-list font size', () => {
    const component = create({ DataFontSize: 13 });
    const opt = component.fontSizeOptions(component.data()).find((o) => String(o.text).startsWith('Custom'));
    expect(opt?.key).toBe('13');
  });

  it('fontColorKey returns black for ARGB_BLACK and onFontColorDropdown sets navy ARGB', () => {
    const component = create({});
    expect(component.fontColorKey(component.data())).toBe('black');
    component.onFontColorDropdown('data', detail('navy'));
    expect(component.data().color).toBe(-16777088);
  });
});
