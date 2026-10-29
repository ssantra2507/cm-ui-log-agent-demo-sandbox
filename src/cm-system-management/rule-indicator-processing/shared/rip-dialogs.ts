import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable, of } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { DictRef } from '../models/rule-indicator-processing-tab';
import { messageToHtml } from '../models/rule-indicator-processing.constants';
import { IndicatorDetailsModalComponent } from './indicator-details-modal/indicator-details-modal.component';
import { RuleDetailsModalComponent } from './rule-details-modal/rule-details-modal.component';

/** A confirm button: `confirm` buttons resolve to their value, `cancel` buttons resolve to `null`. */
export interface RipDialogButton {
  text: string;
  value: string;
  role: 'confirm' | 'cancel';
  type: MessageButtonType;
}

const hidden = (modalService: BsModalService, ref: BsModalRef | undefined): Observable<unknown> =>
  (ref?.onHidden ?? modalService.onHidden) as Observable<unknown>;

/** User feedback (AB): a long stacked check message (e.g. several rejected terms, one paragraph each —
 * see `tabs/tab-actions.ts`'s `screenTerms()`) used to grow the whole dialog taller than the viewport
 * instead of scrolling. Added alongside (never instead of) the shared `'message-dialog'` class so the
 * scroll-with-fixed-header/footer CSS (`rule-indicator-processing.component.scss`'s own `::ng-deep`
 * block, the same pattern already used there for `rule-indicator-dictionary-lookup-modal`) only applies
 * to RIP's own dialogs, entirely from within this module — `MessageComponent` itself
 * (`cm-core/modal/message/message.component.html`) and its ~many other call sites app-wide are
 * untouched. */
const RIP_MESSAGE_DIALOG_CLASS = 'rip-message-dialog';

/**
 * Opens `MessageComponent` and resolves once with the chosen button's value, or `null` for a cancel button,
 * the ✕, Esc or a backdrop click. Callers branch on `null` and return `EMPTY`, never `of('')` — the
 * processing endpoints return `''` on success, so `''` cannot double as "cancelled" (CF-008).
 *
 * The body passes through `messageToHtml` (the modal renders `[innerHTML]`), so legacy CrLf line breaks
 * survive and server text cannot inject markup.
 */
export const openRipDialog = (
  modalService: BsModalService,
  title: string,
  message: string,
  icon: MessageIcon,
  buttons: RipDialogButton[]
): Observable<string | null> => {
  if (!modalService) {
    return of(null);
  }
  const options = Utilities.getModalOptions<MessageComponent>(
    {
      title,
      message: messageToHtml(message),
      icon,
      responseButtons: buttons.map((b) => ({
        text: b.text,
        value: b.value,
        buttonType: b.type,
        action: b.role === 'confirm' ? MessageAction.save : MessageAction.close,
      })),
    },
    `message-dialog ${RIP_MESSAGE_DIALOG_CLASS}`
  );
  options.ignoreBackdropClick = true;
  const ref = modalService.show(MessageComponent, options);
  return hidden(modalService, ref).pipe(
    take(1),
    map(() => {
      const content = ref?.content;
      return content?.formsaved ? (content.value ?? null) : null;
    })
  );
};

/** An information / warning message with a single OK. Resolves once when it closes. */
export const showRipMessage = (
  modalService: BsModalService,
  title: string,
  message: string,
  icon: MessageIcon = MessageIcon.warning
): Observable<void> =>
  openRipDialog(modalService, title, message, icon, [
    { text: 'OK', value: 'ok', role: 'confirm', type: MessageButtonType.primary },
  ]).pipe(map((): void => undefined));

/** `cm-core/styles/modal.scss`'s own class for these two read-only detail popups — sized to content and
 * centered like the confirmation/Unsaved-Changes dialogs (`.message-dialog`), not `.dictionary-lookup-modal`'s
 * `.large-modal-content` (fixed 94vh height, pinned to the top of the viewport — the empty space and
 * off-center position the user reported). A dedicated class rather than editing `.dictionary-lookup-modal`
 * itself, which ~20 unrelated call sites across the app still rely on for its current sizing. */
const RIP_DETAILS_MODAL_CLASS = 'rip-details-modal';

/** Opens the read-only Rule-details modal for a rule row. */
export const openRuleDetails = (modalService: BsModalService, term: DictRef): void => {
  modalService?.show(
    RuleDetailsModalComponent,
    Utilities.getModalOptions<RuleDetailsModalComponent>({ ruleOid: term.OID, ruleName: term.Name }, RIP_DETAILS_MODAL_CLASS, false)
  );
};

/**
 * Opens the read-only Indicator-details modal (`cm-indicator-details-modal`) for an indicator row.
 *
 * Replaces the legacy `cm-app-indicatordetails` the shared lookup still uses
 * (`dictlookup-select-value.component.ts getIndicatorsDetails`) — that component read through
 * `Dashboard/getIndicatorGraph`, which is ungated and calls the lock-taking `SmarTrackDefnGet` (CF-002,
 * previously a recorded, un-fixed gap). This modal reads through the same gated, lock-free
 * `ruledetail`/`SmarTrackDefnGetReadOnly` call `openRuleDetails` above uses — indicators are
 * `SmarTrackRules` rows too, just a different `TypeOfRule`.
 */
export const openIndicatorDetails = (modalService: BsModalService, term: DictRef): void => {
  modalService?.show(
    IndicatorDetailsModalComponent,
    Utilities.getModalOptions<IndicatorDetailsModalComponent>(
      { indicatorOid: term.OID, indicatorName: term.Name },
      RIP_DETAILS_MODAL_CLASS,
      false
    )
  );
};
