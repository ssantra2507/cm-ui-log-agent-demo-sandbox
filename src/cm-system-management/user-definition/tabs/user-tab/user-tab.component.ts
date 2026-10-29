import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, Input, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { TypeaheadModule, TypeaheadMatch } from 'ngx-bootstrap/typeahead';
import { Observable, ReplaySubject, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, shareReplay, switchMap, tap } from 'rxjs/operators';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UserDefinitionLookup, UserDefinitionLookupItem, UserDefnRecord } from 'src/cm-model/user-definition';
import { TypeaheadService } from 'src/cm-services/core/typeahead.service';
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
export class UserDefinitionUserTabComponent extends MidasTabComponent<UserDefnRecord> implements OnInit {
  readonly testIds = UserDefinitionTestIds.userTab;
  private userDefinitionService = inject(UserDefinitionService);
  private typeAh = inject(TypeaheadService);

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

  /**
   * Network users stream for the typeahead, bound ONCE to the template and never reassigned. ngx-bootstrap's
   * typeahead directive re-evaluates its `[typeahead]` binding on its own cadence (independent of our
   * debounce) every time the bound value changes, so reassigning this property per keystroke made it
   * resubscribe to a stale/previous cold Observable — causing duplicate calls and calls whose `search` was
   * still the previous (often empty) term. Deriving it from `networkUserSearch$` via `switchMap` keeps a
   * single long-lived, debounced pipeline: every emission cancels any in-flight request for the prior term.
   */
  protected networkUsers$: Observable<UserDefinitionLookupItem[]>;

  /** Cached list of valid network users for validation on blur - always the most recently fetched page */
  private validNetworkUsers: UserDefinitionLookupItem[] = [];

  /**
   * Debounced keystroke search. At a large-AD-population site the full `NetworkUsers` lookup can run
   * into the tens of thousands of rows, so filtering happens server-side per typed term (same shape as
   * `cpms-mapping.component.ts`'s `facilitySearch$`) rather than caching everything on focus and scanning
   * it in JS on every keystroke.
   *
   * ReplaySubject(1), not Subject: ngx-bootstrap's typeahead directive only subscribes to `networkUsers$`
   * lazily, from its own deferred (`setTimeout`) focus handling. On the very first focus our synchronous
   * `next('')` below would otherwise fire before that subscription exists and be lost silently, leaving
   * the dropdown empty until a second focus. Replaying the last term means a late subscriber still
   * receives it.
   */
  private readonly networkUserSearch$ = new ReplaySubject<string>(1);

  ngOnInit(): void {
    super.ngOnInit();
    this.networkUsers$ = this.networkUserSearch$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((searchTerm) =>
        this.userDefinitionService.getLookup(UserDefinitionLookup.NetworkUsers, searchTerm).pipe(
          catchError(() => of([]))
        )
      ),
      // Cache the results for validation on blur
      tap((users) => {
        this.validNetworkUsers = users;
      }),
      // refCount: true (not plain shareReplay(1)) - the typeahead directive drops and re-establishes its
      // subscription on every focus/keystroke cycle. With a persistent buffer, re-subscribing after a blur
      // instantly replayed the PREVIOUS search's stale results (e.g. a typed "Type2" list) before the new
      // focus search resolved, producing a visible flash of stale data. refCount: true discards the buffer
      // once subscribers drop to zero, so a later re-subscription re-runs the pipeline from the latest
      // pushed term instead of replaying a stale cached list.
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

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
   * Handles Network ID search input - called by typeahead on user input.
   * Pushes the typed term onto the debounced `networkUserSearch$` pipeline instead of filtering an
   * already-cached list, so matching happens server-side (LDAP/AD can hold 35k+ users).
   */
  protected onNetworkUserSearch(event: Event): void {
    const searchTerm = (event.target as HTMLInputElement)?.value || '';

    // Reset no results flag when user types
    this.noNetworkUserResult = false;

    this.networkUserSearch$.next(searchTerm);
  }

  /**
   * Handles Network ID field focus - loads the first page of network users to show as dropdown options.
   * This makes it behave like a dropdown select showing available options, capped server-side
   * (`UserDefinitionController.GetLookup`'s `NetworkUsers` branch) rather than the whole directory.
   */
  protected onNetworkUserFocus(): void {
    // Reset no results flag on focus
    this.noNetworkUserResult = false;

    this.networkUserSearch$.next('');

    // ngx-bootstrap's typeahead sometimes positions the dropdown using a stale element rect from
    // before this tab's layout settled (first focus right after a tab switch/record load), leaving
    // it transformed to the page's top-left instead of under the field - the same mispositioning
    // cm-dictionary (dictionary.component.ts:408) already works around by forcing a recalculation
    // once the surrounding layout is stable.
    this.typeAh.updateTypeAheadPosition();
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
