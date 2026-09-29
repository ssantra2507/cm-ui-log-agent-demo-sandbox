import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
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
} as const;

/**
 * Data sources right-rail panel (§6 Phase 3). Presentational: the host owns the list, the legacy rules
 * (`services/data-source-rules.ts`) and the rail claim (common-layout-pattern §3b, CF-033).
 *
 * Buttons: Add data source · per-source Inner/Outer join · per-source Remove · View links (count) · Close.
 * The join is a `sympl-toggle` (D-34: two-state, Inner ⇄ Outer) — legacy shows it as an icon and toggles it on
 * double-click (`ReporTrack.vb:5345-5381`, `:5476-5480`). View links is enabled only with more than one source
 * (`:5487`).
 */
@Component({
  selector: 'cm-app-rde-data-sources-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './data-sources-panel.component.html',
  styleUrl: './data-sources-panel.component.scss',
})
export class DataSourcesPanelComponent {
  readonly sources = input<ReporTrackDataSource[]>([]);
  readonly linkCount = input<number>(0);
  readonly readOnly = input<boolean>(false);

  readonly addRequested = output<void>();
  readonly removeRequested = output<number>();
  readonly joinToggled = output<number>();
  readonly viewLinksRequested = output<void>();
  readonly closed = output<void>();

  readonly testIds = DataSourcesPanelTestIds;

  readonly canViewLinks = computed(() => (this.sources()?.length ?? 0) > 1);
  readonly viewLinksLabel = computed(() => `View links (${this.linkCount() ?? 0})`);

  isInner(ds: ReporTrackDataSource): boolean {
    return isInnerJoin(ds);
  }

  onJoinChanged(index: number, event: Event): void {
    const wantInner = !!(event as CustomEvent<boolean>).detail;
    if (wantInner !== this.isInner(this.sources()[index])) {
      this.joinToggled.emit(index);
    }
  }
}
