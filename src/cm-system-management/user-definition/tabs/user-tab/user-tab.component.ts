import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AccessGridComponent } from 'src/cm-core/system-security/public_api';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';

/**
 * Tab 1 — **User**. The only tab that is *not* shared with Role Definition (18.22), which has a "Users"
 * tab in this slot instead.
 *
 * It carries the account settings plus the two list surfaces legacy keeps on separate tabs:
 * - **Roles** — legacy tab 10 (`grdRole`, `Dictionary.UserDefn_2006` filtered by
 *   `DictFilter.UserDefnActiveRoles`), merged into this tab per the target design.
 * - **Dashboard access** — legacy's `grdDashboards` (`Dictionary.Dashboards`).
 *
 * Both render as {@link AccessGridComponent} with **no "All" toggle**: neither has an `All*` boolean on
 * `ServerClasses.UserDefn` to persist one into, and a header checkbox whose state cannot be saved is
 * worse than none.
 *
 * `AlloyFormsModule` is imported because the two checkboxes bind via `formControlName`. Without it
 * `CUSTOM_ELEMENTS_SCHEMA` lets `<sympl-check-box>` ship as an inert element that never writes to the
 * form and never dirties it — CF-003, which compiles cleanly and fails only at runtime.
 */
@Component({
  selector: 'cm-user-definition-user-tab',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './user-tab.component.html',
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, AccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionUserTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.userTab;

  /** Every active role, from `GET api/UserDefinition/lookup/Roles`. */
  @Input() roles: UserDefinitionLookupItem[] = [];

  /** Every dashboard, from `GET api/UserDefinition/lookup/Dashboards`. */
  @Input() dashboards: UserDefinitionLookupItem[] = [];

  /** Selected role OIDs - reactive signal from parent for OnPush change detection. */
  @Input() selectedRoleOIDs: number[] = [];

  /** Selected dashboard OIDs - reactive signal from parent for OnPush change detection. */
  @Input() selectedDashboardOIDs: number[] = [];

  /** Loading state - true while reference data or user data is loading. */
  @Input() isLoading = false;

  /**
   * Written straight onto the form controls rather than emitted upward: the parent owns the single
   * `FormGroup`, so keeping the write here is what makes the tab dirty and what the save reads. An
   * `@Output()` that the parent then patched back would double the state and let the two drift.
   */
  protected onRolesChange(oids: number[]): void {
    this.setValue('RoleOIDs', oids);
  }

  protected onDashboardsChange(oids: number[]): void {
    this.setValue('DashboardOIDs', oids);
  }

  private setValue(controlName: string, oids: number[]): void {
    const control = this.theForm?.get(controlName);
    if (!control) {
      return;
    }
    control.setValue(oids);
    control.markAsDirty();
  }
}
