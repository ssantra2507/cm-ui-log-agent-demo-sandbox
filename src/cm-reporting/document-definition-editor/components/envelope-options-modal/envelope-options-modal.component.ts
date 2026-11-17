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
import { ISymplListOption } from '@symplr-ux/alloy-components/dist/types/model/SymplListOption.model';
import {
  CUSTOM_ENVELOPE_SIZE,
  DEFAULT_ENVELOPE_SIZE,
  ENVELOPE_HEIGHT_MIN,
  ENVELOPE_HEIGHT_ZERO,
  ENVELOPE_MIN_HEIGHT_IN,
  ENVELOPE_MIN_WIDTH_IN,
  ENVELOPE_SIZES,
  ENVELOPE_WIDTH_MIN,
  ENVELOPE_WIDTH_ZERO,
  findEnvelopeSize,
} from '../../services/envelope-sizes';
import { EnvelopeOptionsModalTestIds } from './envelope-options-modal.testids';

/** What Envelope options hands back — stored as `ReporTrack_DocumentChosenEnvelope` (`ReporTrack.vb:5858-5865`). */
export interface EnvelopeOptionsResult {
  envelopeSize: string;
  height: number;
  width: number;
}

/** "Envelope Options" — legacy `Reporting/EnvelopeOptions.vb`; OK / Close, custom size needs Width and Height. */
@Component({
  selector: 'cm-app-dde-envelope-options-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './envelope-options-modal.component.html',
  styleUrl: './envelope-options-modal.component.scss',
})
export class EnvelopeOptionsModalComponent implements OnInit, OnDestroy {
  readonly testIds = EnvelopeOptionsModalTestIds;

  // ---- initialState
  envelopeSize = '';
  height = 0;
  width = 0;
  readOnly = false;

  readonly applied = new EventEmitter<EnvelopeOptionsResult>();

  readonly selected = signal(DEFAULT_ENVELOPE_SIZE);
  readonly widthValue = signal<number | null>(null);
  readonly heightValue = signal<number | null>(null);
  readonly submitted = signal(false);
  readonly isCustom = computed(() => this.selected() === CUSTOM_ENVELOPE_SIZE);

  readonly options: ISymplListOption[] = ENVELOPE_SIZES.map((s) => ({ key: s.name, text: s.name, secondaryText: s.sizeText }));

  /** Width message — "Required" / legacy zero and minimum texts (`EnvelopeOptions.vb:198-209`). */
  readonly widthError = computed(() => (this.submitted() && this.isCustom() ? this.dimensionError(this.widthValue(), ENVELOPE_MIN_WIDTH_IN, ENVELOPE_WIDTH_ZERO, ENVELOPE_WIDTH_MIN) : ''));
  /** Height message (`EnvelopeOptions.vb:211-222`). */
  readonly heightError = computed(() => (this.submitted() && this.isCustom() ? this.dimensionError(this.heightValue(), ENVELOPE_MIN_HEIGHT_IN, ENVELOPE_HEIGHT_ZERO, ENVELOPE_HEIGHT_MIN) : ''));

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const stored = this.envelopeSize || DEFAULT_ENVELOPE_SIZE;
    this.selected.set(findEnvelopeSize(stored) ? stored : DEFAULT_ENVELOPE_SIZE);
    this.widthValue.set(this.width > 0 ? this.width : null);
    this.heightValue.set(this.height > 0 ? this.height : null);
  }

  ngOnDestroy(): void {
    this.applied.complete();
  }

  private dimensionError(value: number | null, min: number, zero: string, tooSmall: string): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return 'Required';
    }
    if (value === 0) {
      return zero;
    }
    return value < min ? tooSmall : '';
  }

  onSizeChanged(event: Event): void {
    const key = (event as CustomEvent<string | number>).detail;
    if ((typeof key === 'string' || typeof key === 'number') && findEnvelopeSize(String(key)) && !this.readOnly) {
      this.selected.set(String(key));
    }
  }

  /** Double-click accepts a fixed size, as legacy `grdEnvelopes_DoubleClick` (`EnvelopeOptions.vb:186-196`). */
  onSizeDoubleClick(event: Event): void {
    this.onSizeChanged(event);
    if (!this.isCustom()) {
      this.ok();
    }
  }

  onNumber(target: 'width' | 'height', event: Event): void {
    const raw = (event as CustomEvent<number>).detail;
    const value = raw === null || raw === undefined || (raw as unknown) === '' ? null : Number(raw);
    (target === 'width' ? this.widthValue : this.heightValue).set(value);
  }

  ok(): void {
    if (this.readOnly) {
      return;
    }
    this.submitted.set(true);
    if (this.widthError() || this.heightError()) {
      return;
    }
    // Non-custom sizes leave Height/Width as they were (`EnvelopeOptions.vb:198-220` sets them only from the custom fields).
    this.applied.emit({
      envelopeSize: this.selected(),
      height: this.isCustom() ? (this.heightValue() ?? 0) : this.height,
      width: this.isCustom() ? (this.widthValue() ?? 0) : this.width,
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
