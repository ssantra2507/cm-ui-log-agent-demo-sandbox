import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  isPreviewCountValid,
  PREVIEW_COUNT_DEFAULT,
  PREVIEW_COUNT_MAX,
  PREVIEW_COUNT_MIN,
  previewCountError,
} from '../../services/compile-rules';

/** `data-testid` constants. */
export const PreviewCountModalTestIds = {
  dialog: 'rde-preview-count-dialog',
  close: 'rde-preview-count-close',
  count: 'rde-preview-count-value',
  error: 'rde-preview-count-error',
  cancel: 'rde-preview-count-cancel',
  preview: 'rde-preview-count-preview',
} as const;

/**
 * Compile ▾ → Preview — the entry-count prompt. The count persists as the definition's `PreviewSampleSize` (the same
 * member legacy's Layout settings edits, `PageLayout.vb:1342`), which the compile applies as `SELECT TOP n`,
 * skipping the `TOP` clause entirely when 0 (`mmReporTrackCSQL.MAC:130,1653`). Legacy's domain — 0 (no limit) or
 * 2–1000, only 1 invalid (`PageLayout.vb:1532-1540`) — is carried forward unchanged here.
 */
@Component({
  selector: 'cm-app-rde-preview-count-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './preview-count-modal.component.html',
  styleUrl: './preview-count-modal.component.scss',
})
export class PreviewCountModalComponent implements OnInit, OnDestroy {
  readonly testIds = PreviewCountModalTestIds;
  readonly min = PREVIEW_COUNT_MIN;
  readonly max = PREVIEW_COUNT_MAX;

  /** initialState — the definition's current `PreviewSampleSize` (0 = none yet). */
  current = 0;

  readonly confirmed = new EventEmitter<number>();

  readonly count = signal(PREVIEW_COUNT_DEFAULT);
  readonly submitted = signal(false);
  readonly error = computed(() => previewCountError(this.count()));

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.count.set(isPreviewCountValid(this.current) ? this.current : PREVIEW_COUNT_DEFAULT);
  }

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  onCount(event: Event): void {
    const value = Number((event as CustomEvent<number | string>).detail);
    this.count.set(Number.isFinite(value) ? value : NaN);
  }

  preview(): void {
    this.submitted.set(true);
    if (this.error()) {
      return;
    }
    this.confirmed.emit(this.count());
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
