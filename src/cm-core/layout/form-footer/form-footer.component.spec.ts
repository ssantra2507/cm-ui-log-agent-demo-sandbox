import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { DEFAULT_FORM_FOOTER_LABELS, FormFooterComponent } from './form-footer.component';

describe('FormFooterComponent', () => {
  let component: FormFooterComponent;
  let fixture: ComponentFixture<FormFooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormFooterComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FormFooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /**
   * Reads a button's label. `[text]="..."` binds as a DOM property on the custom element, while a
   * static `text="..."` lands as an attribute — check the property first, then fall back.
   */
  const labelOf = (el: Element): string | null =>
    (el as HTMLElement & { text?: string }).text ?? el.getAttribute('text');

  /** Reads the label of every rendered action button, in DOM order */
  const renderedButtonLabels = (): (string | null)[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll(
        'sympl-primary-button, sympl-secondary-button, sympl-tertiary-button, sympl-split-button'
      )
    ).map((el: Element) => labelOf(el));

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default to edit mode, enabled, with Cancel shown and no save menu', () => {
    expect(component.mode()).toBe('edit');
    expect(component.disabled()).toBeFalse();
    expect(component.showCancel()).toBeTrue();
    expect(component.showSave()).toBeTrue();
    expect(component.showSaveClose()).toBeTrue();
    expect(component.saveMenuOptions()).toBeNull();
    expect(component.showDivider()).toBeTrue();
  });

  it('should render Cancel, Save and Save & close in edit mode', () => {
    expect(renderedButtonLabels()).toEqual([
      DEFAULT_FORM_FOOTER_LABELS.saveClose,
      DEFAULT_FORM_FOOTER_LABELS.save,
      DEFAULT_FORM_FOOTER_LABELS.cancel,
    ]);
  });

  it('should render only Close in inquiry mode', () => {
    fixture.componentRef.setInput('mode', 'inquiry');
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.close]);
  });

  it('should hide Cancel when showCancel is false', () => {
    fixture.componentRef.setInput('showCancel', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).not.toContain(DEFAULT_FORM_FOOTER_LABELS.cancel);
  });

  // showSave gates the plain Save (stay-open) button only — Save & close and Cancel still render.
  it('should hide Save when showSave is false', () => {
    fixture.componentRef.setInput('showSave', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.saveClose, DEFAULT_FORM_FOOTER_LABELS.cancel]);
  });

  it('should still render Save & close and Cancel when showSave is false', () => {
    fixture.componentRef.setInput('showSave', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toContain(DEFAULT_FORM_FOOTER_LABELS.saveClose);
    expect(renderedButtonLabels()).toContain(DEFAULT_FORM_FOOTER_LABELS.cancel);
  });

  // showSaveClose gates the Save & close primary/split button only — Save and Cancel still render.
  it('should hide Save & close when showSaveClose is false', () => {
    fixture.componentRef.setInput('showSaveClose', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.save, DEFAULT_FORM_FOOTER_LABELS.cancel]);
  });

  // The Patient Data Management combination: the page footer keeps the exit action only, because the
  // screen's one mutating action (Move Encounter) lives in its docked sidebar's own footer.
  it('should render Cancel alone when both showSave and showSaveClose are false', () => {
    fixture.componentRef.setInput('showSave', false);
    fixture.componentRef.setInput('showSaveClose', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.cancel]);
  });

  it('should hide the split button too when showSaveClose is false', () => {
    fixture.componentRef.setInput('saveMenuOptions', [{ key: 'saveAddNew', text: 'Save & add new entry' }]);
    fixture.componentRef.setInput('showSaveClose', false);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('sympl-split-button'))).toBeNull();
  });

  // Inquiry mode never renders a save action at all, so the new input cannot take Close away with it.
  it('should still render Close in inquiry mode when showSaveClose is false', () => {
    fixture.componentRef.setInput('mode', 'inquiry');
    fixture.componentRef.setInput('showSaveClose', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.close]);
  });

  it('should emit save(true) when Save & close is clicked', () => {
    const emitted: (boolean | null)[] = [];
    component.save.subscribe((value) => emitted.push(value));

    fixture.debugElement.query(By.css('sympl-primary-button')).nativeElement.click();

    expect(emitted).toEqual([true]);
  });

  it('should emit save(false) when Save is clicked', () => {
    const emitted: (boolean | null)[] = [];
    component.save.subscribe((value) => emitted.push(value));

    fixture.debugElement.query(By.css('sympl-secondary-button')).nativeElement.click();

    expect(emitted).toEqual([false]);
  });

  it('should emit cancel when Cancel is clicked in edit mode', () => {
    let cancelled = false;
    component.cancelled.subscribe(() => (cancelled = true));

    fixture.debugElement.query(By.css('sympl-tertiary-button')).nativeElement.click();

    expect(cancelled).toBeTrue();
  });

  it('should emit cancel when Close is clicked in inquiry mode', () => {
    fixture.componentRef.setInput('mode', 'inquiry');
    fixture.detectChanges();
    let cancelled = false;
    component.cancelled.subscribe(() => (cancelled = true));

    fixture.debugElement.query(By.css('sympl-secondary-button')).nativeElement.click();

    expect(cancelled).toBeTrue();
  });

  it('should propagate disabled to Save and Save & close', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const primary = fixture.debugElement.query(By.css('sympl-primary-button')).nativeElement;
    const secondary = fixture.debugElement.query(By.css('sympl-secondary-button')).nativeElement;

    expect(primary.disabled).toBeTrue();
    expect(secondary.disabled).toBeTrue();
  });

  it('should apply custom labels', () => {
    fixture.componentRef.setInput('labels', {
      cancel: 'Discard',
      save: 'Apply',
      saveClose: 'Apply & exit',
      close: 'Dismiss',
    });
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual(['Apply & exit', 'Apply', 'Discard']);
  });

  it('should omit the divider class when showDivider is false', () => {
    expect(fixture.nativeElement.querySelector('.bottom-buttons')).toBeTruthy();

    fixture.componentRef.setInput('showDivider', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.bottom-buttons')).toBeNull();
  });

  it('should use the custom close label in inquiry mode', () => {
    fixture.componentRef.setInput('mode', 'inquiry');
    fixture.componentRef.setInput('labels', {
      cancel: 'Discard',
      save: 'Apply',
      saveClose: 'Apply & exit',
      close: 'Dismiss',
    });
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual(['Dismiss']);
  });

  it('should still render Close in inquiry mode when showCancel is false', () => {
    // showCancel gates the edit-mode Cancel only — it must not suppress the inquiry Close.
    fixture.componentRef.setInput('mode', 'inquiry');
    fixture.componentRef.setInput('showCancel', false);
    fixture.detectChanges();

    expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.close]);
  });

  it('should render the primary button when saveMenuOptions is an empty array', () => {
    fixture.componentRef.setInput('saveMenuOptions', []);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('sympl-split-button'))).toBeNull();
    expect(fixture.debugElement.query(By.css('sympl-primary-button'))).toBeTruthy();
  });

  describe('with a save menu', () => {
    const options = [
      { key: 'saveClose', text: 'Save & close' },
      { key: 'saveNew', text: 'Save & add new entry' },
    ];

    beforeEach(() => {
      fixture.componentRef.setInput('saveMenuOptions', options);
      fixture.detectChanges();
    });

    it('should render a split button instead of the primary button', () => {
      expect(fixture.debugElement.query(By.css('sympl-split-button'))).toBeTruthy();
      expect(fixture.debugElement.query(By.css('sympl-primary-button'))).toBeNull();
    });

    it('should emit save(true) on the split button default click', () => {
      const emitted: (boolean | null)[] = [];
      component.save.subscribe((value) => emitted.push(value));

      fixture.debugElement
        .query(By.css('sympl-split-button'))
        .nativeElement.dispatchEvent(new CustomEvent('defaultButtonClick'));

      expect(emitted).toEqual([true]);
    });

    it('should emit save(true) and the key when the default option is selected', () => {
      const emitted: (boolean | null)[] = [];
      const keys: string[] = [];
      component.save.subscribe((value) => emitted.push(value));
      component.saveOption.subscribe((key) => keys.push(key));

      fixture.debugElement
        .query(By.css('sympl-split-button'))
        .nativeElement.dispatchEvent(new CustomEvent('selected', { detail: 'Save & close' }));

      expect(keys).toEqual(['saveClose']);
      expect(emitted).toEqual([true]);
    });

    it('should emit save(null) and the key when a non-default option is selected', () => {
      const emitted: (boolean | null)[] = [];
      const keys: string[] = [];
      component.save.subscribe((value) => emitted.push(value));
      component.saveOption.subscribe((key) => keys.push(key));

      fixture.debugElement
        .query(By.css('sympl-split-button'))
        .nativeElement.dispatchEvent(new CustomEvent('selected', { detail: 'Save & add new entry' }));

      expect(keys).toEqual(['saveNew']);
      expect(emitted).toEqual([null]);
    });

    it('should emit save(null) with no key for an unrecognised option', () => {
      const emitted: (boolean | null)[] = [];
      const keys: string[] = [];
      component.save.subscribe((value) => emitted.push(value));
      component.saveOption.subscribe((key) => keys.push(key));

      fixture.debugElement
        .query(By.css('sympl-split-button'))
        .nativeElement.dispatchEvent(new CustomEvent('selected', { detail: 'Something else' }));

      expect(keys).toEqual([]);
      expect(emitted).toEqual([null]);
    });

    it('should match a selection by key as well as by text', () => {
      // sympl-split-button may report either; onSaveOptionSelected accepts both.
      const emitted: (boolean | null)[] = [];
      const keys: string[] = [];
      component.save.subscribe((value) => emitted.push(value));
      component.saveOption.subscribe((key) => keys.push(key));

      fixture.debugElement
        .query(By.css('sympl-split-button'))
        .nativeElement.dispatchEvent(new CustomEvent('selected', { detail: 'saveNew' }));

      expect(keys).toEqual(['saveNew']);
      expect(emitted).toEqual([null]);
    });

    it('should pass the options through to the split button', () => {
      const splitButton = fixture.debugElement.query(By.css('sympl-split-button')).nativeElement;

      expect(splitButton.menuOptions).toEqual(options);
    });

    it('should propagate disabled to the split button', () => {
      fixture.componentRef.setInput('disabled', true);
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('sympl-split-button')).nativeElement.disabled).toBeTrue();
    });

    it('should not render the split button in inquiry mode', () => {
      fixture.componentRef.setInput('mode', 'inquiry');
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('sympl-split-button'))).toBeNull();
      expect(renderedButtonLabels()).toEqual([DEFAULT_FORM_FOOTER_LABELS.close]);
    });
  });

  describe('testIds', () => {
    it('should render no data-testid attributes by default', () => {
      expect(fixture.nativeElement.querySelector('[data-testid]')).toBeNull();
    });

    it('should apply testIds to saveClose, save and cancel in edit mode', () => {
      fixture.componentRef.setInput('testIds', { saveClose: 'tid-save-close', save: 'tid-save', cancel: 'tid-cancel' });
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('sympl-primary-button')).attributes['data-testid']).toBe('tid-save-close');
      expect(fixture.debugElement.query(By.css('sympl-secondary-button')).attributes['data-testid']).toBe('tid-save');
      expect(fixture.debugElement.query(By.css('sympl-tertiary-button')).attributes['data-testid']).toBe('tid-cancel');
    });

    it('should apply testIds.close in inquiry mode', () => {
      fixture.componentRef.setInput('mode', 'inquiry');
      fixture.componentRef.setInput('testIds', { close: 'tid-close' });
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('sympl-secondary-button')).attributes['data-testid']).toBe('tid-close');
    });

    it('should apply testIds.saveClose to the split button', () => {
      fixture.componentRef.setInput('saveMenuOptions', [{ key: 'saveClose', text: 'Save & close' }]);
      fixture.componentRef.setInput('testIds', { saveClose: 'tid-split' });
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.css('sympl-split-button')).attributes['data-testid']).toBe('tid-split');
    });
  });

  describe('content projection', () => {
    @Component({
      standalone: true,
      imports: [FormFooterComponent],
      template: `<cm-form-footer>
        <button actionsStart id="leading">Leading</button>
        <button actionsEnd id="trailing">Trailing</button>
      </cm-form-footer>`,
    })
    class HostComponent {}

    it('should project actionsStart and actionsEnd content', () => {
      const hostFixture = TestBed.createComponent(HostComponent);
      hostFixture.detectChanges();

      expect(hostFixture.nativeElement.querySelector('#leading')).toBeTruthy();
      expect(hostFixture.nativeElement.querySelector('#trailing')).toBeTruthy();
    });
  });
});
