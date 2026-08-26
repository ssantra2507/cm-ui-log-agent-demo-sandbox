import { AbstractControl } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';
import { updateFormValidity, Utilities } from './utilities';

/** Shared copy + modal for the "this inline-edit row still holds invalid data" case.
 *
 * Every editable grid that blocks a collapse / duplicate / row-swap on an invalid row shows this exact
 * message, so the Avoidable/Denied reference grid and the Risk Mgmt grids cannot drift apart.
 *
 * This lives in its own file rather than on `Utilities` because `message.component.ts` imports
 * `ModalResponseButton` from `utilities` — pulling `MessageComponent` back into `utilities` would close a
 * module cycle. Components that already extend `MidasTabComponent` can equivalently call its
 * `openMessage(UNRESOLVED_ERRORS_TITLE, UNRESOLVED_ERRORS_MESSAGE, MessageIcon.warning, [...])` when they
 * need the returned observable to chain follow-through.
 */
export const UNRESOLVED_ERRORS_TITLE = 'Unresolved errors';

/** Body copy for the blocked-row modal. Wording is shared with the Avoidable/Denied Days entries grid. */
export const UNRESOLVED_ERRORS_MESSAGE =
  'This entry has invalid data in one or more fields. Please resolve these before duplicating or closing it.';

/** Raises the shared "Unresolved errors" warning modal with a single Ok button.
 * @param modalService the host component's BsModalService
 */
export const showUnresolvedErrorsModal = (modalService: BsModalService): void => {
  modalService?.show(
    MessageComponent,
    Utilities.getModalOptions<MessageComponent>(
      {
        title: UNRESOLVED_ERRORS_TITLE,
        message: UNRESOLVED_ERRORS_MESSAGE,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    )
  );
};

/** Re-runs validation on one inline-edit row group and reports whether it is still invalid, so a grid can
 * block a collapse / duplicate / row-swap on it.
 *
 * This is the non-destructive replacement for the Avoidable/Denied grid's `triggerExpandRowValidation()`,
 * which called `setErrors({ required: true })` on every invalid child — overwriting the real error key, so a
 * bad-character or bad-date failure reported itself as "Required". Do not reintroduce that behaviour.
 *
 * @param row the row FormGroup to revalidate
 * @returns true when the row is still invalid (i.e. the caller should block)
 */
export const revalidateRow = (row: AbstractControl): boolean => {
  if (!row) {
    return false;
  }
  updateFormValidity(row);
  row.markAllAsTouched();
  return row.invalid;
};

/** Hint text shown under a disabled "Add …" button when a row arrived invalid from the server with no
 * editor open (see each grid's `hasHiddenInvalidRow`). Shared across every Risk Mgmt accordion-style grid
 * so the wording can't drift between them.
 * @param entityLabel singular noun for the row being added (e.g. 'entry', 'co-defendant', 'expense')
 */
export const hiddenInvalidRowMessage = (entityLabel: string): string =>
  `Resolve the highlighted ${entityLabel} before adding another.`;

/** Raises the shared "Delete <entity>?" confirm modal (AB#1710186), mirroring Certification's
 * `removeCertification()`/`modelWindow()` (certifications-tab.component.ts:460-524): title
 * "Delete <entityLabel>?", message "Are you sure you want to delete this <entityLabel>?", Cancel/Delete
 * buttons. Resolves true only when the user confirms with Delete.
 * @param modalService the host component's BsModalService
 * @param entityLabel singular noun for the row being deleted (e.g. 'off-work-days entry')
 */
export const confirmDeleteRow = (modalService: BsModalService, entityLabel: string): Observable<boolean> => {
  const modalRef = modalService?.show(
    MessageComponent,
    Utilities.getModalOptions<MessageComponent>(
      {
        title: `Delete ${entityLabel}?`,
        message: `Are you sure you want to delete this ${entityLabel}?`,
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Delete', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    )
  );
  return modalService?.onHide?.pipe(
    take(1),
    map(() => {
      const confirmed = modalRef?.content?.value === 'OK';
      modalRef?.hide();
      return confirmed;
    })
  );
};
