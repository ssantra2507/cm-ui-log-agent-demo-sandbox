import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FacilityAccessGridComponent, FacilityAccessColumnKey } from './facility-access-grid.component';
import { PermissionAccessGridComponent } from '../../../shared-components/permission-access-grid/permission-access-grid.component';

describe('FacilityAccessGridComponent', () => {
  let component: FacilityAccessGridComponent;
  let fixture: ComponentFixture<FacilityAccessGridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FacilityAccessGridComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(FacilityAccessGridComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // default label and input defaults
    it('should default label to "Facilities" and the rest of the inputs to their empty state', () => {
      expect(component.label).toBe('Facilities');
      expect(component.items).toEqual([]);
      expect(component.selection).toEqual({});
      expect(component.allFlags).toEqual({});
      expect(component.disabled).toBeFalse();
      expect(component.useVirtualScroll).toBeTrue();
    });

    // fixed Entry/Inquiry/Reporting column set, all with the All-flag on
    it('should expose the fixed Entry/Inquiry/Reporting column set with hasAllFlag true', () => {
      expect((component as any).columns).toEqual([
        { key: FacilityAccessColumnKey.Entry, label: 'Entry', hasAllFlag: true },
        { key: FacilityAccessColumnKey.Inquiry, label: 'Inquiry', hasAllFlag: true },
        { key: FacilityAccessColumnKey.Reporting, label: 'Reporting', hasAllFlag: true },
      ]);
    });
  });

  describe('TEMPLATE WIRING', () => {
    // the component passes its inputs straight through to the inner permission grid
    it('should pass label, items, selection, allFlags and disabled through to cm-permission-access-grid', () => {
      component.label = 'My Facilities';
      component.items = [{ OID: 1, Name: 'Facility A', Code: 'FA' }] as any;
      component.selection = { Entry: [1] };
      component.allFlags = { Entry: true };
      component.disabled = true;
      fixture.detectChanges();

      const child = fixture.debugElement.query(By.directive(PermissionAccessGridComponent))
        .componentInstance as PermissionAccessGridComponent;
      expect(child.label).toBe('My Facilities');
      expect(child.disabled).toBeTrue();
      expect((child as any).isAllChecked(FacilityAccessColumnKey.Entry)).toBeTrue();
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
