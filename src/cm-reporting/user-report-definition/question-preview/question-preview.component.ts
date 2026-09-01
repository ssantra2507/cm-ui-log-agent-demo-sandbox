import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { UserReportDefinitionTestIds } from '../user-report-definition.testids';

/** One prompt as the preview renders it. */
export interface QuestionPreviewRow {
  prompt: string;
  /**
   * Legacy prompt-type **OID** — `1` ComboYN · `2` Label · `3` List · `4` Text Box · `5` Unevaluated text.
   * The OID, not the `Code`: the codes are words and `4`/`5` share `Text Box`
   * (`DictEnumLoad^mmUserReportDefn`:196-200), and every legacy branch reads the OID.
   */
  promptTypeOid: number;
  promptTypeName: string;
  dataType: string;
  /**
   * `true` when the stored `NewLine` value is the word `New Line`. **It breaks the line AFTER this field,
   * not before it** — `InitializeFields` (`FieldProcessingBaseForm.vb`:865-903) advances `y` and resets
   * `nLeft` when the field it just placed has `NewLine`, and otherwise puts the next field at
   * `ctl.Right + 2`. Getting this backwards is what turns a `StartDate … To:` date range into two lines.
   */
  newLine: boolean;
}

/**
 * Which control the prompt gets at run time. One-for-one with the `BaseFieldTypes` that
 * `btnPreview_Click` (`UserReportDefn.vb`:1385-1441) can produce for a user report question.
 */
export type PreviewFieldKind =
  /** `Literal` — the label IS the control; nothing is rendered beside it. */
  | 'literal'
  /** `YesNoNABlank` — a drop-down list. */
  | 'comboYesNoNA'
  /** `DateField` — a date text box. */
  | 'date'
  /** `SelectMultipleFromLookup` — a single-column multi-select grid. */
  | 'multiLookup'
  /** `SelectSingleFromLookup` — a single dictionary lookup. */
  | 'singleLookup'
  /** `Encounter` / `Patient` — a multi-select grid of chosen records. */
  | 'multiRecord'
  /** `SingleEncounter` / `SinglePatient` — one record, in a lookup box. */
  | 'singleRecord'
  /** `TextSingle` — a plain text box. */
  | 'text';

/** A rendered line: the fields legacy lays out left-to-right before breaking. */
export interface PreviewLine {
  fields: QuestionPreviewRow[];
}

