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
import { AbstractControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { WordField } from 'projects/cm-midas-api/model/wordField';
import { CMValidators } from 'src/cm-core/classes/validators';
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
  providers: [CMValidators],
  templateUrl: './display-fields-modal.component.html',
  styleUrl: './display-fields-modal.component.scss',
})
export class DisplayFieldsModalComponent implements OnInit, OnDestroy {
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private cv = inject(CMValidators);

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

  // Computed map of checkbox states (mergeName -> boolean) for reactive binding
  readonly checkboxStates = computed(() => {
    const states = new Map<string, boolean>();
    const selectedSet = new Set<string>();

    // Build set of selected field keys - normalize both merge name and display name
    this.selected().forEach((wf) => {
      const mergeName = mergeNameOfFieldCode(wf.FieldCode ?? '');
      const displayName = wf.DisplayName ?? '';

      // Add original versions (with underscores, mixed case)
      if (mergeName) selectedSet.add(mergeName);
      if (displayName) selectedSet.add(displayName);

      // Add uppercase versions for case-insensitive matching
      if (mergeName) selectedSet.add(mergeName.toUpperCase());
      if (displayName) selectedSet.add(displayName.toUpperCase());

      // Add versions with underscores replaced by spaces
      if (mergeName) {
        const spaced = mergeName.replace(/_/g, ' ');
        selectedSet.add(spaced);
        selectedSet.add(spaced.toUpperCase());
      }
    });

    // For each row, check if it's selected by trying multiple formats
    this.rows().forEach((row) => {
      const mergeName = row.mergeName;
      const displayName = row.field.DisplayName ?? '';

      // Try all possible matches
      const isSelected =
        selectedSet.has(mergeName) ||
        selectedSet.has(mergeName.toUpperCase()) ||
        selectedSet.has(displayName) ||
        selectedSet.has(displayName.toUpperCase()) ||
        selectedSet.has(mergeName.replace(/_/g, ' ')) ||
        selectedSet.has(mergeName.replace(/_/g, ' ').toUpperCase());

      states.set(row.mergeName, isSelected);
    });

    return states;
  });

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const listName = `${this.documentName ?? ''}_KEYFIELDS`;
    // Candidate shape = `GetDefaultFields` (`ReporTrack.vb:7404-7425`); `_COL` excluded (`DocumentKeyFields.vb:111-113`).
    // Deduplicate candidates by mergeName (case-insensitive) to prevent duplicate field entries
    const seenCandidates = new Set<string>();
    const uniqueCandidates = (this.candidates ?? [])
      .filter((c) => !!c.mergeName && !c.mergeName.toUpperCase().endsWith('_COL'))
      .filter((c) => {
        const key = c.mergeName.toUpperCase();
        if (seenCandidates.has(key)) {
          return false;
        }
        seenCandidates.add(key);
        return true;
      });

    this.rows.set(
      uniqueCandidates.map((c, i) => {
        const field = newDefaultWordField(c.mergeName, listName, i + 1);
        // Preserve the DisplayName from candidates, stripping any surrounding quotes
        if (c.displayName) {
          field.DisplayName = c.displayName.replace(/^["']|["']$/g, '');
        }
        return { mergeName: c.mergeName, field };
      })
    );

    // Deduplicate keyFields by FieldCode (primary key) to prevent duplicate entries from server data
    // Also filter out fields where DocumentListVisible is false (matching legacy behavior)

    const seenFields = new Set<string>();
    const deduplicated = (this.keyFields ?? [])
      .filter((wf) => wf.DocumentListVisible !== false) // Filter out hidden fields
      .filter((wf) => {
        // Filter by DocumentListOrder: only keep fields with order 1-3 (MAX_DISPLAY_FIELDS)
        // undefined/null order is treated as valid (unset fields pass through)
        const order = wf.DocumentListOrder;
        if (order != null && (order < 1 || order > MAX_DISPLAY_FIELDS)) {
          return false;
        }

        const fieldCodeKey = wf.FieldCode ?? '';

        // Check for duplicate FieldCode
        if (!fieldCodeKey || seenFields.has(fieldCodeKey)) {
          return false;
        }

        seenFields.add(fieldCodeKey);
        return true;
      });

    // Strip quotes from DisplayName to match the format used in rows
    this.selected.set(deduplicated.map((wf) => ({
      ...wf,
      DisplayName: (wf.DisplayName ?? '').replace(/^["']|["']$/g, '')
    })));
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  /** Legacy caption "Document Display Field Definition - <name>" (`DocumentKeyFields.vb:186`), prototype wording. */
  title(): string {
    return this.documentName ? `Display Fields - ${this.documentName}` : 'Display Fields';
  }

  isSelected(row: DisplayFieldRow): boolean {
    // Look up the computed state from the Map
    return this.checkboxStates().get(row.mergeName) ?? false;
  }

  private indexOf(row: DisplayFieldRow): number {
    const key = row.mergeName.toUpperCase();
    const displayNameKey = row.field.DisplayName?.toUpperCase() ?? '';
    return this.selected().findIndex((wf) => {
      const wfMergeName = mergeNameOfFieldCode(wf.FieldCode ?? '').toUpperCase();
      const wfDisplayName = wf.DisplayName?.toUpperCase() ?? '';
      // Match by either merge name (field code) or display name
      return wfMergeName === key || wfDisplayName === displayNameKey;
    });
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

  /** `^ ~ \` are invalid in Cache (`CMValidators.noInvalidCacheCharacters`), same as every other
   *  cache-bound text field in the app (`common-validator-pattern.md` §0 — codebase standard). */
  captionError(index: number): string {
    return this.invalidCharsMessage(this.selected()[index]?.DocumentListCaption ?? '') ?? '';
  }

  private invalidCharsMessage(text: string): string | null {
    const result = this.cv.noInvalidCacheCharacters()({ value: text } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : null;
  }

  /** OK — `FormDataSave` renumbers `DocumentListOrder` 1..n in list order (`DocumentKeyFields.vb:197-216`). */
  ok(): void {
    if (this.readOnly) {
      return;
    }
    const invalidIndex = this.selected().findIndex((wf) => this.invalidCharsMessage(wf.DocumentListCaption ?? ''));
    if (invalidIndex >= 0) {
      const message = this.invalidCharsMessage(this.selected()[invalidIndex].DocumentListCaption ?? '');
      this.showMessage(`Caption ${invalidIndex + 1}: ${message}. Remove the invalid characters and try again.`);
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
