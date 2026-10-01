import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  ReportingService,
  SqlccCollection,
  SqlccCollSummary,
  SqlccLookupTerm,
} from 'src/cm-services/reporting/reporting.service';
import {
  buildCollectionPayload,
  collectionRebuildMessage,
  COLLECTION_NAME_MAX_LENGTH,
  collectionSaveFailedMessage,
  duplicateColumnMessage,
  isLinkColumn,
  normalizeCollectionName,
  validateCollection,
} from '../../../../services/collection-rules';

/** `data-testid` constants for the Column Collection modal. */
export const CollectionModalTestIds = {
  dialog: 'rde-collection-dialog',
  close: 'rde-collection-close',
  name: 'rde-collection-name',
  parent: 'rde-collection-parent',
  child: 'rde-collection-child',
  fieldSearch: 'rde-collection-field-search',
  field: 'rde-collection-field',
  description: 'rde-collection-description',
  chosen: 'rde-collection-chosen',
  error: 'rde-collection-error',
  cancel: 'rde-collection-cancel',
  save: 'rde-collection-save',
} as const;

/** A data column the user has chosen, with any indirect fields that belong to it. */
interface ChosenColumn {
  column: SqlccLookupTerm;
  fields: SqlccLookupTerm[];
}

/**
 * Column Collection editor (17.10) — legacy `SQLReporting/ColumnCollections.vb`, function code `SQLCC`.
 *
 * Reached from the Formula Library's `+ Collection` (new) and a collection row's pencil (edit). Legacy's
 * cascade is strictly ordered and each step PRIMES a session dictionary before it can be read, so the steps
 * cannot be reordered:
 *   open          -> SQLCCParentTablesLoad(sources)   -> Parent table options
 *   parent chosen -> SQLCCChildTablesCollsLoad(parent) -> Child table options
 *   child chosen  -> SQLCCColumn1Load(childOid)        -> Collection field options
 *
 * Divergences from legacy, deliberate:
 *  - **No Description field.** The design shows one, but `SQLCC_Collection` has no such property — anything
 *    typed would be silently discarded on save. Legacy has no Description either; its library shows the
 *    literal "Column Collection" where a formula's description would be (`FormulaLibrary.vb:1234`).
 *  - **Parent table is a real chooser.** Legacy pre-fills it read-only from the data sources the library was
 *    opened on; the design makes it a dropdown over those same sources, which is strictly more capable.
 *  - **Collection fields is a searchable list**, not legacy's two add-row grids.
 */
@Component({
  selector: 'cm-app-rde-collection-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './collection-modal.component.html',
  styleUrl: './collection-modal.component.scss',
})
export class CollectionModalComponent implements OnInit {
  private readonly bsModalRef = inject(BsModalRef);
  private readonly modalService = inject(BsModalService);
  private readonly reportingService = inject(ReportingService);
  private readonly destroyRef = inject(DestroyRef);

  /** The collection being edited, already locked by the host; null for a new one. */
  collection: SqlccCollection | null = null;
  /** Its list summary, for the fixed Parent/Child text in edit mode. */
  summary: SqlccCollSummary | null = null;
  /** `SCHEMA.TABLE` of every source on the report — what the Parent lookup is primed from. */
  schemaTables: string[] = [];
  /** `""` for CSQL, `"KB"` for a KB report; decides the link marker and the child-prime argument. */
  reportSqlType = '';
  readonly saved = new EventEmitter<number>();

  readonly testIds = CollectionModalTestIds;
  readonly nameMaxLength = COLLECTION_NAME_MAX_LENGTH;

  readonly name = signal('');
  readonly parent = signal<SqlccLookupTerm | null>(null);
  readonly child = signal<SqlccLookupTerm | null>(null);
  readonly chosen = signal<ChosenColumn[]>([]);

  readonly parentOptions = signal<SqlccLookupTerm[]>([]);
  readonly childOptions = signal<SqlccLookupTerm[]>([]);
  readonly fieldOptions = signal<SqlccLookupTerm[]>([]);

