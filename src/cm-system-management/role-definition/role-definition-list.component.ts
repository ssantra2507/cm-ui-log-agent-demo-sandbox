import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { FormHeaderComponent } from 'src/cm-core/layout/public_api';
import { PillEntity } from 'src/cm-model/core';
import { UserDefinitionLookup, UserDefinitionLookupItem } from 'src/cm-model/user-definition';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { RoleDefinitionTestIds } from 'src/cm-system-management/role-definition/role-definition.testids';

/** Session-storage shape for the picker pill — the search text and sort the user left behind. */
interface RoleDefinitionListStorageEntity extends PillEntity {
  search: string;
  sortField: string;
  sortOrder: number;
}

/**
 * The Role Definition **landing page** — the searchable list of roles, from which a row opens the detail
 * form and a row action starts a Duplicate (Copy From).
 *
 * ### Why a list page at all
 * Legacy has no landing page: `dicDesc` is a dictionary lookup in the detail form's own header, and
 * `dicCopyFrom` is a second lookup beside it. The target replaces the first with this page and the second
 * with this page's Duplicate action, which is a **UI-placement change only** — the Copy From field
 * contract (what is and is not copied) is unchanged and lives in the detail component.
 *
 * ### Why `OpenComponent` and not `ModuleComponent`
 * There is nothing to save here, no record and no lock, and `ModuleComponent.beforeOnInit` fetches patient
 * demographics for OIDs this page does not have. Precedent: `dictionary-maintenance`, which is the same
 * shape (picker pill -> per-record pill) and is what the routing here mirrors.
 */
