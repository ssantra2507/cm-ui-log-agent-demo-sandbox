import { TestBed } from '@angular/core/testing';
import { ToastNotificationService, ToastMessageType } from './toast-notification.service';

describe('ToastNotificationService', () => {
  let service: ToastNotificationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ToastNotificationService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('ToastNotification should default to null', () => {
      expect(service.ToastNotification.getValue()).toBeNull();
    });
  });

  // ─── successToast ─────────────────────────────────────────────────────────

  describe('successToast', () => {
    it('should emit a success toast with fixed header and secondary text', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.successToast();

      expect(emitted.header).toBe('Save Success!');
      expect(emitted.secondaryText).toBe('Form Saved Successfully');
      expect(emitted.type).toBe('success');
    });

    it('should update ToastNotification BehaviorSubject value', () => {
      service.successToast();
      expect(service.ToastNotification.getValue()).toEqual({
        header: 'Save Success!',
        secondaryText: 'Form Saved Successfully',
        type: 'success',
      });
    });
  });

  // ─── ErrorToast ───────────────────────────────────────────────────────────

  describe('ErrorToast', () => {
    it('should emit with default primaryText when called with no args', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.ErrorToast();

      expect(emitted.header).toBe('Unable to save the form');
      expect(emitted.secondaryText).toBeUndefined();
      expect(emitted.type).toBe('error');
    });

    it('should emit with custom primaryText when provided', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.ErrorToast('Custom error header');

      expect(emitted.header).toBe('Custom error header');
      expect(emitted.type).toBe('error');
    });

    it('should emit with custom secondary text when provided', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.ErrorToast('Header', 'Secondary detail');

      expect(emitted.header).toBe('Header');
      expect(emitted.secondaryText).toBe('Secondary detail');
      expect(emitted.type).toBe('error');
    });

    it('should update ToastNotification BehaviorSubject value', () => {
      service.ErrorToast('Err', 'Detail');
      const val = service.ToastNotification.getValue();
      expect(val.header).toBe('Err');
      expect(val.secondaryText).toBe('Detail');
    });
  });

  // ─── genericToast ─────────────────────────────────────────────────────────

  describe('genericToast', () => {
    it('should emit with only required primaryText (all optionals undefined)', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.genericToast('Primary only');

      expect(emitted.header).toBe('Primary only');
      expect(emitted.secondaryText).toBeUndefined();
      expect(emitted.type).toBeUndefined();
      expect(emitted.detailedText).toBeUndefined();
    });

    it('should emit with all params including copiedText (error)', () => {
      const mockError = new Error('Server error');
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.genericToast('Header', 'Secondary', 'error', 'Tertiary', mockError);

      expect(emitted.header).toBe('Header');
      expect(emitted.secondaryText).toBe('Secondary');
      expect(emitted.type).toBe('error');
      expect(emitted.detailedText).toBe('Tertiary');
      expect(emitted.copiedText).toBe(mockError);
    });

    it('should emit with type "success"', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.genericToast('Success msg', '', 'success');

      expect(emitted.type).toBe('success');
    });

    it('should emit with type "warning"', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.genericToast('Warning msg', '', 'warning');

      expect(emitted.type).toBe('warning');
    });

    it('should emit with type "error"', () => {
      let emitted: any;
      service.ToastNotification.subscribe(v => emitted = v);

      service.genericToast('Error msg', '', 'error');

      expect(emitted.type).toBe('error');
    });

    it('should update ToastNotification BehaviorSubject with latest value', () => {
      service.genericToast('G Header', 'G Secondary', 'warning', 'G Detail', { raw: 'data' });

      const val = service.ToastNotification.getValue();
      expect(val.header).toBe('G Header');
      expect(val.secondaryText).toBe('G Secondary');
      expect(val.type).toBe('warning');
      expect(val.detailedText).toBe('G Detail');
      expect((val as any).copiedText).toEqual({ raw: 'data' });
    });
  });

  // ─── Observable behaviour ─────────────────────────────────────────────────

  describe('ToastNotification observable', () => {
    it('multiple subscribers all receive the emitted value', () => {
      const results: any[] = [];
      service.ToastNotification.subscribe(v => results.push(v));
      service.ToastNotification.subscribe(v => results.push(v));

      service.successToast();

      // Both subscriptions receive the same value (BehaviorSubject emits on subscribe + on next)
      const successEmissions = results.filter(r => r?.type === 'success');
      expect(successEmissions.length).toBe(2);
    });

    it('successive calls replace the previous value', () => {
      service.successToast();
      expect(service.ToastNotification.getValue()?.type).toBe('success');

      service.ErrorToast();
      expect(service.ToastNotification.getValue()?.type).toBe('error');

      service.genericToast('msg', '', 'warning');
      expect(service.ToastNotification.getValue()?.type).toBe('warning');
    });

    it('late subscriber receives the current BehaviorSubject value immediately', () => {
      service.successToast();

      let lateValue: any;
      service.ToastNotification.subscribe(v => lateValue = v);

      expect(lateValue?.type).toBe('success');
    });
  });
});
