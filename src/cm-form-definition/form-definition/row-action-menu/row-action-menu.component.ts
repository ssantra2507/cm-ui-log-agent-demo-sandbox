import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnDestroy, Output } from '@angular/core';
import { ISymplContextualMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplContextualMenuItem.model';
import { BsDropdownDirective } from 'ngx-bootstrap/dropdown';
import { RowActionMenuTestIds } from './row-action-menu.testids';

/**
 * The per-row kebab menu for the Fields (v2) and Rules grids — an ngx-bootstrap `dropdown`, replacing
 * `sympl-quick-menu`.
 *
 * Why not the Alloy menu: `sympl-quick-menu` wraps a `sympl-contextual-menu`, which starts Floating UI's
 * `autoUpdate` on every render — open or not — listening to every scroll container above it plus
 * resize/layout. With one per grid row (25 Fields + 21 Rules on a typical definition) DevExtreme's layout
 * pass set all of them recalculating, ~54k forced layout reads during one load.
 *
 * Here a closed row is a plain `<button>`: `*dropdownMenu` builds the list only while open and appends it
 * to `body` (`container="body"`), so the grid's scroll containers can never clip it, and ngx-bootstrap's
 * positioning service tracks only menus that are open. The item contract is unchanged — the same
 * `{ key, text, icon, disabled }` arrays the callers already build and cache — and `selected` emits the
 * item's `key`, as `sympl-quick-menu`'s `(selected)` did through `$event.detail`.
 */
@Component({
  standalone: false,
  selector: 'cm-fd-row-action-menu',
  templateUrl: './row-action-menu.component.html',
  styleUrls: ['./row-action-menu.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RowActionMenuComponent implements OnDestroy {
  public readonly testIds = RowActionMenuTestIds;

  @Input() public items: ISymplContextualMenuItem[] = [];
  /** Id for the toggle button; the list takes `<menuId>-list`. */
  @Input() public menuId: string = '';
  @Input() public ariaLabel = 'Row actions';
  /** Stamped on the toggle; each item gets `<testId>-<key>`. */
  @Input() public testId: string = RowActionMenuTestIds.toggle;

  @Output() public readonly selected = new EventEmitter<string | number>();

  private openMenu: BsDropdownDirective | null = null;

  /**
   * The popup is in `body`, positioned once against the toggle, and ngx-bootstrap re-positions only on
   * *window* scroll/resize — not when the grid's own scroll container moves the row. Closing on any scroll
   * outside the list keeps it from floating detached from its row. Listener lives only while open.
   */
  private readonly onScroll = (event: Event): void => {
    const target = event.target as Element | null;
    if (target?.closest?.('.cm-fd-row-action-menu__list')) {
      return;
    }
    this.openMenu?.hide();
  };

  public onShown(menu: BsDropdownDirective): void {
    this.openMenu = menu;
    document.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
  }

  public onHidden(): void {
    this.openMenu = null;
    document.removeEventListener('scroll', this.onScroll, { capture: true });
  }

  public select(item: ISymplContextualMenuItem): void {
    if (item?.disabled) {
      return;
    }
    this.selected.emit(item.key);
  }

  /** Item icons arrive as `'pi si-copy'` (the Alloy menu's format); render the Alloy icon class alone. */
  public iconClass(icon: string | undefined): string {
    const name = (icon ?? '').split(/\s+/).find((cls) => cls.startsWith('si-'));
    return name ? `si si-sm ${name}` : '';
  }

  public ngOnDestroy(): void {
    this.onHidden();
  }
}
