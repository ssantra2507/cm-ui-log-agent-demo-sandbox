import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UserReportDefinitionTestIds } from '../user-report-definition.testids';

/** One prompt as the preview renders it. */
export interface QuestionPreviewRow {
  prompt: string;
  /** Legacy prompt-type code — `1`..`5`. Decides which control shape the prompt would use. */
  promptTypeCode: string;
  promptTypeName: string;
  dataType: string;
  newLine: boolean;
}

/**
 * The Preview modal (3.11) — shows the operator what this definition will ask for at run time.
 *
 * **It is not a report viewer and runs nothing** (D-12): no report is compiled, no SQL is executed and
 * no answer is collected, so every control is rendered read-only and there is no OK/submit action.
 *
 * **Divergence from 3.11 as written, deliberate and reported:** 3.11 says to "build the `BaseField` set".
 * There is no `BaseField` model in either repo — the only thing by that name is the `BaseFieldTypes`
 * enum used by the rules engine and the extended-screen renderer, which is a *dynamic* field renderer
 * bound to a real extended-screen definition. This preview has no extended screen behind it, so
 * reusing that machinery would mean inventing a synthetic screen definition to feed it. Instead the five
 * legacy prompt types map onto the `cm-*` control each would use, chosen by code. Same rendered result,
 * no fabricated definition.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-question-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './question-preview.component.html',
  styleUrl: './question-preview.component.scss',
})
export class QuestionPreviewComponent {
  /** Set through `Utilities.getModalOptions` `initialState`, so it is assigned, not injected. */
  questions: QuestionPreviewRow[] = [];

  readonly modalRef = inject(BsModalRef);
  readonly testIds = UserReportDefinitionTestIds;

  /**
   * Which control a prompt would use at run time, by legacy prompt-type code:
   *   1 dictionary term · 2 free text · 3 multi-select dictionary · 4 date (or date range) · 5 user id.
   * A date prompt is only a date control when the resolved data type actually says `DATE`; type 4 over a
   * non-date column still prompts as text, which is why `dataType` is consulted and not just the code.
   */
  controlKind(question: QuestionPreviewRow): 'date' | 'text' {
    if (question.promptTypeCode === '4' && (question.dataType ?? '').toUpperCase() === 'DATE') {
      return 'date';
    }
    return 'text';
  }

  close(): void {
    this.modalRef.hide();
  }
}
