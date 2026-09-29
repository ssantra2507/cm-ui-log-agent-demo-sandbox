import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { SortEvent } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { AccessLog, MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent, PillParameter } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { RoleMaintenanceStorageEntity, RoleSummary } from 'src/cm-model/role-maintenance';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService, OpenitemsService, PatientService, LockingService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { MessageComponent, MessageIcon, MessageButtonType, MessageAction } from 'src/cm-core/modal/message/message.component';
import { ConfirmResetModalComponent } from './confirm-reset-modal/confirm-reset-modal.component';


@Component({
  selector: 'cm-role-maintenance',
  templateUrl: './role-maintenance.component.html',
  styleUrls: ['./role-maintenance.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, NgxSpinnerModule, TableModule],
})
export class RoleMaintenanceComponent extends OpenComponent<RoleMaintenanceStorageEntity> implements OnInit, OnDestroy {
  /** All roles fetched from the API (complete dataset — loaded once) */
  allRoles: RoleSummary[] = [];

  /** Roles after search filtering (across all pages) */
  filteredRoles: RoleSummary[] = [];

  /** Roles for the current page (slice of filteredRoles) */
  displayedRoles: RoleSummary[] = [];

  /** Set of currently selected role IDs */
  selectedRoleIDs = new Set<string>();

  /** Search input value */
  searchText = '';

  /** PrimeNG sort state */
  sortField = '';
  sortOrder: number | null = 1;

  /** Loading state */
  loading = true;

  /** True only after API confirms no lock — hides the form until then */
  initialized = false;

  /** Lock ID acquired from the server on form load — released on close */
  private lockID = 0;

  /** ^MPLOG ID returned by the entry access log — the exit log closes this row */
  private accessLogId = 0;

  /** Tracks whether any reset succeeded during this visit (exit log DataSaved flag) */
  private dataSaved = false;

  /** Set in ngOnDestroy — lets an entry log that resolves after teardown close its own row */
  private destroyed = false;

  /** Pagination state */
  currentPage = 1;
  pageSize = 10;
  totalCount = 0;
  totalPages = 0;

  private messageRef: BsModalRef;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private roleMaintenanceService: RoleMaintenanceService,
    private lockingService: LockingService,
    private accessLogService: AccessLogService,
    private authenticationService: AuthenticationService,
    private toastService: ToastNotificationService,
    private spinner: NgxSpinnerService,
    private helpService: HelpService,
    private patientService: PatientService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    // CF-030: Clear patient context — system-level utility, no patient header
    this.patientService.clearPatient();

    // Check API lock status first — pill is only created after confirming no lock
    this.loadRoles();
  }

  /** Initialize pill and restore state — called only after API confirms no lock */
  private initializePill(): void {
    const pillParams: PillParameter = {
      Name: 'Role Maintenance',
      Description: '',
      Route: '/role-maintenance',
      componentKey: MidasFunctions.ROLEMT,
    };

    const foundPill = this.getOrInitializePill(pillParams);

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.searchText = storedData.searchText || '';
        this.currentPage = storedData.currentPage || 1;
        this.pageSize = storedData.pageSize || 10;
        this.sortField = storedData.sortField || '';
        this.sortOrder = storedData.sortOrder !== undefined ? storedData.sortOrder : 1;
        if (storedData.selectedRoleIDs?.length) {
          this.selectedRoleIDs = new Set(storedData.selectedRoleIDs);
        }
        if (storedData.allRoles?.length) {
          this.allRoles = storedData.allRoles;
        }
      }
    }

    // Subscribe to pill close events
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  /**
   * Fetch roles from the API.
   * First call uses pageSize to check lock status and get totalCount,
   * then fetches all roles for client-side pagination, search, and select-all.
   */
  private loadRoles(): void {
    this.loading = true;
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.roleMaintenanceService.getRoles(1, this.pageSize).subscribe({
      next: (response) => {
        if (response.LockMessage) {
          // Show lock modal popup — form stays hidden (initialized = false)
          this.spinner?.hide();
          const modalOptions = Utilities.getModalOptions<MessageComponent>(
            {
              title: 'Role Maintenance blocked',
              message: response.LockMessage,
              icon: MessageIcon.lock,
              responseButtons: [
                { text: 'Close', value: 'close', buttonType: MessageButtonType.primary, action: MessageAction.close },
              ],
            },
            'message-dialog'
          );

          this.messageRef = this.modalService.show(MessageComponent, modalOptions);

          const subscription = this.modalService.onHidden.subscribe(() => {
            subscription.unsubscribe();
            this.router.navigate([this.getReturnRoute() || '/home']);
          });

          return;
        }

        // No lock — store the lock ID and create the pill
        this.lockID = response.LockID || 0;
        this.initializePill();
        this.logEntry();

        // If allRoles was restored from session storage, use it directly
        if (this.allRoles.length > 0) {
          this.onRolesLoaded();
          return;
        }

        const serverTotal = response.TotalCount || 0;

        if (serverTotal <= this.pageSize) {
          // All roles fit in one page — no second call needed
          this.allRoles = response.Roles || [];
          this.onRolesLoaded();
          return;
        }

        // Fetch all roles for client-side pagination, search, and select-all
        this.subSink.sink = this.roleMaintenanceService.getRoles(1, serverTotal).subscribe({
          next: (allResponse) => {
            this.allRoles = allResponse.Roles || [];
            this.onRolesLoaded();
          },
          error: () => {
            // Fall back to first page data
            this.allRoles = response.Roles || [];
            this.onRolesLoaded();
          },
        });
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.ErrorToast('Failed to load roles', 'An error occurred while fetching role data.');
        this.loading = false;
      },
    });
  }

  /** Finish initialization after all roles are loaded */
  private onRolesLoaded(): void {
    this.spinner?.hide();
    this.applyFilterAndPaginate();
    this.loading = false;
    this.initialized = true;
  }

  /** Filter by search text, apply sort, and paginate — all client-side */
  applyFilterAndPaginate(): void {
    // 1. Filter
    const term = this.searchText.toLowerCase().trim();
    if (!term) {
      this.filteredRoles = [...this.allRoles];
    } else {
      this.filteredRoles = this.allRoles.filter(
        (role) =>
          role.RoleID.toLowerCase().includes(term) ||
          role.RoleName.toLowerCase().includes(term)
      );
    }

    // 2. Sort (if a sort is active)
    if (this.sortField) {
      this.filteredRoles.sort((a, b) => {
        const aVal = (a[this.sortField] ?? '') as string;
        const bVal = (b[this.sortField] ?? '') as string;
        const result = aVal.localeCompare(bVal, undefined, { sensitivity: 'base' });
        return this.sortOrder === 1 ? result : -result;
      });
    }

    // 3. Paginate
    this.totalCount = this.filteredRoles.length;
    this.totalPages = Math.ceil(this.totalCount / this.pageSize);
    if (this.currentPage > this.totalPages) {
      this.currentPage = Math.max(1, this.totalPages);
    }
    const startIndex = (this.currentPage - 1) * this.pageSize;
    this.displayedRoles = this.filteredRoles.slice(startIndex, startIndex + this.pageSize);
  }

  /** Sync the search text from the Alloy search box's symplvalue event */
  onSearchValueChange(event: CustomEvent<string>): void {
    this.searchText = event?.detail ?? '';
  }

  /** Called when search input changes — resets to first page */
  onSearchChange(): void {
    this.currentPage = 1;
    this.applyFilterAndPaginate();
  }

  /** PrimeNG custom sort handler — sorts filteredRoles and re-paginates */
  customSort(event: SortEvent): void {
    this.sortField = event.field;
    this.sortOrder = event.order;
    this.applyFilterAndPaginate();
  }

  /** Toggle selection of a single role */
  toggleRoleSelection(roleID: string): void {
    if (this.selectedRoleIDs.has(roleID)) {
      this.selectedRoleIDs.delete(roleID);
    } else {
      this.selectedRoleIDs.add(roleID);
    }
  }

  /** Check if a role is selected */
  isSelected(roleID: string): boolean {
    return this.selectedRoleIDs.has(roleID);
  }

  /** Toggle all filtered roles (across all pages) selected/deselected */
  toggleAllSelection(): void {
    if (this.areAllFilteredSelected()) {
      this.filteredRoles.forEach((r) => this.selectedRoleIDs.delete(r.RoleID));
    } else {
      this.filteredRoles.forEach((r) => this.selectedRoleIDs.add(r.RoleID));
    }
  }

  /** Check if all filtered roles (across all pages) are selected */
  areAllFilteredSelected(): boolean {
    return this.filteredRoles.length > 0 &&
           this.filteredRoles.every((r) => this.selectedRoleIDs.has(r.RoleID));
  }

  /** Header checkbox checked state — reflects all filtered roles across pages */
  areAllVisibleSelected(): boolean {
    return this.areAllFilteredSelected();
  }

  /** Header checkbox indeterminate state — some but not all filtered roles selected */
  areSomeVisibleSelected(): boolean {
    if (this.filteredRoles.length === 0) return false;
    const selectedCount = this.filteredRoles.filter((r) => this.selectedRoleIDs.has(r.RoleID)).length;
    return selectedCount > 0 && selectedCount < this.filteredRoles.length;
  }

  /** Number of selected roles */
  get selectedCount(): number {
    return this.selectedRoleIDs.size;
  }

  /** Handle page change from sympl-paginator — client-side only, no API call */
  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const detail = event.detail;
    this.currentPage = detail.page;
    this.pageSize = detail.pageSize;
    this.applyFilterAndPaginate();
  }

  /** Format a reset timestamp for display */
  formatLastReset(dateStr: string | null): string {
    if (!dateStr) return '\u2014';
    try {
      const date = new Date(dateStr);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    } catch {
      return '\u2014';
    }
  }

  /** Open confirmation modal for the reset action */
  confirmReset(): void {
    if (this.selectedCount === 0) {
      this.toastService.genericToast('No roles selected.', '', 'warning');
      return;
    }

    const modalOptions = Utilities.getModalOptions<ConfirmResetModalComponent>(
      { selectedCount: this.selectedCount },
      'role-maintenance-confirm-dialog'
    );

    this.messageRef = this.modalService.show(ConfirmResetModalComponent, modalOptions);

    const subscription = this.modalService.onHidden.subscribe(() => {
      subscription.unsubscribe();
      if (this.messageRef?.content?.confirmed) {
        this.executeReset();
      }
    });
  }

  /** Execute the bulk security reset */
  private executeReset(): void {
    const roleIDs = Array.from(this.selectedRoleIDs);
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.roleMaintenanceService.resetRoleSecurity(roleIDs).subscribe({
      next: (response) => {
        this.spinner?.hide();
        // Legacy writes no row at save time — the reset is recorded as DataSaved on the exit log
        this.dataSaved = true;
        // RoleMaintenanceClear releases the lock server-side; the backend re-acquires it
        // and returns the new LockID so the form stays protected while still open.
        if (response.LockID) {
          this.lockID = response.LockID;
        }
        this.toastService.genericToast(
          'Security reset complete',
          `Security reset for ${response.AffectedRoleCount} role(s).`,
          'success'
        );
        // Update last-reset timestamps in the local data
        const timestamp = response.ResetTimestamp;
        this.allRoles = this.allRoles.map((role) => {
          if (this.selectedRoleIDs.has(role.RoleID)) {
            return { ...role, LastReset: timestamp };
          }
          return role;
        });
        // Clear selection and refresh display
        this.selectedRoleIDs.clear();
        this.applyFilterAndPaginate();
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.ErrorToast(
          'Reset failed',
          'An error occurred while resetting user security. Selection has been preserved.'
        );
      },
    });
  }

  /** Open help document */
  onHelp(): void {
    this.helpService.loadHelpDocument('');
  }

  /** Cancel — release lock, purge pill and navigate back */
  cancelForm(): void {
    this.releaseLock();
    const returnRoute = this.getReturnRoute() || '/home';
    this.purgeSelf();
    this.router.navigate([returnRoute]);
  }

  /** Release the form-level lock acquired on load */
  private releaseLock(): void {
    if (this.lockID > 0) {
      this.lockingService.removeLock(this.lockID);
      this.lockID = 0;
    }
  }

  /** Persist state for pill restoration */
  protected getDataToStore(): RoleMaintenanceStorageEntity {
    return {
      selectedRoleIDs: Array.from(this.selectedRoleIDs),
      searchText: this.searchText,
      currentPage: this.currentPage,
      pageSize: this.pageSize,
      allRoles: this.allRoles,
      sortField: this.sortField,
      sortOrder: this.sortOrder,
    };
  }

  /**
   * Entry access log — posted on every mount, paired with the exit log in ngOnDestroy, the same way the
   * form lock is acquired per mount. Legacy ROLEMT is logged generically (^GUIMENU("FUNC","ROLEMT")
   * piece 19 = Y): MainMDI/StartFunction.vb:314-320 posts EntryLog=True, DataSaved=False and keeps the
   * returned ^MPLOG ID for the exit log. Not on subSink, so a fast navigate-away cannot cancel it.
   */
  private logEntry(): void {
    const accessLog = this.buildAccessLog();
    accessLog.EntryLog = true;
    accessLog.OID = 0;
    accessLog.DataSaved = false;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logId: number) => {
        this.accessLogId = logId;
        // Page already torn down before the ID came back — close the row now so it is not left open
        if (this.destroyed) {
          this.logExit();
        }
      },
      error: (err) => {
        console.error('Failed to create entry access log:', err);
      },
    });
  }

  /**
   * Exit access log — closes the entry row (ModuleBaseForm.vb FormClose:2208-2218): EntryLog=False,
   * OID = entry ^MPLOG ID, DataSaved = whether a reset succeeded this visit. Posted from ngOnDestroy,
   * the one place every exit path converges — Cancel, pill ✕ (including a pill closed from another
   * page, where this component is never re-mounted) and navigation (display-jobs.component.ts). Not on
   * subSink — teardown would cancel the POST in flight.
   */
  private logExit(): void {
    if (!this.accessLogId) {
      return;
    }

    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.buildAccessLog();
    accessLog.EntryLog = false;
    accessLog.OID = this.accessLogId;
    accessLog.DataSaved = this.dataSaved;

    // Clear first so a second close event cannot post the exit log twice
    this.accessLogId = 0;

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => {
        console.error('Failed to create exit access log:', err);
      },
    });
  }

  /**
   * Common shape for both rows. ROLEMT has no FormType, so its level is None and legacy
   * General.LogAccess (FormFunctions/General.vb:55-80) never sets Action or GenericID and zeroes the
   * patient/encounter OIDs — Action is left null (stored blank in ^MPLOG) and GenericID empty.
   */
  private buildAccessLog(): AccessLog {
    const accessLog = GetDefaultAccessLog();

    accessLog.FunctionCode = MidasFunctions.ROLEMT;
    accessLog.Action = null;
    accessLog.GenericID = '';
    accessLog.EncounterOID = 0;
    accessLog.PatientOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;

    return accessLog;
  }

  override ngOnDestroy(): void {
    this.destroyed = true;
    this.logExit();
    this.releaseLock();
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
