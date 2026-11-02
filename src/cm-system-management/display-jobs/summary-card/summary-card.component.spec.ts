import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SummaryCardComponent } from './summary-card.component';

/**
 * One clickable summary/filter card (D-20), shared by both Display Jobs tabs.
 *
 * The behaviour worth pinning is the `filterable` split: a filterable card renders a real `<button>` and
 * emits, the Total card renders an inert `<div>` and must NOT emit. Both the TS guard and the template
 * branch are covered, because they fail independently — the guard could be right while the template still
 * renders a button that looks clickable.
 */
describe('SummaryCardComponent', () => {
  let component: SummaryCardComponent;
  let fixture: ComponentFixture<SummaryCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SummaryCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SummaryCardComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    // Verifies the component constructs.
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies every @Input default. `filterable` defaulting to true matters: a card is a filter unless
    // a caller opts out, so a new caller gets the interactive affordance by default.
    it('should default its inputs', () => {
      expect(component.label).toBe('');
      expect(component.count).toBe(0);
      expect(component.detail).toBe('');
      expect(component.filterable).toBeTrue();
      expect(component.selected).toBeFalse();
      expect(component.accent).toBe('total');
      expect(component.icon).toBe('');
      expect(component.indicatorColor).toBe('');
      expect(component.testId).toBe('');
    });

    // Verifies both outputs are wired as emitters.
    it('should expose cardClick and clearClick outputs', () => {
      expect(component.cardClick).toBeTruthy();
      expect(component.clearClick).toBeTruthy();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // PUBLIC METHODS (protected handlers, reached via the instance)
  // ---------------------------------------------------------------------------------------------

  describe('onCardClick()', () => {
    // Verifies the filterable branch emits so the parent can apply the bucket filter.
    it('should emit cardClick when the card is filterable', () => {
      const spy = jasmine.createSpy('cardClick');
      component.cardClick.subscribe(spy);
      component.filterable = true;

      component['onCardClick']();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies the early-return guard: the Total card is a count, not a bucket, so clicking it must do
    // nothing rather than apply a filter that has no meaning.
    it('should not emit cardClick when the card is not filterable', () => {
      const spy = jasmine.createSpy('cardClick');
      component.cardClick.subscribe(spy);
      component.filterable = false;

      component['onCardClick']();

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onClearClick()', () => {
    // Verifies the ✕ emits its own output rather than the card's.
    it('should emit clearClick', () => {
      const clearSpy = jasmine.createSpy('clearClick');
      component.clearClick.subscribe(clearSpy);

      component['onClearClick'](new MouseEvent('click'));

      expect(clearSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies propagation is stopped. The ✕ sits INSIDE the card button, so without this the clear
    // would also re-trigger cardClick and immediately re-apply the filter it just cleared.
    it('should stop propagation so the card click does not also fire', () => {
      const event = new MouseEvent('click');
      const stopSpy = spyOn(event, 'stopPropagation');
      const cardSpy = jasmine.createSpy('cardClick');
      component.cardClick.subscribe(cardSpy);

      component['onClearClick'](event);

      expect(stopSpy).toHaveBeenCalled();
      expect(cardSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TEMPLATE INTERACTIONS
  // ---------------------------------------------------------------------------------------------

  describe('TEMPLATE — filterable branch', () => {
    // Verifies a filterable card renders a real <button>, which is what gives keyboard activation and
    // focus outline for free.
    it('should render a button when filterable', () => {
      component.filterable = true;
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('button.summary-card'))).toBeTruthy();
      expect(fixture.debugElement.query(By.css('div.summary-card'))).toBeNull();
    });

    // Verifies the inert branch renders a <div>, so it never advertises an interaction it lacks.
    it('should render a div when not filterable', () => {
      component.filterable = false;
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('div.summary-card'))).toBeTruthy();
      expect(fixture.debugElement.query(By.css('button.summary-card'))).toBeNull();
    });

    // Verifies a DOM click on the button reaches the handler and emits.
    it('should emit cardClick on a real button click', () => {
      const spy = jasmine.createSpy('cardClick');
      component.cardClick.subscribe(spy);
      component.filterable = true;
      fixture.detectChanges();

      fixture.debugElement.query(By.css('button.summary-card')).nativeElement.click();

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('TEMPLATE — content projection branches', () => {
    // Verifies count and label always render.
    it('should render the count and label', () => {
      component.count = 12;
      component.label = 'Active';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__count')).nativeElement.textContent.trim()).toBe('12');
      expect(fixture.debugElement.query(By.css('.summary-card__label')).nativeElement.textContent.trim()).toBe(
        'Active'
      );
    });

    // Verifies the detail line's @if — present when set, absent when empty (the documented default).
    it('should render the detail line when set', () => {
      component.detail = '18 MB running';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__detail')).nativeElement.textContent.trim()).toBe(
        '18 MB running'
      );
    });

    it('should not render the detail line when empty', () => {
      component.detail = '';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__detail'))).toBeNull();
    });

    // Verifies the icon @if both ways.
    it('should render the icon when set', () => {
      component.icon = 'si-users';
      fixture.detectChanges();

      const icon = fixture.debugElement.query(By.css('.summary-card__icon'));
      expect(icon).toBeTruthy();
      expect(icon.nativeElement.className).toContain('si-users');
    });

    it('should not render the icon when empty', () => {
      component.icon = '';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__icon'))).toBeNull();
    });

    // Verifies the status-dot @if both ways, including that the colour is bound as a style.
    it('should render the indicator dot with its colour when set', () => {
      component.indicatorColor = 'rgb(61, 156, 142)';
      fixture.detectChanges();

      const dot = fixture.debugElement.query(By.css('.summary-card__dot'));
      expect(dot).toBeTruthy();
      expect(dot.nativeElement.style.backgroundColor).toBe('rgb(61, 156, 142)');
    });

    it('should not render the indicator dot when empty', () => {
      component.indicatorColor = '';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__dot'))).toBeNull();
    });

    // Verifies the accent key becomes a modifier class on both branches, since the colour accent is how
    // a bucket is recognised at a glance.
    it('should apply the accent modifier class on the filterable branch', () => {
      component.filterable = true;
      component.accent = 'inactive';
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('button.summary-card')).nativeElement.className
      ).toContain('summary-card--inactive');
    });

    it('should apply the accent modifier class on the inert branch', () => {
      component.filterable = false;
      component.accent = 'total';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('div.summary-card')).nativeElement.className).toContain(
        'summary-card--total'
      );
    });
  });

  describe('TEMPLATE — selected state and the clear affordance', () => {
    // Verifies the selected modifier and aria-pressed track `selected`, both ways.
    it('should mark the button pressed and selected when selected', () => {
      component.filterable = true;
      component.selected = true;
      fixture.detectChanges();

      const button = fixture.debugElement.query(By.css('button.summary-card')).nativeElement;
      expect(button.className).toContain('summary-card--selected');
      expect(button.getAttribute('aria-pressed')).toBe('true');
    });

    it('should not mark the button selected when unselected', () => {
      component.filterable = true;
      component.selected = false;
      fixture.detectChanges();

      const button = fixture.debugElement.query(By.css('button.summary-card')).nativeElement;
      expect(button.className).not.toContain('summary-card--selected');
      expect(button.getAttribute('aria-pressed')).toBe('false');
    });

    // Verifies the clear ✕ only exists on the selected card — on the others there is nothing to clear.
    it('should render the clear affordance only when selected', () => {
      component.filterable = true;
      component.selected = true;
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__clear'))).toBeTruthy();
    });

    it('should not render the clear affordance when unselected', () => {
      component.filterable = true;
      component.selected = false;
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('.summary-card__clear'))).toBeNull();
    });

    // Verifies a DOM click on the ✕ emits clearClick and does NOT emit cardClick — the propagation
    // guard, proven through the real DOM rather than only against a synthetic event.
    it('should emit only clearClick when the clear affordance is clicked', () => {
      const cardSpy = jasmine.createSpy('cardClick');
      const clearSpy = jasmine.createSpy('clearClick');
      component.cardClick.subscribe(cardSpy);
      component.clearClick.subscribe(clearSpy);
      component.filterable = true;
      component.selected = true;
      fixture.detectChanges();

      fixture.debugElement.query(By.css('.summary-card__clear')).nativeElement.click();

      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(cardSpy).not.toHaveBeenCalled();
    });

    // Verifies the accessible names, which are the only labels a screen reader gets — the visible label
    // is a separate span inside the button.
    it('should build the accessible names from the label', () => {
      component.filterable = true;
      component.selected = true;
      component.label = 'Idle';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('button.summary-card')).nativeElement.getAttribute('aria-label')).toBe(
        'Filter by Idle'
      );
      expect(
        fixture.debugElement.query(By.css('.summary-card__clear')).nativeElement.getAttribute('aria-label')
      ).toBe('Clear the Idle filter');
    });
  });

  describe('TEMPLATE — test ids', () => {
    // Verifies the card's own test id lands on whichever element the filterable branch rendered.
    it('should stamp the test id on the button branch', () => {
      component.filterable = true;
      component.testId = 'users-active-card';
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('button.summary-card')).nativeElement.getAttribute('data-testid')
      ).toBe('users-active-card');
    });

    it('should stamp the test id on the inert branch', () => {
      component.filterable = false;
      component.testId = 'users-total-card';
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('div.summary-card')).nativeElement.getAttribute('data-testid')).toBe(
        'users-total-card'
      );
    });

    // Verifies the clear affordance's derived id — the `testId ? testId + '-clear' : null` ternary, both
    // arms. The null arm matters: stamping `-clear` on an empty id would yield a bare `"-clear"` locator.
    it('should derive the clear test id from the card test id', () => {
      component.filterable = true;
      component.selected = true;
      component.testId = 'users-active-card';
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('.summary-card__clear')).nativeElement.getAttribute('data-testid')
      ).toBe('users-active-card-clear');
    });

    it('should omit the clear test id when no card test id was given', () => {
      component.filterable = true;
      component.selected = true;
      component.testId = '';
      fixture.detectChanges();

      expect(
        fixture.debugElement.query(By.css('.summary-card__clear')).nativeElement.getAttribute('data-testid')
      ).toBeNull();
    });
  });
});
