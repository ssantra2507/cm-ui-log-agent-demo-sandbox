import { Component, CUSTOM_ELEMENTS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { ValueList } from 'projects/cm-midas-api';

import { BLOCKED_FIELD_TOOLTIP, BLOCKED_FIELD_VALUE } from '../tabs/merge-encounter/merge-encounter.constants';
import { PdmRecordCardComponent, PdmRecordCardAccent } from './pdm-record-card.component';

/** Host that projects a sentinel element into ng-content so action slot projection is verifiable. */
@Component({
  standalone: true,
  imports: [PdmRecordCardComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <cm-pdm-record-card
      [cardTitle]="cardTitle"
      [badgeText]="badgeText"
      [accent]="accent"
      [leadText]="leadText"
      [items]="items"
    >
      <button class="projected-action">Action</button>
    </cm-pdm-record-card>
  `,
})
class TestHostComponent {
  cardTitle = '';
  badgeText = '';
  accent: PdmRecordCardAccent = 'none';
  leadText = '';
  items: ValueList[] | null = null;
}

describe('PdmRecordCardComponent', () => {
  let host: TestHostComponent;
  let fixture: ComponentFixture<TestHostComponent>;
  let component: PdmRecordCardComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    // detectChanges is called in each test after inputs are set to avoid NG0100
    // (ExpressionChangedAfterItHasBeenCheckedError in Angular 21 strict mode).
  });

  /** Runs change detection and resolves the card component instance. */
  function detect(): void {
    fixture.detectChanges();
    component = fixture.debugElement.query(By.directive(PdmRecordCardComponent)).componentInstance;
  }

  // ---------------------------------------------------------------------------
  // cardTitle
  // ---------------------------------------------------------------------------

  describe('cardTitle', () => {
    it('renders the title text in the header', () => {
      host.cardTitle = 'Duplicate encounter';
      detect();
      const title = fixture.debugElement.query(By.css('.pdm-record-card-title'));
      expect(title.nativeElement.textContent.trim()).toBe('Duplicate encounter');
    });

    it('renders an empty title when cardTitle is empty', () => {
      detect();
      const title = fixture.debugElement.query(By.css('.pdm-record-card-title'));
      expect(title.nativeElement.textContent.trim()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // badgeText
  // ---------------------------------------------------------------------------

  describe('badgeText', () => {
    it('renders the badge when badgeText is non-empty', () => {
      host.badgeText = 'Will be deleted';
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge).not.toBeNull();
      expect(badge.nativeElement.textContent.trim()).toBe('Will be deleted');
    });

    it('hides the badge when badgeText is empty', () => {
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge).toBeNull();
    });

    it('renders Keep badge for keeper card', () => {
      host.badgeText = 'Keep';
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.nativeElement.textContent.trim()).toBe('Keep');
    });
  });

  // ---------------------------------------------------------------------------
  // accent / CSS modifier classes
  // ---------------------------------------------------------------------------

  describe('accent', () => {
    it('applies no modifier class when accent is none', () => {
      detect();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--critical']).toBeFalsy();
      expect(card.classes['pdm-record-card--success']).toBeFalsy();
    });

    it('applies critical modifier class to card when accent is critical', () => {
      host.accent = 'critical';
      detect();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--critical']).toBeTrue();
      expect(card.classes['pdm-record-card--success']).toBeFalsy();
    });

    it('applies success modifier class to card when accent is success', () => {
      host.accent = 'success';
      detect();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--success']).toBeTrue();
      expect(card.classes['pdm-record-card--critical']).toBeFalsy();
    });

    it('applies critical modifier to badge when accent is critical', () => {
      host.accent = 'critical';
      host.badgeText = 'Will be deleted';
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.classes['pdm-record-card-badge--critical']).toBeTrue();
      expect(badge.classes['pdm-record-card-badge--success']).toBeFalsy();
    });

    it('applies success modifier to badge when accent is success', () => {
      host.accent = 'success';
      host.badgeText = 'Keep';
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.classes['pdm-record-card-badge--success']).toBeTrue();
      expect(badge.classes['pdm-record-card-badge--critical']).toBeFalsy();
    });

    it('applies no badge modifier when accent is none', () => {
      host.badgeText = 'Info';
      detect();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.classes['pdm-record-card-badge--critical']).toBeFalsy();
      expect(badge.classes['pdm-record-card-badge--success']).toBeFalsy();
    });
  });

  // ---------------------------------------------------------------------------
  // leadText
  // ---------------------------------------------------------------------------

  describe('leadText', () => {
    it('renders the lead line when leadText is non-empty', () => {
      host.leadText = '3/5/2026';
      detect();
      const lead = fixture.debugElement.query(By.css('.pdm-record-card-lead'));
      expect(lead).not.toBeNull();
      expect(lead.nativeElement.textContent.trim()).toBe('3/5/2026');
    });

    it('hides the lead line when leadText is empty', () => {
      detect();
      const lead = fixture.debugElement.query(By.css('.pdm-record-card-lead'));
      expect(lead).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // items list rendering
  // ---------------------------------------------------------------------------

  describe('items', () => {
    it('renders a dl when items is a non-empty array', () => {
      host.items = [{ Prompt: 'Type', Value: 'Inpatient' }];
      detect();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).not.toBeNull();
    });

    it('hides the dl when items is null', () => {
      detect();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).toBeNull();
    });

    it('hides the dl when items is an empty array', () => {
      host.items = [];
      detect();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).toBeNull();
    });

    it('renders one row per item', () => {
      host.items = [
        { Prompt: 'Type', Value: 'Inpatient' },
        { Prompt: 'Facility', Value: 'Midas Medical Center' },
        { Prompt: 'Diagnosis', Value: 'Appendicitis' },
      ];
      detect();
      const rows = fixture.debugElement.queryAll(By.css('.pdm-record-card-item'));
      expect(rows.length).toBe(3);
    });

    it('renders Prompt in dt and Value in dd', () => {
      host.items = [{ Prompt: 'Facility', Value: 'Midas Medical Center' }];
      detect();
      const dt = fixture.debugElement.query(By.css('.pdm-record-card-key'));
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dt.nativeElement.textContent.trim()).toBe('Facility');
      expect(dd.nativeElement.textContent.trim()).toBe('Midas Medical Center');
    });

    it('renders em-dash for a null Value', () => {
      host.items = [{ Prompt: 'End Date', Value: null }];
      detect();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.nativeElement.textContent.trim()).toBe('—');
    });

    it('renders em-dash for an empty string Value', () => {
      host.items = [{ Prompt: 'End Date', Value: '' }];
      detect();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.nativeElement.textContent.trim()).toBe('—');
    });
  });

  // ---------------------------------------------------------------------------
  // Privacy: blocked value sentinel
  // ---------------------------------------------------------------------------

  describe('blocked value (privacy sentinel)', () => {
    it('renders empty text for a blocked value so the sentinel never shows as literal text', () => {
      host.items = [{ Prompt: 'Diagnosis', Value: BLOCKED_FIELD_VALUE }];
      detect();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.nativeElement.textContent.trim()).toBe('');
    });

    it('adds the shared .private CSS class on a blocked value (matches encounter-lookup lock icon)', () => {
      // Uses the global .private class (privacy.scss Font Awesome lock) rather than a custom
      // emoji, so the lock glyph is identical to the encounter-lookup grid's blocked cells.
      host.items = [{ Prompt: 'Diagnosis', Value: BLOCKED_FIELD_VALUE }];
      detect();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.classes['private']).toBeTrue();
    });

    it('does not add the .private CSS class for a normal value', () => {
      host.items = [{ Prompt: 'Type', Value: 'Inpatient' }];
      detect();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.classes['private']).toBeFalsy();
    });
  });

  // ---------------------------------------------------------------------------
  // ng-content projection
  // ---------------------------------------------------------------------------

  describe('ng-content projection', () => {
    it('projects slotted content into the actions area', () => {
      detect();
      const button = fixture.debugElement.query(By.css('.projected-action'));
      expect(button).not.toBeNull();
      expect(button.nativeElement.textContent.trim()).toBe('Action');
    });

    it('renders the actions container even when no items or lead are present', () => {
      detect();
      const actions = fixture.debugElement.query(By.css('.pdm-record-card-actions'));
      expect(actions).not.toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // isBlocked()
  // ---------------------------------------------------------------------------

  describe('isBlocked()', () => {
    beforeEach(() => detect());

    it('returns true for the exact blocked sentinel', () => {
      expect(component.isBlocked(BLOCKED_FIELD_VALUE)).toBeTrue();
    });

    it('returns false for a real value', () => {
      expect(component.isBlocked('Appendicitis')).toBeFalse();
    });

    it('returns false for null', () => {
      expect(component.isBlocked(null)).toBeFalse();
    });

    it('returns false for undefined', () => {
      expect(component.isBlocked(undefined)).toBeFalse();
    });

    it('returns false for an empty string', () => {
      expect(component.isBlocked('')).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // cellText()
  // ---------------------------------------------------------------------------

  describe('cellText()', () => {
    beforeEach(() => detect());

    it('returns empty string for the blocked sentinel', () => {
      expect(component.cellText(BLOCKED_FIELD_VALUE)).toBe('');
    });

    it('returns em-dash for null', () => {
      expect(component.cellText(null)).toBe('—');
    });

    it('returns em-dash for undefined', () => {
      expect(component.cellText(undefined)).toBe('—');
    });

    it('returns em-dash for an empty string', () => {
      expect(component.cellText('')).toBe('—');
    });

    it('returns the value as-is for a real string', () => {
      expect(component.cellText('Inpatient')).toBe('Inpatient');
    });
  });

  // ---------------------------------------------------------------------------
  // cellTooltip()
  // ---------------------------------------------------------------------------

  describe('cellTooltip()', () => {
    beforeEach(() => detect());

    it('returns "Private" for the blocked sentinel', () => {
      expect(component.cellTooltip(BLOCKED_FIELD_VALUE)).toBe(BLOCKED_FIELD_TOOLTIP);
    });

    it('returns empty string for null (suppresses tooltip on the em-dash placeholder)', () => {
      expect(component.cellTooltip(null)).toBe('');
    });

    it('returns empty string for undefined', () => {
      expect(component.cellTooltip(undefined)).toBe('');
    });

    it('returns empty string for an empty string', () => {
      expect(component.cellTooltip('')).toBe('');
    });

    it('returns empty string for a real string (no truncation tooltip on Type/Facility/Diagnosis rows)', () => {
      // Truncation tooltip suppressed by design — Type/Facility/Diagnosis are short lookup-payload
      // values that do not need a hover tooltip. Only blocked values receive a tooltip ('Private').
      expect(component.cellTooltip('Midas Medical Center')).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // trackItem()
  // ---------------------------------------------------------------------------

  describe('trackItem()', () => {
    beforeEach(() => detect());

    it('returns the Prompt when present', () => {
      expect(component.trackItem(0, { Prompt: 'Type', Value: 'Inpatient' })).toBe('Type');
    });

    it('falls back to the index string when Prompt is absent', () => {
      expect(component.trackItem(3, { Value: 'Inpatient' })).toBe('3');
    });

    it('falls back to the index string when Prompt is null', () => {
      expect(component.trackItem(1, { Prompt: null, Value: 'X' })).toBe('1');
    });
  });
});
