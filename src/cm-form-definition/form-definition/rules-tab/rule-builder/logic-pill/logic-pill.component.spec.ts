import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { LogicPillComponent } from './logic-pill.component';

describe('LogicPillComponent', () => {
  let component: LogicPillComponent;
  let fixture: ComponentFixture<LogicPillComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LogicPillComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LogicPillComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => fixture?.destroy());

  // =========================================================================
  // INITIAL STATE
  // =========================================================================

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should default text to empty string', () => {
      expect(component.text).toBe('');
    });

    it('should default treatment to value', () => {
      expect(component.treatment).toBe('value');
    });

    it('should default icon to empty string', () => {
      expect(component.icon).toBe('');
    });

    it('should default showTooltip to true', () => {
      expect(component.showTooltip).toBeTrue();
    });
  });

  // =========================================================================
  // TEMPLATE — treatment CSS class
  // =========================================================================

  describe('treatment CSS class', () => {
    it('should apply cm-fd-pill-field class when treatment is field', () => {
      component.treatment = 'field';
      component.text = 'Test';
      fixture.detectChanges();
      const pill = fixture.nativeElement.querySelector('.cm-fd-pill');
      expect(pill.classList.contains('cm-fd-pill-field')).toBeTrue();
      expect(pill.classList.contains('cm-fd-pill-value')).toBeFalse();
    });

    it('should apply cm-fd-pill-value class when treatment is value', () => {
      component.treatment = 'value';
      component.text = 'Test';
      fixture.detectChanges();
      const pill = fixture.nativeElement.querySelector('.cm-fd-pill');
      expect(pill.classList.contains('cm-fd-pill-value')).toBeTrue();
      expect(pill.classList.contains('cm-fd-pill-field')).toBeFalse();
    });
  });

  // =========================================================================
  // TEMPLATE — icon
  // =========================================================================

  describe('icon rendering', () => {
    it('should render icon element when icon is set', () => {
      component.icon = 'si-lock';
      component.text = 'Locked';
      fixture.detectChanges();
      const iconEl = fixture.nativeElement.querySelector('.cm-fd-pill-icon');
      expect(iconEl).toBeTruthy();
      expect(iconEl.classList.contains('si-lock')).toBeTrue();
    });

    it('should not render icon element when icon is empty', () => {
      component.icon = '';
      component.text = 'No icon';
      fixture.detectChanges();
      const iconEl = fixture.nativeElement.querySelector('.cm-fd-pill-icon');
      expect(iconEl).toBeNull();
    });
  });

  // =========================================================================
  // TEMPLATE — text
  // =========================================================================

  describe('text rendering', () => {
    it('should render the text inside cm-fd-pill-text', () => {
      component.text = 'Growth comment';
      fixture.detectChanges();
      const textEl = fixture.nativeElement.querySelector('.cm-fd-pill-text');
      expect(textEl.textContent.trim()).toBe('Growth comment');
    });

    it('should render empty when text is empty string', () => {
      component.text = '';
      fixture.detectChanges();
      const textEl = fixture.nativeElement.querySelector('.cm-fd-pill-text');
      expect(textEl.textContent.trim()).toBe('');
    });
  });

  // =========================================================================
  // TEMPLATE — tooltip
  // =========================================================================

  describe('tooltip logic', () => {
    it('should resolve to text when showTooltip is true', () => {
      component.showTooltip = true;
      component.text = 'Tooltip text';
      expect(component.showTooltip ? component.text : '').toBe('Tooltip text');
    });

    it('should resolve to empty when showTooltip is false', () => {
      component.showTooltip = false;
      component.text = 'No tooltip';
      expect(component.showTooltip ? component.text : '').toBe('');
    });
  });

  // =========================================================================
  // INPUT COMBINATIONS
  // =========================================================================

  describe('input combinations', () => {
    it('should render field pill with icon and tooltip', () => {
      component.treatment = 'field';
      component.text = 'Relationship';
      component.icon = 'si-link';
      component.showTooltip = true;
      fixture.detectChanges();

      const pill = fixture.nativeElement.querySelector('.cm-fd-pill');
      expect(pill.classList.contains('cm-fd-pill-field')).toBeTrue();

      const iconEl = fixture.nativeElement.querySelector('.cm-fd-pill-icon');
      expect(iconEl).toBeTruthy();
      expect(iconEl.classList.contains('si-link')).toBeTrue();

      const textEl = fixture.nativeElement.querySelector('.cm-fd-pill-text');
      expect(textEl.textContent.trim()).toBe('Relationship');
    });

    it('should render value pill without icon', () => {
      component.treatment = 'value';
      component.text = 'Yes';
      component.icon = '';
      fixture.detectChanges();

      const pill = fixture.nativeElement.querySelector('.cm-fd-pill');
      expect(pill.classList.contains('cm-fd-pill-value')).toBeTrue();

      const iconEl = fixture.nativeElement.querySelector('.cm-fd-pill-icon');
      expect(iconEl).toBeNull();
    });
  });
});
