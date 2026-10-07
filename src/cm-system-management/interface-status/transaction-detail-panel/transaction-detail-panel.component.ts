import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ViewEncapsulation,
  computed,
  signal,
} from '@angular/core';

import { InterfaceTransactionDetail } from 'src/cm-services/system-management/interface-status.service';
import { InterfaceStatusTestIds } from '../interface-status.testids';
import { InterfaceTreeRow } from '../models/interface-status.model';

/** Which form of the raw message is displayed. Legacy's `chkHL7` checkbox, as an explicit two-way choice. */
export type TransactionViewMode = 'raw' | 'segmented';

/** What the panel asks the host to re-search on when a Universal ID / Acct. Number is clicked. */
export interface TransactionNumberSearch {
  /** The number to put in `Search1`. */
  value: string;
  /** The transaction's own interface node — legacy pins the new search to it (`SearchNode`). */
  node: string;
}

/**
 * The right-docked Interface Transaction panel — legacy `SystemManager/TransactionView.vb`, which was a
 * separate MDI window over the same single server call (`InterfaceTxnGet`).
 *
 * A **dumb child**: every value arrives by `@Input()`, every action leaves by `@Output()`, and it
 * injects no service. It owns exactly two pieces of local state, both purely presentational and both
 * local in legacy too — the raw/segmented choice and the highlight range.
 *
 * ## Why the message body is a read-only `<textarea>` and not a `<pre>`
 *
 * Legacy's `txtTransaction` is a read-only multiline TextBox, and two of this panel's features are
 * *selection* features rather than markup features:
 *
 * - **Highlight positions** calls `txtTransaction.Select(iStart, iLen)` (`TransactionView.vb:860`) —
 *   `setSelectionRange` is the literal equivalent.
 * - The **display-range** readout reports the position of whatever the user has selected
 *   (`TransactionView.vb:816-827`) — `selectionStart`/`selectionEnd` is the literal equivalent.
 *
 * Rendering highlight as `<span>`s inside a `<pre>` would make the first feature look right while
 * silently breaking the second, because character offsets can no longer be read back from a tree of
 * split text nodes. A textarea keeps both exact, and keeps the offsets the analyst reads off the screen
 * identical to the ones legacy reports for the same message.
 */
