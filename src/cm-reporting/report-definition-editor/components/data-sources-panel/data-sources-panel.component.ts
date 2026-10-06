import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { isInnerJoin } from '../../services/data-source-rules';

/** `data-testid` constants for the Data sources panel. */
export const DataSourcesPanelTestIds = {
  panel: 'rde-data-sources-panel',
  close: 'rde-data-sources-close',
  add: 'rde-data-sources-add',
  viewLinks: 'rde-data-sources-view-links',
  row: 'rde-data-sources-row',
  join: 'rde-data-sources-join',
  remove: 'rde-data-sources-remove',
  empty: 'rde-data-sources-empty',
  footerClose: 'rde-data-sources-footer-close',
} as const;

/**
 * Data sources right-rail panel (§6 Phase 3). Presentational: the host owns the list, the legacy rules
 * (`services/data-source-rules.ts`) and the rail claim (common-layout-pattern §3b, CF-033).
 *
 * Buttons: Add data source · per-source Inner/Outer join · per-source Remove · View links (count) · Close.
 * The join is a one-click `= Inner` / `+ Outer` pill — legacy icon, toggled on activate (`ReporTrack.vb:5345-5381`,
 * `:5476-5480`); at most one source is outer (`toggleJoin`). View links is enabled only with more than one source
 * (`:5487`).
 */
@Component({
  selector: 'cm-app-rde-data-sources-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './data-sources-panel.component.html',
  styleUrl: './data-sources-panel.component.scss',
})
export class DataSourcesPanelComponent {
  readonly sources = input<ReporTrackDataSource[]>([]);
  readonly linkCount = input<number>(0);
  readonly readOnly = input<boolean>(false);
  /** `SCHEMA.TABLE` keys a function link requires — Remove disabled (`ReporTrack.vb:8715-8740`, document editor). */
  readonly lockedSources = input<ReadonlySet<string>>(new Set());
  /** Empty-state text; the document editor names a document. */
  readonly emptyText = input<string>('Add at least one data source to start building your report.');

  readonly addRequested = output<void>();
  readonly removeRequested = output<number>();
  readonly joinToggled = output<number>();
  readonly viewLinksRequested = output<void>();
  readonly closed = output<void>();

  readonly testIds = DataSourcesPanelTestIds;

  readonly canViewLinks = computed(() => (this.sources()?.length ?? 0) > 1);

  isLocked(ds: ReporTrackDataSource): boolean {
    return this.lockedSources().has(`${ds?.SQLSchema ?? ''}.${ds?.SQLTableName ?? ''}`);
  }

  isInner(ds: ReporTrackDataSource): boolean {
    return isInnerJoin(ds);
  }
}
