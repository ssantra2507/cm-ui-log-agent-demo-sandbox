import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { FormlyFieldConfig, FormlyFormBuilder, FormlyModule } from '@ngx-formly/core';
import { TableModule } from 'primeng/table';

import { CriteriaFieldRegistry } from './criteria-field-registry.service';
import { CriteriaGridRow, CriteriaGridState, CriteriaRowCells } from './criteria-grid.types';

interface DisableTarget {
  readonly config: FormlyFieldConfig;
  readonly readonly: boolean;
}

/**
 * A criteria panel — one row per criterion, columns Criteria | Provider | Response.
 *
 * The response editors are Formly types resolved through `CriteriaFieldRegistry`, so a consumer adds a
 * new input type by providing a `CriteriaFieldTypeDef` (see `provideCriteriaFieldType`) rather than by
 * editing this component. The grid keeps the table markup because the row LAYOUT — a fixed height per
 * response family — is the part the design owns; `<formly-field>` is used per cell, not `<formly-form>`,
 * so each editor lands in its own `<td>`.
 *
 * Row order is the caller's order and is NEVER re-sorted or filtered: the write-back contract is
 * positional, so the row at grid index i must stay the `Fields` FormArray group at i.
 */
@Component({
  standalone: true,
  selector: 'cm-criteria-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormlyModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [FormlyFormBuilder],
  templateUrl: './criteria-grid.component.html',
  styleUrls: ['./criteria-grid.component.scss'],
})
export class CriteriaGridComponent {
  /** the parent form. Owns the `Fields` FormArray this grid builds each row into. */
  theForm = input.required<UntypedFormGroup>();
  /** the criteria definitions, in server order. */
  rows = input<ReadonlyArray<CriteriaGridRow>>([]);
  isInquiry = input(false);
  submittedInvalid = input(false);
  /** true when the user holds the secure-comment override right. */
  secureOverride = input(false);
  /** scroll viewport height for the criteria body; the header is pinned above it. */
  scrollHeight = input('35.75rem');
  testId = input('');

  /** raised on blur of a criterion, so the host can run server-side special validation. */
  responseBlur = output<number>();
  /** raised when the user asks for a criterion's instruction text. */
  instruction = output<number>();

  private readonly registry = inject(CriteriaFieldRegistry);
  private readonly builder = inject(FormlyFormBuilder);

  readonly cells = signal<Array<CriteriaRowCells>>([]);

  /** Handed to every cell BY REFERENCE and never replaced, so a cell can read live view state from its
   *  template without the grid rebuilding — which is also why no `expressionProperties` are needed. */
  private readonly state: CriteriaGridState = {
    isInquiry: this.isInquiry,
    submittedInvalid: this.submittedInvalid,
    secureOverride: this.secureOverride,
    blur: (index: number) => this.responseBlur.emit(index),
  };

  private disableTargets: Array<DisableTarget> = [];
  /** Rows with no leaf control of their own — a Literal heading. An EMPTY FormGroup reports `enabled`,
   *  so one of these left alone keeps the `Fields` array, and the whole form, reading enabled in inquiry
   *  mode even though every editor in the grid is disabled. */
  private groupTargets: Array<DisableTarget> = [];

  constructor() {
    effect(() => {
      const form = this.theForm();
      const rows = this.rows();
      untracked(() => this.rebuild(form, rows));
    });

    // Inquiry mode is a declarative invariant on every leaf rather than a call-order rule. The grid can
    // build AFTER the host has disabled the form, and Formly creates each leaf control from
    // `props.disabled`; a leaf created ENABLED under a disabled group re-enables the group, the array and
    // the whole form on the way up.
    effect(() => {
      const inquiry = this.isInquiry();
      untracked(() => this.applyDisabled(inquiry));
    });
  }

  private rebuild(form: UntypedFormGroup, rows: ReadonlyArray<CriteriaGridRow>): void {
    const array = form?.get('Fields') as UntypedFormArray;
    if (!array) {
      this.disableTargets = [];
      this.groupTargets = [];
      this.cells.set([]);
      return;
    }

    while (array.length > 0) {
      array.removeAt(0, { emitEvent: false });
    }
    // Pre-pushed so Formly's own lookup REUSES group i rather than creating a replacement: the host's
    // save path reads `Fields.at(i)` and must see the same group the editors write to.
    rows.forEach(() => array.push(new UntypedFormGroup({}), { emitEvent: false }));

    const cells = this.registry.buildRows(rows, this.state);
    const root: FormlyFieldConfig = { key: 'Fields', fieldGroup: cells.map((cell) => cell.config) };

    this.disableTargets = [];
    this.groupTargets = [];
    cells.forEach((cell) => {
      const readonly = !!cell.row?.Field?.ReadOnly;
      const before = this.disableTargets.length;
      this.collectDisableTargets(cell.config, readonly);
      if (this.disableTargets.length === before) {
        this.groupTargets.push({ config: cell.config, readonly });
      }
    });

    this.builder.buildForm(form, [root], { Fields: cells.map((cell) => cell.model) }, {});
    this.applyDisabled(this.isInquiry());
    this.cells.set(cells);
  }

  private collectDisableTargets(config: FormlyFieldConfig, readonly: boolean): void {
    if (config.key !== undefined && !config.fieldGroup) {
      this.disableTargets.push({ config, readonly });
    }
    (config.fieldGroup ?? []).forEach((child) => this.collectDisableTargets(child, readonly));
  }

  private applyDisabled(inquiry: boolean): void {
    for (const target of this.disableTargets) {
      const disabled = inquiry || target.readonly;
      if (target.config.props && target.config.props.disabled !== disabled) {
        target.config.props.disabled = disabled;
      }
    }

    for (const target of this.groupTargets) {
      const group = target.config.formControl;
      const disabled = inquiry || target.readonly;
      if (!group || group.disabled === disabled) {
        continue;
      }
      if (disabled) {
        group.disable({ emitEvent: false });
      } else {
        group.enable({ emitEvent: false });
      }
    }
  }
}
