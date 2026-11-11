import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  FILE_DELIMITERS,
  FileDelimiterKey,
  OTHER_DELIMITER_MAX_LENGTH,
  resolveDelimiter,
} from '../../services/compile-rules';

/** `data-testid` constants. */
export const ExportFileModalTestIds = {
  dialog: 'rde-export-file-dialog',
  close: 'rde-export-file-close',
  delimiter: 'rde-export-file-delimiter',
  other: 'rde-export-file-other',
  error: 'rde-export-file-error',
  cancel: 'rde-export-file-cancel',
  export: 'rde-export-file-export',
} as const;

/**
 * "Export to File" — legacy `Reporting/DelimiterAsk.vb`: Tab (default) / Semicolon / Comma / Space / Other (3
 * characters, right-trimmed; a number is a fixed column width, `Report_ReporTrack.vb:1918`). Legacy then asks for a
 * workstation path (`SaveFileDialog`); in the browser the file downloads instead.
 */
@Component({
  selector: 'cm-app-rde-export-file-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './export-file-modal.component.html',
  styleUrl: './export-file-modal.component.scss',
})
export class ExportFileModalComponent implements OnDestroy {
  readonly testIds = ExportFileModalTestIds;
  readonly otherMaxLength = OTHER_DELIMITER_MAX_LENGTH;
  readonly options = FILE_DELIMITERS.map((d) => ({ key: d.key, text: d.text }));

  /** Emits the delimiter to send. */
  readonly confirmed = new EventEmitter<string>();

  readonly choice = signal<FileDelimiterKey>('tab');
  readonly other = signal('');
  readonly submitted = signal(false);
  readonly error = computed(() =>
    this.choice() === 'other' && !resolveDelimiter('other', this.other()) ? 'Enter the delimiter to use.' : ''
  );

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  onChoice(event: Event): void {
    const key = String((event as CustomEvent<string>).detail ?? 'tab') as FileDelimiterKey;
    this.choice.set(FILE_DELIMITERS.some((d) => d.key === key) ? key : 'tab');
  }

  onOther(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.other.set((typeof detail === 'string' ? detail : '').slice(0, OTHER_DELIMITER_MAX_LENGTH));
  }

  export(): void {
    this.submitted.set(true);
    if (this.error()) {
      return;
    }
    this.confirmed.emit(resolveDelimiter(this.choice(), this.other()));
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
