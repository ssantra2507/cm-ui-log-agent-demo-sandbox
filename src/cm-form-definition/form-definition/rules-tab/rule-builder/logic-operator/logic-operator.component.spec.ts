import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { LogicOperatorComponent } from './logic-operator.component';
import { LOGICAL_AND, LOGICAL_OR } from 'src/cm-services/core/rules-tab.service';

describe('LogicOperatorComponent', () => {
  let component: LogicOperatorComponent;
  let fixture: ComponentFixture<LogicOperatorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LogicOperatorComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(LogicOperatorComponent);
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

    it('should default operator to And', () => {
      expect(component.operator).toBe(LOGICAL_AND);
    });

    it('should default interactive to false', () => {
      expect(component.interactive).toBeFalse();
    });

    it('should default disabled to false', () => {
      expect(component.disabled).toBeFalse();
    });

    it('should expose LOGICAL_OR as logicalOr', () => {
      expect(component.logicalOr).toBe(LOGICAL_OR);
    });
  });

  // =========================================================================
  // isOr GETTER
  // =========================================================================

  describe('isOr getter', () => {
    it('should return true when operator is Or', () => {
      component.operator = LOGICAL_OR;
      expect(component.isOr).toBeTrue();
    });

    it('should return false when operator is And', () => {
      component.operator = LOGICAL_AND;
      expect(component.isOr).toBeFalse();
    });

    it('should return false for any other value', () => {
      component.operator = 'Something';
      expect(component.isOr).toBeFalse();
    });
  });

  // =========================================================================
  // set() METHOD
  // =========================================================================

  describe('set()', () => {
    it('should emit Or when called with true and operator is And', () => {
      component.operator = LOGICAL_AND;
      component.interactive = true;
      component.disabled = false;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(true);

      expect(spy).toHaveBeenCalledWith(LOGICAL_OR);
    });

    it('should emit And when called with false and operator is Or', () => {
      component.operator = LOGICAL_OR;
      component.interactive = true;
      component.disabled = false;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(false);

      expect(spy).toHaveBeenCalledWith(LOGICAL_AND);
    });

    it('should not emit when value is already the current operator (And → And)', () => {
      component.operator = LOGICAL_AND;
      component.interactive = true;
      component.disabled = false;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(false);

      expect(spy).not.toHaveBeenCalled();
    });

    it('should not emit when value is already the current operator (Or → Or)', () => {
      component.operator = LOGICAL_OR;
      component.interactive = true;
      component.disabled = false;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(true);

      expect(spy).not.toHaveBeenCalled();
    });

    it('should not emit when disabled is true', () => {
      component.operator = LOGICAL_AND;
      component.interactive = true;
      component.disabled = true;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(true);

      expect(spy).not.toHaveBeenCalled();
    });

    it('should not emit when interactive is false', () => {
      component.operator = LOGICAL_AND;
      component.interactive = false;
      component.disabled = false;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(true);

      expect(spy).not.toHaveBeenCalled();
    });

    it('should not emit when both disabled and not interactive', () => {
      component.operator = LOGICAL_AND;
      component.interactive = false;
      component.disabled = true;
      const spy = spyOn(component.operatorChange, 'emit');

      component.set(true);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // TEMPLATE — interactive mode (segmented control)
  // =========================================================================

  describe('interactive mode template', () => {
    beforeEach(() => {
      component.interactive = true;
      component.disabled = false;
    });

    it('should render the segmented control when interactive', () => {
      fixture.detectChanges();
      const seg = fixture.nativeElement.querySelector('.cm-fd-seg');
      expect(seg).toBeTruthy();
    });

    it('should not render the static text when interactive', () => {
      fixture.detectChanges();
      const span = fixture.nativeElement.querySelector('.cm-fd-operator');
      expect(span).toBeNull();
    });

    it('should mark AND button active when operator is And', () => {
      component.operator = LOGICAL_AND;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].classList.contains('active')).toBeTrue();
      expect(buttons[1].classList.contains('active')).toBeFalse();
    });

    it('should mark OR button active when operator is Or', () => {
      component.operator = LOGICAL_OR;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].classList.contains('active')).toBeFalse();
      expect(buttons[1].classList.contains('active')).toBeTrue();
    });

    it('should disable both buttons when disabled is true', () => {
      component.disabled = true;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].disabled).toBeTrue();
      expect(buttons[1].disabled).toBeTrue();
    });

    it('should not disable buttons when disabled is false', () => {
      component.disabled = false;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].disabled).toBeFalse();
      expect(buttons[1].disabled).toBeFalse();
    });

    it('should set aria-pressed correctly for And', () => {
      component.operator = LOGICAL_AND;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
      expect(buttons[1].getAttribute('aria-pressed')).toBe('false');
    });

    it('should set aria-pressed correctly for Or', () => {
      component.operator = LOGICAL_OR;
      fixture.detectChanges();
      const buttons = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn');
      expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
      expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    });

    it('should call set(false) when AND button is clicked', () => {
      component.operator = LOGICAL_OR;
      fixture.detectChanges();
      const spy = spyOn(component, 'set');
      const andBtn = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn')[0];
      andBtn.click();
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should call set(true) when OR button is clicked', () => {
      component.operator = LOGICAL_AND;
      fixture.detectChanges();
      const spy = spyOn(component, 'set');
      const orBtn = fixture.nativeElement.querySelectorAll('.cm-fd-seg-btn')[1];
      orBtn.click();
      expect(spy).toHaveBeenCalledWith(true);
    });
  });

  // =========================================================================
  // TEMPLATE — non-interactive mode (static text)
  // =========================================================================

  describe('non-interactive mode template', () => {
    beforeEach(() => {
      component.interactive = false;
    });

    it('should render static text when not interactive', () => {
      fixture.detectChanges();
      const span = fixture.nativeElement.querySelector('.cm-fd-operator');
      expect(span).toBeTruthy();
    });

    it('should not render the segmented control when not interactive', () => {
      fixture.detectChanges();
      const seg = fixture.nativeElement.querySelector('.cm-fd-seg');
      expect(seg).toBeNull();
    });

    it('should display "And" when operator is And', () => {
      component.operator = LOGICAL_AND;
      fixture.detectChanges();
      const span = fixture.nativeElement.querySelector('.cm-fd-operator');
      expect(span.textContent.trim()).toBe('And');
    });

    it('should display "Or" when operator is Or', () => {
      component.operator = LOGICAL_OR;
      fixture.detectChanges();
      const span = fixture.nativeElement.querySelector('.cm-fd-operator');
      expect(span.textContent.trim()).toBe('Or');
    });
  });
});
