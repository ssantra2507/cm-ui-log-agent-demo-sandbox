import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MoveEncounterSidebarComponent, MoveEncounterSourceSummary } from './move-encounter-sidebar.component';
import { MoveEncounterTestIds } from '../move-encounter.testids';

describe('MoveEncounterSidebarComponent', () => {
  let component: MoveEncounterSidebarComponent;
  let fixture: ComponentFixture<MoveEncounterSidebarComponent>;

  function byTestId(testId: string): HTMLElement | null {
    return fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);
  }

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

    it('should default canMove to false', () => {
      expect(component.canMove).toBeFalse();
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

    // The close icon in the header emits `closed`, same as the footer Cancel button.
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
  });

  describe('TEMPLATE — warning banner', () => {
    // The warning banner is unconditional (no @if) — it always renders, carrying the bold header and
    // the regular-weight body as two separate bindings.
    it('should always render the warning banner', () => {
      fixture.detectChanges();
      expect(byTestId(MoveEncounterTestIds.warningBanner)).not.toBeNull();
    });
  });

  describe('TEMPLATE — encounter summary (@if sourceSummary)', () => {
    // Branch: sourceSummary null — no summary lines render, just the section title.
    it('should render no summary lines when sourceSummary is null', () => {
      component.sourceSummary = null;
      fixture.detectChanges();
      const section = byTestId(MoveEncounterTestIds.sourceSummary);
      expect(section?.querySelectorAll('.summary-line').length).toBe(0);
    });

    // Branch: sourceSummary set — all three lines render with the given values.
    it('should render date, type/facility, and diagnosis lines when sourceSummary is set', () => {
      const summary: MoveEncounterSourceSummary = {
        date: '6/16/2010',
        typeAndFacility: 'I · Midas Medical Center',
        diagnosis: 'Delayed delivery after spontaneous rupture of membranes',
      };
      component.sourceSummary = summary;
      fixture.detectChanges();

      const lines = byTestId(MoveEncounterTestIds.sourceSummary)?.querySelectorAll('.summary-line');
      expect(lines?.length).toBe(3);
      expect(lines?.[0].textContent).toContain(summary.date);
      expect(lines?.[1].textContent).toContain(summary.typeAndFacility);
      expect(lines?.[2].textContent).toContain(summary.diagnosis);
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

      expect((byTestId(MoveEncounterTestIds.selectDestinationBtn) as any)?.disabled).toBeTrue();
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

  describe('TEMPLATE — footer', () => {
    // Cancel always emits closed, regardless of canMove/isPanelInquiry.
    it('should emit closed when Cancel is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.closed.subscribe(() => (emitted = true));

      byTestId(MoveEncounterTestIds.cancelBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // Move Encounter emits move when clicked.
    it('should emit move when the Move Encounter button is clicked', () => {
      fixture.detectChanges();
      let emitted = false;
      component.move.subscribe(() => (emitted = true));

      byTestId(MoveEncounterTestIds.moveBtn)?.dispatchEvent(new Event('click'));

      expect(emitted).toBeTrue();
    });

    // [disabled]="!canMove" — both branches. `sympl-primary-button` is unregistered in this test
    // environment, so the binding lands as a JS property, not an HTML attribute (see the trigger note
    // above) — assert the property.
    it('should disable the Move Encounter button when canMove is false', () => {
      component.canMove = false;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.moveBtn) as any)?.disabled).toBeTrue();
    });

    it('should NOT disable the Move Encounter button when canMove is true', () => {
      component.canMove = true;
      fixture.detectChanges();

      expect((byTestId(MoveEncounterTestIds.moveBtn) as any)?.disabled).toBeFalse();
    });
  });
});
