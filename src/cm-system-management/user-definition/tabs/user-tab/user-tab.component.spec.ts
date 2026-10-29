import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionUserTabComponent } from './user-tab.component';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';

describe('UserDefinitionUserTabComponent', () => {
  let component: UserDefinitionUserTabComponent;
  let fixture: ComponentFixture<UserDefinitionUserTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionUserTabComponent],
      providers: [
        { provide: BsModalService, useValue: {} },
        { provide: UserDefinitionService, useValue: jasmine.createSpyObj('UserDefinitionService', []) },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionUserTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({
      RoleOIDs: new UntypedFormControl([]),
      DashboardOIDs: new UntypedFormControl([]),
      UserOIDs: new UntypedFormControl([]),
    });
  });

  describe('INITIAL STATE', () => {
    // default inputs
    it('should default context to "U" and the lookup inputs to empty arrays', () => {
      expect(component.context).toBe('U');
      expect(component.isNetworkAuthEnabled).toBeFalse();
      expect(component.roles).toEqual([]);
      expect(component.dashboards).toEqual([]);
      expect(component.users).toEqual([]);
    });
  });

  describe('onRolesChange / onDashboardsChange / onUsersChange', () => {
    // each writes its own control and marks it dirty
    it('should set RoleOIDs and mark it dirty', () => {
      component['onRolesChange']([1, 2]);
      expect(component.theForm.get('RoleOIDs').value).toEqual([1, 2]);
      expect(component.theForm.get('RoleOIDs').dirty).toBeTrue();
    });

    it('should set DashboardOIDs and mark it dirty', () => {
      component['onDashboardsChange']([3]);
      expect(component.theForm.get('DashboardOIDs').value).toEqual([3]);
      expect(component.theForm.get('DashboardOIDs').dirty).toBeTrue();
    });

    it('should set UserOIDs and mark it dirty', () => {
      component['onUsersChange']([4, 5]);
      expect(component.theForm.get('UserOIDs').value).toEqual([4, 5]);
      expect(component.theForm.get('UserOIDs').dirty).toBeTrue();
    });

    // missing control guard, shared by setValue
    it('should do nothing when the target control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onRolesChange']([1])).not.toThrow();
    });
  });
});
