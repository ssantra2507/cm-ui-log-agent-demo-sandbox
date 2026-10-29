import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsActionResult, DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES } from '../display-jobs.model';
import { DISPLAY_JOBS_MESSAGE_MAX_LENGTH, SendMessageModalComponent } from './send-message-modal.component';
import { SendMessageModalTestIds } from './send-message-modal.testids';

/**
 * Send Message (legacy `SystemManager/SendMessage.vb`, opened from `JobStatus.btnMessage_Click`).
 *
 * The highest-stakes behaviour on this dialog is the recipient scope: a mis-sent broadcast cannot be
 * undone. So the specs pin all three guards that keep the two intents apart —
 *   - `SessionId` is forced to 0 on a broadcast and to the real id otherwise;
 *   - a single-user send with a non-positive id is refused client-side before the POST;
 *   - `allUsers` is never a control, only an `initialState` value.
 *
 * Also covered: the 255-char truncation (the Alloy text area's `maxchar` does not block a paste), and the
 * CF-008 rule that success branches on `OK` alone — an empty `ErrorMessage` is not a success signal.
 */
describe('SendMessageModalComponent', () => {
  let component: SendMessageModalComponent;
  let fixture: ComponentFixture<SendMessageModalComponent>;
  let modalRefMock: jasmine.SpyObj<BsModalRef>;
  let displayJobsServiceMock: jasmine.SpyObj<DisplayJobsService>;
  let toastServiceMock: jasmine.SpyObj<ToastNotificationService>;

  /** Points `sendMessage()` at a synchronous result. */
  const sendReturns = (result: Partial<DisplayJobsActionResult>) =>
    displayJobsServiceMock.sendMessage.and.returnValue(
      of({ ErrorMessage: '', OK: true, ...result }) as Observable<never>
    );

  beforeEach(async () => {
    modalRefMock = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
    displayJobsServiceMock = jasmine.createSpyObj<DisplayJobsService>('DisplayJobsService', ['sendMessage']);
    toastServiceMock = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);
    sendReturns({ OK: true });

    await TestBed.configureTestingModule({
      imports: [SendMessageModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: DisplayJobsService, useValue: displayJobsServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SendMessageModalComponent);
    component = fixture.componentInstance;
    // The real CMValidators is used (the component declares it in its own `providers`), so the
    // noInvalidCacheCharacters rule under test here is the production one.
    component.ngOnInit();
  });

  /** Types a message through the control, so the valueChanges subscriber runs as it would in the UI. */
  const type = (value: string) => component.theForm.get('Message').setValue(value);

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the defaults. `allUsers` MUST default to false — a dialog opened without an explicit
    // broadcast flag must be a private message, never the other way round.
    it('should default to a single-user send', () => {
      const fresh = TestBed.createComponent(SendMessageModalComponent).componentInstance;

      expect(fresh.allUsers).toBeFalse();
      expect(fresh.sessionId).toBe(0);
      expect(fresh.userName).toBe('');
      expect(fresh.server).toBe('');
      expect(fresh.isBusy).toBeFalse();
      expect(fresh.errorMessage).toBe('');
    });

    // Verifies the exported cap matches the server's own, since it is mirrored client-side to avoid a 400.
    it('should cap the message at 255 characters', () => {
      expect(DISPLAY_JOBS_MESSAGE_MAX_LENGTH).toBe(255);
      expect(component['maxLength']).toBe(255);
    });

    // Verifies the shared test-id constants are used.
    it('should expose the shared test-id constants', () => {
      expect(component['testIds']).toBe(SendMessageModalTestIds);
    });

    // Verifies the form is built with the Message control and starts invalid (required).
    it('should build the form with a required Message control', () => {
      expect(component.theForm.get('Message')).toBeTruthy();
      expect(component.theForm.get('Message').value).toBe('');
      expect(component.theForm.invalid).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // GETTERS
  // ---------------------------------------------------------------------------------------------

  describe('dialogTitle', () => {
    // Verifies the broadcast title, which is the user's only on-screen confirmation of the scope.
    it('should read "Message all users" for a broadcast', () => {
      component.allUsers = true;

      expect(component.dialogTitle).toBe('Message all users');
    });

    // Verifies the single-user title carries the recipient name.
    it('should name the recipient for a single-user send', () => {
      component.allUsers = false;
      component.userName = 'Security, Nate';

      expect(component.dialogTitle).toBe('Message Security, Nate');
    });
  });

  describe('messageText', () => {
    // Verifies the value is trimmed, so a whitespace-only message is not treated as content.
    it('should trim the typed message', () => {
      type('  hello  ');

      expect(component.messageText).toBe('hello');
    });

    it('should be empty for a whitespace-only message', () => {
      type('   ');

      expect(component.messageText).toBe('');
    });

    // Verifies the `?? ''` guard when the form has not been built yet.
    it('should be empty when the form is absent', () => {
      component.theForm = undefined;

      expect(component.messageText).toBe('');
    });
  });

  describe('remainingCharacters', () => {
    // Verifies the counter starts at the full cap.
    it('should start at the full cap', () => {
      expect(component.remainingCharacters).toBe(255);
    });

    // Verifies the counter counts the UNtrimmed length — trailing spaces consume budget on the server too.
    it('should count the untrimmed length', () => {
      type('abc  ');

      expect(component.remainingCharacters).toBe(250);
    });

    // Verifies the guard when the form is absent.
    it('should report the full cap when the form is absent', () => {
      component.theForm = undefined;

      expect(component.remainingCharacters).toBe(255);
    });
  });

  describe('sendDisabled', () => {
    // Verifies an empty message disables send.
    it('should be true for an empty message', () => {
      type('');

      expect(component.sendDisabled).toBeTrue();
    });

    // Verifies a whitespace-only message disables send — it passes `required` but has no content.
    it('should be true for a whitespace-only message', () => {
      type('    ');

      expect(component.sendDisabled).toBeTrue();
    });

    // Verifies a valid message enables send.
    it('should be false for a valid message', () => {
      type('Please log out.');

      expect(component.sendDisabled).toBeFalse();
    });

    // Verifies the busy flag disables send, which is what stops a double POST.
    it('should be true while busy', () => {
      type('Please log out.');
      component.isBusy = true;

      expect(component.sendDisabled).toBeTrue();
    });

    // Verifies an invalid message (Cache-invalid characters) disables send.
    it('should be true when the message holds Cache-invalid characters', () => {
      type('bad ^ message');

      expect(component.theForm.invalid).toBeTrue();
      expect(component.sendDisabled).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // FORM / VALIDATION
  // ---------------------------------------------------------------------------------------------

  describe('validation', () => {
    // Verifies the codebase-standard Cache-character rule rejects each of the three delimiters. This is a
    // deliberate divergence from legacy (whose own stripping loop is commented out) because the message
    // lands in a Cache globref where these are structural.
    it('should reject a caret', () => {
      type('a ^ b');
      expect(component.theForm.get('Message').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should reject a tilde', () => {
      type('a ~ b');
      expect(component.theForm.get('Message').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should reject a backslash', () => {
      type('a \\ b');
      expect(component.theForm.get('Message').hasError('invalidCacheCharacters')).toBeTrue();
    });

    // Verifies an ordinary message passes.
    it('should accept a message with no Cache-invalid characters', () => {
      type('Please log out of Midas.');

      expect(component.theForm.valid).toBeTrue();
    });

    // Verifies the value is TRUNCATED at the cap rather than merely flagged — `sympl-text-area`'s
    // `maxchar` drives only its counter and never blocks a keystroke or a paste.
    it('should truncate a message longer than the cap', () => {
      type('x'.repeat(300));

      expect(component.theForm.get('Message').value.length).toBe(255);
    });

    // Verifies a message exactly at the cap is left alone (boundary, not truncated by an off-by-one).
    it('should leave a message exactly at the cap untouched', () => {
      type('y'.repeat(255));

      expect(component.theForm.get('Message').value.length).toBe(255);
    });

    // Verifies a keystroke clears a stale server error, since the previous failure no longer describes
    // what is in the box.
    it('should clear a previous error message on a new keystroke', () => {
      component.errorMessage = 'The message could not be sent.';

      type('retyped');

      expect(component.errorMessage).toBe('');
    });
  });

  describe('messageError()', () => {
    // Verifies nothing is surfaced until the control is touched, so a pristine dialog shows no error.
    it('should return empty for an untouched control', () => {
      type('bad ^ message');

      expect(component.messageError()).toBe('');
    });

    // Verifies nothing is surfaced for a valid touched control.
    it('should return empty for a valid touched control', () => {
      type('fine');
      component.theForm.get('Message').markAsTouched();

      expect(component.messageError()).toBe('');
    });

    // Verifies the Cache-character error names the offending characters once touched — a generic message
    // would leave the user guessing which character to remove.
    it('should surface the Cache-character error naming the character', () => {
      type('bad ^ message');
      component.theForm.get('Message').markAsTouched();

      const error = component.messageError();
      expect(error).toBeTruthy();
      expect(error).toContain('^');
    });

    // Verifies the guard when the form is absent.
    it('should return empty when the form is absent', () => {
      component.theForm = undefined;

      expect(component.messageError()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // send() — the scope guards
  // ---------------------------------------------------------------------------------------------

  describe('send() — guards', () => {
    // Verifies a disabled send does not POST, and marks the control touched so the error becomes visible
    // (otherwise clicking a dead button gives the user nothing to act on).
    it('should not POST and should mark the control touched when send is disabled', () => {
      type('');

      component.send();

      expect(displayJobsServiceMock.sendMessage).not.toHaveBeenCalled();
      expect(component.theForm.get('Message').touched).toBeTrue();
    });

    // Verifies the belt-and-braces guard: a single-user send with no positive session id is refused
    // client-side with the catalog's message, rather than being sent and rejected (or worse, defaulted
    // into a broadcast).
    it('should refuse a single-user send with a zero session id', () => {
      component.allUsers = false;
      component.sessionId = 0;
      type('Please log out.');

      component.send();

      expect(displayJobsServiceMock.sendMessage).not.toHaveBeenCalled();
      expect(component.errorMessage).toBe(DISPLAY_JOBS_MESSAGES.messageNoSession);
    });

    it('should refuse a single-user send with a negative session id', () => {
      component.allUsers = false;
      component.sessionId = -1;
      type('Please log out.');

      component.send();

      expect(displayJobsServiceMock.sendMessage).not.toHaveBeenCalled();
      expect(component.errorMessage).toBe(DISPLAY_JOBS_MESSAGES.messageNoSession);
    });

    // Verifies a BROADCAST is allowed with a zero session id — the flag, not a defaulted id, is what makes
    // it a broadcast, so this guard must not block it.
    it('should allow a broadcast with a zero session id', () => {
      component.allUsers = true;
      component.sessionId = 0;
      type('System going down.');

      component.send();

      expect(displayJobsServiceMock.sendMessage).toHaveBeenCalledTimes(1);
      expect(component.errorMessage).toBe('');
    });
  });

  describe('send() — request payload', () => {
    // Verifies the single-user payload carries the real session id and the trimmed message.
    it('should send the session id and trimmed message for a single user', () => {
      component.allUsers = false;
      component.sessionId = 77;
      component.server = 'SRV01';
      type('  Please log out.  ');

      component.send();

      expect(displayJobsServiceMock.sendMessage).toHaveBeenCalledOnceWith({
        AllUsers: false,
        Message: 'Please log out.',
        Server: 'SRV01',
        SessionId: 77,
      });
    });

    // Verifies a broadcast forces SessionId to 0 even when a session was selected — the id must never
    // narrow a broadcast, and a stale id reaching the server is exactly the ambiguity the explicit flag
    // exists to remove.
    it('should force SessionId to 0 for a broadcast even when a session is set', () => {
      component.allUsers = true;
      component.sessionId = 77;
      type('System going down.');

      component.send();

      expect(displayJobsServiceMock.sendMessage).toHaveBeenCalledOnceWith({
        AllUsers: true,
        Message: 'System going down.',
        Server: '',
        SessionId: 0,
      });
    });

    // Verifies the busy flag is raised for the duration of the POST.
    it('should clear the busy flag once the result arrives', () => {
      component.sessionId = 77;
      type('Please log out.');

      component.send();

      expect(component.isBusy).toBeFalse();
    });
  });

  describe('send() — result handling', () => {
    beforeEach(() => {
      component.allUsers = false;
      component.sessionId = 77;
      component.userName = 'Security, Nate';
    });

    // Verifies a successful single-user send toasts the recipient's name and closes the dialog.
    it('should toast the recipient and close on success', () => {
      sendReturns({ OK: true });
      type('Please log out.');

      component.send();

      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith('Message sent to Security, Nate.', '', 'success');
      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });

    // Verifies the broadcast success toast uses the all-users string, which names no recipient.
    it('should toast the broadcast string on a successful broadcast', () => {
      component.allUsers = true;
      sendReturns({ OK: true });
      type('System going down.');

      component.send();

      expect(toastServiceMock.genericToast).toHaveBeenCalledOnceWith(
        DISPLAY_JOBS_MESSAGES.messageSentAllToast,
        '',
        'success'
      );
      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });

    // Verifies CF-008: the failure branch keys off `OK` alone. An `OK: false` with an EMPTY ErrorMessage
    // must still be treated as a failure and given a fallback string — an empty error is not a success.
    it('should treat OK false with an empty error as a failure and use the fallback text', () => {
      sendReturns({ OK: false, ErrorMessage: '' });
      type('Please log out.');

      component.send();

      expect(component.errorMessage).toBe('The message could not be sent.');
      expect(toastServiceMock.genericToast).not.toHaveBeenCalled();
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });

    // Verifies the server's own error text is preferred when present.
    it('should surface the server error message when present', () => {
      sendReturns({ OK: false, ErrorMessage: 'Session no longer exists.' });
      type('Please log out.');

      component.send();

      expect(component.errorMessage).toBe('Session no longer exists.');
      expect(modalRefMock.hide).not.toHaveBeenCalled();
    });

    // Verifies the dialog stays OPEN with the message intact on failure, so the user can retry without
    // retyping — the documented reason this dialog owns its POST rather than handing a string back.
    it('should keep the dialog open with the message intact on failure', () => {
      sendReturns({ OK: false, ErrorMessage: 'Nope.' });
      type('Please log out.');

      component.send();

      expect(modalRefMock.hide).not.toHaveBeenCalled();
      expect(component.theForm.get('Message').value).toBe('Please log out.');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // cancel()
  // ---------------------------------------------------------------------------------------------

  describe('cancel()', () => {
    // Verifies cancel closes without sending.
    it('should hide the modal without sending', () => {
      type('Please log out.');

      component.cancel();

      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
      expect(displayJobsServiceMock.sendMessage).not.toHaveBeenCalled();
    });
  });
});
