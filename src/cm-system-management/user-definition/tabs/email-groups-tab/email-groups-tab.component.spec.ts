import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UserDefinitionEmailGroupsTabComponent } from './email-groups-tab.component';

describe('UserDefinitionEmailGroupsTabComponent', () => {
  let component: UserDefinitionEmailGroupsTabComponent;
  let fixture: ComponentFixture<UserDefinitionEmailGroupsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UserDefinitionEmailGroupsTabComponent],
      providers: [{ provide: BsModalService, useValue: {} }],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionEmailGroupsTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({ EmailGroupOIDs: new UntypedFormControl([]) });
  });

  describe('INITIAL STATE', () => {
    // default input
    it('should default emailGroups to an empty array', () => {
      expect(component.emailGroups).toEqual([]);
    });
  });

  describe('onEmailGroupsChange', () => {
    // sets the control value and marks it dirty
    it('should set EmailGroupOIDs and mark it dirty', () => {
      component['onEmailGroupsChange']([1, 2, 3]);
      const control = component.theForm.get('EmailGroupOIDs');
      expect(control.value).toEqual([1, 2, 3]);
      expect(control.dirty).toBeTrue();
    });

    // missing control is a no-op guard
    it('should do nothing when the EmailGroupOIDs control does not exist', () => {
      component.theForm = new UntypedFormGroup({});
      expect(() => component['onEmailGroupsChange']([1])).not.toThrow();
    });
  });

  describe('rendering', () => {
    // template renders without error with a populated form
    it('should render without error', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });
  });
});
