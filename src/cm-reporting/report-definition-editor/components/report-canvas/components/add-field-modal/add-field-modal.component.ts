import {
  ChangeDetectionStrategy,
  Component,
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
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { Utilities } from 'src/cm-core/classes/utilities';
import { fieldKey, isTraversable, pickDisplayName } from '../../../../services/field-tree';
import { SpecialFieldOption } from '../../../../services/report-canvas-data';
import { FieldPickerComponent, FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** What the dialog hands back. */
export type AddFieldChoice =
  | {
      kind: 'field';
      sourceData: string[];
      displayName: string;
      lastField: ReporTrackDataSourceField;
      hasMethod: boolean;
      sourcePath: ReporTrackDataSource[];
    }
  | { kind: 'formula'; formula: ReporTrackFormula }
  | { kind: 'text' }
  | { kind: 'special'; option: SpecialFieldOption };

/** `data-testid` constants. */
export const AddFieldModalTestIds = {
  dialog: 'rde-add-field-dialog',
  close: 'rde-add-field-close',
  text: 'rde-add-field-text',
  special: 'rde-add-field-special',
  formula: 'rde-add-field-formula',
  cancel: 'rde-add-field-cancel',
} as const;

/**
 * "+ Add field" for one band (§6 Phases 6/7 — the details field navigator and the free-band add-field menu).
 *  - Data fields: the shared field tree (fields already in THIS band disabled — D-36; traversal fields stay pickable
 *    and go through the traversal dialog).
 *  - Formulas: the report's available formulas (`ReporTrackAvailableFormulasGet`, supplied by the host) — Details takes
 *    detail formulas, the other bands group formulas (`ReporTrack.vb:8727-8731`).
 *  - Free-form bands only: Text (`BuildCustomField`) and the band-scoped special fields (§0a R-12,
 *    `specialFieldsForBand`). Tabular Details takes only fields and formulas (`ReporTrack.vb:5963-5967`).
 */
@Component({
  selector: 'cm-app-rde-add-field-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FieldPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './add-field-modal.component.html',
  styleUrl: './add-field-modal.component.scss',
})
export class AddFieldModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = AddFieldModalTestIds;

  // ---- initialState
  bandName = '';
  trees: ReporTrackDataSource[] = [];
  placedKeys: Set<string> = new Set();
  specialFields: SpecialFieldOption[] = [];
  allowText = false;
  formulas: ReporTrackFormula[] = [];

  readonly chosen = new EventEmitter<AddFieldChoice>();

  readonly treesSignal = signal<ReporTrackDataSource[]>([]);
  readonly placedSignal = signal<ReadonlySet<string>>(new Set());

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.treesSignal.set(this.trees ?? []);
    // The picker disables by single-hop key; a placed multi-hop field keys on its first hop only when it is one hop.
    this.placedSignal.set(new Set([...(this.placedKeys ?? [])].filter((key) => !key.includes('|'))));
  }

  ngOnDestroy(): void {
    this.chosen.complete();
  }

  onFieldPicked(selection: FieldTreeSelection): void {
    if (!isTraversable(selection.field)) {
      this.emitField(selection, [selection.field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: selection.source.DisplayName ?? '', baseField: selection.field },
        'rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => this.emitField(selection, [selection.field, ...chain]));
  }

  private emitField(selection: FieldTreeSelection, fields: ReporTrackDataSourceField[]): void {
    this.finish({
      kind: 'field',
      sourceData: fields.map(fieldKey),
      displayName: pickDisplayName({ source: selection.source, sourcePath: selection.sourcePath, fields }),
      lastField: fields[fields.length - 1],
      hasMethod: fields.some((f) => !!f.HasMethod),
      sourcePath: selection.sourcePath,
    });
  }

  addText(): void {
    this.finish({ kind: 'text' });
  }

  addSpecial(option: SpecialFieldOption): void {
    this.finish({ kind: 'special', option });
  }

  addFormula(formula: ReporTrackFormula): void {
    this.finish({ kind: 'formula', formula });
  }

  private finish(choice: AddFieldChoice): void {
    this.chosen.emit(choice);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
