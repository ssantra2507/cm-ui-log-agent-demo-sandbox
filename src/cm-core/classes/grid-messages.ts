import { AbstractControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';
import { updateFormValidity, Utilities } from './utilities';

/** Title of the modal shown when a grid affordance is blocked because the row in hand still has errors.
 * Shared so every grid family surfaces the identical wording (CF-021).
 */
export const UNRESOLVED_ERRORS_TITLE = 'Unresolved errors';

/** Body of the modal shown when a grid affordance is blocked because the row in hand still has errors. */
export const UNRESOLVED_ERRORS_MESSAGE =
  'This row still has errors that need to be resolved. Correct the highlighted fields, or delete the row.';

/** Hint rendered next to a disabled Add button so a blocked Add has a visible cause. */
export const HIDDEN_INVALID_ROW_MESSAGE = 'One or more rows in this grid have errors that need to be resolved.';

/** revalidateRow re-runs validation over every control of a row and reports whether the row is still invalid.
 *
 * Unlike the legacy `triggerExpandRowValidation()` helper, it deliberately does **not**
 * `setErrors({ required: true })` over the invalid children: doing that masks a `dateSyntax` /
 * `invalidCacheCharacters` failure as "Required" and hides the real reason from the user (CF-021).
 *
 * @param row the row form group (or any abstract control) to revalidate
 * @returns true when the row is still invalid after revalidation
 */
export const revalidateRow = (row: AbstractControl): boolean => {
  if (!row) {
    return false;
  }
  updateFormValidity(row);
  row.markAllAsTouched();
  return row.invalid;
};

/** showUnresolvedErrorsModal surfaces the shared "Unresolved errors" modal.
 * Always use this instead of a local string literal so the wording stays consistent (CF-021).
 *
 * @param modalService the ngx-bootstrap modal service of the calling component
 * @param message optional override of the default body text
 */
export const showUnresolvedErrorsModal = (modalService: BsModalService, message: string = UNRESOLVED_ERRORS_MESSAGE) => {
  const modalOptions = Utilities.getModalOptions<MessageComponent>(
    {
      title: UNRESOLVED_ERRORS_TITLE,
      message,
      icon: MessageIcon.warning,
      responseButtons: [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }],
    },
    'message-dialog'
  );
  modalOptions.ignoreBackdropClick = true;
  return modalService?.show(MessageComponent, modalOptions);
};

/** hasInvalidRow reports whether any row of a form array is invalid. Used to explain a disabled Add button.
 * @param rows the controls of the grid's form array
 */
export const hasInvalidRow = (rows: AbstractControl[]): boolean =>
  (rows || []).some((row: UntypedFormGroup) => row?.invalid);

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

/** Header of the error toast raised when an action is blocked by validation errors — the same wording the
 * module save paths use (`focus-entry`, `rde/form-entry`, `form-preview-form`).
 */
export const PROBLEMS_FOUND_TOAST_TITLE = 'Cannot Save Form';

/** countInlineErrors counts the inline validation messages (`.text-invalid`) currently rendered under `root`.
 * Empty placeholders and messages nested inside another message are not counted.
 *
 * @param root the element to search within
 * @returns the number of visible inline errors
 */
export const countInlineErrors = (root: ParentNode | null | undefined): number =>
  Array.from(root?.querySelectorAll<HTMLElement>('.text-invalid') ?? []).filter(
    (el) => !!el.textContent?.trim() && !el.parentElement?.closest('.text-invalid')
  ).length;

/** showProblemsFoundToast raises the error toast for a blocked action: "A problem was found" for a single
 * error, "Multiple problems found" for more than one.
 *
 * @param toastService the toast notification service of the calling component
 * @param problemCount the number of validation errors; anything below 2 reads as a single problem
 */
export const showProblemsFoundToast = (toastService: ToastNotificationService, problemCount: number): void => {
  toastService.genericToast(
    PROBLEMS_FOUND_TOAST_TITLE,
    problemCount > 1 ? 'Multiple problems found' : 'A problem was found',
    'error'
  );
};
