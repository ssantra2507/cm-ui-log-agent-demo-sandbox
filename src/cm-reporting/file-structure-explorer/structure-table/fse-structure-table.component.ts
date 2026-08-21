import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { FileStructureRowVm } from 'src/cm-model/file-structure-explorer';
import { FseStructureTableTestIds } from './fse-structure-table.testids';

/**
 * The structure listing. Replaces legacy's `WebBrowser` + hand-built HTML string
 * (FileStructureExplorer.vb ResultFile(), :288-405) with a typed `p-table` (divergence D-1).
 *
 * Expand/collapse of class rows is a design addition legacy does not have (divergence D-12) and is
 * strictly client-side: the entire structure arrives in one stream, so toggling must never re-fetch.
 */
@Component({
  selector: 'cm-app-fse-structure-table',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule, TooltipModule],
  templateUrl: './fse-structure-table.component.html',
  styleUrl: './fse-structure-table.component.scss',
})
export class FseStructureTableComponent {
  readonly testIds: Readonly<Record<string, string>> = FseStructureTableTestIds;


  /** Pixels of left padding per indent level. Legacy emitted six `&#160;` per level (:334-337). */
  static readonly IndentStepPx = 24;

  readonly indentStepPx = FseStructureTableComponent.IndentStepPx;

  private rowsSignal = signal<FileStructureRowVm[]>([]);

  /** Depth-first rows, exactly as the server parsed them. */
  @Input()
  set rows(value: FileStructureRowVm[]) {
    this.rowsSignal.set(value ?? []);
    // A new listing starts fully expanded — the design draws every chevron in the same orientation
    // with all children visible, so expanded is the default state.
    this.collapsedPaths.set(new Set<string>());
  }

  get rows(): FileStructureRowVm[] {
    return this.rowsSignal();
  }

  /**
   * Returns true if a class row actually has children. Since rows are depth-first, a class has
   * children if the next row has a higher indent level. Legacy only shows the chevron when there
   * are actual children to expand.
   */
  hasChildren(row: FileStructureRowVm, index: number): boolean {
    if (!row.IsClass) {
      return false;
    }
    const rows = this.rowsSignal();
    const nextRow = rows[index + 1];
    return !!nextRow && nextRow.IndentLevel > row.IndentLevel;
  }

  /** Collapsed state to restore from the pill (D-12 survives a navigate-away). */
  @Input()
  set collapsed(value: string[]) {
    this.collapsedPaths.set(new Set(value ?? []));
  }

  /** Emits the target class name of a clicked pointer row (legacy `wbFSE_Navigating`, :157-181). */
  @Output() pointerSelected = new EventEmitter<string>();

  /** Emits the full collapsed set whenever it changes, so the parent can persist it. */
  @Output() collapsedChanged = new EventEmitter<string[]>();

  /** Class paths whose descendants are hidden. Keyed on Path, not name, so two classes with the
   * same name at different levels collapse independently. */
  private collapsedPaths = signal<ReadonlySet<string>>(new Set<string>());

  /** Collapsed paths as `path + '/'`, ready for the descendant prefix test. Rows are depth-first
   * with a '/'-separated ancestry path, so a descendant test is a prefix test — no tree needed. */
  private readonly collapsedPrefixes = computed(() => [...this.collapsedPaths()].map((path) => path + '/'));

  isCollapsed(row: FileStructureRowVm): boolean {
    return this.collapsedPaths().has(row.Path);
  }

  /**
   * Left offset for a row. Legacy (`:339-342`) shortens the last indent step of a `^I `-marked row to
   * make room for the literal `I` glyph the marker span renders, so the marked row's text stays put:
   * `absoffset.Substring(0, len - 19) & "I&#160;&#160;"`.
   */
  indentPx(row: FileStructureRowVm): number {
    const base = row.IndentLevel * FseStructureTableComponent.IndentStepPx;
    return row.HasIndentMarker ? Math.max(0, base - FseStructureTableComponent.IndentStepPx / 2) : base;
  }

  /**
   * Whether a row is a descendant of a collapsed class. Drives a CSS class rather than filtering
   * `[value]`, so the print stylesheet can restore the full listing — D-16 drops the Print button,
   * making Ctrl+P the only print path, and a filtered-out subtree would be unprintable.
   */
  isHidden(row: FileStructureRowVm): boolean {
    const prefixes = this.collapsedPrefixes();
    return prefixes.length > 0 && prefixes.some((prefix) => row.Path.startsWith(prefix));
  }

  toggleClass(row: FileStructureRowVm): void {
    if (!row.IsClass) {
      return;
    }

    this.collapsedPaths.update((current) => {
      const next = new Set(current);
      if (next.has(row.Path)) {
        next.delete(row.Path);
      } else {
        next.add(row.Path);
      }
      return next;
    });

    this.collapsedChanged.emit([...this.collapsedPaths()]);
  }

  onPointerClick(row: FileStructureRowVm): void {
    if (row.IsPointer && row.ForeignKeyTarget) {
      this.pointerSelected.emit(row.ForeignKeyTarget);
    }
  }
}
