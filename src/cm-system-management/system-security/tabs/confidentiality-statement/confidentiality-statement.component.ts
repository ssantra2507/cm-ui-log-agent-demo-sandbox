import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, ViewEncapsulation } from '@angular/core';
import { AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ConfidentialityStatement } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ConfidentialityStatementTestIds } from './confidentiality-statement.testids';

/** The single control tab 3 owns. Exported so the parent builds the group with the same name. */
export const CONFIDENTIALITY_STATEMENT_CONTROL = 'ConfidentialityStatement';

/** `MaxLength = 500` on legacy's `wpConfidentStatement` (`ConfidentialityStatementDefn` designer). */
export const CONFIDENTIALITY_STATEMENT_MAXLENGTH = 500;

/**
 * Tab 3 of System Security — Confidentiality Statement Definition (legacy
 * `ConfidentialityStatementDefn.vb`, function code `CS`).
 *
 * **Default mode only** (divergence D-9, user request 2026-09-04). Legacy is a master-detail screen:
 * a Default / Individual Facility radio pair drives either the one server-wide statement or a
 * per-facility grid. The target ships only the server-wide statement, so:
 *
 * - **no radio buttons are rendered at all**, not even disabled — the mode is an implementation
 *   constant (`type: 'SERVER'` on every GET and POST), never a UI toggle;
 * - **no Facilities grid** exists, and legacy's `"MULTIPLE"` record is never read or written;
 * - the statement is **not mandatory**, matching legacy's own Default-mode rule
 *   (`rbDefaultFacility_Click:396` sets it non-mandatory; the Individual-Facility rule that made it
 *   mandatory belongs to the mode that is out of scope). Its only two validators are the 500-character
 *   cap and `noInvalidCacheCharacters()` — both legacy-verified, see the parent's
 *   `buildConfidentialityStatementGroup`.
 *
 * The value on the wire lives at `Facilities[0].ConfidentialityStatement` — `ConfidentialityStatement`
 * itself has no statement field, only `Facilities` / `LockID` / `LockMessage`. The parent flattens
 * that one element onto this tab's control and writes it back on save, preserving
 * `Facilities[0].Facility` (whose `Name` is the literal `"SERVER"` the report engine also reads).
 */
@Component({
  selector: 'cm-confidentiality-statement',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './confidentiality-statement.component.html',
  styleUrls: ['./confidentiality-statement.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConfidentialityStatementComponent extends MidasTabComponent<ConfidentialityStatement> {
  readonly testIds = ConfidentialityStatementTestIds;
  readonly controlName = CONFIDENTIALITY_STATEMENT_CONTROL;
  readonly maxlength = CONFIDENTIALITY_STATEMENT_MAXLENGTH;

  /** Lock-contention message for **this tab only** — see the Secure Comments tab for why (CF-024). */
  @Input() lockMessage = '';

  /**
   * Whether this comment field is secured, and whether this user may override that.
   *
   * Resolved by the parent (one `getSecureComment` call, one `ESCM` permission check) and passed down,
   * because the securable-field id is a screen-level fact, not a tab-level one. Both bindings are
   * required on every `cm-comment`: `[secure]` alone hides the text from everyone including the users
   * who are entitled to read it, and `[override]` alone leaves a secured field readable by users who
   * are not (`secure-comments-pattern.md`).
   */
  @Input() secureComments = false;
  @Input() secureOverride = false;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /**
   * The statement control, non-null-asserted for the template.
   *
   * The parent only renders this tab once it has built the matching group, so the control always
   * exists by the time the template evaluates — but `AbstractControl | null` from `get()` does not
   * satisfy `hasError`/`validationError`'s signatures under strict templates.
   */
  get statement(): AbstractControl {
    return this.theForm.get(this.controlName) as AbstractControl;
  }

  /**
   * Inline error text for the statement.
   *
   * Two validators can fire here, both applied by the parent: `noInvalidCacheCharacters()` (legacy runs
   * the identical `^ \ ~` check on this very field via `WordProcessTextBoxNew.Validating:884-897`) and
   * `Validators.maxLength(500)`. The length cap has to live on the control because
   * `cm-comment` cannot cap its own input: `maxlength` is declared on `TextComponent` only, and
   * `CommentComponent` derives its ceiling from `fieldDataType` (240 for `WordProcessing`, else
   * 32,500) with no input to narrow it. A `[maxlength]` binding on `<cm-comment>` is silently
   * swallowed by `CUSTOM_ELEMENTS_SCHEMA` and does nothing — `textcharcount.component.html:6` already
   * carries exactly that no-op. Legacy capped the field at the control (`MaxLength = 500`, so the
   * 501st keystroke was simply refused); the target reports the overflow instead of preventing it,
   * which is a reportable divergence from legacy's silent cap but is the only mechanism available
   * without changing the shared control.
   */
  get statementError(): string {
    return this.hasError(this.statement) ? `${this.validationError(this.statement, 'Confidentiality Statement')}` : '';
  }
}
