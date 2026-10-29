import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BsDropdownModule } from 'ngx-bootstrap/dropdown';
import { RowActionMenuComponent } from './row-action-menu.component';

describe('RowActionMenuComponent', () => {
  let fixture: ComponentFixture<RowActionMenuComponent>;
  let component: RowActionMenuComponent;

  const items = [
    { text: 'Duplicate row', icon: 'pi si-copy', key: 'CloneRow', disabled: false },
    { text: 'Delete row', icon: 'pi si-trash-2', key: 'Delete', disabled: true },
  ];

  const toggle = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('.cm-fd-row-action-menu__toggle') as HTMLButtonElement;
  const menuItems = (): HTMLButtonElement[] =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('.cm-fd-row-action-menu__item'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [RowActionMenuComponent],
      imports: [BsDropdownModule, NoopAnimationsModule],
    }).compileComponents();

    fixture = TestBed.createComponent(RowActionMenuComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('menuId', 'rowMenu0');
    fixture.componentRef.setInput('testId', 'row-menu-0');
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders only the toggle while closed — no list in the DOM', () => {
    expect(toggle()).toBeTruthy();
    expect(toggle().id).toBe('rowMenu0');
    expect(toggle().getAttribute('data-testid')).toBe('row-menu-0');
    expect(menuItems().length).toBe(0);
  });

  it('opens the list in body on toggle click and reflects aria-expanded', async () => {
    toggle().click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(menuItems().map((b) => b.textContent.trim())).toEqual(['Duplicate row', 'Delete row']);
    expect(menuItems()[0].getAttribute('data-testid')).toBe('row-menu-0-CloneRow');
    expect(menuItems()[1].disabled).toBeTrue();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
  });

  it('emits the item key on select', () => {
    const emitted: Array<string | number> = [];
    component.selected.subscribe((key) => emitted.push(key));
    component.select(items[0]);
    expect(emitted).toEqual(['CloneRow']);
  });

  it('does not emit for a disabled item', () => {
    const spy = jasmine.createSpy('selected');
    component.selected.subscribe(spy);
    component.select(items[1]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('maps the Alloy menu icon format to the si icon class', () => {
    expect(component.iconClass('pi si-copy')).toBe('si si-sm si-copy');
    expect(component.iconClass(undefined)).toBe('');
  });

  it('closes an open menu on an outside scroll and stops listening once hidden', () => {
    const menu = jasmine.createSpyObj('BsDropdownDirective', ['hide']);
    const remove = spyOn(document, 'removeEventListener').and.callThrough();
    component.onShown(menu);
    document.body.dispatchEvent(new Event('scroll'));
    expect(menu.hide).toHaveBeenCalled();

    component.onHidden();
    expect(remove).toHaveBeenCalledWith('scroll', jasmine.any(Function), { capture: true });
  });
});
