import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, Input, inject } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DictFilter } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { UserDefinitionTestIds } from 'src/cm-system-management/user-definition/user-definition.testids';
import { AccessGridComponent } from '../../shared-components/access-grid/access-grid.component';

/**
 * Tab 1 — **User** / **Users** (context-aware).
 *
 * ### User context ('U'):
 * The account settings plus the two list surfaces legacy keeps on separate tabs:
 * - **Roles** — legacy tab 10 (`grdRole`, `Dictionary.UserDefn_2006` filtered by
 *   `DictFilter.UserDefnActiveRoles`), merged into this tab per the target design.
 * - **Dashboard access** — legacy's `grdDashboards` (`Dictionary.Dashboards`).
 *
 * Both render as {@link AccessGridComponent} with **no "All" toggle**: neither has an `All*` boolean on
 * `ServerClasses.UserDefn` to persist one into, and a header checkbox whose state cannot be saved is
 * worse than none.
 *
 * ### Role context ('R'):
 * Shows the list of **users** assigned to this role (legacy `grdRoleUsers`, `Dictionary.UserDefn_2006`)
 * and the **dashboard access** grid (legacy: `UserDefinition.vb:3092` adds `grdDashboards` to `tpRole`).
 * Persists to `UserDefn.RoleUsers` and `UserDefn.Dashboards`.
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
  styleUrls: ['./user-tab.component.scss'],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, AccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionUserTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.userTab;
  private userDefinitionService = inject(UserDefinitionService);

  /**
   * `UserDefinition.vb:503 dicPrivacyProfile.DictFilter = RDEPrivacyProfile` — excludes the "Midas Emergency
   * Access Privacy Profile" from the picker (while still rendering it if already assigned). User context only.
   */
  protected readonly privacyProfileDictFilter = DictFilter.RDEPrivacyProfile;

  /** Context: 'U' = User, 'R' = Role. Determines which content to render. */
  @Input() context: 'U' | 'R' = 'U';

  /** True when site uses AD or CWUC network authentication. Used to conditionally show Network ID field. */
  @Input() isNetworkAuthEnabled = false;

  /** Every active role, from `GET api/UserDefinition/lookup/Roles`. User context only. */
  @Input() roles: UserDefinitionLookupItem[] = [];

  /** Every dashboard, from `GET api/UserDefinition/lookup/Dashboards`. Used in BOTH contexts. */
  @Input() dashboards: UserDefinitionLookupItem[] = [];

  /** Every user, from `GET api/RoleDefinition/lookup/Users`. Role context only. */
  @Input() users: UserDefinitionLookupItem[] = [];

  /**
   * OIDs appended into {@link roles} that the server's lookup catalog excludes — today just the
   * distributed "Midas+ Emergency Access" Role while the user's EA session is active (AB#1778217; legacy
   * merges it into `UserDefn.Roles` only while EA is on). Locks just that row so it can't be unchecked,
   * without disabling the rest of the grid. User context only.
   */
  @Input() disabledRoleOIDs: number[] = [];

  /**
   * True only in Role context, for the one distributed Role flagged `RoleDefinesEmergencyAccess`
   * (`UserDefinition.vb:3321-3323`: `MakeControlReadOnly(grdRoleUsers, True)`). Legacy locks the Users grid
   * on that record so its membership can't be changed from this screen.
   */
  @Input() isDistributedEARole = false;

  /** Selected role OIDs - reactive signal from parent for OnPush change detection. User context only. */
  @Input() selectedRoleOIDs: number[] = [];

  /** Selected user OIDs - reactive signal from parent for OnPush change detection. Role context only. */
  @Input() selectedUserOIDs: number[] = [];

  /** Selected dashboard OIDs - reactive signal from parent for OnPush change detection. Used in BOTH contexts. */
  @Input() selectedDashboardOIDs: number[] = [];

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

  protected onUsersChange(oids: number[]): void {
    // Defensive, matching the [disabled] binding above: the distributed EA Role's membership can't be
    // edited from this screen (UserDefinition.vb:3321-3323).
    if (this.isDistributedEARole) {
      return;
    }
    this.setValue('UserOIDs', oids);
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