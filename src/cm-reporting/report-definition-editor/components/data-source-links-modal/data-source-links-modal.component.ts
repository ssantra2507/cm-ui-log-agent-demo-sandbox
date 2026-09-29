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
import { autoLinkArgument, buildManualLink, findInTrees, isUnableToLink, sameLink } from '../../services/link-rules';

/** `data-testid` constants for the links dialog. */
export const DataSourceLinksModalTestIds = {
  dialog: 'rde-links-dialog',
  close: 'rde-links-close',
  preserve: 'rde-links-preserve-manual',
  autoLink: 'rde-links-auto-link',
  clear: 'rde-links-clear',
  row: 'rde-links-row',
  remove: 'rde-links-remove',
  fromSource: 'rde-links-from-source',
  fromField: 'rde-links-from-field',
  toSource: 'rde-links-to-source',
  toField: 'rde-links-to-field',
  addLink: 'rde-links-add',
  error: 'rde-links-error',
  cancel: 'rde-links-cancel',
  apply: 'rde-links-apply',
} as const;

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
 *  - **Preserve Manual Linking** writes `PreserveManualLinking` and disables AutoLink (`:269-282`); with it OFF the
 *    links are regenerated on open (`ReporTrack.vb:4153`) — and again server-side on every save/compile;
 *  - **Clear** empties the list (`:206-213`);
 *  - nothing is committed until the primary action (legacy OK, disabled until something changes, `:247`).
 *
 * Divergences (recorded, §7): legacy creates a link by dragging one field onto another and has no per-link removal
 * (`LinkControlTable.vb:424` is a TODO) — here a From/To form adds a link and each row has Remove. Clear and an
 * AutoLink that would discard manual links confirm first (§6 Phase 4 directs the warning; legacy has none).
 */
@Component({
  selector: 'cm-app-rde-data-source-links-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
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
  readonly busy = signal(false);
  readonly errorMessage = signal('');

  // ---- New-link form
  readonly fromSource = signal('');
  readonly fromField = signal('');
  readonly toSource = signal('');
  readonly toField = signal('');
  readonly formError = signal('');

  readonly sourceOptions = computed<ISymplDropdownOption[]>(() =>
    this.sources.map((ds) => ({ key: schemaTableOf(ds), text: ds.DisplayName ?? schemaTableOf(ds) }))
  );
  readonly fromFieldOptions = computed(() => this.fieldOptions(this.fromSource()));
  readonly toFieldOptions = computed(() => this.fieldOptions(this.toSource()));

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

  private fieldOptions(sourceKey: string): ISymplDropdownOption[] {
    return (this.sourceByKey(sourceKey)?.Fields ?? []).map((field) => ({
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
    }
    if (target === 'toSource') {
      this.toField.set('');
    }
  }

  onPreserveChanged(event: Event): void {
    this.preserve.set(!!(event as CustomEvent<boolean>).detail);
    this.dirty.set(true);
  }

  addLink(): void {
    const fromDs = this.sourceByKey(this.fromSource());
    const toDs = this.sourceByKey(this.toSource());
    const fromField = fromDs?.Fields?.find((f) => f.SQLField === this.fromField());
    const toField = toDs?.Fields?.find((f) => f.SQLField === this.toField());
    if (!fromDs || !toDs || !fromField || !toField) {
      this.formError.set('Choose a source and a field for both ends of the link.');
      return;
    }
    if (schemaTableOf(fromDs) === schemaTableOf(toDs)) {
      this.formError.set('A link must join two different data sources.');
      return;
    }
    const link = buildManualLink({ source: fromDs, field: fromField }, { source: toDs, field: toField });
    if (this.links().some((existing) => sameLink(existing, link))) {
      this.formError.set('That link already exists.');
      return;
    }
    this.links.update((list) => [...list, link]);
    this.dirty.set(true);
    this.fromField.set('');
    this.toField.set('');
  }

  removeLink(index: number): void {
    this.links.update((list) => list.filter((_, i) => i !== index));
    this.dirty.set(true);
  }

  clearAll(): void {
    if (!this.links().length) {
      return;
    }
    this.confirm('All links will be removed. Do you wish to continue?', () => {
      this.links.set([]);
      this.dirty.set(true);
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
    this.applied.emit({ links: this.links(), preserveManualLinking: this.preserve() });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