  readonly search = signal('');
  readonly loadingParents = signal(false);
  readonly loadingChildren = signal(false);
  readonly loadingFields = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  /** Set when the server reports lock contention — legacy drops to read-only rather than refusing. */
  readonly lockedReadOnly = signal(false);

  /** Editing an existing collection: legacy fixes Name, Parent and Child — "must delete and start over". */
  readonly isEdit = computed(() => (this.collection?.OID ?? 0) > 0);
  readonly title = computed(() => (this.isEdit() ? 'Edit Collection' : 'New Collection'));
  readonly readOnly = computed(() => this.lockedReadOnly());

  readonly parentDropdown = computed<ISymplDropdownOption[]>(() => CollectionModalComponent.toOptions(this.parentOptions()));
  readonly childDropdown = computed<ISymplDropdownOption[]>(() => CollectionModalComponent.toOptions(this.childOptions()));

  /** `sympl-dropdown` matches on the option KEY, so the bound value must be the OID as a string. */
  readonly parentValue = computed(() => (this.parent()?.oid ? String(this.parent()?.oid) : ''));
  readonly childValue = computed(() => (this.child()?.oid ? String(this.child()?.oid) : ''));

  /**
   * Legacy has no Description for a collection and neither does the record; its library shows this literal
   * where a formula's description would be (`FormulaLibrary.vb:1234`).
   */
  readonly description = computed(() => 'Column collection');

  /** Typing in the search turns the single list from "what is selected" into "what can be added". */
  readonly searching = computed(() => this.search().trim().length > 0);

  /** Child is gated on a parent, fields on a child — legacy enables each only once the previous validates. */
  readonly childDisabled = computed(() => this.readOnly() || this.isEdit() || !this.parent() || this.loadingChildren());
  readonly fieldsDisabled = computed(() => this.readOnly() || !this.child() || this.loadingFields());

  /** The chosen set is shown separately, so the picker lists only what is still available. */
  readonly availableFields = computed(() => {
    const taken = new Set(this.chosen().map((entry) => entry.column.oid));
    const term = this.search().trim().toLowerCase();
    return this.fieldOptions()
      .filter((option) => !taken.has(option.oid))
      .filter((option) => !term || option.name.toLowerCase().includes(term));
  });

  readonly canSave = computed(() => !this.saving() && !this.readOnly());

  ngOnInit(): void {
    if (this.isEdit()) {
      this.seedFromExisting();
      return;
    }
    this.loadParents();
  }

  // -------------------------------------------------------------------------------------------------
  // Load / cascade
  // -------------------------------------------------------------------------------------------------

  /**
   * Edit mode needs no cascade: Name, Parent and Child are all fixed, so only the already-loaded columns
   * are shown. Legacy takes the same shortcut — it reads Parent/Child straight off the summary's
   * `^`-delimited source data and disables all three lookups (`ColumnCollections.vb:761-776`).
   */
  private seedFromExisting(): void {
    const existing = this.collection;
    this.name.set(existing?.Name ?? this.summary?.CollectionName ?? '');
    this.parent.set({
      oid: existing?.ParentTable?.OID ?? 0,
      name: ReportingService.splitSourceData(this.summary?.ParentSourceData, true) || (existing?.ParentSourceData ?? ''),
    });
    this.child.set({
      oid: existing?.ChildTable?.OID ?? 0,
      name: ReportingService.splitSourceData(this.summary?.ChildSourceData, true) || (existing?.ChildSourceData ?? ''),
    });
    this.chosen.set(
      (existing?.Columns ?? []).map((column) => ({
        column: { oid: column.Column?.OID ?? 0, name: column.Column?.Name ?? '' },
        fields: (column.Fields ?? []).map((field) => ({ oid: field.Field?.OID ?? 0, name: field.Field?.Name ?? '' })),
      }))
    );
    // A non-empty LockMessage means "show it and go read-only", NOT "refuse" — legacy ignores the Boolean
    // from HandleLockInfo and lets the dialog open (`ColumnCollections.vb:752-754`).
    if (existing?.LockMessage) {
      this.lockedReadOnly.set(true);
      this.showMessage(`${existing.LockMessage}\nFunction will be converted to Inquiry mode.`);
    }
    // The child's column list still has to be primed, so the existing rows can be added to.
    if ((existing?.ChildTable?.OID ?? 0) > 0) {
      this.loadFields(existing?.ChildTable?.OID ?? 0);
    }
  }

