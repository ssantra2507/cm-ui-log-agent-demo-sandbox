import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { WorklistSecurityTreeComponent } from './worklist-security-tree.component';
import { SystemSecurityTreeComponent } from '../../system-tab/system-security-tree/system-security-tree.component';

describe('WorklistSecurityTreeComponent', () => {
  let component: WorklistSecurityTreeComponent;
  let fixture: ComponentFixture<WorklistSecurityTreeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorklistSecurityTreeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(WorklistSecurityTreeComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // defaults before any input assignment
    it('should default every input to its empty/false state', () => {
      expect(component.securities).toEqual([]);
      expect(component.treeDefinitions).toEqual([]);
      expect(component.selectedSecurityOIDs).toEqual([]);
      expect(component.disabled).toBeFalse();
      expect(component.excludedNamePrefixes).toEqual([]);
    });
  });

  describe('TEMPLATE WIRING', () => {
    // inputs pass straight through to the inner system-security tree
    it('should pass securities, treeDefinitions, selectedSecurityOIDs and disabled through to cm-system-security-tree', () => {
      component.securities = [{ Security: { OID: 1, Name: 'A', Code: '' }, SubLevelSecurity: 'Y' }] as any;
      component.treeDefinitions = [{ ChildOID: 1, ChildName: 'A', ParentOID: 0 } as any];
      component.selectedSecurityOIDs = [1];
      component.disabled = true;
      fixture.detectChanges();

      const child = fixture.debugElement.query(By.directive(SystemSecurityTreeComponent))
        .componentInstance as SystemSecurityTreeComponent;
      expect(child.securities).toBe(component.securities);
      expect(child.treeDefinitions).toBe(component.treeDefinitions);
      expect(child.selectedSecurityOIDs).toEqual([1]);
      expect(child.disabled).toBeTrue();
    });

    // the inner tree's selectedSecurityOIDsChange output re-emits as this component's own
    it('should re-emit selectedSecurityOIDsChange from the inner tree', () => {
      fixture.detectChanges();
      const child = fixture.debugElement.query(By.directive(SystemSecurityTreeComponent))
        .componentInstance as SystemSecurityTreeComponent;

      let emitted: number[] | null = null;
      component.selectedSecurityOIDsChange.subscribe((oids) => (emitted = oids));
      child.selectedSecurityOIDsChange.emit([5, 6]);

      expect(emitted).toEqual([5, 6]);
    });

    // the inner tree's buildIncomplete output re-emits as this component's own
    it('should re-emit buildIncomplete from the inner tree', () => {
      fixture.detectChanges();
      const child = fixture.debugElement.query(By.directive(SystemSecurityTreeComponent))
        .componentInstance as SystemSecurityTreeComponent;

      let emitted: string | null = null;
      component.buildIncomplete.subscribe((name) => (emitted = name));
      child.buildIncomplete.emit('Ghost Node');

      expect(emitted).toBe('Ghost Node');
    });
  });

  describe('getSecurity', () => {
    // delegates to the inner tree once it has rendered
    it('should delegate to the inner tree once rendered', () => {
      fixture.detectChanges();
      const child = fixture.debugElement.query(By.directive(SystemSecurityTreeComponent))
        .componentInstance as SystemSecurityTreeComponent;
      spyOn(child, 'getSecurity').and.returnValue({ Security: { OID: 1, Name: 'A', Code: '' }, SubLevelSecurity: '0' } as any);

      expect(component.getSecurity(1)?.Security.Name).toBe('A');
      expect(child.getSecurity).toHaveBeenCalledWith(1);
    });

    // before the inner tree has rendered, there is nothing to delegate to
    it('should return undefined when the inner tree has not rendered yet', () => {
      expect(component.getSecurity(1)).toBeUndefined();
    });
  });
});
