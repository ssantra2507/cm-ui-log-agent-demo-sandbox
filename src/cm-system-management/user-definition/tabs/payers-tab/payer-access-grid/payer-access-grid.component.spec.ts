import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { PayerAccessGridComponent, PayerAccessColumnKey } from './payer-access-grid.component';
import { PermissionAccessGridComponent } from '../../../shared-components/permission-access-grid/permission-access-grid.component';

describe('PayerAccessGridComponent', () => {
  let component: PayerAccessGridComponent;
  let fixture: ComponentFixture<PayerAccessGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PayerAccessGridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerAccessGridComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // default label and input defaults
    it('should default label to "Payers" and the rest of the inputs to their empty state', () => {
      expect(component.label).toBe('Payers');
      expect(component.items).toEqual([]);
      expect(component.selection).toEqual({});
      expect(component.allFlags).toEqual({});
      expect(component.disabled).toBeFalse();
    });

    // fixed Entry/Inquiry column set only — no Reporting column
    it('should expose the fixed Entry/Inquiry column set with hasAllFlag true and no Reporting column', () => {
      expect((component as any).columns).toEqual([
        { key: PayerAccessColumnKey.Entry, label: 'Entry', hasAllFlag: true },
        { key: PayerAccessColumnKey.Inquiry, label: 'Inquiry', hasAllFlag: true },
      ]);
    });
  });

  describe('TEMPLATE WIRING', () => {
    // the component passes its inputs straight through to the inner permission grid
    it('should pass label, items, selection, allFlags and disabled through to cm-permission-access-grid', () => {
      component.label = 'My Payers';
      component.items = [{ OID: 1, Name: 'Payer A', Code: 'PA' }] as any;
      component.selection = { Entry: [1] };
      component.allFlags = { Entry: true };
      component.disabled = true;
      fixture.detectChanges();

      const child = fixture.debugElement.query(By.directive(PermissionAccessGridComponent))
        .componentInstance as PermissionAccessGridComponent;
      expect(child.label).toBe('My Payers');
      expect(child.disabled).toBeTrue();
      expect((child as any).isAllChecked(PayerAccessColumnKey.Entry)).toBeTrue();
    });

    // the inner grid's accessChange is re-emitted as this component's own accessChange
    it('should re-emit accessChange events from the inner permission grid', () => {
      fixture.detectChanges();
      const child = fixture.debugElement.query(By.directive(PermissionAccessGridComponent))
        .componentInstance as PermissionAccessGridComponent;

      let emitted: unknown = null;
      component.accessChange.subscribe((event) => (emitted = event));

      const payload = { selection: { Entry: [1] }, allFlags: { Entry: true } };
      child.accessChange.emit(payload);

      expect(emitted).toEqual(payload);
    });
  });
});
