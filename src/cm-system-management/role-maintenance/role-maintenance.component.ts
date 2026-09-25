import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { SortEvent } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { MidasFunctions } from 'projects/cm-midas-api';
import { OpenComponent, PillParameter } from 'src/cm-core/classes/opencomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { RoleMaintenanceStorageEntity, RoleSummary } from 'src/cm-model/role-maintenance';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';
import { ModuleConflictService } from 'src/cm-services/app/module-conflict.service';
import { HelpService } from 'src/cm-help/service/help.service';


@Component({
  selector: 'cm-role-maintenance',
  templateUrl: './role-maintenance.component.html',
  styleUrls: ['./role-maintenance.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, FormsModule, AlloyFormsModule, NgxSpinnerModule, TableModule],
})
export class RoleMaintenanceComponent extends OpenComponent<RoleMaintenanceStorageEntity> implements OnInit, OnDestroy {
  /** All roles fetched from the API */
  allRoles: RoleSummary[] = [];

  /** Roles after search filtering and sorting */
  displayedRoles: RoleSummary[] = [];

  /** Set of currently selected role OIDs */
  selectedRoleIDs = new Set<string>();

  /** Search input value */
  searchText = '';

  /** PrimeNG sort state */
  sortField = 'RoleID';
  sortOrder: number | null = 1;

  /** True when the page is blocked or in read-only mode */
  readOnly = false;

  /** Name of the module causing a conflict, if any */
  blockingModuleName: string | null = null;

  /** Loading state */
  loading = true;

  private messageRef: BsModalRef;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private roleMaintenanceService: RoleMaintenanceService,
    private moduleConflictService: ModuleConflictService,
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

    // Check for module conflict before loading
    if (this.moduleConflictService.isRoleMaintenanceBlocked()) {
      const blocker = this.moduleConflictService.getBlockingModuleName();
      this.toastService.genericToast(
        'Role Maintenance blocked',
        `${blocker} is currently open. Close it to access Role Maintenance.`,
        'warning'
      );
      this.router.navigate([this.getReturnRoute() || '/home']);
      return;
    }

    // Initialize pill — system-level form, no patient/encounter context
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
        if (storedData.selectedRoleIDs?.length) {
          this.selectedRoleIDs = new Set(storedData.selectedRoleIDs);
        }
      }
    }

    // Subscribe to pill close events
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });

    // Check if we should be read-only
    this.blockingModuleName = this.moduleConflictService.getBlockingModuleName();
    this.readOnly = !!this.blockingModuleName;

    this.loadRoles();
  }

  /** Fetch roles from the API */
  private loadRoles(): void {
    this.loading = true;
    this.spinner?.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.roleMaintenanceService.getRoles().subscribe({
      next: (response) => {
        this.spinner?.hide();
        if (response.LockMessage) {
          this.toastService.genericToast(
            'Role Maintenance blocked',
            response.LockMessage,
            'warning'
          );
          this.router.navigate([this.getReturnRoute() || '/home']);
          return;
        }
        this.allRoles = response.Roles || [];
        this.applyFilter();
        this.loading = false;
      },
      error: () => {
        this.spinner?.hide();
        this.toastService.ErrorToast('Failed to load roles', 'An error occurred while fetching role data.');
        this.loading = false;
      },
    });
  }

  /** Apply search filter to produce displayedRoles (sorting handled by p-table) */
  applyFilter(): void {
    const term = this.searchText.toLowerCase().trim();
    if (!term) {
      this.displayedRoles = [...this.allRoles];
    } else {
      this.displayedRoles = this.allRoles.filter(
        (role) =>
          role.RoleID.toLowerCase().includes(term) ||
          role.RoleName.toLowerCase().includes(term)
      );
    }
  }

  /** Called when search input changes */
  onSearchChange(): void {
    this.applyFilter();
  }

  /** Clear the search input */
  clearSearch(): void {
    this.searchText = '';
    this.applyFilter();
  }

  /** PrimeNG custom sort handler for plain-object arrays */
  customSort(event: SortEvent): void {
    this.sortField = event.field;
    this.sortOrder = event.order;

    this.displayedRoles.sort((a, b) => {
      const aVal = (a[event.field] ?? '') as string;
      const bVal = (b[event.field] ?? '') as string;
      const result = aVal.localeCompare(bVal, undefined, { sensitivity: 'base' });
      return event.order === 1 ? result : -result;
    });
  }

  /** Toggle selection of a single role */
  toggleRoleSelection(roleID: string): void {
    if (this.readOnly) return;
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

  /** Toggle all visible roles selected/deselected */
  toggleAllSelection(): void {
    if (this.readOnly) return;
    const allVisibleSelected = this.areAllVisibleSelected();
    if (allVisibleSelected) {
      this.displayedRoles.forEach((r) => this.selectedRoleIDs.delete(r.RoleID));
    } else {
      this.displayedRoles.forEach((r) => this.selectedRoleIDs.add(r.RoleID));
    }
  }

  /** Check if all visible roles are selected */
  areAllVisibleSelected(): boolean {
    return this.displayedRoles.length > 0 &&
           this.displayedRoles.every((r) => this.selectedRoleIDs.has(r.RoleID));
  }

  /** Check if some (but not all) visible roles are selected */
  areSomeVisibleSelected(): boolean {
    const count = this.displayedRoles.filter((r) => this.selectedRoleIDs.has(r.RoleID)).length;
    return count > 0 && count < this.displayedRoles.length;
  }

  /** Number of selected roles */
  get selectedCount(): number {
    return this.selectedRoleIDs.size;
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
    const count = this.selectedCount;
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Confirm Security Reset',
        message:
          `Individual security overrides will be cleared for all users assigned to the ` +
          `<strong>${count}</strong> selected role(s). All User Definition tabs except ` +
          `User and Comments will be reset to role-level defaults.<br><br>` +
          `<strong>This action cannot be undone.</strong>`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          { text: 'Reset to role defaults', value: 'Reset', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const subscription = this.modalService.onHidden.subscribe(() => {
      subscription.unsubscribe();
      if (this.messageRef?.content?.formclosed && this.messageRef?.content?.formsaved) {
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
        this.applyFilter();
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

  /** Cancel — purge pill and navigate back */
  cancelForm(): void {
    const returnRoute = this.getReturnRoute() || '/home';
    this.purgeSelf();
    this.router.navigate([returnRoute]);
  }

  /** Persist state for pill restoration */
  protected getDataToStore(): RoleMaintenanceStorageEntity {
    return {
      selectedRoleIDs: Array.from(this.selectedRoleIDs),
      searchText: this.searchText,
    };
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
