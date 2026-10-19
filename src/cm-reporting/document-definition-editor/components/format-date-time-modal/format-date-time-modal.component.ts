import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ISymplListOption } from '@symplr-ux/alloy-components/dist/types/model/SymplListOption.model';
import { WordField } from 'projects/cm-midas-api/model/wordField';
import {
  DateTimeFormatOption,
  formatDotNet,
  formatOptionsFor,
  mergeNameOfFieldCode,
  newDefaultWordField,
  USER_DEFINED_FORMAT,
} from '../../services/date-time-formats';
import { FormatDateTimeModalTestIds } from './format-date-time-modal.testids';

/** One date/time field row: its `_DEFAULTFIELDS` entry and whether the format was changed here (legacy row Tag "1"). */
interface FormatFieldRow {
  mergeName: string;
  field: WordField;
  changed: boolean;
}

/** Format Date/Time Fields — legacy `Reporting/DateTimeFormat.vb`; persisted as `WordField.FieldFormatString` in `_DEFAULTFIELDS`. */
@Component({
  selector: 'cm-app-dde-format-date-time-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  providers: [CMValidators],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './format-date-time-modal.component.html',
  styleUrl: './format-date-time-modal.component.scss',
})
export class FormatDateTimeModalComponent implements OnInit, OnDestroy {
  readonly testIds = FormatDateTimeModalTestIds;

  // ---- initialState
  fields: { mergeName: string; displayName: string; dataType: number }[] = [];
  defaultFields: WordField[] = [];
  documentName = '';
  readOnly = false;

  readonly applied = new EventEmitter<WordField[]>();

  readonly rows = signal<FormatFieldRow[]>([]);
  readonly selectedRow = signal(0);
  /** Format rows for the selected field; the User Defined row carries a custom string (`FindFormatString`, `DateTimeFormat.vb:186-216`). */
  readonly formats = signal<DateTimeFormatOption[]>([]);
  readonly selectedFormat = signal(0);
  readonly formatString = signal('');
  /** Legacy `SetInvalidCharacters(txtFormatString, "~\^")` (`DateTimeFormat.designer.vb:310`); while set the value is not applied. */
  readonly formatStringError = signal('');
  readonly sample = computed(() =>
    this.formatString() && !this.formatStringError() ? formatDotNet(new Date(), this.formatString()) : ''
  );
  readonly fieldOptions = computed<ISymplListOption[]>(() =>
    this.rows().map((row, i) => ({ key: String(i), text: row.field.DisplayName ?? row.mergeName, secondaryText: row.field.FieldFormatString ?? '' }))
  );
  readonly formatOptions = computed<ISymplListOption[]>(() => this.formats().map((f, i) => ({ key: String(i), text: f.sample })));

  private listName = '';
  private cv = inject(CMValidators);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.listName = `${this.documentName ?? ''}_DEFAULTFIELDS`;
    const byName = new Map((this.defaultFields ?? []).map((wf) => [mergeNameOfFieldCode(wf.FieldCode ?? '').toUpperCase(), wf]));
    const order = (this.defaultFields ?? []).length;
    // Only fields already in the default list in legacy (`GetDateTimeFields`, `ReporTrack.vb:2985-2988`); a missing one gets the default shape.
    this.rows.set(
      (this.fields ?? []).map((f, i) => {
        const existing = byName.get((f.mergeName ?? '').toUpperCase());
        const field = existing
          ? { ...existing, FieldFormatString: (existing.FieldFormatString ?? '').trimEnd() }
          : newDefaultWordField(f.mergeName, this.listName, order + i + 1);
        return { mergeName: f.mergeName, field, changed: false };
      })
    );
    this.selectField(0);
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  onFieldSelected(event: Event): void {
    this.selectField(Number((event as CustomEvent<string>).detail ?? 0));
  }