/**
 * The Preview modal (3.11) — shows the operator what this definition will ask for at run time, laid out
 * the way the run-time prompt screen lays it out.
 *
 * **It is not a report viewer and runs nothing** (D-12): no report is compiled, no SQL is executed and
 * no answer is collected. Legacy is the same — `Preview.FormDataLoad` sets `Me.IsReadOnly = True`
 * (`Preview.vb`:140) before handing the fields to the shared renderer — which is why every control here
 * is read-only and there is no OK/submit action.
 *
 * **What "exactly how it looks" means, and where the mapping comes from.** The shape of each prompt is
 * decided by the row's **Data Type first** and only then by its Prompt Type — `btnPreview_Click`
 * (`UserReportDefn.vb`:1385-1441), in this order:
 *
 * | Data Type        | Prompt Type | `BaseFieldTypes`           | Rendered as           |
 * |------------------|-------------|----------------------------|-----------------------|
 * | `DATE`           | any         | `DateField`                | date box, 10 ch       |
 * | contains `MDICT\`| any         | `SelectMultipleFromLookup` | multi-select grid, 30 |
 * | contains `DICT\` | any         | `SelectSingleFromLookup`   | lookup box, 30 ch     |
 * | `ENC`            | `3`         | `Encounter`                | multi-select grid, 30 |
 * | `ENC`            | other       | `SingleEncounter`          | lookup box, 30 ch     |
 * | `PAT`            | `3`         | `Patient`                  | multi-select grid, 30 |
 * | `PAT`            | other       | `SinglePatient`            | lookup box, 30 ch     |
 * | `UP`             | any         | `TextSingle`               | text box, 15 ch       |
 * | anything else    | `2`         | `Literal`                  | label only, no control|
 * | anything else    | `1`         | `YesNoNABlank`             | drop-down, 8 ch       |
 * | anything else    | other       | `TextSingle`               | text box, 15 ch       |
 *
 * The widths are legacy's own, in characters, from the reporting branch of the shared control factory
 * (`FieldProcessingBaseForm.vb`: date :3301, multi grid :3147, single lookup :2812, text :2548, combo
 * :3435) — `bReporting` is true here because `Preview` sets `FieldFunctionType.StandardReports`
 * (`Preview.vb`:141), and that is what makes a text box 15 characters rather than 30.
 *
 * **Divergence from 3.11 as written, deliberate and reported:** 3.11 says to "build the `BaseField` set".
 * There is no `BaseField` model in either repo — the only thing by that name is the `BaseFieldTypes`
 * enum used by the rules engine and the extended-screen renderer, which is a *dynamic* field renderer
 * bound to a real extended-screen definition. This preview has no extended screen behind it, so
 * reusing that machinery would mean inventing a synthetic screen definition to feed it. Instead the
 * mapping above is applied directly. Same rendered result, no fabricated definition.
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
export class QuestionPreviewComponent implements OnInit {
  /** Set through `Utilities.getModalOptions` `initialState`, so it is assigned, not injected. */
  questions: QuestionPreviewRow[] = [];

  readonly modalRef = inject(BsModalRef);
  readonly testIds = UserReportDefinitionTestIds;

  /**
   * The ComboYN drop-down's items, and only these three: legacy adds `NA` for every non-dictionary-
   * maintenance function but withholds `<blank>` when `bReporting` is true
   * (`FieldProcessingBaseForm.vb`:3460-3467), and the Preview is a reporting surface (`Preview.vb`:141).
   * `cm-staticdropdown` is event-based, not a CVA, and takes `{ key, text }[]`.
   */
  readonly yesNoNaOptions = ['Yes', 'No', 'NA'].map((option) => ({ key: option, text: option }));

  /**
   * The prompts grouped into rendered lines. Plain fields rather than `computed()` because `questions`
   * arrives by assignment from `initialState` (ngx-bootstrap sets it after construction), so there is no
   * signal to track — it is read once, here, which is also the only point at which it can change.
   */
  lines: PreviewLine[] = [];

  /**
   * Width of the label gutter, in characters. Legacy pads the label of the field that STARTS each line to
   * `mnLongest` and leaves later labels on the same line at their natural width (`CreateLabel`
   * :4213-4254), which is what aligns every control into one column. Literal rows are excluded from the
   * measurement AND from the padding (:4234, `LongestLabel`:4737-4741) — that is why the
   * `**This Report Cannot be scheduled**` row in legacy starts hard against the left margin.
   */
  labelWidthCh = 0;

  ngOnInit(): void {
    this.lines = QuestionPreviewComponent.toLines(this.questions);
    this.labelWidthCh = this.measureLabelGutter(this.lines);
  }

  /**
   * Break the flat prompt list into lines. `NewLine` ends a line, and the LAST field always ends one
   * whatever it stores — `LongestLabel` force-sets `Flds(n - 1).NewLine = True` before the layout runs
   * (`FieldProcessingBaseForm.vb`:4727), so the trailing flush here is legacy behaviour, not a guard.
   */
  private static toLines(questions: QuestionPreviewRow[]): PreviewLine[] {
    const lines: PreviewLine[] = [];
    let current: QuestionPreviewRow[] = [];
    (questions ?? []).forEach((question) => {
      current.push(question);
      if (question.newLine) {
        lines.push({ fields: current });
        current = [];
      }
    });
    if (current.length > 0) {
      lines.push({ fields: current });
    }
    return lines;
  }

  private measureLabelGutter(lines: PreviewLine[]): number {
    return lines.reduce((longest, line) => {
      const leader = line.fields[0];
      if (!leader || this.fieldKind(leader) === 'literal') {
        return longest;
      }
      return Math.max(longest, (leader.prompt ?? '').length);
    }, 0);
  }

  /** The `btnPreview_Click` mapping (`UserReportDefn.vb`:1392-1428), in its original order. */
  fieldKind(question: QuestionPreviewRow): PreviewFieldKind {
    const dataType = (question.dataType ?? '').toUpperCase();
    const promptType = Number(question.promptTypeOid ?? 0);

    if (dataType === 'DATE') {
      return 'date';
    }
    // `MDICT\` before `DICT\`, because the first CONTAINS the second.
    if (dataType.includes('MDICT\\')) {
      return 'multiLookup';
    }
    if (dataType.includes('DICT\\')) {
      return 'singleLookup';
    }
    if (dataType === 'ENC' || dataType === 'PAT') {
      return promptType === 3 ? 'multiRecord' : 'singleRecord';
    }
    if (dataType === 'UP') {
      return 'text';
    }
    if (promptType === 2) {
      return 'literal';
    }
    if (promptType === 1) {
      return 'comboYesNoNA';
    }
    return 'text';
  }

  /** `true` for the kinds legacy renders as an `MGrid` — a scrollable box of chosen values. */
  isListBox(question: QuestionPreviewRow): boolean {
    const kind = this.fieldKind(question);
    return kind === 'multiLookup' || kind === 'multiRecord';
  }

  /** `true` for the kinds legacy renders as one single-line box. */
  isSingleLine(question: QuestionPreviewRow): boolean {
    const kind = this.fieldKind(question);
    return kind === 'text' || kind === 'singleLookup' || kind === 'singleRecord';
  }

  /**
   * The control's width in characters, as legacy sizes it (`nWidth = <n> * nCharWidth`). Returned as a
   * count so the template can express it in `ch`, which is the web's equivalent of legacy measuring a
   * character in the control's own font rather than assuming a pixel size.
   */
  widthCh(question: QuestionPreviewRow): number {
    switch (this.fieldKind(question)) {
      case 'comboYesNoNA':
        return 8;
      case 'date':
        return 10;
      case 'text':
        return 15;
      case 'multiLookup':
      case 'multiRecord':
      case 'singleLookup':
      case 'singleRecord':
        return 30;
      default:
        return 0;
    }
  }

  close(): void {
    this.modalRef.hide();
  }
}
