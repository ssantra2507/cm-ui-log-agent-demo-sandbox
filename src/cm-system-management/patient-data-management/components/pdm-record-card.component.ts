import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

import { ValueList } from 'projects/cm-midas-api';

import { BLOCKED_FIELD_TOOLTIP, BLOCKED_FIELD_VALUE } from '../tabs/merge-encounter/merge-encounter.constants';

/** Which Alloy status token the card's top border takes, or none for a neutral card. */
export type PdmRecordCardAccent = 'none' | 'critical' | 'success';

/**
 * A read-only record card for the Patient / Encounter Data shell: a title row with an optional status
 * badge, an optional lead line, and a server-authored `Prompt` / `Value` list as its body.
 *
 * **Local to this feature, deliberately** — it is not a `cm-core` control. The body it renders is
 * `PatMergeInfo.Items`, a shape only the two merge tabs have, so promoting it to the shared library
 * would export a contract nothing else can satisfy. (The *card chrome* it borrows — `.patient-info-card`
 * structure, `--alloy-alias-color-border-default`, the `--alloy-alias-color-text-strong` / `-subtle`
 * text roles — is reused from `tabs/move-encounter/move-encounter-tab.component.scss` and the sidebar's
 * `.destination-card*` rules rather than re-authored.)
 *
 * ## Privacy is handled here, once
 *
 * `Items` is **server-authored**: the client composes none of those field names and so cannot know which
 * row carries an SSN, a diagnosis, or a value the user's privacy profile hides. Every value therefore
 * goes through `isBlocked` / `cellText` / `cellTooltip` — the same three helpers the shipped Move
 * Encounter tab uses — so the `'<Blocked>'` sentinel can never reach the screen as literal text. Doing
 * it in the card rather than in each caller is what makes that guarantee structural: a new caller cannot
 * forget.
 *
 * `cellTooltip` doubles as the **CF-022** truncation tooltip, paired with `.text-ellipsis`, so a long
 * value truncates instead of widening the card.
 *
 * Created by task 18.26b and shared with 18.26a (Merge Patient), which renders a patient body through
 * the same inputs.
 */
@Component({
  selector: 'cm-pdm-record-card',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './pdm-record-card.component.html',
  styleUrls: ['./pdm-record-card.component.scss'],
  imports: [CommonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class PdmRecordCardComponent {
  /** The card's heading, e.g. `Duplicate encounter`. */
  @Input() cardTitle = '';

  /** Optional status badge text, e.g. `Will be deleted` / `Keep`. Empty hides the badge. */
  @Input() badgeText = '';

  /**
   * Which status token the top border and badge take.
   *
   * An **Alloy token**, never the prototype's `#C0392B` / `#2D7D8E` — those are the prototype's own
   * measurements on its own palette and have no authority here.
   */
  @Input() accent: PdmRecordCardAccent = 'none';

  /** Optional emphasised first line under the title (this tab uses the encounter's start date). */
  @Input() leadText = '';

  /** The server-authored `Prompt` / `Value` body rows. */
  @Input() items: ValueList[] | null = null;

  /** Row identity for `@for`. `Prompt` is the server's own key for the row, so it is stable per card. */
  trackItem = (_index: number, item: ValueList): string => `${item?.Prompt ?? _index}`;

  /** True when the server hid this value behind the user's privacy profile. */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /**
   * A value's rendered text: blank for a blocked field, an em dash for a genuinely empty one — matching
   * the Move Encounter grid's placeholder rather than `fieldMarkupText`'s `'--'`.
   */
  cellText(value: string | null | undefined): string {
    return this.isBlocked(value) ? '' : value || '—';
  }

  /**
   * A value's tooltip: `'Private'` when blocked, otherwise `''` (no tooltip).
   * The Type / Facility / Diagnosis rows in the encounter cards are short lookup-payload values
   * that do not need a truncation tooltip; suppressing it avoids noise on hover.
   */
  cellTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : '';
  }
}
