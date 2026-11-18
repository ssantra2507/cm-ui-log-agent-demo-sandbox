import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionSystemTabComponent } from './system-tab.component';

const buildForm = (systemManager = false, securityOIDs: number[] = []) =>
  new UntypedFormGroup({
    SystemManager: new UntypedFormControl(systemManager),
    SecurityOIDs: new UntypedFormControl(securityOIDs),
  });

const buildFormWithEA = (allowEmergencyAccess = false) =>
  new UntypedFormGroup({
    SystemManager: new UntypedFormControl(false),
    SecurityOIDs: new UntypedFormControl([]),
    AllowEmergencyAccess: new UntypedFormControl(allowEmergencyAccess),
  });

describe('UserDefinitionSystemTabComponent', () => {
  let component: UserDefinitionSystemTabComponent;
  let fixture: ComponentFixture<UserDefinitionSystemTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionSystemTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionSystemTabComponent);
    component = fixture.componentInstance;
  });

  function setTree(visibleOIDs: number[]): void {
    (component as any).tree = { visibleSecurityOIDs: () => visibleOIDs };
  }

  describe('onSecuritiesChange', () => {
    // missing control guard
    it('should do nothing when the SecurityOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onSecuritiesChange']([1])).not.toThrow();
    });

    // writes the control and marks it dirty regardless of System Manager state
    it('should set SecurityOIDs and mark it dirty', () => {
      component.theForm = buildForm(false);
      component['onSecuritiesChange']([1, 2]);
      expect(component.theForm.get('SecurityOIDs').value).toEqual([1, 2]);
      expect(component.theForm.get('SecurityOIDs').dirty).toBeTrue();
    });

    // System Manager not checked -> no further action on that control
    it('should leave System Manager untouched when it is not checked', () => {
      component.theForm = buildForm(false);
      component['onSecuritiesChange']([1]);
      expect(component.theForm.get('SystemManager').dirty).toBeFalse();
    });

    // System Manager checked and every visible OID is still granted -> stays checked
    it('should leave System Manager checked when every visible security is still granted', () => {
      component.theForm = buildForm(true);
      setTree([1, 2]);
      component['onSecuritiesChange']([1, 2, 3]);
      expect(component.theForm.get('SystemManager').value).toBeTrue();
      expect(component.theForm.get('SystemManager').dirty).toBeFalse();
    });

    // System Manager checked and a visible OID was revoked -> unchecks and marks dirty
    it('should uncheck and dirty System Manager when a visible security was revoked', () => {
      component.theForm = buildForm(true);
      setTree([1, 2]);
      component['onSecuritiesChange']([1]);
      expect(component.theForm.get('SystemManager').value).toBeFalse();
      expect(component.theForm.get('SystemManager').dirty).toBeTrue();
    });
  });

  describe('onSystemManagerToggle', () => {
    // unchecked -> no-op, ticks are left in place
    it('should do nothing when System Manager is not checked', () => {
      component.theForm = buildForm(false, [5]);
      setTree([1, 2, 3]);
      component['onSystemManagerToggle']();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([5]);
      expect(component.theForm.get('SecurityOIDs').dirty).toBeFalse();
    });

    // checked -> grants every visible security and marks dirty
    it('should grant every visible security and mark dirty when checked', () => {
      component.theForm = buildForm(true, []);
      setTree([1, 2, 3]);
      component['onSystemManagerToggle']();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([1, 2, 3]);
      expect(component.theForm.get('SecurityOIDs').dirty).toBeTrue();
    });

    // tree not yet built -> no visible OIDs -> no write
    it('should do nothing when the tree has not built yet', () => {
      component.theForm = buildForm(true, []);
      (component as any).tree = undefined;
      component['onSystemManagerToggle']();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([]);
      expect(component.theForm.get('SecurityOIDs').dirty).toBeFalse();
    });
  });

  describe('syncSelectAllOnLoad (via refreshTrigger)', () => {
    // System Manager not checked -> no-op
    it('should do nothing when System Manager is not checked', fakeAsync(() => {
      component.theForm = buildForm(false, []);
      setTree([1, 2]);
      component.refreshTrigger = 1;
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([]);
    }));

    // System Manager checked but SecurityOIDs already populated -> leaves it alone
    it('should leave SecurityOIDs alone when it already has entries', fakeAsync(() => {
      component.theForm = buildForm(true, [9]);
      setTree([1, 2]);
      component.refreshTrigger = 1;
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([9]);
    }));

    // System Manager checked, SecurityOIDs empty -> grants every visible security without marking dirty
    it('should grant every visible security without marking dirty when SecurityOIDs is empty', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([1, 2, 3]);
      component.refreshTrigger = 1;
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([1, 2, 3]);
      expect(component.theForm.get('SecurityOIDs').dirty).toBeFalse();
    }));

    // a non-positive refreshTrigger does not schedule anything
    it('should not schedule a sync for a non-positive refreshTrigger', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([1, 2, 3]);
      component.refreshTrigger = 0;
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([]);
    }));
  });

  describe('ngOnChanges', () => {
    // a change to securities or treeDefinitions re-triggers the select-all sync
    it('should re-run the select-all sync when securities changes', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([4, 5]);
      component.ngOnChanges({ securities: {} as any });
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([4, 5]);
    }));

    // a change to treeDefinitions also re-triggers it
    it('should re-run the select-all sync when treeDefinitions changes', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([6]);
      component.ngOnChanges({ treeDefinitions: {} as any });
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([6]);
    }));

    // an unrelated change does not schedule anything
    it('should not schedule a sync for an unrelated change', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([6]);
      component.ngOnChanges({ hasPasswordSecurityOnly: {} as any });
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([]);
    }));
  });

  describe('ngOnChanges — isDistributedEARole lock (CF-014)', () => {
    // CF-014: a [disabled] attribute binding on a formControlName'd element is inert under reactive forms —
    // the control must be disabled directly, which is why this path exists instead of relying on the template.

    // isDistributedEARole becomes true -> the AllowEmergencyAccess control is disabled directly
    it('should disable the AllowEmergencyAccess control when isDistributedEARole becomes true', () => {
      component.theForm = buildFormWithEA(true);
      component.isDistributedEARole = true;
      component.ngOnChanges({ isDistributedEARole: {} as any });
      expect(component.theForm.get('AllowEmergencyAccess').disabled).toBeTrue();
    });

    // isDistributedEARole false and not in inquiry mode -> the control is (re-)enabled
    it('should enable the AllowEmergencyAccess control when isDistributedEARole becomes false and not in inquiry mode', () => {
      component.theForm = buildFormWithEA(false);
      component.theForm.get('AllowEmergencyAccess').disable();
      component.isDistributedEARole = false;
      component.isInquiry = false;
      component.ngOnChanges({ isDistributedEARole: {} as any });
      expect(component.theForm.get('AllowEmergencyAccess').disabled).toBeFalse();
    });

    // isDistributedEARole false but the form is in inquiry mode -> stays disabled, inquiry mode wins
    it('should leave the AllowEmergencyAccess control disabled when isDistributedEARole is false but isInquiry is true', () => {
      component.theForm = buildFormWithEA(false);
      component.theForm.get('AllowEmergencyAccess').disable();
      component.isDistributedEARole = false;
      component.isInquiry = true;
      component.ngOnChanges({ isDistributedEARole: {} as any });
      expect(component.theForm.get('AllowEmergencyAccess').disabled).toBeTrue();
    });

    // missing control guard — no AllowEmergencyAccess control on the form (e.g. still loading) -> no throw
    it('should do nothing when the AllowEmergencyAccess control does not exist', () => {
      component.theForm = buildForm(false);
      component.isDistributedEARole = true;
      expect(() => component.ngOnChanges({ isDistributedEARole: {} as any })).not.toThrow();
    });

    // a change unrelated to isDistributedEARole does not touch the control's enabled state
    it('should not touch AllowEmergencyAccess when an unrelated input changes', () => {
      component.theForm = buildFormWithEA(true);
      component.isDistributedEARole = true;
      component.ngOnChanges({ isDistributedEARole: {} as any });
      component.theForm.get('AllowEmergencyAccess').enable();
      component.ngOnChanges({ hasPasswordSecurityOnly: {} as any });
      expect(component.theForm.get('AllowEmergencyAccess').disabled).toBeFalse();
    });
  });

  describe('ngAfterViewInit', () => {
    // runs the select-all sync one time after the view initializes
    it('should run the select-all sync after view init', fakeAsync(() => {
      component.theForm = buildForm(true, []);
      setTree([7, 8]);
      (component as any).dictMultrComponents = [];
      (component as any).multitextComponents = [];
      component.ngAfterViewInit();
      tick();
      expect(component.theForm.get('SecurityOIDs').value).toEqual([7, 8]);
    }));
  });
});