@Component({
  selector: 'cm-interface-transaction-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './transaction-detail-panel.component.html',
  styleUrls: ['./transaction-detail-panel.component.scss'],
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class TransactionDetailPanelComponent {
  readonly testIds = InterfaceStatusTestIds;

  /** Legacy `chkHL7.Text` (`TransactionView.vb:311`). */
  readonly segmentedToggleLabel = 'Display separate HL7 segments';

  /** Legacy `lblInst.Text` (`TransactionView.vb:400`). */
  readonly numberSearchHint = 'Click on Universal ID or Acct. Number for a new search on that ID';

  /** Legacy `txtHighlight_Validating`'s message (`TransactionView.vb:873`), verbatim. */
  readonly highlightRangeError = 'Start position cannot be greater than End position';

  @ViewChild('messageBox') private messageBox?: ElementRef<HTMLTextAreaElement>;

  private readonly detailSignal = signal<InterfaceTransactionDetail | null>(null);
  private readonly transactionRowSignal = signal<InterfaceTreeRow | null>(null);
  private readonly transactionNumberSignal = signal<string>('');
  private readonly transactionDateSignal = signal<string>('');
  private readonly transactionTimeSignal = signal<string>('');

  /**
   * Title for the panel (prototype pattern: "Transaction XXX").
   * Number passed from parent (already parsed from row).
   */
  readonly title = computed(() => {
    const num = this.transactionNumberSignal();
    return num ? `Transaction ${num}` : 'Interface Transaction';
  });

  /**
   * Subtitle for the panel (prototype pattern: date and time).
   * Date and time passed from parent (date from day row, time from transaction row).
   */
  readonly subtitle = computed(() => {
    const date = this.transactionDateSignal();
    const time = this.transactionTimeSignal();

    if (date && time) {
      return `${date} ${time}`;
    } else if (date) {
      return date;
    } else if (time) {
      return time;
    }

    return '';
  });

  /**
   * The transaction row from the tree (contains status/iconColor).
   */
  @Input()
  set transactionRow(value: InterfaceTreeRow | null) {
    this.transactionRowSignal.set(value ?? null);
  }
  get transactionRow(): InterfaceTreeRow | null {
    return this.transactionRowSignal();
  }

  /**
   * Transaction number (already parsed from row text by parent).
   */
  @Input()
  set transactionNumber(value: string) {
    this.transactionNumberSignal.set(value || '');
  }

  /**
   * Transaction date (extracted from parent day row by parent).
   */
  @Input()
  set transactionDate(value: string) {
    this.transactionDateSignal.set(value || '');
  }

  /**
   * Transaction time (extracted from row text by parent).
   */
  @Input()
  set transactionTime(value: string) {
    this.transactionTimeSignal.set(value || '');
  }

  /**
   * The transaction, or `null` while nothing is selected.
   *
   * Assignment resets the view mode and clears the highlight range, mirroring `LoadControls`: legacy
   * builds a *new* window per transaction, so nothing local can survive a change of transaction, and
   * an old highlight range applied to a different message would point at the wrong characters.
   */
  @Input()
  set detail(value: InterfaceTransactionDetail | null) {
    this.detailSignal.set(value ?? null);
    // `LoadControls` sets `chkHL7.Checked = objInterfaceTxn.IsHL7` (TransactionView.vb:668-676), so an
    // HL7 message opens segmented and anything else opens raw.
    // Failsafe: also check if RawData starts with "MSH" to catch server mis-classification
    const isHL7 = value?.IsHL7 || ((value?.RawData ?? [])[0] ?? '').trim().startsWith('MSH');
    this.viewMode.set(isHL7 ? 'segmented' : 'raw');
    this.highlightFrom.set('');
    this.highlightTo.set('');
  }
  get detail(): InterfaceTransactionDetail | null {
    return this.detailSignal();
  }

  /** True while the transaction is being fetched. */
  @Input() loading = false;

  /** Panel close — the host clears the selection and undocks the panel. */
  @Output() closed = new EventEmitter<void>();

  /** A Universal ID / Acct. Number click: re-run the search on that number (`SearchOnNumber`). */
  @Output() numberSearch = new EventEmitter<TransactionNumberSearch>();

  readonly viewMode = signal<TransactionViewMode>('raw');
  readonly highlightFrom = signal<string>('');
  readonly highlightTo = signal<string>('');

  /**
   * UI-side HL7 detection failsafe.
   * Checks if RawData starts with "MSH" to detect HL7 messages even when server incorrectly
   * reports IsHL7 = false. HL7 messages always start with MSH (Message Header) segment.
   */
  private readonly isActuallyHL7 = computed<boolean>(() => {
    const txn = this.detailSignal();
    if (!txn) return false;

    // Trust server if it says it's HL7
    if (txn.IsHL7) return true;

    // Failsafe: check if RawData starts with "MSH"
    const firstChunk = (txn.RawData ?? [])[0] ?? '';
    return firstChunk.trim().startsWith('MSH');
  });

  /** The raw/segmented toggle only exists for HL7 messages. Uses failsafe detection. */
  readonly canToggleSegments = computed(() => this.isActuallyHL7());

  /**
   * The message body.
   *
   * Segmented joins `RawDataSeparated` with a **blank line** (legacy `CrLf & CrLf`); raw concatenates
   * `RawData` with **no separator at all** — legacy's `Chr(10)` replacement is commented out at
   * `TransactionView.vb:631`, so the chunks really do run together. Both arrays come from the server;
   * neither is derived from the other, because a client-side re-split cannot reproduce the server's
   * segment boundaries.
   *
   * UI FAILSAFE: Handles cases where server incorrectly reports IsHL7=false for HL7 messages:
   * - RAW mode: strips \r characters to show truly continuous text
   * - SEGMENTED mode: keeps \r characters (they render as line breaks in the textarea)
   */
  readonly messageText = computed<string>(() => {
    const txn = this.detailSignal();
    if (!txn) {
      return '';
    }

    // Segmented mode
    if (this.viewMode() === 'segmented') {
      // Prefer RawDataSeparated if server provided it
      if (txn.IsHL7 && (txn.RawDataSeparated?.length ?? 0) > 0) {
        return txn.RawDataSeparated.join('\n\n');
      }
      // Failsafe: use RawData as-is (keeps \r characters which render as line breaks)
      if (this.isActuallyHL7()) {
        return (txn.RawData ?? []).join('');
      }
    }

    // Raw mode: strip \r characters for truly continuous display
    return (txn.RawData ?? []).join('').replace(/\r/g, '');
  });

  /** Activity-log problems, one per line (legacy `txtProblems`). */
  readonly problemsText = computed<string>(() => (this.detailSignal()?.Problems ?? []).join('\n'));

  /**
   * The highlight controls are now visible in both raw and segmented modes (prototype pattern).
   * Legacy hid them in segmented mode, but the prototype shows them always and applies highlighting
   * to both views. The segmented view applies highlighting per-segment while maintaining the
   * character offset positions.
   */
  readonly showHighlightControls = computed(() => true);

  /** True when From > To — legacy blocks the highlight and shows a message box. */
  readonly highlightRangeInvalid = computed(() => {
    const from = this.parsePosition(this.highlightFrom());
    const to = this.parsePosition(this.highlightTo());
    return from !== null && to !== null && from > to;
  });

  /**
   * Whether a number is offered as a new-search link.
   *
   * Legacy enables the button only when the value actually occurs in the message currently displayed
   * (`txtTransaction.Text Like "*" & btn.Text & "*"`, `TransactionView.vb:683-703`) — a number the
   * message does not contain would search for something this transaction cannot explain.
   */
  isNumberSearchable(value: string | null | undefined): boolean {
    const text = (value ?? '').trim();
    return text.length > 0 && this.messageText().includes(text);
  }

  /** Either of the two instruction/legend affordances is shown only when at least one number links. */
  readonly showNumberSearchHint = computed(() => {
    const txn = this.detailSignal();
    return this.isNumberSearchable(txn?.UniversalID) || this.isNumberSearchable(txn?.AccountNumber);
  });

  setViewMode(mode: TransactionViewMode): void {
    if (this.viewMode() === mode) {
      return;
    }
    this.viewMode.set(mode);
    // Prototype pattern: highlight values persist across mode switches, allowing users to maintain
    // their position references when toggling between raw and segmented views.
    // Reapply the highlight after view mode changes to ensure it displays in the new view.
    setTimeout(() => this.applyHighlight(), 0);
  }

  onHighlightFromInput(event: Event): void {
    this.highlightFrom.set(this.readPositionInput(event));
    this.applyHighlight();
  }

  onHighlightToInput(event: Event): void {
    this.highlightTo.set(this.readPositionInput(event));
    this.applyHighlight();
  }

  /**
   * Selects the requested range in the message box — the literal equivalent of legacy's
   * `txtTransaction.Select(iStart, iLen)`.
   *
   * The three cases and their arithmetic are legacy's (`txtHighlight_Validated`,
   * `TransactionView.vb:834-863`): From alone or To alone selects that single 1-based character; both
   * together select the inclusive range. Nothing happens while From > To, matching legacy's
   * `e.Cancel = True`.
   *
   * Prototype pattern: highlighting now works in both raw and segmented modes. The positions refer
   * to the raw character offsets, and the selection applies to the displayed text (raw concatenated
   * or segmented with line breaks).
   */
  applyHighlight(): void {
    const box = this.messageBox?.nativeElement;
    if (!box) {
      return;
    }

    const from = this.parsePosition(this.highlightFrom());
    const to = this.parsePosition(this.highlightTo());

    if (from === null && to === null) {
      return;
    }
    if (this.highlightRangeInvalid()) {
      return;
    }

    let start: number;
    let length: number;
    if (from !== null && to === null) {
      start = from - 1;
      length = 1;
    } else if (from === null && to !== null) {
      start = to - 1;
      length = 1;
    } else {
      start = from - 1;
      length = to - from + 1;
    }

    // Clamped, unlike legacy: a WinForms TextBox silently ignores an out-of-range Select, whereas
    // `setSelectionRange` would throw. Same visible outcome, without an unhandled error.
    const max = box.value.length;
    start = Math.min(Math.max(start, 0), max);
    const end = Math.min(start + Math.max(length, 0), max);

    box.focus();
    box.setSelectionRange(start, end);
    this.updateDisplayRange();
  }

  /** The current selection, reported the way legacy's `lblDisplayRange` reports it. */
  readonly displayRange = signal<string>('');

  /**
   * Mirrors `txtTransaction_SelectionChanged` (`TransactionView.vb:816-828`): nothing for an empty
   * selection, a single position for one character, a from/to range for more — all 1-based.
   *
   * Prototype pattern: display range now updates in both raw and segmented modes.
   */
  updateDisplayRange(): void {
    const box = this.messageBox?.nativeElement;
    if (!box) {
      this.displayRange.set('');
      return;
    }

    const start = box.selectionStart ?? 0;
    const end = box.selectionEnd ?? 0;
    const length = end - start;

    if (length <= 0) {
      this.displayRange.set('');
    } else if (length === 1) {
      this.displayRange.set(`Selected character is in position ${start + 1}`);
    } else {
      this.displayRange.set(`Selected range from ${start + 1} to ${end}`);
    }
  }

  /** Emits the new-search request legacy's `SearchOnNumber` performs. */
  searchOnNumber(value: string | null | undefined): void {
    const text = (value ?? '').trim();
    if (!this.isNumberSearchable(text)) {
      return;
    }
    this.numberSearch.emit({ value: text, node: this.detailSignal()?.Node ?? '' });
  }

  close(): void {
    this.closed.emit();
  }

  /**
   * Get status color for the status badge (prototype pattern).
   * Uses iconColor from the transaction row (green, yellow, red, blue, or '' for unprocessed).
   * "blank" is treated as unprocessed (interface processor down, not yet processed).
   */
  statusColor(): string {
    const row = this.transactionRowSignal();
    if (!row || !row.iconColor || row.iconColor === 'blank') return 'unprocessed';
    return row.iconColor; // 'green', 'yellow', 'red', 'blue'
  }

  /**
   * Get status label for the status badge (prototype pattern).
   * Maps iconColor to readable status labels.
   */
  statusLabel(): string {
    const color = this.statusColor();
    const labels: Record<string, string> = {
      green: 'Success',
      yellow: 'Problem',
      red: 'Rejected',
      blue: 'Re-queued',
      unprocessed: 'Unprocessed',
    };
    return labels[color] || 'Unknown';
  }

  /**
   * Copy transaction text to clipboard (prototype pattern).
   * Copies raw format (no line breaks) or segmented format (with breaks) depending on current view mode.
   */
  copyTransaction(): void {
    const text = this.messageText();
    if (!text) return;

    // In raw mode, copy without line breaks; in segmented mode, copy with breaks
    const content = this.viewMode() === 'raw' ? text.replace(/\n/g, '') : text;

    navigator.clipboard.writeText(content).then(
      () => {
        // Success - could show a toast here if desired
        console.log('Transaction copied to clipboard');
      },
      (err) => {
        console.error('Failed to copy transaction:', err);
      }
    );
  }

  /**
   * Reads a highlight box, enforcing legacy's `PositiveInteger` field type and `MaxLength = 5` in the
   * one place both are checked, and writing the cleaned value back so the box cannot show characters
   * the model rejected.
   */
  private readPositionInput(event: Event): string {
    const input = event?.target as HTMLInputElement | null;
    const cleaned = (input?.value ?? '').replace(/[^0-9]/g, '').slice(0, 5);
    if (input && input.value !== cleaned) {
      input.value = cleaned;
    }
    return cleaned;
  }

  /** `null` for empty or zero — legacy's positions are 1-based, so 0 is not a position. */
  private parsePosition(value: string): number | null {
    if (!value) {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
  }
}
