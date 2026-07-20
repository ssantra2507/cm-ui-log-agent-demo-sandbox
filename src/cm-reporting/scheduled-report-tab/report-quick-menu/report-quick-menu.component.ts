import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  OnChanges,
  SimpleChanges,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';

type DelimiterKey = 'comma' | 'tab' | 'space' | 'other';

/**
 * Delimiter options for text file exports
 */
export const DELIMITER_OPTIONS: ISymplRadioGroupOption[] = [
  { key: 'comma', text: 'Comma' },
  { key: 'tab', text: 'Tab' },
  { key: 'space', text: 'Space' },
  { key: 'other', text: 'Other' },
];

@Component({
  selector: 'cm-report-quick-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-quick-menu.component.html',
  styleUrl: './report-quick-menu.component.scss',
})
export class ReportQuickMenuComponent implements OnChanges {
  @Input() menuItems: Array<{ text: string; icon: string; key: string }> | undefined;
  @Input() showDelimiter = false;

  @Output() menuSelected = new EventEmitter<{ detail: string }>();
  @Output() menuOpened = new EventEmitter<Event>();
  @Output() menuClosed = new EventEmitter<Event>();
  @Output() delimiterCancelled = new EventEmitter<void>();
  @Output() textDownload = new EventEmitter<string>();

  readonly delimiterOptions = DELIMITER_OPTIONS;

  selectedDelimiter = signal<DelimiterKey>('tab');
  customDelimiter = signal('');

  isOtherDelimiter = computed(() => this.selectedDelimiter() === 'other');

  isDelimiterValid = computed(() =>
    this.selectedDelimiter() !== 'other' || this.customDelimiter().trim().length > 0
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.showDelimiter && changes.showDelimiter.currentValue) {
      this.selectedDelimiter.set('tab');
      this.customDelimiter.set('');
    }
  }

  onMenuSelected(event: { detail: string }): void {
    this.menuSelected.emit(event);
  }

  onMenuOpen(event: Event): void {
    this.menuOpened.emit(event);
  }

  onMenuClose(event: Event): void {
    this.menuClosed.emit(event);
  }

  onDelimiterChange(event: CustomEvent<string>): void {
    if (!event?.detail) return;
    this.selectedDelimiter.set(event.detail as DelimiterKey);
    if (this.selectedDelimiter() !== 'other') this.customDelimiter.set('');
  }

  onCustomDelimiterInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.customDelimiter.set(value);
  }

  cancelDelimiter(): void {
    this.customDelimiter.set('');
    this.delimiterCancelled.emit();
  }

  downloadText(): void {
    if (!this.isDelimiterValid()) return;
    const delimiter = this.resolvedDelimiter();
    this.textDownload.emit(delimiter);
  }

  private resolvedDelimiter(): string {
    switch (this.selectedDelimiter()) {
      case 'comma':
        return ',';
      case 'tab':
        return '\t';
      case 'space':
        return ' ';
      case 'other':
        return this.customDelimiter();
      default:
        return '\t';
    }
  }
}
