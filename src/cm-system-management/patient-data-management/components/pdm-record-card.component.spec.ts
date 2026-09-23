import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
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
    fixture.detectChanges();
    component = fixture.debugElement.query(By.directive(PdmRecordCardComponent)).componentInstance;
  });

  // ---------------------------------------------------------------------------
  // cardTitle
  // ---------------------------------------------------------------------------

  describe('cardTitle', () => {
    it('renders the title text in the header', () => {
      host.cardTitle = 'Duplicate encounter';
      fixture.detectChanges();
      const title = fixture.debugElement.query(By.css('.pdm-record-card-title'));
      expect(title.nativeElement.textContent.trim()).toBe('Duplicate encounter');
    });

    it('renders an empty title when cardTitle is empty', () => {
      host.cardTitle = '';
      fixture.detectChanges();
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
      fixture.detectChanges();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge).not.toBeNull();
      expect(badge.nativeElement.textContent.trim()).toBe('Will be deleted');
    });

    it('hides the badge when badgeText is empty', () => {
      host.badgeText = '';
      fixture.detectChanges();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge).toBeNull();
    });

    it('renders Keep badge for keeper card', () => {
      host.badgeText = 'Keep';
      fixture.detectChanges();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.nativeElement.textContent.trim()).toBe('Keep');
    });
  });

  // ---------------------------------------------------------------------------
  // accent / CSS modifier classes
  // ---------------------------------------------------------------------------

  describe('accent', () => {
    it('applies no modifier class when accent is none', () => {
      host.accent = 'none';
      fixture.detectChanges();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--critical']).toBeFalsy();
      expect(card.classes['pdm-record-card--success']).toBeFalsy();
    });

    it('applies critical modifier class to card when accent is critical', () => {
      host.accent = 'critical';
      fixture.detectChanges();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--critical']).toBeTrue();
      expect(card.classes['pdm-record-card--success']).toBeFalsy();
    });

    it('applies success modifier class to card when accent is success', () => {
      host.accent = 'success';
      fixture.detectChanges();
      const card = fixture.debugElement.query(By.css('.pdm-record-card'));
      expect(card.classes['pdm-record-card--success']).toBeTrue();
      expect(card.classes['pdm-record-card--critical']).toBeFalsy();
    });

    it('applies critical modifier to badge when accent is critical', () => {
      host.accent = 'critical';
      host.badgeText = 'Will be deleted';
      fixture.detectChanges();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.classes['pdm-record-card-badge--critical']).toBeTrue();
      expect(badge.classes['pdm-record-card-badge--success']).toBeFalsy();
    });

    it('applies success modifier to badge when accent is success', () => {
      host.accent = 'success';
      host.badgeText = 'Keep';
      fixture.detectChanges();
      const badge = fixture.debugElement.query(By.css('.pdm-record-card-badge'));
      expect(badge.classes['pdm-record-card-badge--success']).toBeTrue();
      expect(badge.classes['pdm-record-card-badge--critical']).toBeFalsy();
    });

    it('applies no badge modifier when accent is none', () => {
      host.accent = 'none';
      host.badgeText = 'Info';
      fixture.detectChanges();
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
      fixture.detectChanges();
      const lead = fixture.debugElement.query(By.css('.pdm-record-card-lead'));
      expect(lead).not.toBeNull();
      expect(lead.nativeElement.textContent.trim()).toBe('3/5/2026');
    });

    it('hides the lead line when leadText is empty', () => {
      host.leadText = '';
      fixture.detectChanges();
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
      fixture.detectChanges();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).not.toBeNull();
    });

    it('hides the dl when items is null', () => {
      host.items = null;
      fixture.detectChanges();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).toBeNull();
    });

    it('hides the dl when items is an empty array', () => {
      host.items = [];
      fixture.detectChanges();
      const dl = fixture.debugElement.query(By.css('.pdm-record-card-items'));
      expect(dl).toBeNull();
    });

    it('renders one row per item', () => {
      host.items = [
        { Prompt: 'Type', Value: 'Inpatient' },
        { Prompt: 'Facility', Value: 'Midas Medical Center' },
        { Prompt: 'Diagnosis', Value: 'Appendicitis' },
      ];
      fixture.detectChanges();
      const rows = fixture.debugElement.queryAll(By.css('.pdm-record-card-item'));
      expect(rows.length).toBe(3);
    });

    it('renders Prompt in dt and Value in dd', () => {
      host.items = [{ Prompt: 'Facility', Value: 'Midas Medical Center' }];
      fixture.detectChanges();
      const dt = fixture.debugElement.query(By.css('.pdm-record-card-key'));
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dt.nativeElement.textContent.trim()).toBe('Facility');
      expect(dd.nativeElement.textContent.trim()).toBe('Midas Medical Center');
    });

    it('renders em-dash for a null Value', () => {
      host.items = [{ Prompt: 'End Date', Value: null }];
      fixture.detectChanges();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.nativeElement.textContent.trim()).toBe('—');
    });

    it('renders em-dash for an empty string Value', () => {
      host.items = [{ Prompt: 'End Date', Value: '' }];
      fixture.detectChanges();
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
      fixture.detectChanges();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.nativeElement.textContent.trim()).toBe('');
    });

    it('adds the private CSS class on a blocked value', () => {
      host.items = [{ Prompt: 'Diagnosis', Value: BLOCKED_FIELD_VALUE }];
      fixture.detectChanges();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.classes['pdm-record-card-value--private']).toBeTrue();
    });

    it('does not add the private CSS class for a normal value', () => {
      host.items = [{ Prompt: 'Type', Value: 'Inpatient' }];
      fixture.detectChanges();
      const dd = fixture.debugElement.query(By.css('.pdm-record-card-value'));
      expect(dd.classes['pdm-record-card-value--private']).toBeFalsy();
    });
  });

  // ---------------------------------------------------------------------------
  // ng-content projection
  // ---------------------------------------------------------------------------

  describe('ng-content projection', () => {
    it('projects slotted content into the actions area', () => {
      fixture.detectChanges();
      const button = fixture.debugElement.query(By.css('.projected-action'));
      expect(button).not.toBeNull();
      expect(button.nativeElement.textContent.trim()).toBe('Action');
    });

    it('renders the actions container even when no items or lead are present', () => {
      host.items = null;
      host.leadText = '';
      fixture.detectChanges();
      const actions = fixture.debugElement.query(By.css('.pdm-record-card-actions'));
      expect(actions).not.toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // isBlocked()
  // ---------------------------------------------------------------------------

  describe('isBlocked()', () => {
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

    it('returns the value for a real string (CF-022 truncation tooltip)', () => {
      expect(component.cellTooltip('Midas Medical Center')).toBe('Midas Medical Center');
    });
  });

  // ---------------------------------------------------------------------------
  // trackItem()
  // ---------------------------------------------------------------------------

  describe('trackItem()', () => {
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
