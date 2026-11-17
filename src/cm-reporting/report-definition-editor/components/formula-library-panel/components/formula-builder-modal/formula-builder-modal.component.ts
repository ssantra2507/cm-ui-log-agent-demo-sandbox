import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackSQLDataType } from 'projects/cm-midas-api/model/reporTrackSQLDataType';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { isTraversable } from '../../../../services/field-tree';
import {
  buildAggregates,
  buildCombinedCode,
  buildFormulaCode,
  buildFormulaPayload,
  buildFormulaSources,
  COLLECTION_IN_COMBINED_MESSAGE,
  COMBINED_TOO_LONG_MESSAGE,
  exceedsLength,
  fieldToken,
  FORMULA_LOAD_FAILED_MESSAGE,
  FORMULA_NAME_EMPTY_MESSAGE,
  FORMULA_NAME_NOT_UNIQUE_MESSAGE,
  FORMULA_OPERATORS,
  FORMULA_TOO_LONG_MESSAGE,
  formulaFunctions,
  FormulaToken,
  functionToken,
  isCollectionField,
  numberEntryError,
  numberToken,
  operatorToken,
  parseCombined,
  parseFormula,
  resultTypeOptions,
  textToken,
  validateCombined,
  validateFormula,
} from '../../../../services/formula-rules';
import { FieldPickerComponent, FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** Description cap — legacy `wpDescription.MaxLength` (`FormulaBuilder.vb:757`). */
const DESCRIPTION_MAX_LENGTH = 32500;

/**
 * Same rule and message as `CMValidators.noInvalidCacheCharacters` + `noInvalidCacheCharactersErrMsg`
 * (`validators.ts:861-900`, e.g. the Encounter Diagnoses Complaints field) — checked in this fixed order,
 * listing every one actually present: "Cannot contain x" / "x or y" / "x, y, or z".
 */
const invalidCacheCharactersError = (value: string): string => {
  const chars = ['^', '~', '\\'].filter((c) => value.includes(c));
  if (!chars.length) {
    return '';
  }
  const message =
    chars.length === 1
      ? chars[0]
      : chars.length === 2
        ? `${chars[0]} or ${chars[1]}`
        : `${chars[0]}, ${chars[1]}, or ${chars[2]}`;
  return `Cannot contain ${message}`;
};

/** `data-testid` constants. */
export const FormulaBuilderModalTestIds = {
  dialog: 'rde-formula-builder-dialog',
  close: 'rde-formula-builder-close',
  name: 'rde-formula-builder-name',
  resultType: 'rde-formula-builder-result-type',
  description: 'rde-formula-builder-description',
  fields: 'rde-formula-builder-fields',
  function: 'rde-formula-builder-function',
  operator: 'rde-formula-builder-operator',
  numberButton: 'rde-formula-builder-number',
  numberInput: 'rde-formula-builder-number-input',
  numberCommit: 'rde-formula-builder-number-commit',
  text: 'rde-formula-builder-text',
  textInput: 'rde-formula-builder-text-input',
  textCommit: 'rde-formula-builder-text-commit',
  clear: 'rde-formula-builder-clear',
  expression: 'rde-formula-builder-expression',
  chip: 'rde-formula-builder-chip',
  chipRemove: 'rde-formula-builder-chip-remove',
  cancel: 'rde-formula-builder-cancel',
  save: 'rde-formula-builder-save',
} as const;

/**
 * Formula builder — legacy `SQLReporting/FormulaBuilder.vb` ("Formula Builder"), opened from the Formula library.
 * Legacy paths are relative to `grc-cm-application-midasplus`.
 *
 * Contract (legacy):
 *  - Name (read-only when editing, `:1307`), Result data type (Date / Integer / Numeric / String, plus Combined Field
 *    when not grouped, `:767`, `:1279`), Description.
 *  - Formula mode: fields from the report's own sources, the Functions list (`:1255-1280`), the operator buttons
 *    `+ - * / ( ) ,` and `#` (a numeric literal, digits and one `.`), Clear. 500 characters at most.
 *  - Combined Field mode: fields and quoted free text concatenated with `+` (10 items at most, no `_COL` fields).
 *  - Edit opens with the STORED expression (D-31) — the two stored strings are paired back into chips; a pair that
 *    does not line up refuses the edit with legacy's "Unable to Load Formula for Editing.".
 *  - Save (`FormDataSave`, `:1861-1908`): name → validation → `IsNameUnique` → `ReporTrackFormulaSet`, which also
 *    releases the edit lock taken by `ReporTrackFormulaGetForEdit`. Every other exit releases it here (`ngOnDestroy`).
 *
 * Divergences: the chips can be removed one by one and dragged to reorder (legacy only appends at the caret and
 * clears); an unchanged expression echoes the stored `SQLFormulaCode` / `Aggregates` / `DataSources` verbatim; the
 * Formula ⇄ Combined Field switch is locked when editing (legacy's switch would save a NEW combined-field record
 * while holding the original's lock).
 */
@Component({
  selector: 'cm-app-rde-formula-builder-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FieldPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './formula-builder-modal.component.html',
  styleUrl: './formula-builder-modal.component.scss',
})
export class FormulaBuilderModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private toastService = inject(ToastNotificationService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = FormulaBuilderModalTestIds;
  readonly operators = FORMULA_OPERATORS;

  // ---- initialState
  /** The formula opened for editing (with its lock), or `null` for a new one. */
  formula: ReporTrackFormula | null = null;
  /** Group formula mode — every band except Details (`ReporTrack.vb:8780-8786`). */
  grouped = false;
  /** `ReporTrack.ReportSQLType` — `GetRptType(Report.Name)`, `''` for a CSQL report. */
  reportSqlType = '';
  trees: ReporTrackDataSource[] = [];
  reportHasSources = true;

  /** Emits the saved formula's OID. */
  readonly saved = new EventEmitter<number>();

  readonly treesSignal = signal<ReporTrackDataSource[]>([]);
  readonly name = signal('');
  readonly nameError = computed(() => invalidCacheCharactersError(this.name()));
  readonly resultType = signal<ReporTrackSQLDataType>(ReporTrackSQLDataType.Numeric);
  readonly description = signal('');
  readonly descriptionError = computed(() => invalidCacheCharactersError(this.description()));
  readonly tokens = signal<FormulaToken[]>([]);
  readonly items = signal<FormulaToken[]>([]);
  readonly pendingNumber = signal<string | null>(null);
  readonly pendingText = signal<string | null>(null);
  readonly saving = signal(false);
  readonly dirty = signal(false);
  /** Save-time-only field messages — unlike `nameError`/`descriptionError` (live, from the Cache-char
   *  check), these only exist because Save was clicked: an empty Name, or the built expression itself
   *  (`validateFormula`/`validateCombined`). Shown under their field, same spot as the live errors;
   *  cleared on the next edit so they do not linger once the user starts fixing the problem. */
  readonly nameRequiredError = signal('');
  readonly expressionError = signal('');
  readonly dragIndex = signal<number | null>(null);
  readonly dropIndex = signal<number | null>(null);

  readonly isCombined = computed(() => this.resultType() === ReporTrackSQLDataType.CombinedField);
  readonly functions = computed(() => formulaFunctions(this.grouped));
  readonly typeOptions = signal<ISymplDropdownOption[]>([]);
  readonly expressionText = computed(() =>
    this.isCombined() ? buildCombinedCode(this.items()).display : buildFormulaCode(this.tokens()).display
  );
  readonly chips = computed(() => (this.isCombined() ? this.items() : this.tokens()));

  /** The formula as loaded — the echo base for unsurfaced members. */
  private loaded: ReporTrackFormula | null = null;
  /** Set once the server has released the edit lock (every `ReporTrackFormulaSet` does). */
  private lockSettled = false;

  constructor(public bsModalRef: BsModalRef) {}

  /** Editing a saved formula (Name is then read-only, `:1307`). */
  isEdit(): boolean {
    return (this.loaded?.OID ?? 0) > 0;
  }

  title(): string {
    return this.isEdit() ? 'Edit Formula' : 'New Formula';
  }

  ngOnInit(): void {
    this.treesSignal.set(this.trees ?? []);
    this.loaded = this.formula ?? null;
    const formula = this.loaded;
    const combinedStored = formula?.ResultDataType === ReporTrackSQLDataType.CombinedField;
    const options = resultTypeOptions(this.grouped).filter((o) =>
      !this.isEdit() ? true : combinedStored ? o.key === ReporTrackSQLDataType.CombinedField : o.key !== ReporTrackSQLDataType.CombinedField
    );
    this.typeOptions.set(options.map((o) => ({ key: o.key, text: o.text })));
    if (!formula) {
      return;
    }
    this.name.set(formula.DisplayName ?? '');
    this.description.set(formula.Description ?? '');
    this.resultType.set(formula.ResultDataType ?? ReporTrackSQLDataType.Numeric);
    const parsed = combinedStored
      ? parseCombined(formula.DisplayableFormulaCode ?? '', formula.SQLFormulaCode ?? '')
      : parseFormula(formula.DisplayableFormulaCode ?? '', formula.SQLFormulaCode ?? '', this.reportSqlType);
    if (!parsed) {
      // Legacy shows the message and closes the builder (`:1380-1384`); the lock is released on destroy.
      this.showMessage(FORMULA_LOAD_FAILED_MESSAGE, () => this.bsModalRef.hide());
      return;
    }
    if (combinedStored) {
      this.items.set(parsed);
    } else {
      this.tokens.set(parsed);
    }
  }

  ngOnDestroy(): void {
    this.releaseLock();
    this.saved.complete();
  }

  /** Release an edit lock the save did not release (Cancel, Close, a refused load, a destroyed host). */
  private releaseLock(): void {
    const lockId = this.loaded?.LockID ?? 0;
    if (this.lockSettled || lockId <= 0) {
      return;
    }
    this.lockSettled = true;
    this.reportingService.releaseReporTrackLock(lockId).pipe(take(1)).subscribe({ error: () => undefined });
  }

  // ---- header fields

  onName(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.name.set(typeof detail === 'string' ? detail : '');
    this.touch();
  }

  onResultType(event: Event): void {
    const next = String((event as CustomEvent<string | number>).detail ?? '') as ReporTrackSQLDataType;
    if (next && next !== this.resultType()) {
      this.resultType.set(next);
      this.touch();
    }
  }

  onDescription(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    // Clamped here rather than via the control's `maxchar`: that prop is what renders the character
    // counter, and the counter is not wanted. The cap itself is legacy's (`wpDescription.MaxLength`,
    // `FormulaBuilder.vb:757`) and has to survive the counter's removal.
    const text = typeof detail === 'string' ? detail : '';
    this.description.set(text.length > DESCRIPTION_MAX_LENGTH ? text.slice(0, DESCRIPTION_MAX_LENGTH) : text);
    this.touch();
  }

  private touch(): void {
    this.dirty.set(true);
    this.nameRequiredError.set('');
    this.expressionError.set('');
  }

  // ---- adding chips

  /** A field from the report's sources; a pointer field goes through the traversal dialog first. */
  onFieldPicked(selection: FieldTreeSelection): void {
    if (!isTraversable(selection.field)) {
      this.addField(selection, [selection.field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: selection.source.DisplayName ?? '', baseField: selection.field },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => this.addField(selection, [selection.field, ...chain]));
  }

  private addField(selection: FieldTreeSelection, fields: ReporTrackDataSourceField[]): void {
    const token = fieldToken(fields, selection.sourcePath, this.reportSqlType);
    if (this.isCombined() && isCollectionField(token)) {
      this.showMessage(COLLECTION_IN_COMBINED_MESSAGE);
      return;
    }
    this.append(token);
  }

  addFunction(key: string): void {
    this.append(functionToken(key, this.reportSqlType));
  }

  addOperator(op: string): void {
    this.append(operatorToken(op));
  }

  /** Append a chip, refusing it when the 500-character limit would be passed (`FormulaTextAdd`). */
  private append(token: FormulaToken): boolean {
    if (this.isCombined()) {
      const added = this.items().length ? `+${token.display}` : token.display;
      if (exceedsLength(this.expressionText(), added)) {
        this.showMessage(COMBINED_TOO_LONG_MESSAGE);
        return false;
      }
      this.items.update((list) => [...list, token]);
    } else {
      if (exceedsLength(this.expressionText(), token.display)) {
        this.showMessage(FORMULA_TOO_LONG_MESSAGE);
        return false;
      }
      this.tokens.update((list) => [...list, token]);
    }
    this.touch();
    return true;
  }

  // ---- `#` numeric literal (Enter / check / blur commit, Escape cancels)

  startNumber(): void {
    this.pendingNumber.set('');
  }

  onNumberText(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.pendingNumber.set(typeof detail === 'string' ? detail : '');
  }

  onNumberKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitNumber();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.pendingNumber.set(null);
    }
  }

  commitNumber(): void {
    const text = (this.pendingNumber() ?? '').trim();
    if (this.pendingNumber() === null) {
      return;
    }
    const error = numberEntryError(text);
    if (error) {
      this.pendingNumber.set('');
      this.showMessage(error);
      return;
    }
    this.pendingNumber.set(null);
    if (text) {
      this.append(numberToken(text));
    }
  }

  // ---- combined field free text

  startText(): void {
    this.pendingText.set('');
  }

  onFreeText(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.pendingText.set(typeof detail === 'string' ? detail : '');
  }

  onTextKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitText();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.pendingText.set(null);
    }
  }

  commitText(): void {
    const text = this.pendingText();
    if (text === null) {
      return;
    }
    this.pendingText.set(null);
    if (text !== '') {
      this.append(textToken(text));
    }
  }

  // ---- chip editing

  /** Clear — legacy `btnErase_Click` (`:1717-1737`): the expression, its sources and aggregates go together. */
  clear(): void {
    if (this.isCombined()) {
      this.items.set([]);
    } else {
      this.tokens.set([]);
    }
    this.touch();
  }

  removeChip(index: number): void {
    const drop = (list: FormulaToken[]): FormulaToken[] => list.filter((_, i) => i !== index);
    if (this.isCombined()) {
      this.items.update(drop);
    } else {
      this.tokens.update(drop);
    }
    this.touch();
  }

  onDragStart(index: number, event: DragEvent): void {
    this.dragIndex.set(index);
    event.dataTransfer?.setData('text/plain', String(index));
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  onDragOver(index: number, event: DragEvent): void {
    if (this.dragIndex() === null) {
      return;
    }
    event.preventDefault();
    this.dropIndex.set(index);
  }

  onDrop(index: number, event: DragEvent): void {
    event.preventDefault();
    const from = this.dragIndex();
    this.dragIndex.set(null);
    this.dropIndex.set(null);
    if (from === null || from === index) {
      return;
    }
    const move = (list: FormulaToken[]): FormulaToken[] => {
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(index, 0, moved);
      return next;
    };
    if (this.isCombined()) {
      this.items.update(move);
    } else {
      this.tokens.update(move);
    }
    this.touch();
  }

  onDragEnd(): void {
    this.dragIndex.set(null);
    this.dropIndex.set(null);
  }

  chipClass(token: FormulaToken): string {
    return `formula-chip chip-${token.kind}`;
  }

  // ---- save

  /** Legacy `FormDataSave` order: name → validation → uniqueness → Set. */
  save(): void {
    if (this.saving()) {
      return;
    }
    const name = this.name().trim();
    this.nameRequiredError.set(name ? '' : FORMULA_NAME_EMPTY_MESSAGE);
    this.expressionError.set(
      this.isCombined() ? validateCombined(this.items()) : validateFormula(this.tokens(), this.reportHasSources)
    );
    if (this.nameRequiredError() || this.nameError() || this.descriptionError() || this.expressionError()) {
      // One summary toast, same as the Encounter module's "Cannot Save Form" — the specifics are the
      // messages now showing under each invalid field, not the toast's job to repeat.
      this.toastService.genericToast('Cannot Save Formula', 'One or more problems found', 'error');
      return;
    }
    const oid = this.loaded?.OID ?? 0;
    this.saving.set(true);
    this.reportingService
      .formulaNameIsUnique(name, oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (unique) => {
          if (!unique) {
            this.saving.set(false);
            this.showMessage(FORMULA_NAME_NOT_UNIQUE_MESSAGE);
            return;
          }
          this.persist(name);
        },
        error: () => {
          this.saving.set(false);
          this.showErrorToast('Unable to check the formula name. Try again.');
        },
      });
  }

  /** An operational failure, not a field problem — there is no field to show it under, so it keeps its
   *  own specific message rather than the generic "One or more problems found". */
  private showErrorToast(message: string): void {
    this.toastService.genericToast('Cannot Save Formula', message, 'error');
  }

  /** The payload legacy's `ConvertFormula` sends; an unchanged expression echoes its stored halves verbatim. */
  buildPayload(name: string): ReporTrackFormula {
    const loaded = this.loaded;
    if (this.isCombined()) {
      const combined = buildCombinedCode(this.items());
      const same = !!loaded && combined.display === (loaded.DisplayableFormulaCode ?? '');
      return buildFormulaPayload(loaded, {
        DisplayName: name,
        Description: this.description(),
        DisplayableFormulaCode: combined.display,
        SQLFormulaCode: same ? loaded?.SQLFormulaCode : combined.sql,
        DataSources: same ? (loaded?.DataSources ?? []) : buildFormulaSources(this.items(), loaded?.DataSources ?? []),
        ResultDataType: ReporTrackSQLDataType.CombinedField,
        FormulaType: 'Detail',
      });
    }
    const code = buildFormulaCode(this.tokens());
    const unchanged = !!loaded && code.display === (loaded.DisplayableFormulaCode ?? '');
    return buildFormulaPayload(loaded, {
      DisplayName: name,
      Description: this.description(),
      DisplayableFormulaCode: code.display,
      SQLFormulaCode: unchanged ? loaded?.SQLFormulaCode : code.sql,
      DataSources: unchanged ? (loaded?.DataSources ?? []) : buildFormulaSources(this.tokens(), loaded?.DataSources ?? []),
      Aggregates: this.grouped
        ? unchanged
          ? loaded?.Aggregates
          : buildAggregates(this.tokens(), this.reportSqlType)
        : loaded?.Aggregates,
      ResultDataType: this.resultType(),
      FormulaType: this.grouped ? 'Group' : 'Detail',
    });
  }

  private persist(name: string): void {
    this.reportingService
      .saveFormula(this.buildPayload(name))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (oid) => {
          this.saving.set(false);
          // `FormulaSet^mmReporTrackFormula` releases the payload's lock whether or not the save succeeded.
          this.lockSettled = true;
          // Reaching here means the POST itself succeeded — the formula IS saved. `oid` is not a reliable
          // success/failure signal on its own (the server can legitimately return a falsy OID on a real
          // save); treating it as one made every successful save show "Unable to save formula" while the
          // record was already committed, left the modal open, and skipped the library refresh below.
          this.saved.emit(oid || this.loaded?.OID || 0);
          this.bsModalRef.hide();
        },
        error: () => {
          this.saving.set(false);
          this.showErrorToast('Unable to save formula');
        },
      });
  }

  close(): void {
    this.bsModalRef.hide();
  }

  private showMessage(message: string, onClose?: () => void): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save }],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => onClose?.());
  }
}
