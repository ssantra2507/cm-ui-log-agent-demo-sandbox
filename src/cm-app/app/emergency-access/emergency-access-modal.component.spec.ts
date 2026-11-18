import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { HelpService } from 'src/cm-help/service/help.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { AccessLogService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EmergencyAccessModalComponent } from './emergency-access-modal.component';

describe('EmergencyAccessModalComponent', () => {
  let component: EmergencyAccessModalComponent;
  let fixture: ComponentFixture<EmergencyAccessModalComponent>;

  const modalRefMock = { hide: jasmine.createSpy('hide') };
  const authenticationServiceMock = {
    activateEmergencyAccess: jasmine.createSpy('activateEmergencyAccess'),
    endEmergencyAccess: jasmine.createSpy('endEmergencyAccess'),
    applyEmergencyAccessResult: jasmine.createSpy('applyEmergencyAccessResult'),
  };
  const accessLogServiceMock = {
    addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(1)),
  };
  const helpServiceMock = {
    loadHelpDocument: jasmine.createSpy('loadHelpDocument'),
  };
  const toastServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
  };
  // menu refresh after Activate/End ("refresh menu and sidebar after EA = TRUE") — menuUpdated$ must be a
  // real Subject, not a spy, since the component calls .next() on it directly.
  const menuServiceMock = {
    securityFilterMenus: jasmine.createSpy('securityFilterMenus'),
    menuUpdated$: new Subject<void>(),
  };

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    authenticationServiceMock.activateEmergencyAccess.calls.reset();
    authenticationServiceMock.endEmergencyAccess.calls.reset();
    authenticationServiceMock.applyEmergencyAccessResult.calls.reset();
    accessLogServiceMock.addAuditLog.calls.reset();
    accessLogServiceMock.addAuditLog.and.returnValue(of(1));
    helpServiceMock.loadHelpDocument.calls.reset();
    toastServiceMock.genericToast.calls.reset();
    menuServiceMock.securityFilterMenus.calls.reset();

    await TestBed.configureTestingModule({
      imports: [EmergencyAccessModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: MenuService, useValue: menuServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EmergencyAccessModalComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should default to activate mode, not blocked, and not saved', () => {
      expect(component.mode).toBe('activate');
      expect(component.blocked).toBeFalse();
      expect(component.saved).toBeFalse();
    });
  });

  describe('isActivate', () => {
    it('should be true when mode is "activate"', () => {
      component.mode = 'activate';
      expect(component.isActivate).toBeTrue();
    });

    it('should be false when mode is "end"', () => {
      component.mode = 'end';
      expect(component.isActivate).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should make Reason required when activating', () => {
      component.mode = 'activate';
      component.ngOnInit();
      component.form.controls.Reason.setValue('');
      expect(component.form.controls.Reason.valid).toBeFalse();
    });

    it('should leave Reason optional when ending', () => {
      component.mode = 'end';
      component.ngOnInit();
      component.form.controls.Reason.setValue('');
      expect(component.form.controls.Reason.valid).toBeTrue();
    });
  });

  describe('onOk', () => {
    it('should mark the form touched and stop when activating with an invalid form', () => {
      component.mode = 'activate';
      component.ngOnInit();
      spyOn(component.form, 'markAllAsTouched');
      component.onOk();
      expect(component.form.markAllAsTouched).toHaveBeenCalled();
      expect(accessLogServiceMock.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not require a reason when ending, even if the form is otherwise invalid-shaped', () => {
      component.mode = 'end';
      component.ngOnInit();
      authenticationServiceMock.endEmergencyAccess.and.returnValue(of({}));
      component.onOk();
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    });

    it('should log activation with the reason, then activate, apply the result, toast success, and hide', () => {
      component.mode = 'activate';
      component.ngOnInit();
      component.form.controls.Reason.setValue('Server outage');
      authenticationServiceMock.activateEmergencyAccess.and.returnValue(of({ SessionID: 'abc' }));
      component.onOk();

      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
      const loggedEntry = accessLogServiceMock.addAuditLog.calls.mostRecent().args[0];
      expect(loggedEntry.EmerAccessActivateorEnd).toBeTrue();
      expect(loggedEntry.EmergencyAccessReason).toBe('Server outage');
      expect(loggedEntry.EntryLog).toBeTrue();

      expect(authenticationServiceMock.activateEmergencyAccess).toHaveBeenCalledWith('Server outage');
      expect(authenticationServiceMock.applyEmergencyAccessResult).toHaveBeenCalledWith({ SessionID: 'abc' }, true);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Emergency Access activated', '', 'success');
      expect(component.saved).toBeTrue();
      expect(modalRefMock.hide).toHaveBeenCalled();
      // menus must refresh to reflect the newly-expanded security set, without a full page reload
      expect(menuServiceMock.securityFilterMenus).toHaveBeenCalled();
    });

    // the menu refresh fires on a successful call regardless of mode, so HeaderComponent re-renders the
    // mega-menu on both halves of the EA lifecycle, not just Activate
    it('should notify menuUpdated$ on a successful activate', () => {
      component.mode = 'activate';
      component.ngOnInit();
      component.form.controls.Reason.setValue('Server outage');
      authenticationServiceMock.activateEmergencyAccess.and.returnValue(of({ SessionID: 'abc' }));
      let notified = false;
      menuServiceMock.menuUpdated$.subscribe(() => (notified = true));
      component.onOk();
      expect(notified).toBeTrue();
    });

    it('should log ending with no reason, then end, apply the result, and toast success', () => {
      component.mode = 'end';
      component.ngOnInit();
      authenticationServiceMock.endEmergencyAccess.and.returnValue(of({ SessionID: 'xyz' }));
      component.onOk();

      const loggedEntry = accessLogServiceMock.addAuditLog.calls.mostRecent().args[0];
      expect(loggedEntry.EmerAccessActivateorEnd).toBeFalse();
      expect(loggedEntry.EmergencyAccessReason).toBe('');
      expect(loggedEntry.EntryLog).toBeFalse();

      expect(authenticationServiceMock.endEmergencyAccess).toHaveBeenCalled();
      expect(authenticationServiceMock.applyEmergencyAccessResult).toHaveBeenCalledWith({ SessionID: 'xyz' }, false);
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Emergency Access ended', '', 'success');
      expect(component.saved).toBeTrue();
      expect(modalRefMock.hide).toHaveBeenCalled();
      // menus must refresh back down on End too — not an Activate-only side effect
      expect(menuServiceMock.securityFilterMenus).toHaveBeenCalled();
    });

    it('should default reason to empty string when the Reason control value is nullish', () => {
      component.mode = 'end';
      component.ngOnInit();
      component.form.controls.Reason.setValue(null as unknown as string);
      authenticationServiceMock.endEmergencyAccess.and.returnValue(of({}));
      component.onOk();
      const loggedEntry = accessLogServiceMock.addAuditLog.calls.mostRecent().args[0];
      expect(loggedEntry.EmergencyAccessReason).toBe('');
    });

    it('should toast the server error message and keep the modal open on activation failure', () => {
      component.mode = 'activate';
      component.ngOnInit();
      component.form.controls.Reason.setValue('Reason');
      const err = new HttpErrorResponse({ error: { Error: 'Already active' } });
      authenticationServiceMock.activateEmergencyAccess.and.returnValue(throwError(() => err));
      component.onOk();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Already active', '', 'error');
      expect(component.saved).toBeFalse();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
      // a failed activation must not refresh menus — there is no new security set to reflect
      expect(menuServiceMock.securityFilterMenus).not.toHaveBeenCalled();
    });

    it('should fall back to a generic activating-failure message when the server has none', () => {
      component.mode = 'activate';
      component.ngOnInit();
      component.form.controls.Reason.setValue('Reason');
      authenticationServiceMock.activateEmergencyAccess.and.returnValue(throwError(() => new HttpErrorResponse({})));
      component.onOk();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Problem activating Emergency Access.  Please try again.',
        '',
        'error'
      );
    });

    it('should fall back to a generic ending-failure message when the server has none', () => {
      component.mode = 'end';
      component.ngOnInit();
      authenticationServiceMock.endEmergencyAccess.and.returnValue(throwError(() => new HttpErrorResponse({})));
      component.onOk();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Problem ending Emergency Access.  Please try again.',
        '',
        'error'
      );
    });
  });

  describe('ngAfterViewInit native input debounce', () => {
    let textarea: HTMLTextAreaElement;

    beforeEach(() => {
      jasmine.clock().install();
      textarea = document.createElement('textarea');
      const wrapper = document.createElement('div');
      wrapper.appendChild(textarea);
      component.mode = 'activate';
      component.ngOnInit();
      (component as unknown as { reasonFieldRef: { nativeElement: HTMLElement } }).reasonFieldRef = {
        nativeElement: wrapper,
      };
      // avoid rendering the real view (its cm-comment pulls in providers this spec's TestBed doesn't set up)
      spyOn((component as unknown as { cdr: { detectChanges: () => void } }).cdr, 'detectChanges');
    });

    afterEach(() => {
      jasmine.clock().uninstall();
    });

    it('should not update the form control until 150ms after the last keystroke', () => {
      component.ngAfterViewInit();
      textarea.value = 'a';
      textarea.dispatchEvent(new Event('input'));

      jasmine.clock().tick(100);
      expect(component.form.controls.Reason.value).toBe('');

      jasmine.clock().tick(50);
      expect(component.form.controls.Reason.value).toBe('a');
    });

    it('should collapse a burst of keystrokes within the debounce window into a single update', () => {
      component.ngAfterViewInit();
      textarea.value = 'a';
      textarea.dispatchEvent(new Event('input'));
      jasmine.clock().tick(50);
      textarea.value = 'ab';
      textarea.dispatchEvent(new Event('input'));
      jasmine.clock().tick(50);
      textarea.value = 'abc';
      textarea.dispatchEvent(new Event('input'));

      jasmine.clock().tick(100);
      expect(component.form.controls.Reason.value).toBe('');

      jasmine.clock().tick(50);
      expect(component.form.controls.Reason.value).toBe('abc');
    });

    it('should stop updating the form control once destroyed, even if the debounce timer was pending', () => {
      component.ngAfterViewInit();
      textarea.value = 'a';
      textarea.dispatchEvent(new Event('input'));
      component.ngOnDestroy();

      jasmine.clock().tick(150);
      expect(component.form.controls.Reason.value).toBe('');
    });

    it('should remove the native input listener on destroy so further input events are ignored', () => {
      component.ngAfterViewInit();
      component.ngOnDestroy();
      textarea.value = 'a';
      textarea.dispatchEvent(new Event('input'));

      jasmine.clock().tick(150);
      expect(component.form.controls.Reason.value).toBe('');
    });
  });

  describe('onClose', () => {
    it('should clear saved and hide the modal', () => {
      component.saved = true;
      component.onClose();
      expect(component.saved).toBeFalse();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });
  });

  describe('onHelp', () => {
    it('should load the help document when the help service is available', () => {
      component.onHelp();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });
});