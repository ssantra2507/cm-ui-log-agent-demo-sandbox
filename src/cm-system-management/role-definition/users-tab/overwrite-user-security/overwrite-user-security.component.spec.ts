import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError, Subject } from 'rxjs';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';
import { OverwriteUserSecurityComponent } from './overwrite-user-security.component';

describe('OverwriteUserSecurityComponent', () => {
  let component: OverwriteUserSecurityComponent;
  let fixture: ComponentFixture<OverwriteUserSecurityComponent>;
  let modalServiceSpy: jasmine.SpyObj<BsModalService>;
  let roleMaintenanceServiceSpy: jasmine.SpyObj<RoleMaintenanceService>;
  let toastServiceSpy: jasmine.SpyObj<ToastNotificationService>;
  let onHiddenSubject: Subject<void>;

  beforeEach(async () => {
    onHiddenSubject = new Subject<void>();
    modalServiceSpy = jasmine.createSpyObj('BsModalService', ['show'], { onHidden: onHiddenSubject });
    roleMaintenanceServiceSpy = jasmine.createSpyObj('RoleMaintenanceService', ['resetSingleRoleSecurity']);
    toastServiceSpy = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']);

    await TestBed.configureTestingModule({
      imports: [OverwriteUserSecurityComponent],
      providers: [
        { provide: BsModalService, useValue: modalServiceSpy },
        { provide: RoleMaintenanceService, useValue: roleMaintenanceServiceSpy },
        { provide: ToastNotificationService, useValue: toastServiceSpy },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(OverwriteUserSecurityComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    // default @Input values before anything is set
    it('should default roleName to empty string, disabled to false, and processing to false', () => {
      expect(component.roleName).toBe('');
      expect(component.disabled).toBeFalse();
      expect(component.processing).toBeFalse();
    });
  });

  describe('confirmOverwrite', () => {
    // opens the confirmation modal with the role name interpolated into the message
    it('should open the confirmation modal with the role name in the message', () => {
      component.roleName = 'Pharmacist';
      modalServiceSpy.show.and.returnValue({ content: {} } as any);

      component.confirmOverwrite();

      expect(modalServiceSpy.show).toHaveBeenCalled();
      const options = modalServiceSpy.show.calls.mostRecent().args[1] as any;
      expect(options.initialState.message).toContain('Pharmacist');
    });

    // confirming (formclosed + formsaved true) triggers the actual reset
    it('should execute the overwrite when the modal reports formclosed and formsaved', () => {
      component.roleID = 'PHARM';
      modalServiceSpy.show.and.returnValue({ content: { formclosed: true, formsaved: true } } as any);
      roleMaintenanceServiceSpy.resetSingleRoleSecurity.and.returnValue(
        of({ AffectedRoleCount: 1, AffectedUserCount: 5 } as any)
      );

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).toHaveBeenCalledWith('PHARM');
    });

    // cancelling (formsaved false) must not trigger the reset
    it('should not execute the overwrite when the modal is cancelled', () => {
      modalServiceSpy.show.and.returnValue({ content: { formclosed: true, formsaved: false } } as any);

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).not.toHaveBeenCalled();
    });

    // a modal result with no formclosed flag must not trigger the reset either
    it('should not execute the overwrite when the modal content reports no formclosed', () => {
      modalServiceSpy.show.and.returnValue({ content: { formsaved: true } } as any);

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).not.toHaveBeenCalled();
    });

    // missing content entirely (messageRef.content undefined) is handled without throwing
    it('should handle a missing content object on the modal ref without throwing', () => {
      modalServiceSpy.show.and.returnValue({} as any);

      expect(() => {
        component.confirmOverwrite();
        onHiddenSubject.next();
      }).not.toThrow();
      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).not.toHaveBeenCalled();
    });

    // the onHidden subscription unsubscribes itself after the first emission
    it('should only react to the first onHidden emission', () => {
      modalServiceSpy.show.and.returnValue({ content: { formclosed: true, formsaved: true } } as any);
      roleMaintenanceServiceSpy.resetSingleRoleSecurity.and.returnValue(
        of({ AffectedRoleCount: 1, AffectedUserCount: 5 } as any)
      );
      component.roleID = 'PHARM';

      component.confirmOverwrite();
      onHiddenSubject.next();
      onHiddenSubject.next();

      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).toHaveBeenCalledTimes(1);
    });
  });

  describe('executeOverwrite (private, via confirmOverwrite)', () => {
    beforeEach(() => {
      modalServiceSpy.show.and.returnValue({ content: { formclosed: true, formsaved: true } } as any);
    });

    // a blank roleID guard stops the reset before the service is called
    it('should not call the service when roleID is empty', () => {
      component.roleID = '';
      component.confirmOverwrite();
      onHiddenSubject.next();
      expect(roleMaintenanceServiceSpy.resetSingleRoleSecurity).not.toHaveBeenCalled();
    });

    // a successful reset shows a success toast with the affected-user count and clears processing
    it('should show a success toast with the affected user count on success', () => {
      component.roleID = 'PHARM';
      component.roleName = 'Pharmacist';
      roleMaintenanceServiceSpy.resetSingleRoleSecurity.and.returnValue(
        of({ AffectedRoleCount: 1, AffectedUserCount: 7 } as any)
      );

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(toastServiceSpy.genericToast).toHaveBeenCalledWith(
        'User security overwritten',
        'Security reset for role "Pharmacist". 7 user(s) affected.',
        'success'
      );
      expect(component.processing).toBeFalse();
    });

    // processing flips true synchronously before the observable resolves
    it('should set processing true before the service call resolves', () => {
      component.roleID = 'PHARM';
      const resetSubject = new Subject<any>();
      roleMaintenanceServiceSpy.resetSingleRoleSecurity.and.returnValue(resetSubject.asObservable());

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(component.processing).toBeTrue();
      resetSubject.next({ AffectedRoleCount: 1, AffectedUserCount: 1 } as any);
      expect(component.processing).toBeFalse();
    });

    // a failed reset shows an error toast and clears processing
    it('should show an error toast and clear processing on failure', () => {
      component.roleID = 'PHARM';
      roleMaintenanceServiceSpy.resetSingleRoleSecurity.and.returnValue(throwError(() => new Error('boom')));

      component.confirmOverwrite();
      onHiddenSubject.next();

      expect(toastServiceSpy.ErrorToast).toHaveBeenCalledWith(
        'Overwrite failed',
        'An error occurred while resetting user security for this role.'
      );
      expect(component.processing).toBeFalse();
    });
  });
});
