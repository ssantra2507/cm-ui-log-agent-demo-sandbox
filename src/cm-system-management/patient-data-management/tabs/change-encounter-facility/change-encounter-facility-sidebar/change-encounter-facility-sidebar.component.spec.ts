import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';

import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { ChangeEncounterFacilityTestIds } from '../change-encounter-facility.testids';
import { ChangeEncounterFacilitySidebarComponent } from './change-encounter-facility-sidebar.component';

describe('ChangeEncounterFacilitySidebarComponent', () => {
  let component: ChangeEncounterFacilitySidebarComponent;
  let fixture: ComponentFixture<ChangeEncounterFacilitySidebarComponent>;

  const byTestId = (testId: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangeEncounterFacilitySidebarComponent],
      // `cm-dictionary` (New Facility) is a real component from `CmCoreModule`, not an unknown custom
      // element — it needs a `DictionaryService` in the injector tree, but never calls it during a plain
      // render/attribute-toggle (only on an actual lookup click), so an empty stub is enough here.
      providers: [{ provide: DictionaryService, useValue: {} }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangeEncounterFacilitySidebarComponent);
    component = fixture.componentInstance;
    // `theForm` binds `[formGroup]` in the template, so a real group with the control the template
    // reads (`formControlName="NewFacility"`) must exist before the first `detectChanges()`.
    component.theForm = new UntypedFormGroup({ NewFacility: new UntypedFormControl(null) });
  });

  it('should be created', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // Every input defaults to an empty/falsy value so the panel never renders stale content before
    // the parent binds real data.
    it('should default panelTitle to empty string', () => {
      expect(component.panelTitle).toBe('');
    });

    it('should default lockBanner to empty string', () => {
      expect(component.lockBanner).toBe('');
    });

    it('should default warningMessageHeader to empty string', () => {
      expect(component.warningMessageHeader).toBe('');
    });

    it('should default warningMessage to empty string', () => {
      expect(component.warningMessage).toBe('');
    });

    it('should default currentFacilityName to empty string', () => {
      expect(component.currentFacilityName).toBe('');
    });

    it('should default newFacilityError to empty string', () => {
      expect(component.newFacilityError).toBe('');
    });

    it('should default isPanelInquiry to false', () => {
      expect(component.isPanelInquiry).toBeFalse();
    });

    it('should expose the shared ChangeEncounterFacilityTestIds', () => {
      expect(component.testIds).toBe(ChangeEncounterFacilityTestIds);
    });
  });

  describe('OUTPUTS', () => {
    // Each @Output is a plain EventEmitter the template wires to a button/icon click or the dictionary
    // control — verified directly here, and again via the rendered DOM below.
    it('should emit closed', () => {
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));
      component.closed.emit();
      expect(emitted).toBeTrue();
    });

    it('should emit facilityChanged with the picked DictTerm', () => {
      let emittedTerm: unknown;
      component.facilityChanged.subscribe((term) => (emittedTerm = term));
      component.facilityChanged.emit({ OID: 7, Name: 'Memorial Hospital' } as any);
      expect(emittedTerm).toEqual({ OID: 7, Name: 'Memorial Hospital' });
    });

    it('should emit facilityCleared', () => {
      let emitted = false;
      component.facilityCleared.subscribe(() => (emitted = true));
      component.facilityCleared.emit();
      expect(emitted).toBeTrue();
    });

    it('should emit changeFacility', () => {
      let emitted = false;
      component.changeFacility.subscribe(() => (emitted = true));
      component.changeFacility.emit();
      expect(emitted).toBeTrue();
    });
  });

  describe('TEMPLATE — header', () => {
    it('should render panelTitle text', () => {
      component.panelTitle = 'Change Encounter Facility';
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.sidebar-title').textContent).toContain('Change Encounter Facility');
    });

    // The close icon in the header emits `closed` — the panel's own dismiss, distinct from the page
    // exit (Cancel/Close), which stays in the shell's `cm-form-footer`.
    it('should emit closed when the header close icon is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));

      const closeIcon = byTestId(`${ChangeEncounterFacilityTestIds.panel}-close-btn`);
      closeIcon?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });
  });

  describe('TEMPLATE — lock banner (@if lockBanner)', () => {
    // Branch: lockBanner falsy — the contention banner must not render at all.
    it('should not render the lock banner when lockBanner is empty', () => {
      component.lockBanner = '';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.lockBanner)).toBeNull();
    });

    // Branch: lockBanner truthy — the contention banner renders with that text.
    it('should render the lock banner when lockBanner is set', () => {
      component.lockBanner = 'This encounter is in use and cannot be changed right now.';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.lockBanner)).not.toBeNull();
    });

    it('should render the warning-triangle icon and the plain lockBanner text', () => {
      component.lockBanner = 'This encounter is in use and cannot be changed right now.';
      fixture.detectChanges();

      const banner = byTestId(ChangeEncounterFacilityTestIds.lockBanner);
      expect(banner?.querySelector('sympl-icon[name="si-alert-triangle"]')).not.toBeNull();
      expect(banner?.querySelector('.warning-banner-text')?.textContent?.trim()).toBe(
        'This encounter is in use and cannot be changed right now.'
      );
    });
  });

  describe('TEMPLATE — warning banner (confirmed-design rewrite, two plain paragraphs)', () => {
    // The warning banner is unconditional (no @if) — it always renders as two separate paragraphs,
    // with no bold lead-in (that rendering was replaced per confirmed design — see the constants file).
    it('should always render the warning banner', () => {
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.warningBanner)).not.toBeNull();
    });

    it('should render warningMessageHeader and warningMessage as two separate plain paragraphs, with no bold', () => {
      component.warningMessageHeader = 'Changing the facility may affect indicators.';
      component.warningMessage = 'This encounter may no longer qualify under facility-based selection rules.';
      fixture.detectChanges();

      const banner = byTestId(ChangeEncounterFacilityTestIds.warningBanner);
      expect(banner?.querySelector('sympl-icon[name="si-alert-triangle"]')).not.toBeNull();
      const paragraphs = banner?.querySelectorAll('.warning-banner-text p');
      expect(paragraphs?.length).toBe(2);
      expect(paragraphs?.[0].textContent).toContain('Changing the facility may affect indicators.');
      expect(paragraphs?.[1].textContent).toContain(
        'This encounter may no longer qualify under facility-based selection rules.'
      );
      expect(banner?.querySelector('.warning-banner-text strong')).toBeNull();
    });
  });

  describe('TEMPLATE — Facility panel section', () => {
    // Current Facility is rendered as plain read-only text, never a disabled lookup control.
    it('should render currentFacilityName text', () => {
      component.currentFacilityName = 'Memorial Hospital';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.currentFacility)?.textContent).toContain('Memorial Hospital');
    });

    // Fallback em-dash when no current facility is known yet.
    it('should fall back to an em-dash when currentFacilityName is empty', () => {
      component.currentFacilityName = '';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.currentFacility)?.textContent?.trim()).toBe('—');
    });

    it('should render the New Facility dictionary control', () => {
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.newFacility)).not.toBeNull();
    });

    it('should disable the New Facility dictionary when isPanelInquiry is true', () => {
      component.isPanelInquiry = true;
      // `readonly` is `UIControlComponent`'s own getter/setter (`@HostBinding('attr.readonly')` on
      // `_readOnly`), not a plain DOM property on the host element — read it off the child component
      // instance directly rather than the native element.
      fixture.detectChanges();
      const dictionaryComponent = fixture.debugElement.query(By.directive(DictionaryComponent))?.componentInstance;
      expect(dictionaryComponent?.readonly).toBeTrue();
    });

    it('should NOT disable the New Facility dictionary when isPanelInquiry is false', () => {
      component.isPanelInquiry = false;
      fixture.detectChanges();
      const dictionaryComponent = fixture.debugElement.query(By.directive(DictionaryComponent))?.componentInstance;
      expect(dictionaryComponent?.readonly).toBeFalse();
    });

    it('should emit facilityChanged when the dictionary control emits changed', () => {
      fixture.detectChanges();
      let emittedTerm: unknown;
      component.facilityChanged.subscribe((term) => (emittedTerm = term));

      // `(changed)` is a real Angular `@Output()` on the child component, not a native DOM custom
      // event — trigger it via the child component instance, not `dispatchEvent`.
      const dictionaryComponent = fixture.debugElement.query(By.directive(DictionaryComponent))?.componentInstance;
      dictionaryComponent?.changed.emit({ OID: 9, Name: 'City Hospital' });

      expect(emittedTerm).toEqual({ OID: 9, Name: 'City Hospital' });
    });

    it('should emit facilityCleared when the dictionary control emits cleared', () => {
      // Unlike `changed`, `DictionaryComponent` declares no `cleared` `@Output()` of its own — the
      // template's `(cleared)` binding has no matching directive output, so under this component's
      // `CUSTOM_ELEMENTS_SCHEMA` it falls back to a plain native DOM event listener on the host
      // element, not an Angular EventEmitter subscription.
      fixture.detectChanges();
      let emitted = false;
      component.facilityCleared.subscribe(() => (emitted = true));

      byTestId(ChangeEncounterFacilityTestIds.newFacility)?.dispatchEvent(new Event('cleared'));

      expect(emitted).toBeTrue();
    });
  });

  describe('TEMPLATE — inline validation (@if newFacilityError)', () => {
    // Branch: newFacilityError falsy — no inline error under the field.
    it('should not render the inline error when newFacilityError is empty', () => {
      component.newFacilityError = '';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.newFacilityError)).toBeNull();
    });

    // Branch: newFacilityError truthy — the inline error renders with that text, sitting against the
    // field it describes rather than as a modal.
    it('should render the inline error text when newFacilityError is set', () => {
      component.newFacilityError = 'A new facility must be selected.';
      fixture.detectChanges();
      expect(byTestId(ChangeEncounterFacilityTestIds.newFacilityError)?.textContent).toContain(
        'A new facility must be selected.'
      );
    });
  });

  describe('TEMPLATE — panel footer', () => {
    // The panel owns the screen's one mutating action; the page exit (Cancel/Close) stays in the shell's
    // `cm-form-footer`, so this footer renders exactly one button.
    it("should render the Change Facility button as the footer's only button", () => {
      fixture.detectChanges();

      const footer = (fixture.nativeElement as HTMLElement).querySelector('.sidebar-footer');
      expect(footer).not.toBeNull();
      expect(footer?.querySelectorAll('.footer-buttons > *').length).toBe(1);
      expect(byTestId(ChangeEncounterFacilityTestIds.changeBtn)?.tagName.toLowerCase()).toBe('sympl-primary-button');
    });

    it('should emit changeFacility when the Change Facility button is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.changeFacility.subscribe(() => (emitted = true));

      byTestId(ChangeEncounterFacilityTestIds.changeBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // Disabled by `isPanelInquiry` only — deliberately not gated on whether a facility has been
    // picked, so the click still reaches the tab's own `changeFacility()`, which raises the specific
    // message for whichever prerequisite is missing.
    it('should disable the Change Facility button when isPanelInquiry is true', () => {
      component.isPanelInquiry = true;
      fixture.detectChanges();

      expect((byTestId(ChangeEncounterFacilityTestIds.changeBtn) as HTMLButtonElement)?.disabled).toBeTrue();
    });

    it('should NOT disable the Change Facility button when isPanelInquiry is false', () => {
      component.isPanelInquiry = false;
      fixture.detectChanges();

      expect((byTestId(ChangeEncounterFacilityTestIds.changeBtn) as HTMLButtonElement)?.disabled).toBeFalse();
    });
  });
});
