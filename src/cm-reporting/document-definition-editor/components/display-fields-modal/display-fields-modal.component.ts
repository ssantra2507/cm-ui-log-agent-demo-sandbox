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
import { WordField } from 'projects/cm-midas-api/model/wordField';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { mergeNameOfFieldCode, newDefaultWordField } from '../../services/date-time-formats';
import { DisplayFieldsModalTestIds } from './display-fields-modal.testids';

/** Legacy `mMaxKeys` (`DocumentKeyFields.vb:11`). */
export const MAX_DISPLAY_FIELDS = 3;

/** One candidate row: the legacy default-field shape for a merge field in the body. */
interface DisplayFieldRow {
  mergeName: string;
  field: WordField;
}

/** Display Fields — legacy `Reporting/DocumentKeyFields.vb` ("Document Display Field Definition"), the `_KEYFIELDS` list. */
@Component({
  selector: 'cm-app-dde-display-fields-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './display-fields-modal.component.html',
  styleUrl: './display-fields-modal.component.scss',
})
export class DisplayFieldsModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

  readonly testIds = DisplayFieldsModalTestIds;
  readonly maxFields = MAX_DISPLAY_FIELDS;

  // ---- initialState
  documentName = '';
  candidates: { mergeName: string; displayName: string }[] = [];
  keyFields: WordField[] = [];
  readOnly = false;

  readonly applied = new EventEmitter<WordField[]>();

  readonly rows = signal<DisplayFieldRow[]>([]);
  readonly selected = signal<WordField[]>([]);
  readonly atMax = computed(() => this.selected().length >= MAX_DISPLAY_FIELDS);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const listName = `${this.documentName ?? ''}_KEYFIELDS`;
    // Candidate shape = `GetDefaultFields` (`ReporTrack.vb:7404-7425`); `_COL` excluded (`DocumentKeyFields.vb:111-113`).
    this.rows.set(
      (this.candidates ?? [])
        .filter((c) => !!c.mergeName && !c.mergeName.toUpperCase().endsWith('_COL'))
        .map((c, i) => ({ mergeName: c.mergeName, field: newDefaultWordField(c.mergeName, listName, i + 1) }))
    );
    this.selected.set((this.keyFields ?? []).map((wf) => ({ ...wf })));
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  /** Legacy caption "Document Display Field Definition - <name>" (`DocumentKeyFields.vb:186`), prototype wording. */
  title(): string {
    return this.documentName ? `Display Fields - ${this.documentName}` : 'Display Fields';
  }

  isSelected(row: DisplayFieldRow): boolean {
    return this.indexOf(row) > -1;
  }

  private indexOf(row: DisplayFieldRow): number {
    const key = row.mergeName.toUpperCase();
    return this.selected().findIndex((wf) => mergeNameOfFieldCode(wf.FieldCode ?? '').toUpperCase() === key);
  }

  onToggle(row: DisplayFieldRow, event: Event): void {
    if (this.readOnly) {
      return;
    }
    const checked = !!(event as CustomEvent<boolean>).detail;
    const index = this.indexOf(row);
    if (!checked) {
      if (index > -1) {
        this.selected.update((list) => list.filter((_, i) => i !== index));
      }
      return;
    }
    if (index > -1) {
      return;
    }
    if (this.atMax()) {
      this.showMessage('Only three display fields can be defined.');
      return;
    }
    // Duplicate check by DisplayName (`DocumentKeyFields.vb:488-490`).
    if (this.selected().some((wf) => (wf.DisplayName ?? '') === (row.field.DisplayName ?? ''))) {
      this.showMessage(`${row.field.DisplayName} is already a display field.`);
      return;
    }
    this.selected.update((list) => [...list, { ...row.field }]);
  }

  /** Clicking the field name toggles its checkbox, as the checkbox's own label did. */
  onLabelClick(row: DisplayFieldRow): void {
    if (this.readOnly || (this.atMax() && !this.isSelected(row))) {
      return;
    }
    this.onToggle(row, new CustomEvent('symplvalue', { detail: !this.isSelected(row) }));
  }

  onCaption(index: number, event: Event): void {
    const caption = String((event as CustomEvent<string>).detail ?? '');
    this.selected.update((list) => list.map((wf, i) => (i === index ? { ...wf, DocumentListCaption: caption } : wf)));
  }

  /** OK — `FormDataSave` renumbers `DocumentListOrder` 1..n in list order (`DocumentKeyFields.vb:197-216`). */
  ok(): void {
    if (this.readOnly) {
      return;
    }
    const listName = `${this.documentName ?? ''}_KEYFIELDS`;
    this.applied.emit(this.selected().map((wf, i) => ({ ...wf, ReportName: listName, DocumentListOrder: i + 1 })));
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }

  private showMessage(message: string): void {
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
    ref.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