  /** `SetUpFormatsGrid` + `FindFormatString` for the newly selected field (`DateTimeFormat.vb:148-156`). */
  private selectField(index: number): void {
    const row = this.rows()[index];
    this.selectedRow.set(index);
    this.formatStringError.set('');
    if (!row) {
      this.formats.set([]);
      this.formatString.set('');
      return;
    }
    const current = row.field.FieldFormatString ?? '';
    this.formats.set(formatOptionsFor(row.field.DisplayName ?? row.mergeName));
    this.syncFormatRow(current);
    this.formatString.set(current ? current : (this.formats()[0]?.format ?? ''));
  }

  /** Highlights the row for a format, else User Defined carrying it (`FindFormatString`, `DateTimeFormat.vb:180-213`); never rewrites the typed text. */
  private syncFormatRow(format: string): void {
    const options = [...this.formats()];
    let selected = format ? options.findIndex((o) => o.format === format && o.sample !== USER_DEFINED_FORMAT) : 0;
    if (selected < 0) {
      options[options.length - 1] = { sample: USER_DEFINED_FORMAT, format };
      selected = options.length - 1;
      this.formats.set(options);
    }
    this.selectedFormat.set(selected);
  }

  /** Single click shows the format and its sample (`grdFormats_RowColChange`, `DateTimeFormat.vb:108-124`). */
  onFormatSelected(event: Event): void {
    const index = Number((event as CustomEvent<string>).detail ?? 0);
    this.selectedFormat.set(index);
    this.formatStringError.set('');
    this.formatString.set(this.formats()[index]?.format ?? '');
  }

  /** Double click applies it, except User Defined, which moves to the format string (`DateTimeFormat.vb:125-146`). */
  onFormatDoubleClick(event: Event): void {
    if (this.readOnly) {
      return;
    }
    const index = Number((event as CustomEvent<string>).detail ?? 0);
    const option = this.formats()[index];
    if (!option) {
      return;
    }
    this.formatStringError.set('');
    this.formatString.set(option.format);
    if (option.sample !== USER_DEFINED_FORMAT) {
      this.applyToSelected(option.format);
    }
  }

  /**
   * Typing a format applies it to the field and re-syncs the format row (`txtFormatString_Validated`, `DateTimeFormat.vb:97-108`).
   * A `~ \ ^` is rejected first and never applied, as legacy's FieldValidator cancels before Validated (`FieldValidator.vb:205-222`, `:670-704`).
   */
  onFormatString(event: Event): void {
    if (this.readOnly) {
      return;
    }
    const value = String((event as CustomEvent<string>).detail ?? '');
    this.formatString.set(value);
    const invalid = this.cv.noInvalidCacheCharacters()({ value } as AbstractControl);
    if (invalid) {
      this.formatStringError.set(CMValidators.noInvalidCacheCharactersErrMsg(invalid.invalidCacheCharacters));
      return;
    }
    this.formatStringError.set('');
    this.applyToSelected(value);
    this.syncFormatRow(value);
  }

  private applyToSelected(format: string): void {
    const index = this.selectedRow();
    this.rows.update((rows) =>
      rows.map((row, i) => (i === index ? { ...row, field: { ...row.field, FieldFormatString: format }, changed: true } : row))
    );
  }

  /** OK — the whole `_DEFAULTFIELDS` list with the changed formats (`FormDataSave`, `DateTimeFormat.vb:37-52`). */
  ok(): void {
    if (this.readOnly || this.formatStringError()) {
      return;
    }
    const changed = new Map(this.rows().map((row) => [row.mergeName.toUpperCase(), row.field]));
    const result: WordField[] = (this.defaultFields ?? []).map((wf) => {
      const updated = changed.get(mergeNameOfFieldCode(wf.FieldCode ?? '').toUpperCase());
      return { ...(updated ?? wf), ReportName: this.listName };
    });
    const known = new Set(result.map((wf) => mergeNameOfFieldCode(wf.FieldCode ?? '').toUpperCase()));
    this.rows().forEach((row) => {
      if (!known.has(row.mergeName.toUpperCase())) {
        result.push({ ...row.field, ReportName: this.listName });
      }
    });
    this.applied.emit(result);
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
