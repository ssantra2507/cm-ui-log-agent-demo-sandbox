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
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackLinkInfo } from 'projects/cm-midas-api/model/reporTrackLinkInfo';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { schemaTableOf } from '../../services/data-source-rules';
import { sortAttributes } from '../../services/field-tree';
import { autoLinkArgument, buildManualLink, findInTrees, isUnableToLink, sameJoin } from '../../services/link-rules';

/** `data-testid` constants for the links dialog. */
export const DataSourceLinksModalTestIds = {
  dialog: 'rde-links-dialog',
  close: 'rde-links-close',
  preserve: 'rde-links-preserve-manual',
  autoLink: 'rde-links-auto-link',
  clear: 'rde-links-clear',
  newLink: 'rde-links-new',
  row: 'rde-links-row',
  edit: 'rde-links-edit',
  remove: 'rde-links-remove',
  fromSource: 'rde-links-from-source',
  fromField: 'rde-links-from-field',
  toSource: 'rde-links-to-source',
  toField: 'rde-links-to-field',
  addLink: 'rde-links-add',
  formCancel: 'rde-links-form-cancel',
  error: 'rde-links-error',
  cancel: 'rde-links-cancel',
  apply: 'rde-links-apply',
} as const;

/** One link row, resolved to display names for the From / To ends. */
export interface LinkRow {
  fromSource: string;
  fromField: string;
  toSource: string;
  toField: string;
}

/** What Apply hands back — the working copy, committed to the editor's in-memory definition. */
export interface DataSourceLinksResult {
  links: ReporTrackLinkInfo[];
  preserveManualLinking: boolean;
}

/**
 * "View links" — legacy `SQLReporting/LinkForm.vb` ("Data Source Linking") over `LinkControl`.
 *
 * Legacy contract, kept:
 *  - all seven `ReporTrack_LinkInfo` members per link (`ServerClasses.vb:5926-5934`);
 *  - **AutoLink** clears the links and asks the server (`LinkForm.vb:215-239`); a lone "*Unable to link data
 *    sources." answer shows "Unable to link data sources" and leaves the list cleared;
 *  - **Preserve Manual Linking** loads from the report (`LinkControl.vb:129-136`), writes `PreserveManualLinking`,
 *    disables AutoLink while checked and dirties the form either way (`LinkForm.vb:244-246`, `:269-282`); with it OFF
 *    the links are regenerated on open (`ReporTrack.vb:4153`, `LinkForm.vb:252-262`) and again on save/compile
 *    (`ReporTrack.vb:8632-8645`, ported in `ReporTrackDefinitionRules.cs:113`);
 *  - **Clear** empties the list (`:206-213`) — an open New / Edit form is kept;
 *  - nothing is committed until the primary action (legacy OK, disabled until something changes, `:247`).
 *
 * Divergences (recorded, §7): legacy creates a link by dragging one field onto another and has no per-link removal
 * (`LinkControlTable.vb:424` is a TODO) — here an inline From/To form adds or edits a link and each row has Edit /
 * Remove (prototype `ReportDefinitionPage.tsx:323-500`). Legacy adds duplicates unchecked (`LinkControlTable.vb:323`);
 * here a duplicate or reversed link is refused. Clear and an AutoLink that would discard links confirm first
 * (§6 Phase 4 directs the warning; legacy has none).
 */
