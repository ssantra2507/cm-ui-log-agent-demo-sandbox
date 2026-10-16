import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, Input, ViewChild, inject } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TypeaheadModule, TypeaheadMatch } from 'ngx-bootstrap/typeahead';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UserDefinitionLookup, UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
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
  imports: [CommonModule, FormsModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, TypeaheadModule, AccessGridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class UserDefinitionUserTabComponent extends MidasTabComponent<UserDefnRecord> {
  readonly testIds = UserDefinitionTestIds.userTab;
  private userDefinitionService = inject(UserDefinitionService);

  /** Reference to Network ID input element for checking value in typeaheadNoResults */
  @ViewChild('networkIdInput') private networkIdInput: ElementRef;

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

  /** Selected role OIDs - reactive signal from parent for OnPush change detection. User context only. */
  @Input() selectedRoleOIDs: number[] = [];

  /** Selected user OIDs - reactive signal from parent for OnPush change detection. Role context only. */
  @Input() selectedUserOIDs: number[] = [];

  /** Selected dashboard OIDs - reactive signal from parent for OnPush change detection. Used in BOTH contexts. */
  @Input() selectedDashboardOIDs: number[] = [];

  /** Network users Observable for typeahead - calls the LDAP lookup via UserDefinition endpoint */
  protected networkUsers$: Observable<UserDefinitionLookupItem[]>;

  /** Cached list of valid network users for validation on blur */
  private validNetworkUsers: UserDefinitionLookupItem[] = [];

  /** Flag to show "No results found" message when typeahead search returns empty */
  protected noNetworkUserResult = false;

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

  /**
   * Handles Network ID search input - called by typeahead on user input
   * Filters by "contains" logic on both Name and Code fields
   */
  protected onNetworkUserSearch(event: Event): void {
    const searchTerm = ((event.target as HTMLInputElement)?.value || '').toLowerCase();

    // Reset no results flag when user types
    this.noNetworkUserResult = false;

    // Filter the cached users by searching both Name and Code with "contains" logic
    this.networkUsers$ = of(this.validNetworkUsers.filter(user =>
      user.Name.toLowerCase().includes(searchTerm) ||
      user.Code.toLowerCase().includes(searchTerm)
    ));
  }

  /**
   * Handles Network ID field focus - loads all network users to show as dropdown options
   * This makes it behave like a dropdown select showing all available options
   */
  protected onNetworkUserFocus(): void {
    // Reset no results flag on focus
    this.noNetworkUserResult = false;

    // Load all network users when field is focused (empty search = all results)
    // This triggers the typeahead dropdown to open immediately
    this.networkUsers$ = this.userDefinitionService.getLookup(UserDefinitionLookup.NetworkUsers, '').pipe(
      catchError(() => of([])),
      // Cache the results for validation on blur
      tap(users => {
        this.validNetworkUsers = users;
      })
    );
  }

  /**
   * Handles selection of a network user from the typeahead dropdown
   * Stores the Code (SDDL) in the form control - this is what gets displayed and saved
   */
  protected onNetworkUserSelect(event: TypeaheadMatch): void {
    if (event?.item) {
      // Store the Code (SDDL) in the form control - displays in input and saves to database
      this.setValue('NetworkID', event.item.Code);
    }
    // Reset no results flag when item is selected
    this.noNetworkUserResult = false;
  }

  /**
   * Handles typeahead no results event - shows "No results found" message
   * Only shows when user has typed something and there are no matches
   */
  protected onNetworkUserNoResults(event: boolean): void {
    this.noNetworkUserResult = event && this.networkIdInput?.nativeElement?.value !== '';
  }

  /**
   * Handles Network ID field blur - validates that the value is in the valid list
   * Clears the field if the value doesn't match any valid Network ID Code
   */
  protected onNetworkUserBlur(): void {
    const currentValue = this.theForm.get('NetworkID')?.value;

    // Reset no results flag on blur
    this.noNetworkUserResult = false;

    // Empty value is valid (user cleared it)
    if (!currentValue) {
      return;
    }

    // Check if the current value exists in the valid users list
    const isValid = this.validNetworkUsers.some(user => user.Code === currentValue);

    // If not valid, clear the field
    if (!isValid) {
      this.setValue('NetworkID', null);
    }
  }

  /**
   * Clears the Network ID field value
   */
  protected clearNetworkId(): void {
    this.setValue('NetworkID', null);
  }

  protected onUsersChange(oids: number[]): void {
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
