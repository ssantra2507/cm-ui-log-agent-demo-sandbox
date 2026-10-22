import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { TypeaheadMatch } from 'ngx-bootstrap/typeahead';
import { UserDefinitionUserTabComponent } from './user-tab.component';
import { UserDefinitionService } from 'src/cm-services/system-management/user-definition.service';
import { UserDefinitionLookupItem } from 'src/cm-model/user-definition';

const makeUser = (OID: number, Name: string, Code: string): UserDefinitionLookupItem =>
  ({ OID, Name, Code } as UserDefinitionLookupItem);

describe('UserDefinitionUserTabComponent', () => {
  let component: UserDefinitionUserTabComponent;
  let fixture: ComponentFixture<UserDefinitionUserTabComponent>;
  let serviceSpy: jasmine.SpyObj<UserDefinitionService>;

  beforeEach(async () => {
    serviceSpy = jasmine.createSpyObj('UserDefinitionService', ['getLookup']);
    serviceSpy.getLookup.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [UserDefinitionUserTabComponent],
      providers: [
        { provide: BsModalService, useValue: {} },
        { provide: UserDefinitionService, useValue: serviceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserDefinitionUserTabComponent);
    component = fixture.componentInstance;
    component.theForm = new UntypedFormGroup({
      RoleOIDs: new UntypedFormControl([]),
      DashboardOIDs: new UntypedFormControl([]),
      UserOIDs: new UntypedFormControl([]),
      NetworkID: new UntypedFormControl(''),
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

  describe('onNetworkUserSearch', () => {
    beforeEach(() => {
      (component as any).validNetworkUsers = [makeUser(1, 'Jane Doe', 'JDOE'), makeUser(2, 'John Roe', 'JROE')];
    });

    // filters by Name containing the search term (case-insensitive)
    it('should filter cached users by Name', () => {
      component['onNetworkUserSearch']({ target: { value: 'jane' } } as unknown as Event);
      let emitted: UserDefinitionLookupItem[] = [];
      (component as any).networkUsers$.subscribe((users: UserDefinitionLookupItem[]) => (emitted = users));
      expect(emitted).toEqual([makeUser(1, 'Jane Doe', 'JDOE')]);
    });

    // filters by Code containing the search term
    it('should filter cached users by Code', () => {
      component['onNetworkUserSearch']({ target: { value: 'jroe' } } as unknown as Event);
      let emitted: UserDefinitionLookupItem[] = [];
      (component as any).networkUsers$.subscribe((users: UserDefinitionLookupItem[]) => (emitted = users));
      expect(emitted).toEqual([makeUser(2, 'John Roe', 'JROE')]);
    });

    // resets the no-results flag
    it('should reset noNetworkUserResult', () => {
      component['noNetworkUserResult'] = true;
      component['onNetworkUserSearch']({ target: { value: '' } } as unknown as Event);
      expect(component['noNetworkUserResult']).toBeFalse();
    });
  });

  describe('onNetworkUserFocus', () => {
    // loads and caches the full list on success
    it('should load and cache the full network user list', () => {
      serviceSpy.getLookup.and.returnValue(of([makeUser(1, 'Jane Doe', 'JDOE')]));
      component['onNetworkUserFocus']();
      let emitted: UserDefinitionLookupItem[] = [];
      (component as any).networkUsers$.subscribe((users: UserDefinitionLookupItem[]) => (emitted = users));
      expect(emitted).toEqual([makeUser(1, 'Jane Doe', 'JDOE')]);
      expect((component as any).validNetworkUsers).toEqual([makeUser(1, 'Jane Doe', 'JDOE')]);
    });

    // a failed lookup degrades to an empty list rather than propagating the error
    it('should degrade to an empty list when the lookup errors', () => {
      serviceSpy.getLookup.and.returnValue(throwError(() => new Error('boom')));
      component['onNetworkUserFocus']();
      let emitted: UserDefinitionLookupItem[] = [];
      (component as any).networkUsers$.subscribe((users: UserDefinitionLookupItem[]) => (emitted = users));
      expect(emitted).toEqual([]);
    });

    // resets the no-results flag
    it('should reset noNetworkUserResult', () => {
      component['noNetworkUserResult'] = true;
      component['onNetworkUserFocus']();
      expect(component['noNetworkUserResult']).toBeFalse();
    });
  });

  describe('onNetworkUserSelect', () => {
    // a selected match writes its Code into NetworkID
    it('should write the selected match Code into NetworkID', () => {
      component['onNetworkUserSelect']({ item: makeUser(1, 'Jane Doe', 'JDOE') } as TypeaheadMatch);
      expect(component.theForm.get('NetworkID').value).toBe('JDOE');
    });

    // an event without an item does not touch the control
    it('should not touch NetworkID when the event has no item', () => {
      component['onNetworkUserSelect']({ item: undefined } as unknown as TypeaheadMatch);
      expect(component.theForm.get('NetworkID').value).toBe('');
    });

    // always resets the no-results flag
    it('should reset noNetworkUserResult regardless of item presence', () => {
      component['noNetworkUserResult'] = true;
      component['onNetworkUserSelect']({ item: undefined } as unknown as TypeaheadMatch);
      expect(component['noNetworkUserResult']).toBeFalse();
    });
  });

  describe('onNetworkUserNoResults', () => {
    beforeEach(() => {
      (component as any).networkIdInput = { nativeElement: { value: 'typed-text' } };
    });

    // event true + non-empty input -> shows no-results
    it('should show no-results when the event is true and the input has text', () => {
      component['onNetworkUserNoResults'](true);
      expect(component['noNetworkUserResult']).toBeTrue();
    });

    // event false -> never shows no-results
    it('should not show no-results when the event is false', () => {
      component['onNetworkUserNoResults'](false);
      expect(component['noNetworkUserResult']).toBeFalse();
    });

    // event true but the input is empty -> does not show no-results
    it('should not show no-results when the input is empty', () => {
      (component as any).networkIdInput = { nativeElement: { value: '' } };
      component['onNetworkUserNoResults'](true);
      expect(component['noNetworkUserResult']).toBeFalse();
    });
  });

  describe('onNetworkUserBlur', () => {
    beforeEach(() => {
      (component as any).validNetworkUsers = [makeUser(1, 'Jane Doe', 'JDOE')];
    });

    // empty value is valid as-is (user cleared it) — no-op
    it('should do nothing when the field is empty', () => {
      component.theForm.get('NetworkID').setValue('');
      component['onNetworkUserBlur']();
      expect(component.theForm.get('NetworkID').value).toBe('');
    });

    // a value present in the valid list is left alone
    it('should leave a valid NetworkID untouched', () => {
      component.theForm.get('NetworkID').setValue('JDOE');
      component['onNetworkUserBlur']();
      expect(component.theForm.get('NetworkID').value).toBe('JDOE');
    });

    // a value absent from the valid list is cleared
    it('should clear an invalid NetworkID', () => {
      component.theForm.get('NetworkID').setValue('BOGUS');
      component['onNetworkUserBlur']();
      expect(component.theForm.get('NetworkID').value).toBeNull();
    });

    // always resets the no-results flag
    it('should reset noNetworkUserResult', () => {
      component['noNetworkUserResult'] = true;
      component.theForm.get('NetworkID').setValue('JDOE');
      component['onNetworkUserBlur']();
      expect(component['noNetworkUserResult']).toBeFalse();
    });
  });

  describe('clearNetworkId', () => {
    // clears the field directly
    it('should clear NetworkID', () => {
      component.theForm.get('NetworkID').setValue('JDOE');
      component['clearNetworkId']();
      expect(component.theForm.get('NetworkID').value).toBeNull();
    });
  });
});