@Component({
  selector: 'cm-role-definition-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './role-definition-list.component.html',
  styleUrls: ['./role-definition-list.component.scss'],
  imports: [CommonModule, NgxSpinnerModule, TableModule, FormHeaderComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RoleDefinitionListComponent
  extends OpenComponent<RoleDefinitionListStorageEntity>
  implements OnInit
{
  readonly testIds = RoleDefinitionTestIds.list;
  readonly title = 'Role Definition';

  protected readonly roles = signal<UserDefinitionLookupItem[]>([]);
  protected readonly search = signal('');
  protected readonly sortField = signal<'Name' | 'Code'>('Name');
  protected readonly sortOrder = signal(1);
  protected readonly loadFailed = signal(false);

  private readonly route = inject(ActivatedRoute);
  private readonly patientService = inject(PatientService);
  private readonly spinner = inject(NgxSpinnerService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly userDefinitionService = inject(UserDefinitionService);

  private functionCode: MidasFunctions = MidasFunctions.ROLEDF;

  /**
   * Nonce for the `dup` matrix param — module-scoped (not an instance field) so it survives this
   * component being destroyed and recreated when the user navigates away to a duplicate pill and back.
   * Without it, two Duplicate clicks on the same source role (or any clicks landing in the same
   * millisecond) would compute the same `new-copy-<roleOID>` pill key and collide on the second open.
   */
  private static duplicateNonce = 0;

  /** Same rationale as {@link duplicateNonce}, for the `new` matrix param Create sends. */
  private static createNonce = 0;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService
  ) {
    super(openItemsService, modalService, router, fieldRulesService);
  }

  /** Filtered + sorted rows. `computed()` rather than a getter so it is not recomputed on every CD cycle. */
  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const field = this.sortField();
    const direction = this.sortOrder();

    const filtered = term
      ? this.roles().filter(
          (role) =>
            (role.Name ?? '').toLowerCase().includes(term) || (role.Code ?? '').toLowerCase().includes(term)
        )
      : [...this.roles()];

    return filtered.sort((a, b) => ((a[field] ?? '') > (b[field] ?? '') ? direction : -direction));
  });

  ngOnInit(): void {
    // A Favorite / mega-menu click can re-navigate to this same path; without this Angular reuses the
    // instance and ngOnInit never re-runs. Mirrors system-security.component.ts and
    // files-and-interfaces.component.ts.
    this.router.routeReuseStrategy.shouldReuseRoute = () => false;

    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.ROLEDF;

    // CF-030: a system-level screen must drop any patient a previous pill left in the service, or the
    // shell keeps showing a patient banner this page has no context for.
    this.patientService.clearPatient();

    const route = this.router.url.split('?')[0].split('#')[0];
    const fromStorage = this.getOrInitializePill({
      Name: this.title,
      Description: 'Roles',
      Route: route,
      componentKey: this.functionCode,
    });

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored) {
        this.search.set(stored.search ?? '');
        this.sortField.set((stored.sortField as 'Name' | 'Code') ?? 'Name');
        this.sortOrder.set(stored.sortOrder ?? 1);
      }
    }

    // CF-005: the pill "X" must actually close the page. There is nothing to save here, so the close
    // path is just "drop the pill and go home" — but it still has to be wired, or the X does nothing.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.saveDataToSessionStorage();
        this.openItemsService.removeItem(this.footerItemIndex);
        void this.router.navigate(['/home']);
      }
    });

    this.loadRoles();
  }

  /**
   * `OpenComponent.ngOnDestroy` only unsubscribes — it does **not** persist pill state. Overridden so the
   * search text and sort survive a navigate-away, the same way `dictionary-maintenance` does.
   */
  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected getDataToStore(): RoleDefinitionListStorageEntity {
    return {
      search: this.search(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
    } as RoleDefinitionListStorageEntity;
  }

  protected onSearch(event: Event | CustomEvent): void {
    const detail = (event as CustomEvent)?.detail as unknown;
    this.search.set(typeof detail === 'string' ? detail : `${(event?.target as HTMLInputElement)?.value ?? ''}`);
  }

  protected onSort(field: 'Name' | 'Code'): void {
    if (this.sortField() === field) {
      this.sortOrder.update((order) => -order);
      return;
    }
    this.sortField.set(field);
    this.sortOrder.set(1);
  }

  /** Opens the detail form for an existing role. The detail route's OID is what keys its own pill. */
  protected openRole(roleOID: number): void {
    this.saveDataToSessionStorage();
    void this.router.navigate([`/role-definition/${this.functionCode}/${roleOID}`]);
  }

  /**
   * Opens the detail form for a brand-new role. `new-<nonce>` rides the `UserOID` path segment itself
   * (not a query or matrix param — see `duplicateRole` below for why) as a per-click nonce: without it,
   * every New click would land on the same route/pill key, so a second New click would re-open (and
   * silently discard unsaved edits in) the first New pill instead of opening its own.
   * `UserDefinitionComponent.ngOnInit` parses this segment back out (`/^new-(\d+)$/`) — Role Definition's
   * detail route delegates straight to that shared component.
   */
  protected createRole(): void {
    this.saveDataToSessionStorage();
    void this.router.navigate(['/role-definition', this.functionCode, `new-${++RoleDefinitionListComponent.createNonce}`]);
  }

  /**
   * Starts a Duplicate: a new record pre-populated from `copyFrom`. The detail component applies
   * legacy's exact `dicCopyFrom_Validated` field list — the row action only names the source.
   *
   * `dup-<copyFromOID>-<nonce>` rides the `UserOID` path segment itself, as plain path text rather than
   * a query param (`?copyFrom=`) or a matrix param (`;copyFrom=`):
   * - A query param is stripped off `router.url` before `OpenComponent.getOrInitializePill`'s pill-route
   *   comparison, which left Create and Duplicate (both landing on the same bare OID) with an identical
   *   stripped route — Duplicate silently took over Create's already-open pill.
   * - A matrix param survives that strip, but does NOT survive the footer's own
   *   `router.navigate([<the-whole-stored-route-as-one-string>])` call when a pill is reopened: Angular
   *   percent-encodes the `;` instead of matrix-parsing it, so the nonce is lost on revisit and a second,
   *   disconnected pill gets minted (the original is left stranded, its session data unreachable).
   * A plain path segment has neither problem — it round-trips through every navigation call exactly like
   * an OID digit does. `UserDefinitionComponent.ngOnInit` parses it back out (`/^dup-(\d+)-(\d+)$/`).
   *
   * The nonce itself is still a per-click counter, not derived from `roleOID`: two Duplicate clicks on
   * the SAME source role (e.g. the first left unsaved, the user went back to the list, and duplicated it
   * again) must still land on two independent pills, not reopen the first one.
   */
  protected duplicateRole(roleOID: number, event: Event): void {
    event.stopPropagation();
    this.saveDataToSessionStorage();
    void this.router.navigate([
      '/role-definition',
      this.functionCode,
      `dup-${roleOID}-${++RoleDefinitionListComponent.duplicateNonce}`,
    ]);
  }

  private loadRoles(): void {
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadFailed.set(false);

    // UserDefinitionLookup.Roles returns records with Context='R' (roles only)
    this.subSink.sink = this.userDefinitionService.getLookup(UserDefinitionLookup.Roles).subscribe({
      next: (roles) => {
        this.roles.set(roles);
        this.spinner?.hide();
      },
      error: () => {
        // "No roles" and "the list could not be read" are different facts on a page whose whole purpose
        // is to list roles, so the failure is announced rather than rendered as an empty grid.
        this.loadFailed.set(true);
        this.roles.set([]);
        this.spinner?.hide();
        this.toastService.genericToast('Roles could not be loaded', 'Try again, or contact support.', 'error');
      },
    });
  }
}
