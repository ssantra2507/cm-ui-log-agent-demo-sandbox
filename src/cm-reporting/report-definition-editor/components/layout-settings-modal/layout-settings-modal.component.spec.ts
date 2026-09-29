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
    expect(modalRef.hide).toHaveBeenCalled();
  });

  it('refuses margins that leave no room', () => {
    const component = create({ DataFont: 'Arial', LabelFont: 'Arial', PageWidth: 8.5, PageLength: 11 });
    component.onMargin('left', detail(5));
    component.onMargin('right', detail(4));
    component.apply();
    expect(component.errorMessage()).toContain('no room');
  });
});
