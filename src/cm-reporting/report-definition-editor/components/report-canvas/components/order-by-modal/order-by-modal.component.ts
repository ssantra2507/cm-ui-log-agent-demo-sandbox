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
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportItem } from 'projects/cm-midas-api/model/reporTrackReportItem';
import { Utilities } from 'src/cm-core/classes/utilities';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import {
  createGroupSection,
  groupSectionContents,
  groupSections,
  itemDataType,
  removeGroupSection,
  reprecedence,
  setGroupDirection,
  updateItem,
} from '../../../../services/canvas-rules';
import { addDataSource } from '../../../../services/data-source-rules';
import { fieldKey, isTraversable, pickDisplayName } from '../../../../services/field-tree';
import { groupSectionFieldName, OrderType, ReportItemType } from '../../../../services/report-canvas-data';
import { FieldPickerComponent, FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** `data-testid` constants. */
export const OrderByModalTestIds = {
  dialog: 'rde-order-by-dialog',
  close: 'rde-order-by-close',
  row: 'rde-order-by-row',
  direction: 'rde-order-by-direction',
  yyNumber: 'rde-order-by-yy-number',
  up: 'rde-order-by-up',
  down: 'rde-order-by-down',
  remove: 'rde-order-by-remove',
  empty: 'rde-order-by-empty',
  cancel: 'rde-order-by-cancel',
  apply: 'rde-order-by-apply',
} as const;

/**
 * Order by — legacy `SQLReporting/OrderBy.vb` ("Order By"). §0a R-9: each ordered field IS a one-level group band.
 *  - Add: pick a field → a `--<name> (Footer)` section with `OrderBy` Ascending and the field's SourceData
 *    (`:488-544`); the field's data sources join the report.
 *  - Order type Ascending / Descending (`:440-454`) — `sympl-radio-group` (D-34); "Use YY-#### Ordering:" →
 *    the section's `SortAsYYNbr` (`:627-646`).
 *  - Move up / down re-precedences the bands (`:288-367`) — their contents move with them.
 *  - Remove confirms with legacy's text (`:371-374`) and removes the section and everything in it.
 * Works on a copy; Apply commits, Cancel discards (legacy OK / Cancel).
 */
@Component({
  selector: 'cm-app-rde-order-by-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FieldPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './order-by-modal.component.html',
  styleUrl: './order-by-modal.component.scss',
})
export class OrderByModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = OrderByModalTestIds;

  // ---- initialState
  report: ReporTrackReport = {};
  trees: ReporTrackDataSource[] = [];
  readOnly = false;
  tempOid: () => number = () => 0;
  /** Document editor: ordering only sorts generated records — no section copy or band warning (spec §9.13, X-24). */
  sortOnly = false;

  readonly applied = new EventEmitter<ReporTrackReport>();

  readonly working = signal<ReporTrackReport>({});
  readonly treesSignal = signal<ReporTrackDataSource[]>([]);
  readonly dirty = signal(false);
  readonly ordered = computed(() => groupSections(this.working()));
  readonly directionOptions = [
    { key: '1', text: 'Ascending' },
    { key: '2', text: 'Descending' },
  ];

  canShowYYNumberFormat(section: ReporTrackReportItem): boolean {
    return !!section.YYNbrFormat;
  }

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.working.set({ ...this.report, ReportItems: [...(this.report?.ReportItems ?? [])] });
    this.treesSignal.set(this.trees ?? []);
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  fieldName(section: ReporTrackReportItem): string {
    return groupSectionFieldName(section.SectionName ?? '');
  }

  itemCount(section: ReporTrackReportItem): number {
    return groupSectionContents(this.working(), section.OID).length;
  }

  private commit(report: ReporTrackReport): void {
    this.working.set(report);
    this.dirty.set(true);
  }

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
    const displayName = pickDisplayName({ source: selection.source, sourcePath: selection.sourcePath, fields });
    const pseudo: ReporTrackReportItem = {
      OID: 0,
      DisplayName: displayName,
      SourceData: fields.map(fieldKey),
      DataType: itemDataType(fields[fields.length - 1]),
      YYNbrFormat: !!fields[fields.length - 1]?.YYNbrFormat,
    };
    let report = createGroupSection(this.working(), pseudo, this.tempOid);
    // A placed Details field of the same name is marked ordered too (legacy sets the field's own OrderBy).
    (report.ReportItems ?? [])
      .filter((i) => i.Type !== ReportItemType.Section && i.DisplayName === displayName)
      .forEach((i) => (report = updateItem(report, i.OID, { OrderBy: OrderType.Ascending })));
    let sources = report.DataSources ?? [];
    selection.sourcePath.forEach((ds) => (sources = addDataSource(sources, ds)));
    this.commit({ ...report, DataSources: sources });
  }

  onDirection(section: ReporTrackReportItem, event: Event): void {
    const direction = (event as CustomEvent<string>).detail === '2' ? OrderType.Descending : OrderType.Ascending;
    this.commit(setGroupDirection(this.working(), section.OID, direction));
  }

  onYyNumber(section: ReporTrackReportItem, event: Event): void {
    this.commit(updateItem(this.working(), section.OID, { SortAsYYNbr: !!(event as CustomEvent<boolean>).detail }));
  }

  move(index: number, delta: -1 | 1): void {
    const oids = this.ordered().map((s) => s.OID);
    const target = index + delta;
    if (target < 0 || target >= oids.length) {
      return;
    }
    [oids[index], oids[target]] = [oids[target], oids[index]];
    this.commit(reprecedence(this.working(), oids));
  }

  remove(section: ReporTrackReportItem): void {
    if (this.sortOnly) {
      this.commit(removeGroupSection(this.working(), section.OID));
      return;
    }
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Midas',
          message: `When you click Remove, the ${this.fieldName(section)}, plus all fields in that section, are removed from the Ordered Fields and Available Sections panes.\nDo you wish to continue?`,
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
      // CF-008 — only the affirmative value removes anything.
      if (ref?.content?.value === 'Yes') {
        this.commit(removeGroupSection(this.working(), section.OID));
      }
    });
  }

  apply(): void {
    if (this.readOnly || !this.dirty()) {
      return;
    }
    this.applied.emit(this.working());
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
