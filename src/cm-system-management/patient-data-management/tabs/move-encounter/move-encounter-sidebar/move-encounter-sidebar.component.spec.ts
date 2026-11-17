import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TooltipDirective } from 'ngx-bootstrap/tooltip';

import { MoveEncounterTestIds } from '../move-encounter.testids';
import { MoveEncounterSidebarComponent, MoveEncounterSourceSummary } from './move-encounter-sidebar.component';

describe('MoveEncounterSidebarComponent', () => {
  let component: MoveEncounterSidebarComponent;
  let fixture: ComponentFixture<MoveEncounterSidebarComponent>;

  const byTestId = (testId: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MoveEncounterSidebarComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MoveEncounterSidebarComponent);
    component = fixture.componentInstance;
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

    it('should default sourceSummary to null', () => {
      expect(component.sourceSummary).toBeNull();
    });

    it('should default destinationPatientOID to 0', () => {
      expect(component.destinationPatientOID).toBe(0);
    });

    it('should default destinationPatientLabel to empty string', () => {
      expect(component.destinationPatientLabel).toBe('');
    });

    it('should default destinationPatientDOB to empty string', () => {
      expect(component.destinationPatientDOB).toBe('');
    });

    it('should default destinationPatientMRN to empty string', () => {
      expect(component.destinationPatientMRN).toBe('');
    });

    it('should default isPanelInquiry to false', () => {
      expect(component.isPanelInquiry).toBeFalse();
    });

    it('should expose the shared MoveEncounterTestIds', () => {
      expect(component.testIds).toBe(MoveEncounterTestIds);
    });
  });

  describe('OUTPUTS', () => {
    // Each @Output is a plain EventEmitter the template wires to a button/icon click — verified
    // directly here, and again via the rendered DOM below.
    it('should emit closed', () => {
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));
      component.closed.emit();
      expect(emitted).toBeTrue();
    });

    it('should emit selectDestination', () => {
      let emitted = false;
      component.selectDestination.subscribe(() => (emitted = true));
      component.selectDestination.emit();
      expect(emitted).toBeTrue();
    });

    it('should emit clearDestination', () => {
      let emitted = false;
      component.clearDestination.subscribe(() => (emitted = true));
      component.clearDestination.emit();
      expect(emitted).toBeTrue();
    });

    it('should emit move', () => {
      let emitted = false;
      component.move.subscribe(() => (emitted = true));
      component.move.emit();
      expect(emitted).toBeTrue();
    });
  });

  describe('TEMPLATE — header', () => {
    it('should render panelTitle text', () => {
      component.panelTitle = 'Move Encounter';
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.sidebar-title').textContent).toContain('Move Encounter');
    });

    // The close icon in the header emits `closed` — the panel's own dismiss, distinct from the page
    // exit (Cancel/Close), which stays in the shell's `cm-form-footer`.
    it('should emit closed when the header close icon is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));

      const closeIcon = byTestId(`${MoveEncounterTestIds.panel}-close-btn`);
      closeIcon?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });
  });

  describe('TEMPLATE — lock banner (@if lockBanner)', () => {
    // Branch: lockBanner falsy — the contention banner must not render at all.
    it('should not render the lock banner when lockBanner is empty', () => {
      component.lockBanner = '';
      fixture.detectChanges();
      expect(byTestId(MoveEncounterTestIds.lockBanner)).toBeNull();
    });

    // Branch: lockBanner truthy — the contention banner renders with that text.
    it('should render the lock banner when lockBanner is set', () => {
      component.lockBanner = 'This encounter is in use and cannot be moved right now.';
      fixture.detectChanges();
      expect(byTestId(MoveEncounterTestIds.lockBanner)).not.toBeNull();
    });

    // Hand-built replacement for `sympl-message-bar` (D-4) — a plain paragraph carrying the icon and
    // the raw `lockBanner` string, with no bold lead-in (only the static warning banner below has one).
    it('should render the warning-triangle icon and the plain lockBanner text', () => {
      component.lockBanner = 'This encounter is in use and cannot be moved right now.';
      fixture.detectChanges();

      const banner = byTestId(MoveEncounterTestIds.lockBanner);
      expect(banner?.querySelector('sympl-icon[name="si-alert-triangle"]')).not.toBeNull();
      const text = banner?.querySelector('.warning-banner-text');
      expect(text?.textContent?.trim()).toBe('This encounter is in use and cannot be moved right now.');
      expect(text?.querySelector('strong')).toBeNull();
    });
  });

  describe('TEMPLATE — warning banner', () => {
    // The warning banner is unconditional (no @if) — it always renders, carrying the bold header and
    // the regular-weight body as two separate bindings.
    it('should always render the warning banner', () => {
      fixture.detectChanges();
      expect(byTestId(MoveEncounterTestIds.warningBanner)).not.toBeNull();
    });

    // Hand-built replacement for `sympl-message-bar` (D-6 revised) — `warningMessageHeader` renders as
    // a bold `<strong>` lead-in, `warningMessage` as the plain-weight remainder of the same paragraph.
    it('should render warningMessageHeader bold and warningMessage as the remainder of one paragraph', () => {
      component.warningMessageHeader = 'This action cannot be undone.';
      component.warningMessage = 'The encounter will be permanently moved to the destination patient.';
      fixture.detectChanges();

      const banner = byTestId(MoveEncounterTestIds.warningBanner);
      expect(banner?.querySelector('sympl-icon[name="si-alert-triangle"]')).not.toBeNull();
      const strong = banner?.querySelector('.warning-banner-text strong');
      expect(strong?.textContent).toContain('This action cannot be undone.');
      expect(banner?.querySelector('.warning-banner-text')?.textContent).toContain(
        'The encounter will be permanently moved to the destination patient.'
      );
    });
  });

  describe('TEMPLATE — encounter summary (@if sourceSummary)', () => {
    // Branch: sourceSummary null — no summary lines render, just the section title.
    it('should render no summary date/lines when sourceSummary is null', () => {
      component.sourceSummary = null;
      fixture.detectChanges();
      const section = byTestId(MoveEncounterTestIds.sourceSummary);
      expect(section?.querySelectorAll('.summary-date').length).toBe(0);
      expect(section?.querySelectorAll('.summary-line').length).toBe(0);
    });

    // Branch: sourceSummary set with a diagnosis — date renders in its own bold tier, type/facility and
    // diagnosis render as the two subtler `.summary-line`s (confirmed design: date is 14px bold, the
    // rest 13px subtle — see the sidebar's own SCSS comment).
    it('should render the date, type/facility, and diagnosis when sourceSummary has a diagnosis', () => {
      const summary: MoveEncounterSourceSummary = {
        date: '6/16/2010',
        typeAndFacility: 'I · Midas Medical Center',
        diagnosis: 'Delayed delivery after spontaneous rupture of membranes',
        diagnosisBlocked: false,
      };
      component.sourceSummary = summary;
      fixture.detectChanges();

      const section = byTestId(MoveEncounterTestIds.sourceSummary);
      expect(section?.querySelector('.summary-date')?.textContent).toContain(summary.date);
      const lines = section?.querySelectorAll('.summary-line');
      expect(lines?.length).toBe(2);
      expect(lines?.[0].textContent).toContain(summary.typeAndFacility);
      expect(lines?.[1].textContent).toContain(summary.diagnosis);
    });

    // Branch: no diagnosis on this encounter — the confirmed design has no placeholder line for it at
    // all (unlike date/type-and-facility, which always render).
    it('should NOT render a diagnosis line when diagnosis is empty', () => {
      const summary: MoveEncounterSourceSummary = {
        date: '6/16/2010',
        typeAndFacility: 'I · Midas Medical Center',
        diagnosis: '',
        diagnosisBlocked: false,
      };
      component.sourceSummary = summary;
      fixture.detectChanges();

      const lines = byTestId(MoveEncounterTestIds.sourceSummary)?.querySelectorAll('.summary-line');
      expect(lines?.length).toBe(1);
      expect(lines?.[0].textContent).toContain(summary.typeAndFacility);
    });

    // Branch: the privacy profile hides the diagnosis. The text is already empty by the time it reaches
    // here, so the line has to survive on `diagnosisBlocked` alone — `.private` is what puts the lock
    // glyph in the text's place (cm-core/styles/privacy.scss), the same as the encounters grid's cell.
    it('should render an empty diagnosis line carrying the .private lock when the diagnosis is blocked', () => {
      component.sourceSummary = {
        date: '6/16/2010',
        typeAndFacility: 'I · Midas Medical Center',
        diagnosis: '',
        diagnosisBlocked: true,
      };
      fixture.detectChanges();

      const lines = byTestId(MoveEncounterTestIds.sourceSummary)?.querySelectorAll('.summary-line');
      expect(lines?.length).toBe(2);
      expect(lines?.[1].classList).toContain('private');
      expect(lines?.[1].textContent?.trim()).toBe('');
    });
  });

  describe('TEMPLATE — destination patient (@if destinationPatientOID > 0)', () => {
    // Branch: no destination selected yet — the "Select destination patient" trigger renders, not the card.
    it('should render the select-destination trigger when destinationPatientOID is 0', () => {
      component.destinationPatientOID = 0;
      fixture.detectChanges();

      expect(byTestId(MoveEncounterTestIds.selectDestinationBtn)).not.toBeNull();
      expect(byTestId(MoveEncounterTestIds.destinationCard)).toBeNull();
    });

    // Branch: a destination is selected — the "Moving to" card renders instead of the trigger.
    it('should render the destination card when destinationPatientOID is greater than 0', () => {
      component.destinationPatientOID = 42;
      component.destinationPatientLabel = 'Dee, Laura';
      component.destinationPatientDOB = '5/13/1958';
      component.destinationPatientMRN = '365-44-8699';
      fixture.detectChanges();

      const card = byTestId(MoveEncounterTestIds.destinationCard);
      expect(card).not.toBeNull();
      expect(card?.textContent).toContain('Dee, Laura');
      expect(card?.textContent).toContain('5/13/1958');
      expect(card?.textContent).toContain('365-44-8699');
      expect(byTestId(MoveEncounterTestIds.selectDestinationBtn)).toBeNull();
    });

    // Three cells (Moving to / DOB / MRN) are separated by two vertical `sympl-separator`s, and the
    // "Moving to" value is the one bolded value in the card (`fw-bold`).
    it('should render two vertical separators between the three destination-card cells', () => {
      component.destinationPatientOID = 42;
      component.destinationPatientLabel = 'Dee, Laura';
      fixture.detectChanges();

      const card = byTestId(MoveEncounterTestIds.destinationCard);
      expect(card?.querySelectorAll('sympl-separator[type="vertical"]').length).toBe(2);
      expect(card?.querySelector('.destination-card-value.fw-bold')?.textContent).toContain('Dee, Laura');
    });

    // AB#1763182 (reopened): an overlong MRN/ID must ellipsize (`.destination-card-cell--mrn`) rather
    // than break the card's/sidebar's layout, and carry the full value in a tooltip.
    //
    // The real bug here (first fix attempt) was that `min-width: 0`/`max-width` were applied to
    // `.destination-card-cell--mrn` itself, but the actual flex ITEM the flex container sizes is the
    // template's unclassed wrapper `<div>` one level in (stacking the label above the value) — a flex
    // item's automatic minimum size defaults to its own content's width regardless of the ancestor
    // cell's cap, so the value kept overflowing even with that CSS in place. Asserting `scrollWidth >
    // clientWidth` (real overflow-then-clipped), not just textContent, is what catches that class of
    // regression — a lower-level assertion would have passed on the broken CSS too.
    it('should visually ellipsize an overlong MRN/ID instead of overflowing the card', () => {
      const longMrn = '6453219876543212345678908';
      component.destinationPatientOID = 42;
      component.destinationPatientLabel = 'Dee, Laura';
      component.destinationPatientMRN = longMrn;
      // Emulates the docked sidebar's own real width (~25% of a typical viewport) — this component is
      // tested standalone, so without an explicit width here the row simply shrinks-to-fit its content
      // and nothing would ever overflow regardless of whether the ellipsis CSS actually works.
      (fixture.nativeElement as HTMLElement).style.width = '320px';
      fixture.detectChanges();

      const card = byTestId(MoveEncounterTestIds.destinationCard);
      const mrnCell = card?.querySelector('.destination-card-cell--mrn') as HTMLElement;
      const valueEl = mrnCell?.querySelector('.destination-card-value') as HTMLElement;
      expect(mrnCell).not.toBeNull();
      expect(valueEl?.textContent?.trim()).toBe(longMrn);

      const cellStyle = getComputedStyle(mrnCell);
      const valueStyle = getComputedStyle(valueEl);
      expect(cellStyle.minWidth).toBe('0px');
      expect(valueStyle.overflow).toBe('hidden');
      expect(valueStyle.textOverflow).toBe('ellipsis');
      expect(valueStyle.whiteSpace).toBe('nowrap');
      // The definitive check: the text wants more room than it was given, so it is actually clipped —
      // not just "styled to clip if it ever needed to".
      expect(valueEl.scrollWidth).toBeGreaterThan(valueEl.clientWidth);
      // ...and the cell/card never grew past the sidebar's own width to accommodate it.
      expect(mrnCell.getBoundingClientRect().right).toBeLessThanOrEqual(
        (fixture.nativeElement as HTMLElement).getBoundingClientRect().right + 1
      );

      const tooltipDirective = fixture.debugElement
        .query(By.css('.destination-card-cell--mrn .destination-card-value'))
        ?.injector.get(TooltipDirective);
      expect(tooltipDirective?.tooltip()).toBe(longMrn);
    });

    // Fallback text when the label/DOB/MRN inputs are empty strings (`|| 'Selected patient'` / `'—'`).
    it('should fall back to placeholder text when destination label/DOB/MRN are empty', () => {
      component.destinationPatientOID = 42;
      component.destinationPatientLabel = '';
      component.destinationPatientDOB = '';
      component.destinationPatientMRN = '';
      fixture.detectChanges();

      const card = byTestId(MoveEncounterTestIds.destinationCard);
      expect(card?.textContent).toContain('Selected patient');
      expect(card?.textContent).toContain('—');
    });

    // CF-025: the value can arrive as the `'<Blocked>'` sentinel under the user's privacy profile — the
    // same `.private` treatment the Diagnosis line above and the encounters grid's own cells use.
    it('should never render the literal "<Blocked>" sentinel for the MRN/ID value', () => {
      component.destinationPatientOID = 42;
      component.destinationPatientLabel = 'Dee, Laura';
      component.destinationPatientMRN = '<Blocked>';
      fixture.detectChanges();

      const card = byTestId(MoveEncounterTestIds.destinationCard);
      const mrnCell = card?.querySelector('.destination-card-cell--mrn') as HTMLElement;
      const valueEl = mrnCell?.querySelector('.destination-card-value') as HTMLElement;

      expect(valueEl?.textContent?.trim()).toBe('');
      expect(valueEl?.classList).toContain('private');

      const tooltipDirective = fixture.debugElement
        .query(By.css('.destination-card-cell--mrn .destination-card-value'))
        ?.injector.get(TooltipDirective);
      expect(tooltipDirective?.tooltip()).toBe('Private');
    });

    // The trigger button emits `selectDestination` when clicked.
    it('should emit selectDestination when the trigger button is clicked', () => {
      component.destinationPatientOID = 0;
      fixture.detectChanges();
      let emitted = false;
      component.selectDestination.subscribe(() => (emitted = true));

      byTestId(MoveEncounterTestIds.selectDestinationBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // The card's clear (✕) button emits `clearDestination` when clicked.
    it('should emit clearDestination when the destination card clear button is clicked', () => {
      component.destinationPatientOID = 42;
      fixture.detectChanges();
      let emitted = false;
      component.clearDestination.subscribe(() => (emitted = true));

      byTestId(MoveEncounterTestIds.clearDestinationBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // isPanelInquiry disables both the trigger and the clear button — asserted via the [disabled] binding.
    // `sympl-secondary-button` is an unregistered custom element in this test environment, so Angular's
    // `[disabled]` binding sets it as a plain JS property, never an HTML attribute — assert the property,
    // not `getAttribute('disabled')` (which would silently read null either way).
    it('should disable the select-destination trigger when isPanelInquiry is true', () => {
      component.destinationPatientOID = 0;
      component.isPanelInquiry = true;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.selectDestinationBtn) as HTMLButtonElement)?.disabled).toBeTrue();
    });

    it('should NOT disable the select-destination trigger when isPanelInquiry is false', () => {
      component.destinationPatientOID = 0;
      component.isPanelInquiry = false;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.selectDestinationBtn) as HTMLButtonElement)?.disabled).toBeFalse();
    });

    it('should disable the destination card clear button when isPanelInquiry is true', () => {
      component.destinationPatientOID = 42;
      component.isPanelInquiry = true;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.clearDestinationBtn) as HTMLButtonElement)?.disabled).toBeTrue();
    });

    it('should NOT disable the destination card clear button when isPanelInquiry is false', () => {
      component.destinationPatientOID = 42;
      component.isPanelInquiry = false;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.clearDestinationBtn) as HTMLButtonElement)?.disabled).toBeFalse();
    });
  });

  describe('TEMPLATE — panel footer (Move Encounter)', () => {
    // The panel owns the screen's one mutating action; the page exit (Cancel/Close) stays in the shell's
    // `cm-form-footer`, so this footer renders exactly one button.
    it("should render the Move Encounter button as the footer's only button", () => {
      fixture.detectChanges();

      const footer = (fixture.nativeElement as HTMLElement).querySelector('.sidebar-footer');
      expect(footer).not.toBeNull();
      expect(footer?.querySelectorAll('.footer-buttons > *').length).toBe(1);
      const moveBtn = byTestId(MoveEncounterTestIds.moveBtn);
      expect(moveBtn?.tagName.toLowerCase()).toBe('sympl-primary-button');
      expect((moveBtn as HTMLElement & { text?: string })?.text ?? moveBtn?.getAttribute('text')).toBe(
        'Move encounter'
      );
    });

    it('should emit move when the Move Encounter button is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.move.subscribe(() => (emitted = true));

      byTestId(MoveEncounterTestIds.moveBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // Disabled by `isPanelInquiry` only — the lock-contention modal promises "Every action in this panel
    // is disabled except Cancel", and Cancel is the page footer's, not this one's.
    it('should disable the Move Encounter button when isPanelInquiry is true', () => {
      component.isPanelInquiry = true;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.moveBtn) as HTMLButtonElement)?.disabled).toBeTrue();
    });

    // Deliberately NOT gated on the parent's `canMove()`: with no encounter/destination picked yet the
    // click still has to reach `moveEncounter()`, which is what raises the specific legacy-worded error.
    it('should leave the Move Encounter button enabled with no destination selected', () => {
      component.isPanelInquiry = false;
      component.destinationPatientOID = 0;
      component.sourceSummary = null;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.moveBtn) as HTMLButtonElement)?.disabled).toBeFalse();
    });
  });
});
