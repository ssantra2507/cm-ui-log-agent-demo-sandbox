import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import { AccessGridComponent } from '../../shared-components/access-grid/access-grid.component';

/**
 * Tab 5 — **Indicators / Focus**. Shared with Role Definition (18.22).
 *
 * Two side-by-side {@link AccessGridComponent}s — the same component twice, one per legacy grid
 * (`grdIndicatorRestriction` on `Dictionary.IndicatorRestriction_605`, `grdFocRestriction` on
 * `Dictionary.FocusRestriction_105`).
 *
 * Neither grid gets an "All" toggle: `ServerClasses.UserDefn` has no `AllIndicatorRestrictions` or
 * `AllFocusRestrictions` flag, so a header checkbox here would have nowhere to persist. The engg-task's
 * DTO sketch proposed an `IndicatorAccessGranted` boolean — no such member exists on either the modern or
 * the legacy class, so it is not implemented.
 *
 * **These are restrictions, not grants.** Legacy's captions are "Indicator Restrictions" and "Focus
 * Restriction": a checked row *withholds* that indicator/focus study from the user. The labels say
 * "Restrictions" for exactly that reason — relabelling them "access" would invert the meaning of every
 * saved row.
 */
@Component({
  selector: 'cm-user-definition-indicators-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indicators-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, AccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionIndicatorsTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.indicatorsTab;

  @Input() indicators: UserDefinitionLookupItem[] = [];
  @Input() focusStudies: UserDefinitionLookupItem[] = [];

  protected onIndicatorsChange(oids: number[]): void {
    this.write('IndicatorOIDs', oids);
  }

  protected onFocusChange(oids: number[]): void {
    this.write('FocusOIDs', oids);
  }

  private write(controlName: string, oids: number[]): void {
    const control = this.theForm?.get(controlName);
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();
  }
}
