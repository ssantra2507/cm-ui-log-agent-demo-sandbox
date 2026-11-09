import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ColorSelectComponent, colorOptionsFor, LEGACY_FONT_DIALOG_COLORS } from './color-select.component';

describe('ColorSelectComponent (D-10 / D-33)', () => {
  it('offers legacy FontDialog sixteen named colours as opaque ARGB integers', () => {
    expect(LEGACY_FONT_DIALOG_COLORS.length).toBe(16);
    expect(LEGACY_FONT_DIALOG_COLORS[0]).toEqual(jasmine.objectContaining({ name: 'Black', argb: -16777216 }));
    expect(LEGACY_FONT_DIALOG_COLORS.find((c) => c.name === 'Red').argb).toBe(-65536);
    expect(LEGACY_FONT_DIALOG_COLORS.find((c) => c.name === 'White').argb).toBe(-1);
  });

  it('adds no custom entry for a stored named colour', () => {
    expect(colorOptionsFor(-65536).length).toBe(16);
  });

  it('keeps an unnamed stored ARGB as a Custom entry with the EXACT value — never snapped', () => {
    const stored = -16744449; // #007fff, no named match
    const options = colorOptionsFor(stored);
    expect(options.length).toBe(17);
    const custom = options[16];
    expect(custom.custom).toBeTrue();
    expect(custom.argb).toBe(stored);
    expect(custom.name).toContain('#007fff');
  });

  describe('component', () => {
    let fixture: ComponentFixture<ColorSelectComponent>;
    let component: ColorSelectComponent;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [ColorSelectComponent],
        providers: [provideNoopAnimations()],
      }).compileComponents();
      fixture = TestBed.createComponent(ColorSelectComponent);
      component = fixture.componentInstance;
    });

    it('selects the entry matching the stored value without emitting', () => {
      const emitted: number[] = [];
      component.valueChange.subscribe((v) => emitted.push(v));
      fixture.componentRef.setInput('value', -16744449);
      fixture.detectChanges();
      expect(component.selected().argb).toBe(-16744449);
      expect(emitted).toEqual([]);
    });

    it('emits the ARGB of a picked entry, and nothing when the same value is re-picked', () => {
      const emitted: number[] = [];
      component.valueChange.subscribe((v) => emitted.push(v));
      fixture.componentRef.setInput('value', -16777216);
      fixture.detectChanges();
      component.onChange(LEGACY_FONT_DIALOG_COLORS.find((c) => c.name === 'Navy'));
      component.onChange(LEGACY_FONT_DIALOG_COLORS[0]);
      expect(emitted).toEqual([LEGACY_FONT_DIALOG_COLORS.find((c) => c.name === 'Navy').argb]);
    });
  });
});
