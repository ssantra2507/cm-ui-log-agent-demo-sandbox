import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageComponent,
  MessageIcon,
  MessageButtonType,
  MessageAction,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';

/**
 * Embedded "Overwrite User Security" button for the Role Definition Users tab.
 *
 * Performs a single-role security reset: clears individual user security overrides
 * for all users assigned to the given role, so they inherit role-level security only.
 *
 * Usage:
 * ```html
 * <cm-overwrite-user-security
 *   [roleID]="currentRoleID"
 *   [roleName]="currentRoleName"
 *   [disabled]="isReadOnly"
 * ></cm-overwrite-user-security>
 * ```
 */
@Component({
  selector: 'cm-overwrite-user-security',
  template: `
    <sympl-secondary-button
      type="button"
      text="Overwrite User Security"
      class="text-nowrap"
      [disabled]="disabled || processing"
      (click)="confirmOverwrite()"
    ></sympl-secondary-button>
  `,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CommonModule, AlloyFormsModule],
})
export class OverwriteUserSecurityComponent {
  /** ID of the role whose users' security will be reset */
  @Input() roleID: string;

  /** Display name of the role (shown in the confirmation dialog) */
  @Input() roleName = '';

  /** Whether the button should be disabled (e.g. form is read-only) */
  @Input() disabled = false;

  /** Processing state — prevents double-clicks */
  processing = false;

  private messageRef: BsModalRef;

  constructor(
    private modalService: BsModalService,
    private roleMaintenanceService: RoleMaintenanceService,
    private toastService: ToastNotificationService
  ) {}

  /** Open confirmation modal before executing the reset */
  confirmOverwrite(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Overwrite User Security',
        message:
          `This will clear all individual security overrides for users assigned to role ` +
          `<strong>${this.roleName}</strong>. Affected users will inherit role-level security ` +
          `only. This action cannot be undone.`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          { text: 'Overwrite User Security', value: 'Overwrite', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );

    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const subscription = this.modalService.onHidden.subscribe(() => {
      subscription.unsubscribe();
      if (this.messageRef?.content?.formclosed && this.messageRef?.content?.formsaved) {
        this.executeOverwrite();
      }
    });
  }

  /** Execute the single-role security reset */
  private executeOverwrite(): void {
    if (!this.roleID) return;
    this.processing = true;

    this.roleMaintenanceService.resetSingleRoleSecurity(this.roleID).subscribe({
      next: (response) => {
        this.toastService.genericToast(
          'User security overwritten',
          `Security reset for role "${this.roleName}". ${response.AffectedUserCount} user(s) affected.`,
          'success'
        );
        this.processing = false;
      },
      error: () => {
        this.toastService.ErrorToast(
          'Overwrite failed',
          'An error occurred while resetting user security for this role.'
        );
        this.processing = false;
      },
    });
  }
}
