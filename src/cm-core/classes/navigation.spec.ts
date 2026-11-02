import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { of, Subject, throwError } from 'rxjs';
import { AuthenticationService, OpenitemsService, LockingService, EncounterService } from 'src/cm-services/public-api';
import { Navigation } from './navigation';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIUXLockStatus } from 'projects/cm-midas-api';
import { MessageIcon } from '../modal/message/message.component';
import { FeatureLevel } from 'src/cm-model/classes/care-management-functions';

describe('Navigation', () => {
  let navigation: Navigation;
  let toastr: jasmine.SpyObj<ToastrService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let router: jasmine.SpyObj<Router>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let encounterService: jasmine.SpyObj<EncounterService>;

  beforeEach(() => {
    toastr = jasmine.createSpyObj('ToastrService', ['clear']);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    router = jasmine.createSpyObj('Router', ['navigate']);
    authService = jasmine.createSpyObj('AuthenticationService', ['isFunctionSupported']);
    modalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: new Subject<void>(),
      onHide: new Subject<void>(),
    });
    openItemsService = jasmine.createSpyObj('OpenitemsService', ['getItemByProp']);
    lockingService = jasmine.createSpyObj('LockingService', [
      'lockCheck',
      'obstetricsLockCheck',
      'bloodBankLockCheck',
      'criticalCareLockCheck',
      'neonatalLockCheck',
      'getFocusLockedTitle',
      'getFocusLockedMessage',
    ]);
    encounterService = jasmine.createSpyObj('EncounterService', ['isDischargeTypeOutpatient']);

    navigation = new Navigation(
      toastr,
      toastService,
      router,
      authService,
      modalService,
      openItemsService,
      lockingService,
      encounterService
    );
  });

  it('should create an instance', () => {
    expect(navigation).toBeTruthy();
  });

  it('should initialize cmFunctions', () => {
    expect(navigation.cmFunctions).toBeTruthy();
  });

  describe('close', () => {
    it('should hide modalRef and clear toastr', () => {
      const mockModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
      (navigation as any).modalRef = mockModalRef;
      navigation.close();
      expect(mockModalRef.hide).toHaveBeenCalled();
      expect(toastr.clear).toHaveBeenCalled();
    });

    it('should clear toastr even without modalRef', () => {
      (navigation as any).modalRef = null;
      navigation.close();
      expect(toastr.clear).toHaveBeenCalled();
    });
  });

  describe('showDischargeIsOutpatient', () => {
    it('should open message with outpatient warning', () => {
      spyOn(navigation, 'openMessage');
      navigation.showDischargeIsOutpatient();
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Outpatient Record',
        'You cannot use the Discharge function with an outpatient encounter type.',
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });
  });

  describe('showFormIsLockedMessage', () => {
    it('should open message with form locked info', () => {
      spyOn(navigation, 'openMessage');
      const lockStatus: UIUXLockStatus = { Result: 'Form is locked by another user', UserName: 'TestUser' };
      navigation.showFormIsLockedMessage(lockStatus);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Form is Locked',
        lockStatus.Result,
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should close the calling modal once the User Fields Definition message itself is dismissed', () => {
      const globalOnHidden = new Subject<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => globalOnHidden, configurable: true });
      const messageOnHidden = new Subject<void>();
      modalService.show.and.returnValue({
        content: { formclosed: true, value: 'OK' },
        onHidden: messageOnHidden,
      } as unknown as BsModalRef);
      const callingModal = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
      navigation.modalRef = callingModal;

      navigation.showFormIsLockedMessage({ Result: 'User fields definition is being modified.' } as UIUXLockStatus);

      // Some other modal closing must not close the calling modal.
      globalOnHidden.next();
      expect(callingModal.hide).not.toHaveBeenCalled();

      messageOnHidden.next();
      messageOnHidden.next();
      expect(callingModal.hide).toHaveBeenCalledTimes(1);
      expect(messageOnHidden.observed).toBeFalse();
    });

    it('should leave the calling modal open for the regular Form is Locked message', () => {
      const messageOnHidden = new Subject<void>();
      modalService.show.and.returnValue({
        content: { formclosed: true, value: 'Cancel' },
        onHidden: messageOnHidden,
      } as unknown as BsModalRef);
      const callingModal = jasmine.createSpyObj<BsModalRef>('BsModalRef', ['hide']);
      navigation.modalRef = callingModal;

      navigation.showFormIsLockedMessage({ Result: 'Form is locked by another user' } as UIUXLockStatus);
      messageOnHidden.next();
      expect(callingModal.hide).not.toHaveBeenCalled();
    });
  });

  describe('openMessage', () => {
    it('should show modal and subscribe to onHidden', () => {
      const mockContent = { formclosed: false, value: '' };
      const mockRef = { content: mockContent } as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      navigation.openMessage('Title', 'Message', MessageIcon.info, []);
      expect(modalService.show).toHaveBeenCalled();
      expect(navigation.messageRef).toBe(mockRef);
    });

    it('should renavigate with inquiry code when user selects oaro', () => {
      const onHiddenSubject = new Subject<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject });

      const mockContent = { formclosed: true, value: 'oaro' };
      const mockRef = { content: mockContent } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      navigation.functioncode = 'RE';
      navigation.openMessage('Title', 'Message', MessageIcon.warning, []);

      // The getViewFromEdit for RE should return RI
      spyOn(navigation.cmFunctions, 'getViewFromEdit').and.returnValue('RI');

      // Trigger onHidden
      onHiddenSubject.next();

      expect(navigation.cmFunctions.getViewFromEdit).toHaveBeenCalledWith('RE');
      expect(navigation.functioncode).toBe('RI');
    });

    it('should show toast when getViewFromEdit returns null (desktop only)', () => {
      const onHiddenSubject = new Subject<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject });

      const mockContent = { formclosed: true, value: 'oaro' };
      const mockRef = { content: mockContent } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      navigation.functioncode = 'RE';
      navigation.openMessage('Title', 'Message', MessageIcon.warning, []);

      spyOn(navigation.cmFunctions, 'getViewFromEdit').and.returnValue(null);

      onHiddenSubject.next();

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Available in desktop application only',
        '',
        'warning'
      );
    });

    it('should do nothing when modal is not closed (formclosed is false)', () => {
      const onHiddenSubject = new Subject<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject });

      const mockContent = { formclosed: false, value: '' };
      const mockRef = { content: mockContent } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      navigation.functioncode = 'RE';
      navigation.openMessage('Title', 'Message', MessageIcon.warning, []);

      spyOn(navigation.cmFunctions, 'getViewFromEdit');
      onHiddenSubject.next();

      expect(navigation.cmFunctions.getViewFromEdit).not.toHaveBeenCalled();
    });
  });

  describe('navigate', () => {
    it('should set all properties and call renavigate', () => {
      const messageRef = {} as BsModalRef;
      const modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

      // Mock the internal renavigate so it doesn't execute full logic
      spyOn<any>(navigation, 'renavigate');

      navigation.navigate('RE', 100, 200, 300, 'Smith,John', messageRef, modalRef, { test: true }, 50);

      expect(navigation.functioncode).toBe('RE');
      expect(navigation.patientOID).toBe(100);
      expect(navigation.encounterOID).toBe(200);
      expect(navigation.episodeOID).toBe(300);
      expect(navigation.nonpatientName).toBe('Smith,John');
      expect(navigation.navParams).toEqual({ test: true });
      expect(navigation.formOID).toBe(50);
      expect((navigation as any).renavigate).toHaveBeenCalled();
    });

    it('should default encounterOID to 0 when null', () => {
      spyOn<any>(navigation, 'renavigate');
      navigation.navigate('RE', 100, null, 300, 'name', {} as BsModalRef);
      expect(navigation.encounterOID).toBe(0);
    });

    it('should default nonpatientName to "0" when null', () => {
      spyOn<any>(navigation, 'renavigate');
      navigation.navigate('RE', 100, 200, 300, null, {} as BsModalRef);
      expect(navigation.nonpatientName).toBe('0');
    });

    it('should default navParams to empty object when null', () => {
      spyOn<any>(navigation, 'renavigate');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.navParams).toEqual({});
    });

    it('should default formOID to 0 when null', () => {
      spyOn<any>(navigation, 'renavigate');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.formOID).toBe(0);
    });

    it('should not set modalRef when not provided', () => {
      spyOn<any>(navigation, 'renavigate');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect((navigation as any).modalRef).toBeUndefined();
    });
  });

  describe('renavigate', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
    });

    it('should navigate to existing open pill route when pill is found', () => {
      openItemsService.getItemByProp.and.returnValue({ route: '/existing-route' } as any);
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalledWith(['/existing-route']);
    });

    it('should call close when navigating to existing pill', () => {
      openItemsService.getItemByProp.and.returnValue({ route: '/existing-route' } as any);
      spyOn(navigation, 'close');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.close).toHaveBeenCalled();
    });

    it('should show toast when function is not supported and globref is not null', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(false);
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Available in desktop application only', '', 'warning'
      );
    });

    it('should navigate directly when function code ends with I (inquiry)', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      navigation.navigate('RI', 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should check lock for edit functions', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });

    it('should skip the pre-navigation lock check entirely for System Security codes (SD/SCM/CS) and navigate straight through', () => {
      // The reported bug: SCM/CS previously routed through lockCheck() here, which (being keyed the
      // same way as the record's own real lock) could genuinely find it locked and show the generic
      // "Record is Locked" modal — a second, differently-worded lock UI on top of the one the screen
      // itself already shows from its own GET (CF-024). System Security's codes now skip this check
      // so that per-tab message is the only lock UI the user ever sees.
      openItemsService.getItemByProp.and.returnValue(null);
      spyOn(navigation, 'openMessage');
      navigation.navigate('SCM' as any, 0, 0, 0, '0', {} as BsModalRef);

      expect(lockingService.lockCheck).not.toHaveBeenCalled();
      expect(navigation.openMessage).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/system-security/', 'SCM'], { state: { navParams: {} } });
    });

    it('should navigate when lock check returns Not Locked', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show locked message when lock check returns Locked', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Locked', UserName: 'John' } as UIUXLockStatus));
      spyOn(navigation, 'openMessage');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('John'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should show form locked message when lock check returns other result', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Form is locked by someone' } as UIUXLockStatus));
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
    });

    it('should check discharge outpatient for Discharge Edit function code', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      encounterService.isDischargeTypeOutpatient.and.returnValue(of(false));
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('DC', 100, 200, 0, 'name', {} as BsModalRef);
      expect(encounterService.isDischargeTypeOutpatient).toHaveBeenCalledWith(200);
    });

    it('should show outpatient message when discharge is outpatient', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      encounterService.isDischargeTypeOutpatient.and.returnValue(of(true));
      spyOn(navigation, 'showDischargeIsOutpatient');
      navigation.navigate('DC', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.showDischargeIsOutpatient).toHaveBeenCalled();
    });

    it('should proceed to routeToPage when discharge is not outpatient', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      encounterService.isDischargeTypeOutpatient.and.returnValue(of(false));
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('DC', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });

    it('should use encounterOID as lockCheckID for Encounter feature level', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // EE = Encounter Edit, FeatureLevel = Encounter
      navigation.navigate('EE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(
        jasmine.any(String), 200, null, jasmine.any(Number)
      );
    });

    it('should use patientOID as lockCheckID for Patient feature level', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // REG = Registration Edit, FeatureLevel = Patient
      navigation.navigate('REG', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(
        jasmine.any(String), 100, null, jasmine.any(Number)
      );
    });

    it('should handle MIDUR globref (ConcurrentReview) using encounterOID', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // URE = Concurrent Review Edit, globref MIDUR
      navigation.navigate('URE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });
  });

  describe('routeToPage - MIDFOC (Focus) branch', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
    });

    it('should navigate when focus initResponse LockID is not 0', () => {
      const navParams = {
        initResponse: { LockID: 20116, EpisodeOID: 500 },
      };
      navigation.navigate('FEE', 100, 200, 300, 'name', {} as BsModalRef, undefined, navParams, 50);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show close-only message when focus is locked and EpisodeOID is 0', () => {
      lockingService.getFocusLockedTitle.and.returnValue('Locked Title');
      lockingService.getFocusLockedMessage.and.returnValue('Locked Message');
      const mockRef = { content: { formclosed: false, value: '' } } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      const navParams = {
        initResponse: { LockID: 0, LockMessage: 'Record locked by user', EpisodeOID: 0 },
      };
      navigation.navigate('FEE', 100, 200, 300, 'name', {} as BsModalRef, undefined, navParams, 50);
      expect(modalService.show).toHaveBeenCalled();
      expect(lockingService.getFocusLockedMessage).toHaveBeenCalled();
    });

    it('should show read-only option when focus is locked and EpisodeOID is not 0', () => {
      lockingService.getFocusLockedTitle.and.returnValue('Locked Title');
      const mockRef = { content: { formclosed: false, value: '' } } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      const navParams = {
        initResponse: { LockID: 0, LockMessage: 'Record locked by user', EpisodeOID: 500 },
      };
      navigation.navigate('FEE', 100, 200, 300, 'name', {} as BsModalRef, undefined, navParams, 50);
      expect(modalService.show).toHaveBeenCalled();
    });

    it('should not navigate when focus initResponse is undefined', () => {
      const navParams = {};
      navigation.navigate('FEE', 100, 200, 300, 'name', {} as BsModalRef, undefined, navParams, 50);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('routeToPage - MIDFOC globref, Medical Records (MRE)', () => {
    // MRE does not use requestUserFormInit like other Focus forms, so it must fall through to the
    // generic lockingService.lockCheck() branch instead of the initResponse branch above. Get^mmFocus
    // (mmFocus.MAC) locks "MIDFOC("_FocOID (subscripted by the Focus DEFINITION OID / formOID) keyed on
    // EncounterOID first, then PatientOID, then EpisodeOID — verified against the IRIS M-code after an
    // earlier attempt (plain "MIDFOC" + episodeOID) was proven wrong via a live network trace.
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
    });

    it('should call lockingService.lockCheck (not the initResponse path) for MRE', () => {
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });

    it('should rewrite the globref to "MIDFOC(<formOID>" and send Screen 0', () => {
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDFOC(39', 200, null, 0);
    });

    it('should use encounterOID as the lock key when present', () => {
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(jasmine.any(String), 200, null, jasmine.any(Number));
    });

    it('should fall back to patientOID when encounterOID is 0', () => {
      navigation.navigate('MRE', 100, 0, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(jasmine.any(String), 100, null, jasmine.any(Number));
    });

    it('should fall back to episodeOID when encounterOID and patientOID are both 0', () => {
      navigation.navigate('MRE', 0, 0, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(jasmine.any(String), 300, null, jasmine.any(Number));
    });

    it('should rewrite the lock global to "MIDFOC(0" for a brand-new record with no formOID', () => {
      navigation.navigate('MRE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDFOC(0', 200, null, 0);
    });

    it('should navigate when the lock check returns Not Locked', () => {
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show the shared record-locked message when the lock check returns Locked', () => {
      lockingService.lockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'test Nikhil' } as UIUXLockStatus)
      );
      spyOn(navigation, 'openMessage');
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 39);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('test Nikhil'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should ignore navParams.initResponse for MRE (unlike other Focus forms)', () => {
      const navParams = { initResponse: { LockID: 0, LockMessage: 'ignored', EpisodeOID: 300 } };
      navigation.navigate('MRE', 100, 200, 300, 'name', {} as BsModalRef, undefined, navParams, 39);
      expect(lockingService.lockCheck).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('routeToPage - MIDOB (Obstetrics) branch', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
      // The User Fields Definition lock check runs first; default it to unlocked.
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
    });

    it('should use obstetricsLockCheck for the record lock with the encounterOID', () => {
      // OBE = Obstetrics Edit, globref MIDOB, FeatureLevel Encounter. The MIDOB record lock is keyed on the
      // OB record OID, not the encounterOID, so navigation must route through the OB-specific server check.
      lockingService.obstetricsLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.obstetricsLockCheck).toHaveBeenCalledWith(200);
    });

    it('should check the User Fields Definition lock with the module file number before the record lock', () => {
      lockingService.obstetricsLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDOB', 200, null, 20);
    });

    it('should show Form is Locked and not open Obstetrics while the User Fields Definition is being modified', () => {
      lockingService.lockCheck.and.returnValue(
        of({ Result: 'User fields definition is being modified.' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
      expect(lockingService.obstetricsLockCheck).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should navigate when the OB record is Not Locked', () => {
      lockingService.obstetricsLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show the record-locked message when the OB record is Locked', () => {
      lockingService.obstetricsLockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'Jane' } as UIUXLockStatus)
      );
      spyOn(navigation, 'openMessage');
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('Jane'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should show the form-locked message for any other result', () => {
      lockingService.obstetricsLockCheck.and.returnValue(
        of({ Result: 'Form is locked by someone' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
    });
  });

  describe('routeToPage - MIDNEO (Neonatal) branch', () => {
    let neonatalService: jasmine.SpyObj<any>;

    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
      neonatalService = jasmine.createSpyObj('NeonatalService', ['neonatalEncounterInOB']);
      navigation = new Navigation(
        toastr,
        toastService,
        router,
        authService,
        modalService,
        openItemsService,
        lockingService,
        encounterService,
        undefined,
        neonatalService
      );
    });

    it('should refuse at the lookup (show message, no lock check, no navigation) when the patient is a mother', () => {
      // NNE = Neonatal Edit, globref MIDNEO. A non-empty NeonatalEncounterInOB string means the
      // encounter already exists in Obstetrics (the patient is a mother) - refuse before navigating.
      neonatalService.neonatalEncounterInOB.and.returnValue(of('This patient is a mother.'));
      spyOn(navigation, 'openMessage');
      navigation.navigate('NNE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(neonatalService.neonatalEncounterInOB).toHaveBeenCalledWith(200);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Neonatal',
        'This patient is a mother.',
        MessageIcon.warning,
        jasmine.any(Array)
      );
      expect(lockingService.neonatalLockCheck).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should run the lock check and navigate when the gate is clear (empty message)', () => {
      neonatalService.neonatalEncounterInOB.and.returnValue(of(''));
      lockingService.neonatalLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('NNE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.neonatalLockCheck).toHaveBeenCalledWith(200);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should fall back to lock-check-and-navigate when the gate errors', () => {
      neonatalService.neonatalEncounterInOB.and.returnValue(throwError(() => new Error('x')));
      lockingService.neonatalLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('NNE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.neonatalLockCheck).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should navigate anyway when the neonatal lock check itself errors', () => {
      neonatalService.neonatalEncounterInOB.and.returnValue(of(''));
      lockingService.neonatalLockCheck.and.returnValue(throwError(() => new Error('x')));
      navigation.navigate('NNE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should skip the gate and lock-check-and-navigate when neonatalService is not provided', () => {
      // The ~16 non-lookup launch paths don't pass neonatalService; the component keeps its load-time gate.
      navigation = new Navigation(
        toastr,
        toastService,
        router,
        authService,
        modalService,
        openItemsService,
        lockingService,
        encounterService
      );
      lockingService.neonatalLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('NNE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.neonatalLockCheck).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('routeToPage - MIDBB (Blood Bank) branch', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
    });

    it('should use bloodBankLockCheck (not the generic lockCheck) with the encounterOID', () => {
      // BE = Blood Bank Edit, globref MIDBB, FeatureLevel Episode. The MIDBB record lock is keyed on the
      // Blood record's own OID, not encounterOID/episodeOID, so navigation must route through the
      // Blood-specific server check (mirrors the MIDOB/Obstetrics branch above).
      lockingService.bloodBankLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('BE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.bloodBankLockCheck).toHaveBeenCalledWith(200);
      expect(lockingService.lockCheck).not.toHaveBeenCalled();
    });

    it('should navigate when the Blood record is Not Locked', () => {
      lockingService.bloodBankLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('BE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show the record-locked message when the Blood record is Locked', () => {
      lockingService.bloodBankLockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'Jane' } as UIUXLockStatus)
      );
      spyOn(navigation, 'openMessage');
      navigation.navigate('BE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('Jane'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should show the form-locked message for any other result', () => {
      lockingService.bloodBankLockCheck.and.returnValue(
        of({ Result: 'Form is locked by someone' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('BE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // MIDCC (Critical Care) — 7.9-QM-CriticalCare
  //
  // An ADDITIVE literal arm inserted before the generic else. The regression tests at the end of this
  // block are the point: it must not shadow MIDBB / MIDOB / MIDNEO, nor swallow the generic fallback.
  // ===========================================================================
  describe('routeToPage - MIDCC (Critical Care) branch', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
      // The User Fields Definition lock check runs first; default it to unlocked.
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
    });

    it('should use criticalCareLockCheck for the record lock with BOTH OIDs', () => {
      // CE = Critical Care Entry, globref MIDCC, FeatureLevel Episode (D-16 CUT ⇒ Blood Bank's shape).
      // CF-024: lockCheck('MIDCC', episodeOID || encounterOID, …) would name MIDCC record #episodeOID —
      // a different, usually non-existent record — and answer 'Not Locked' forever. Unlike Blood Bank and
      // Obstetrics this endpoint takes BOTH OIDs, because CriticalCareGet is episode-keyed.
      lockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('CE', 100, 200, 500, 'name', {} as BsModalRef);
      expect(lockingService.criticalCareLockCheck).toHaveBeenCalledWith(200, 500);
    });

    it('should check the User Fields Definition lock with the module file number before the record lock', () => {
      lockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('CE', 100, 200, null, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDCC', 200, null, 13);
    });

    // A new episode resolves OID 0 server-side, where criticalCareLockCheck reports 'Not Locked' without
    // seeing the User Fields Definition lock — the refusal must still come before navigation.
    it('should show Form is Locked and not open Critical Care while the User Fields Definition is being modified', () => {
      lockingService.lockCheck.and.returnValue(
        of({ Result: 'User fields definition is being modified.' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('CE', 100, 200, null, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
      expect(lockingService.criticalCareLockCheck).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    // `this.episodeOID ?? 0` — a new episode carries no OID.
    it('should pass episodeOID 0 when the route carries no episode', () => {
      lockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('CE', 100, 200, null, 'name', {} as BsModalRef);
      expect(lockingService.criticalCareLockCheck).toHaveBeenCalledWith(200, 0);
    });

    it('should navigate when the Critical Care record is Not Locked', () => {
      lockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('CE', 100, 200, 500, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show the record-locked message when the Critical Care record is Locked', () => {
      lockingService.criticalCareLockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'Jane' } as UIUXLockStatus)
      );
      spyOn(navigation, 'openMessage');
      navigation.navigate('CE', 100, 200, 500, 'name', {} as BsModalRef);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('Jane'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should NOT navigate when the Critical Care record is Locked', () => {
      lockingService.criticalCareLockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'Jane' } as UIUXLockStatus)
      );
      spyOn(navigation, 'openMessage');
      navigation.navigate('CE', 100, 200, 500, 'name', {} as BsModalRef);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should show the form-locked message for any other result', () => {
      lockingService.criticalCareLockCheck.and.returnValue(
        of({ Result: 'Form is locked by someone' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('CE', 100, 200, 500, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
    });

    // The inquiry code takes no lock — a reader does not contend.
    it('should not take a Critical Care lock on the inquiry code', () => {
      lockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('CI', 100, 200, 500, 'name', {} as BsModalRef);
      expect(lockingService.criticalCareLockCheck).not.toHaveBeenCalled();
      expect(lockingService.lockCheck).not.toHaveBeenCalled();
    });

    // ===== REGRESSION: the additive MIDCC arm must shadow nothing =====
    it('should leave the MIDBB (Blood Bank) arm routing through bloodBankLockCheck', () => {
      lockingService.bloodBankLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('BE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.bloodBankLockCheck).toHaveBeenCalledWith(200);
      expect(lockingService.criticalCareLockCheck).not.toHaveBeenCalled();
    });

    it('should leave the MIDOB (Obstetrics) arm routing through obstetricsLockCheck', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      lockingService.obstetricsLockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('OBE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.obstetricsLockCheck).toHaveBeenCalledWith(200);
      expect(lockingService.criticalCareLockCheck).not.toHaveBeenCalled();
    });

    it('should leave an unrecognised globref falling through to the generic lockCheck', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('RE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.criticalCareLockCheck).not.toHaveBeenCalled();
    });
  });

  describe('showRecordIsLockedMessage', () => {
    it('should show record locked message with Open as Read-Only button', () => {
      spyOn(navigation, 'openMessage');
      const lockStatus = { Result: 'Locked', UserName: 'TestUser' } as UIUXLockStatus;
      (navigation as any).showRecordIsLockedMessage(lockStatus);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('TestUser'),
        MessageIcon.warning,
        jasmine.arrayContaining([
          jasmine.objectContaining({ text: 'Cancel' }),
          jasmine.objectContaining({ text: 'Open as Read-Only' }),
        ])
      );
    });

    it('should show different message for new episode status', () => {
      spyOn(navigation, 'openMessage');
      const lockStatus = { Result: 'Locked', UserName: 'TestUser' } as UIUXLockStatus;
      (navigation as any).showRecordIsLockedMessage(lockStatus, true);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('cannot be entered'),
        MessageIcon.warning,
        jasmine.arrayContaining([jasmine.objectContaining({ text: 'Cancel' })])
      );
    });
  });

  describe('navigate - Discharge View function code', () => {
    it('should check outpatient for Discharge View code', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      encounterService.isDischargeTypeOutpatient.and.returnValue(of(true));
      spyOn(navigation, 'showDischargeIsOutpatient');
      navigation.navigate('DI', 100, 200, 0, 'name', {} as BsModalRef);
      expect(encounterService.isDischargeTypeOutpatient).toHaveBeenCalled();
    });
  });

  describe('navigate - Episode level with episodeOID fallback', () => {
    it('should use episodeOID or encounterOID for default Episode level', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // RE = PatientRisk Edit, Episode level with MIDRSK globref (not MIDMR/MIDPFC/MIDUR/MURSE)
      navigation.navigate('RE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });

    it('should fallback to encounterOID when episodeOID is 0', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('RE', 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });
  });

  describe('navigate - NAV function code', () => {
    it('should not show desktop-only toast for NAV function code', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(false);
      // NAV should bypass the "not supported" check
      navigation.navigate('NAV', 100, 200, 300, 'name', {} as BsModalRef);
      expect(toastService.genericToast).not.toHaveBeenCalledWith(
        'Available in desktop application only', '', 'warning'
      );
    });
  });

  describe('routeToPage - inquiry function code ending with I and no checkLock', () => {
    it('should navigate directly and close for inquiry codes', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      spyOn(navigation, 'close');
      // EI = Encounter Inquiry, functionCode ends with 'I'
      navigation.navigate('EI', 100, 200, 0, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
      expect(navigation.close).toHaveBeenCalled();
      expect(lockingService.lockCheck).not.toHaveBeenCalled();
    });
  });

  describe('navigate - MURSE globref', () => {
    it('should use encounterOID for MURSE global reference', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // URSE = Support Services Edit, globref MURSE
      navigation.navigate('URSE', 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalled();
    });
  });

  describe('showRecordIsLockedMessage - default episodeStatus', () => {
    it('should include Open as Read-Only button when episodeStatus is false by default', () => {
      spyOn(navigation, 'openMessage');
      const lockStatus = { Result: 'Locked', UserName: 'User1' } as UIUXLockStatus;
      (navigation as any).showRecordIsLockedMessage(lockStatus);
      const callArgs = (navigation.openMessage as jasmine.Spy).calls.mostRecent().args;
      const buttons = callArgs[3];
      expect(buttons.length).toBe(2);
      expect(buttons[1].text).toBe('Open as Read-Only');
    });
  });

  describe('openMessage - user closes without oaro', () => {
    it('should do nothing when formclosed is true but value is not oaro', () => {
      const onHiddenSubject = new Subject<void>();
      Object.defineProperty(modalService, 'onHidden', { get: () => onHiddenSubject, configurable: true });

      const mockContent = { formclosed: true, value: 'Cancel' };
      const mockRef = { content: mockContent } as unknown as BsModalRef;
      modalService.show.and.returnValue(mockRef);

      navigation.functioncode = 'RE';
      navigation.openMessage('Title', 'Message', MessageIcon.warning, []);

      spyOn(navigation.cmFunctions, 'getViewFromEdit');
      onHiddenSubject.next();

      expect(navigation.cmFunctions.getViewFromEdit).not.toHaveBeenCalled();
    });
  });

  describe('renavigate - System FeatureLevel', () => {
    it('should set lockCheckID to 1 for System level functions', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // CSA = ReviewCriteriaAssignment, FeatureLevel = System
      navigation.navigate('CSA', 0, 0, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(
        jasmine.any(String), 1, null, jasmine.any(Number)
      );
    });
  });

  describe('renavigate - MIDMR globref', () => {
    it('should use episodeOID as lockCheckID for MIDMR globref', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'TESTMR',
        IDView: 'TESTMRI',
        FeatureLevel: FeatureLevel.Episode,
        DefaultRoute: '/test',
        GlobalReference: ['MIDMR'],
        MidFMNumber: 50,
        GetPillKey: jasmine.createSpy().and.returnValue('TESTMR|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/test', 'TESTMR', 100, 200]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('TESTMR' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(
        'MIDMR', 300, null, 50
      );
    });

    it('should set routeparams[3] to episodeOID in routeToPage for MIDMR globref', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'TESTMR',
        IDView: 'TESTMRI',
        FeatureLevel: FeatureLevel.Episode,
        DefaultRoute: '/test',
        GlobalReference: ['MIDMR'],
        MidFMNumber: 50,
        GetPillKey: jasmine.createSpy().and.returnValue('TESTMR|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/test', 'TESTMR', 100, 200]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('TESTMR' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
      const navArgs = router.navigate.calls.mostRecent().args[0];
      expect(navArgs[3]).toEqual(300);
    });
  });

  describe('routeToPage - MICE (Microbiology) branch', () => {
    beforeEach(() => {
      authService.isFunctionSupported.and.returnValue(true);
      openItemsService.getItemByProp.and.returnValue(null);
    });

    it('should use lockCheck with episodeOID directly for MICE function code using explicit MIDMICR constant', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 300]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('MICE' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDMICR', 300, null, 62.41);
    });

    it('should navigate when MICE lock check returns Not Locked', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 300]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('MICE' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show record-locked message when MICE lock check returns Locked', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Locked', UserName: 'Jane' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 300]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      spyOn(navigation, 'openMessage');
      navigation.navigate('MICE' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        jasmine.stringContaining('Jane'),
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should show form-locked message for any other MICE lock result', () => {
      lockingService.lockCheck.and.returnValue(of({ Result: 'Form is locked by someone' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 300]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('MICE' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
    });

    it('should navigate on error (fallback) for MICE lock check', () => {
      lockingService.lockCheck.and.returnValue(throwError(() => new Error('network error')));
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 300]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('MICE' as any, 100, 200, 300, 'name', {} as BsModalRef);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should skip lock check and navigate directly when episodeOID is 0 (new record)', () => {
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|0'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 0]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('MICE' as any, 100, 200, 0, 'name', {} as BsModalRef);
      // Only the definition check (keyed on the encounter) runs — no record-level check on OID 0.
      expect(lockingService.lockCheck).toHaveBeenCalledTimes(1);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDMICR', 200, null, 62.41);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should skip lock check and navigate directly when episodeOID is null (new record)', () => {
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|null'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, null]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('MICE' as any, 100, 200, null, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).not.toHaveBeenCalledWith('MIDMICR', null, null, 62.41);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show Form is Locked for a new record while the User Fields Definition is being modified', () => {
      const mockModuleFunction = {
        IDEdit: 'MICE',
        IDView: 'MICI',
        FeatureLevel: FeatureLevel.Encounter,
        DefaultRoute: '/microbiology/microresult',
        GlobalReference: ['MIDMICR', 'MIDMICRE'],
        MidFMNumber: 62.41,
        GetPillKey: jasmine.createSpy().and.returnValue('MICE|100|200|0'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/microbiology/microresult', 'MICE', 200, 100, 0]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      lockingService.lockCheck.and.returnValue(
        of({ Result: 'User fields definition is being modified.' } as UIUXLockStatus)
      );
      spyOn(navigation, 'showFormIsLockedMessage');
      navigation.navigate('MICE' as any, 100, 200, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDMICR', 200, null, 62.41);
      expect(navigation.showFormIsLockedMessage).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('renavigate - MIDPFC globref', () => {
    it('should use formOID as lockCheckID for MIDPFC globref', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      const mockModuleFunction = {
        IDEdit: 'TESTPFC',
        IDView: 'TESTPFCI',
        FeatureLevel: FeatureLevel.Episode,
        DefaultRoute: '/test',
        GlobalReference: ['MIDPFC'],
        MidFMNumber: 0,
        GetPillKey: jasmine.createSpy().and.returnValue('TESTPFC|100|200|300'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/test', 'TESTPFC', 100, 200]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);
      navigation.navigate('TESTPFC' as any, 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, 999);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(
        'MIDPFC', 999, null, 0
      );
    });

    it('skips the lock check entirely for an unsaved definition (formOID 0 or negative)', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      const mockModuleFunction = {
        IDEdit: 'TESTPFC',
        IDView: 'TESTPFCI',
        FeatureLevel: FeatureLevel.Episode,
        DefaultRoute: '/test',
        GlobalReference: ['MIDPFC'],
        MidFMNumber: 0,
        GetPillKey: jasmine.createSpy().and.returnValue('TESTPFC|100|200|-1'),
        GetRouteParams: jasmine.createSpy().and.returnValue(['/test', 'TESTPFC', 100, 200]),
      };
      spyOn(navigation.cmFunctions, 'getFunctionFromFunctionCode').and.returnValue(mockModuleFunction as any);

      navigation.navigate('TESTPFC' as any, 100, 200, 300, 'name', {} as BsModalRef, undefined, {}, -1);

      expect(lockingService.lockCheck).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });
  });

  describe('renavigate - Employee FeatureLevel', () => {
    it('uses patientOID (the employee slot) as lockCheckID when there is no case OID', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // EMHE = Employee Health Edit, FeatureLevel = Employee, no episodeOID/case.
      navigation.navigate('EMHE', 100, 0, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(jasmine.any(String), 100, null, jasmine.any(Number));
    });

    it('prefers episodeOID (the case OID) over the employee slot when both are present', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      // WKCPE = Workers Comp Edit, FeatureLevel = Employee, distinct cases lock independently.
      navigation.navigate('WKCPE', 100, 0, 55, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith(jasmine.any(String), 55, null, jasmine.any(Number));
    });
  });

  describe('renavigate - Employee Health global remap (MIDEH -> MIDEMP)', () => {
    it('checks the lock under MIDEMP, since that is what the server actually reports it under', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));
      navigation.navigate('EMHE', 100, 0, 0, 'name', {} as BsModalRef);
      expect(lockingService.lockCheck).toHaveBeenCalledWith('MIDEMP', 100, null, jasmine.any(Number));
    });
  });

  describe('renavigate - report pill switch for the scheduled/report processing screens', () => {
    it('switches tabs on the open report-processing pill instead of opening a new route', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      Object.defineProperty(router, 'url', { value: '/reporting/userreportprocessing/', configurable: true });
      const pillTabSwitch = new Subject<string>();
      Object.defineProperty(openItemsService, 'pillTabSwitch', { value: pillTabSwitch, configurable: true });
      // A sibling Reports tab (RSPRE) is already open — this is the "open report-processing pill" the
      // sibling-shell shortcut in renavigate() finds via cmItemList.OpenItems.
      Object.defineProperty(openItemsService, 'cmItemList', {
        value: { OpenItems: [{ componentKey: 'RSPRE', isHidden: false, route: '/reporting/userreportprocessing/' }] },
        configurable: true,
      });
      spyOn(pillTabSwitch, 'next');
      spyOn(navigation, 'close');

      navigation.navigate('GRPT', 0, 0, 0, 'name', {} as BsModalRef);

      expect(pillTabSwitch.next).toHaveBeenCalledWith('GRPT');
      expect(navigation.close).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('opens the route normally when the current URL is not the report-processing screen', () => {
      openItemsService.getItemByProp.and.returnValue(null);
      authService.isFunctionSupported.and.returnValue(true);
      Object.defineProperty(router, 'url', { value: '/some-other-page', configurable: true });
      lockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as UIUXLockStatus));

      navigation.navigate('GRPT', 0, 0, 0, 'name', {} as BsModalRef);

      expect(router.navigate).toHaveBeenCalled();
    });
  });
});
