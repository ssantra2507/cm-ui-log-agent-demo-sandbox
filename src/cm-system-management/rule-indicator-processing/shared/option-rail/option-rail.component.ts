import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RailGroup, RailOption } from '../../models/rule-indicator-processing-tab';

/**
 * The grouped left rail (`cm-rip-option-rail`) — WORKLIST RULES / INDICATORS on Process and Modify, DELETE
 * OPTIONS on Delete. A local component (cm-core promotion candidate): `sympl-list [grouped]` has no in-app
 * precedent, so this is a plain listbox styled with Alloy tokens.
 *
 * It never changes the selection itself: it emits `selectedChange` and the host decides — that is where the
 * legacy `BeforeSelectionChanged` mandatory gate (T12) runs before an option switch is accepted.
 *
 * Keyboard: Arrow Up / Down move between options, Enter / Space select (`role="listbox"`).
 */
@Component({
  selector: 'cm-rip-option-rail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './option-rail.component.html',
  styleUrls: ['./option-rail.component.scss'],
})
export class RipOptionRailComponent {
  readonly groups = input.required<RailGroup<string>[]>();
  readonly selected = input<string>('');
  readonly ariaLabel = input<string>('Options');
  readonly testId = input<string>('rip-option-rail');

  readonly selectedChange = output<string>();

  /** Flat order, for arrow-key navigation across groups. */
  private readonly flatOptions = computed<RailOption<string>[]>(() => this.groups().flatMap((g) => g.options));

  choose(id: string): void {
    if (id !== this.selected()) {
      this.selectedChange.emit(id);
    }
  }

  onKeydown(event: KeyboardEvent, id: string): void {
    const options = this.flatOptions();
    const index = options.findIndex((o) => o.id === id);
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        const next = options[index + (event.key === 'ArrowDown' ? 1 : -1)];
        if (next) {
          const target = (event.target as HTMLElement)?.parentElement?.parentElement?.querySelector<HTMLElement>(
            `[data-option-id="${next.id}"]`
          );
          (target ?? document.querySelector<HTMLElement>(`[data-option-id="${next.id}"]`))?.focus();
        }
        break;
      }
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.choose(id);
        break;
    }
  }
}