@Component({
  selector: 'cm-app-rde-data-source-links-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './data-source-links-modal.component.html',
  styleUrl: './data-source-links-modal.component.scss',
})
export class DataSourceLinksModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = DataSourceLinksModalTestIds;

  // ---- initialState
  /** `Report.DataSources` — the persisted flat list. */
  sources: ReporTrackDataSource[] = [];
  /** The loaded trees (with `Fields` and `ChildDataSources`), for field lists. */
  trees: ReporTrackDataSource[] = [];
  initialLinks: ReporTrackLinkInfo[] = [];
  initialPreserve = false;
  readOnly = false;

  readonly applied = new EventEmitter<DataSourceLinksResult>();

  readonly links = signal<ReporTrackLinkInfo[]>([]);
  readonly preserve = signal(false);
  readonly dirty = signal(false);
  /** Links added / edited / removed by hand since open or the last Auto-link. */
  readonly manualEdited = signal(false);
  readonly busy = signal(false);
  readonly errorMessage = signal('');

  // ---- Inline New / Edit form: 'add', the index being edited, or null when closed
  readonly formMode = signal<'add' | number | null>(null);
  readonly fromSource = signal('');
  readonly fromField = signal('');
  readonly toSource = signal('');
  readonly toField = signal('');
  readonly formError = signal('');

  readonly sourceOptions = computed<ISymplDropdownOption[]>(() =>
    this.sources.map((ds) => ({ key: schemaTableOf(ds), text: ds.DisplayName ?? schemaTableOf(ds) }))
  );
  // A link joins two different sources (`LinkControlTable.vb:302`), so To never offers the From source.
  readonly toSourceOptions = computed<ISymplDropdownOption[]>(() =>
    this.sourceOptions().filter((option) => option.key !== this.fromSource())
  );
  readonly fromFieldOptions = computed(() => this.fieldOptions(this.fromSource()));
  readonly toFieldOptions = computed(() => this.fieldOptions(this.toSource()));
  readonly formComplete = computed(() => !!(this.fromSource() && this.fromField() && this.toSource() && this.toField()));
  readonly rows = computed<LinkRow[]>(() => this.links().map((link) => this.toRow(link)));
  /** Rows repeating an earlier link either way round — legacy data may hold them (`LinkControlTable.vb:323`). */
  readonly duplicateRows = computed(() => {
    const list = this.links();
    return new Set(list.map((_, i) => i).filter((i) => list.slice(0, i).some((earlier) => sameJoin(earlier, list[i]))));
  });
  readonly applyAttempted = signal(false);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.links.set([...(this.initialLinks ?? [])]);
    this.preserve.set(!!this.initialPreserve);
    if (!this.readOnly && !this.preserve() && this.sources.length > 1) {
      // Legacy regenerates the links when View Links opens with manual linking off (`ReporTrack.vb:4153`).
      this.runAutoLink(false);
    }
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  private sourceByKey(key: string): ReporTrackDataSource | null {
    const ds = this.sources.find((s) => schemaTableOf(s) === key);
    return ds ? findInTrees(this.trees, ds.SQLSchema, ds.SQLTableName) ?? ds : null;
  }

  /** Display names for both ends; falls back to `DisplayableData` (`DS.Field -> DS.Field` / `-->`), then SQL names. */
  private toRow(link: ReporTrackLinkInfo): LinkRow {
    const [fromText, toText] = (link.DisplayableData ?? '').split(/\s-+>\s/);
    const from = this.endNames(link.SQLSchemaFrom, link.SQLTableFrom, link.SQLFieldFrom, fromText);
    const to = this.endNames(link.SQLSchemaTo, link.SQLTableTo, link.SQLFieldTo, toText);
    return { fromSource: from.source, fromField: from.field, toSource: to.source, toField: to.field };
  }

  private endNames(schema = '', table = '', sqlField = '', text = ''): { source: string; field: string } {
    const ds =
      findInTrees(this.trees, schema, table) ?? this.sources.find((s) => s.SQLSchema === schema && s.SQLTableName === table);
    const field = ds?.Fields?.find((f) => f.SQLField === sqlField);
    const dot = text.indexOf('.');
    return {
      source: ds?.DisplayName ?? (dot > 0 ? text.slice(0, dot) : table),
      field: field?.DisplayName ?? (dot > 0 ? text.slice(dot + 1) : sqlField),
    };
  }

  /** Sorted like legacy's Indirect Field grid ("(… ID)" first, then alphabetical — `sortAttributes`). */
  private fieldOptions(sourceKey: string): ISymplDropdownOption[] {
    return sortAttributes(this.sourceByKey(sourceKey)?.Fields ?? []).map((field) => ({
      key: field.SQLField ?? '',
      text: field.DisplayName ?? field.SQLField ?? '',
    }));
  }

  /** `sympl-dropdown` emits the chosen key on `symplvalue`. */
  onPick(target: 'fromSource' | 'fromField' | 'toSource' | 'toField', event: Event): void {
    const value = String((event as CustomEvent<string | number>).detail ?? '');
    this.formError.set('');
    this[target].set(value);
    if (target === 'fromSource') {
      this.fromField.set('');
      if (this.toSource() === value) {
        this.toSource.set('');
        this.toField.set('');
      }
    }
    if (target === 'toSource') {
      this.toField.set('');
    }
  }

  onPreserveChanged(event: Event): void {
    this.preserve.set(!!(event as CustomEvent<boolean>).detail);
    this.dirty.set(true);
  }

  openNew(): void {
    this.openForm('add', null);
  }

  editLink(index: number): void {
    this.openForm(index, this.links()[index]);
  }

  cancelForm(): void {
    this.formMode.set(null);
    this.formError.set('');
  }

  private openForm(mode: 'add' | number, link: ReporTrackLinkInfo | null): void {
    const keyOf = (schema?: string, table?: string) =>
      this.sources.some((s) => s.SQLSchema === schema && s.SQLTableName === table) ? `${schema}.${table}` : '';
    this.fromSource.set(keyOf(link?.SQLSchemaFrom, link?.SQLTableFrom));
    this.fromField.set(this.fromSource() ? link?.SQLFieldFrom ?? '' : '');
    this.toSource.set(keyOf(link?.SQLSchemaTo, link?.SQLTableTo));
    this.toField.set(this.toSource() ? link?.SQLFieldTo ?? '' : '');
    this.formError.set('');
    this.formMode.set(mode);
  }

  /** Adds (or, in edit mode, replaces) a link. */
  saveLink(): void {
    const fromDs = this.sourceByKey(this.fromSource());
    const toDs = this.sourceByKey(this.toSource());
    const fromField = fromDs?.Fields?.find((f) => f.SQLField === this.fromField());
    const toField = toDs?.Fields?.find((f) => f.SQLField === this.toField());
    if (!fromDs || !toDs || !fromField || !toField) {
      this.formError.set('Required');
      return;
    }
    if (schemaTableOf(fromDs) === schemaTableOf(toDs)) {
      this.formError.set('A link must join two different data sources.');
      return;
    }
    const mode = this.formMode();
    const link = buildManualLink({ source: fromDs, field: fromField }, { source: toDs, field: toField });
    if (this.links().some((existing, i) => i !== mode && sameJoin(existing, link))) {
      this.formError.set('That link already exists.');
      return;
    }
    this.links.update((list) =>
      typeof mode === 'number' ? list.map((l, i) => (i === mode ? link : l)) : [...list, link]
    );
    this.dirty.set(true);
    this.manualEdited.set(true);
    this.cancelForm();
  }

  removeLink(index: number): void {
    const mode = this.formMode();
    this.links.update((list) => list.filter((_, i) => i !== index));
    this.dirty.set(true);
    this.manualEdited.set(true);
    if (mode === index) {
      this.cancelForm();
    } else if (typeof mode === 'number' && mode > index) {
      this.formMode.set(mode - 1);
    }
  }

  /** An open Edit form loses its row when the list is replaced; keep the draft as a New link. */
  private keepDraft(): void {
    if (typeof this.formMode() === 'number') {
      this.formMode.set('add');
    }
  }

  clearAll(): void {
    if (!this.links().length) {
      return;
    }
    this.confirm('All links will be removed. Do you wish to continue?', () => {
      this.links.set([]);
      this.dirty.set(true);
      this.manualEdited.set(true);
      this.keepDraft();
    });
  }

  autoLink(): void {
    if (this.preserve() || this.busy()) {
      return;
    }
    if (this.links().length) {
      this.confirm('Auto-link replaces the current links, including any manual links. Do you wish to continue?', () =>
        this.runAutoLink(true)
      );
      return;
    }
    this.runAutoLink(true);
  }

  /** `LinkForm.vb:215-239`: clear, ask the server, treat the lone marker row as "nothing links". */
  private runAutoLink(markDirty: boolean): void {
    this.busy.set(true);
    this.errorMessage.set('');
    this.reportingService
      .getAutoLinks(autoLinkArgument(this.sources))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.busy.set(false);
          const links = result?.Links ?? [];
          this.manualEdited.set(false);
          this.keepDraft();
          if (isUnableToLink(links)) {
            this.links.set([]);
            this.errorMessage.set('Unable to link data sources');
          } else {
            this.links.set(links);
          }
          if (markDirty) {
            this.dirty.set(true);
          }
        },
        error: () => {
          this.busy.set(false);
          this.errorMessage.set('Unable to link data sources');
        },
      });
  }

  private confirm(message: string, proceed: () => void): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message,
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value mutates anything.
      if (ref?.content?.value === 'Yes') {
        proceed();
      }
    });
  }

  apply(): void {
    if (this.readOnly || !this.dirty()) {
      return;
    }
    // Duplicates (in the list or the open form's error) must be resolved first; flagged rows show once Apply is tried.
    this.applyAttempted.set(true);
    if (this.duplicateRows().size || (this.formMode() !== null && this.formError())) {
      return;
    }
    // Unpreserved links are regenerated on save (ReporTrackDefinitionRules.cs:113, ReporTrack.vb:8632); legacy has no warning.
    if (this.manualEdited() && !this.preserve()) {
      this.askPreserve();
      return;
    }
    this.finishApply();
  }

  /** Yes ticks Preserve Manual Linking and applies; No applies as-is; a dismiss keeps the dialog open. */
  private askPreserve(): void {
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message:
            'Manual links are replaced by auto-linking when the report is saved unless Preserve Manual Linking is checked.\n\nCheck Preserve Manual Linking now?',
          icon: MessageIcon.warning,
          responseButtons: [
            // `save` action so No sets `value` (message.component.ts:123-125) and differs from a dismiss.
            { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.save },
            { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const value = ref?.content?.value;
      if (value === 'Yes') {
        this.preserve.set(true);
        this.finishApply();
      } else if (value === 'No') {
        this.finishApply();
      }
    });
  }

  private finishApply(): void {
    this.applied.emit({ links: this.links(), preserveManualLinking: this.preserve() });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