  private loadParents(): void {
    this.loadingParents.set(true);
    this.reportingService
      .loadCollectionParentTables(this.schemaTables)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (terms) => {
          this.loadingParents.set(false);
          this.parentOptions.set(terms);
        },
        error: () => {
          this.loadingParents.set(false);
          this.parentOptions.set([]);
          this.errorMessage.set('The parent table list could not be loaded.');
        },
      });
  }

  onParent(event: Event): void {
    const term = this.termFrom(event, this.parentOptions());
    if (!term || term.oid === this.parent()?.oid) {
      return;
    }
    this.parent.set(term);
    // Changing the parent invalidates everything downstream — legacy re-initialises the rest of the form.
    this.child.set(null);
    this.childOptions.set([]);
    this.fieldOptions.set([]);
    this.chosen.set([]);
    this.errorMessage.set('');

    // KB reports prime the child list by the parent's OID, CSQL by its text (`ColumnCollections.vb:504-509`).
    const argument = this.reportSqlType === 'KB' ? String(term.oid) : term.name;
    this.loadingChildren.set(true);
    this.reportingService
      .loadCollectionChildTables(argument)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (terms) => {
          this.loadingChildren.set(false);
          this.childOptions.set(terms);
        },
        error: () => {
          this.loadingChildren.set(false);
          this.childOptions.set([]);
          this.errorMessage.set('The child table list could not be loaded.');
        },
      });
  }

  onChild(event: Event): void {
    const term = this.termFrom(event, this.childOptions());
    if (!term || term.oid === this.child()?.oid) {
      return;
    }
    this.child.set(term);
    this.chosen.set([]);
    this.errorMessage.set('');
    this.loadFields(term.oid);
  }

  private loadFields(childOid: number): void {
    this.loadingFields.set(true);
    this.reportingService
      .loadCollectionColumns(childOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (terms) => {
          this.loadingFields.set(false);
          this.fieldOptions.set(terms);
        },
        error: () => {
          this.loadingFields.set(false);
          this.fieldOptions.set([]);
          this.errorMessage.set('The collection field list could not be loaded.');
        },
      });
  }

  // -------------------------------------------------------------------------------------------------
  // Field selection
  // -------------------------------------------------------------------------------------------------

  /**
   * Add a data column. A LINK column (name ends `...`, or `_LNK` in KB mode) carries indirect fields, and
   * legacy seeds it with the column's own "initial" field when the indirect grid is still empty
   * (`ColumnCollections.vb:830-842`) — so that default is fetched and attached here.
   */
  addField(term: SqlccLookupTerm): void {
    if (this.fieldsDisabled()) {
      return;
    }
    if (this.chosen().some((entry) => entry.column.oid === term.oid)) {
      // Legacy's per-grid duplicate guard (`Utilities.DuplicateColumnValueCheck`).
      this.errorMessage.set(duplicateColumnMessage(term.name));
      return;
    }
    this.errorMessage.set('');
    this.chosen.update((entries) => [...entries, { column: term, fields: [] }]);
    // Clearing the search returns the box to the selected list, so the addition is immediately visible —
    // otherwise the row just vanishes from the match list with no confirmation.
    this.search.set('');

    if (!isLinkColumn(term.name, this.reportSqlType)) {
      return;
    }
    this.reportingService
      .loadCollectionColumnFields(term.oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ initial }) => {
          const field = initial?.Field;
          if (!field?.Name) {
            return;
          }
          this.chosen.update((entries) =>
            entries.map((entry) =>
              entry.column.oid === term.oid
                ? { ...entry, fields: [{ oid: field.OID ?? 0, name: field.Name ?? '' }] }
                : entry
            )
          );
        },
        // A missing default field is not an error — the column simply has none.
        error: () => undefined,
      });
  }

  removeField(term: SqlccLookupTerm): void {
    if (this.readOnly()) {
      return;
    }
    this.chosen.update((entries) => entries.filter((entry) => entry.column.oid !== term.oid));
    this.errorMessage.set('');
  }

  /** The indirect fields of a link column, rendered inline under its name. */
  fieldDetail(entry: ChosenColumn): string {
    return entry.fields.map((field) => field.name).join(', ');
  }

  // -------------------------------------------------------------------------------------------------
  // Name
  // -------------------------------------------------------------------------------------------------

  /**
   * Legacy's transform runs as you type: illegal characters and whitespace become `_` and the whole value is
   * upper-cased (`ColumnCollections.vb:574-592`). The 26-char cap is legacy's too — 26 + `_COL` fits 30.
   */
  onName(event: Event): void {
    const raw = CollectionModalComponent.valueOf(event);
    this.name.set(normalizeCollectionName(raw).slice(0, COLLECTION_NAME_MAX_LENGTH));
    this.errorMessage.set('');
  }

  onSearch(event: Event): void {
    this.search.set(CollectionModalComponent.valueOf(event));
  }

  // -------------------------------------------------------------------------------------------------
  // Save
  // -------------------------------------------------------------------------------------------------

  save(): void {
    if (!this.canSave()) {
      return;
    }
    const error = validateCollection({ name: this.name(), parent: this.parent(), child: this.child() });
    if (error) {
      this.errorMessage.set(error);
      return;
    }
    // New collections rebuild the underlying SQL table, which legacy warns about BEFORE the call
    // (`ColumnCollections.vb:695-697`) because the wait is long enough to look like a hang.
    if (!this.isEdit()) {
      this.showMessage(collectionRebuildMessage(this.name()), () => this.persist());
      return;
    }
    this.persist();
  }

  private persist(): void {
    this.saving.set(true);
    const payload = buildCollectionPayload({
      oid: this.collection?.OID ?? 0,
      name: this.name(),
      parent: this.parent(),
      child: this.child(),
      columns: this.chosen(),
      lockId: this.collection?.LockID ?? 0,
      reportSqlType: this.reportSqlType,
    });
    this.reportingService
      .saveColumnCollection(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.saving.set(false);
          // `Error` non-empty means NOT saved: stay open and keep the lock, as legacy does.
          if (result?.Error) {
            this.showMessage(collectionSaveFailedMessage(this.name(), result.Error));
            return;
          }
          this.saved.emit(result?.OID ?? 0);
          this.bsModalRef.hide();
        },
        error: (serverError: unknown) => {
          this.saving.set(false);
          this.showMessage(collectionSaveFailedMessage(this.name(), CollectionModalComponent.serverText(serverError)));
        },
      });
  }

  close(): void {
    this.bsModalRef.hide();
  }

  // -------------------------------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------------------------------

  private termFrom(event: Event, options: SqlccLookupTerm[]): SqlccLookupTerm | null {
    const value = CollectionModalComponent.valueOf(event);
    if (!value) {
      return null;
    }
    // `sympl-dropdown` round-trips the option value, which is the OID as a string.
    const oid = Number(value);
    return options.find((option) => option.oid === oid) ?? null;
  }

  /** Alloy's option shape is `{ key, text }`, not `{ value, label }`. */
  private static toOptions(terms: SqlccLookupTerm[]): ISymplDropdownOption[] {
    return terms.map((term) => ({ key: String(term.oid), text: term.name }));
  }

  private static valueOf(event: Event): string {
    const detail = (event as CustomEvent<unknown>)?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    return String((event.target as HTMLInputElement)?.value ?? '');
  }

  private static serverText(error: unknown): string {
    const response = error as { error?: unknown; message?: string };
    if (typeof response?.error === 'string' && response.error) {
      return response.error;
    }
    return response?.message ?? 'The collection could not be saved.';
  }

  private showMessage(message: string, onClose?: () => void): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    // `onHidden`, not a response output: `MessageComponent` exposes no response emitter, and this dialog only
    // ever needs "the user has acknowledged" — same wiring the Formula Builder uses.
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => onClose?.());
  }
}
