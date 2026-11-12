import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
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
  changeDetection: ChangeDetectionStrategy.Eager,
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
}
