import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { NavigatePillsService } from './navigate-pills.service';
import { CoreService as ApiCoreService, MidasFunctions } from 'projects/cm-midas-api';
import { LockingService, OpenitemsService, EncounterService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SessionStorageService } from '../core/session-storage.service';
import { ToastNotificationService } from '../core/toast-notification.service';
import { Navigation } from 'src/cm-core/classes/navigation';

describe('NavigatePillsService', () => {
  let service: NavigatePillsService;

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  const openItemsServiceMock = {
    getItemByProp: jasmine.createSpy('getItemByProp'),
    isSameEncounter: jasmine.createSpy('isSameEncounter'),
  };

  const apiCoreServiceMock = {
    unlockFunction: jasmine.createSpy('unlockFunction').and.returnValue(of({})),
  };

  const toastrMock = {
    clear: jasmine.createSpy('clear'),
  };

  const modalServiceMock = {
    show: jasmine.createSpy('show'),
    onHidden: of({}),
  };

  const lockingServiceMock = {
    lockCheck: jasmine.createSpy('lockCheck'),
  };

  const encounterServiceMock = {
    isDischargeTypeOutpatient: jasmine.createSpy('isDischargeTypeOutpatient'),
  };

  const authServiceMock = {
    isFunctionSupported: jasmine.createSpy('isFunctionSupported'),
  };

  const storageServiceMock = {};

  const toastServiceMock = {
    genericToast: jasmine.createSpy('genericToast'),
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        NavigatePillsService,
        { provide: ApiCoreService, useValue: apiCoreServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: ToastrService, useValue: toastrMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: EncounterService, useValue: encounterServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: SessionStorageService, useValue: storageServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
      ],
    });
    service = TestBed.inject(NavigatePillsService);

    // Reset spies before each test
    routerMock.navigate.calls.reset();
    openItemsServiceMock.getItemByProp.calls.reset();
    openItemsServiceMock.isSameEncounter.calls.reset();
    apiCoreServiceMock.unlockFunction.calls.reset();
    apiCoreServiceMock.unlockFunction.and.returnValue(of({}));
  });

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should have fromNewReview as false', () => {
      expect(service.fromNewReview).toBeFalse();
    });

    it('should have concurrentReviewEpisodeOID as null', () => {
      expect(service.concurrentReviewEpisodeOID).toBeNull();
    });

    it('should have reviewHistoryEpisodeOID as null', () => {
      expect(service.reviewHistoryEpisodeOID).toBeNull();
    });

    it('should have supportReviewEpisodeOID as null', () => {
      expect(service.supportReviewEpisodeOID).toBeNull();
    });
  });

  describe('openReviewInNewPill', () => {
    const functionCode = 'CR' as MidasFunctions;
    const patientOID = 100;
    const encounterOID = 200;
    const episodeOID = 300;
    const theData = { LockID: 999 };
    const messageRef = {} as any;

    it('should return early when fromNewReview is true', () => {
      service.fromNewReview = true;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(openItemsServiceMock.getItemByProp).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to existing pill when same episode is already open', () => {
      service.fromNewReview = false;
      const pillKey = `${functionCode}|${patientOID}|${encounterOID}|${episodeOID}`;
      openItemsServiceMock.getItemByProp.and.returnValue({ route: '/existing-route' });

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(openItemsServiceMock.getItemByProp).toHaveBeenCalledWith('componentKey', pillKey);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/existing-route']);
    });

    it('should call modalRef.hide when navigating to existing pill and modalRef is provided', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue({ route: '/existing-route' });
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, false, modalRefMock);

      expect(routerMock.navigate).toHaveBeenCalledWith(['/existing-route']);
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should unlock and navigate when same encounter exists and fromMegaMenu is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-encounter', lockID: 555 });
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, true);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 555 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, undefined);
    });

    it('should unlock and pass modalRef when same encounter exists and fromMegaMenu is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-encounter', lockID: 555 });
      spyOn(service, 'navigateRoute');
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, true, modalRefMock);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 555 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRefMock);
    });

    it('should set fromNewReview and navigate to existing route when same encounter exists and fromMegaMenu is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-encounter', lockID: 555 });

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(service.fromNewReview).toBeTrue();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/same-encounter']);
    });

    it('should call modalRef.hide when same encounter exists and fromMegaMenu is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-encounter', lockID: 555 });
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, false, modalRefMock);

      expect(service.fromNewReview).toBeTrue();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/same-encounter']);
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should unlock and navigate when no existing pill and lockCheck is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, true);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 999 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, undefined);
    });

    it('should unlock and pass modalRef when no existing pill and lockCheck is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, true, false, modalRefMock);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 999 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRefMock);
    });

    it('should navigate directly when no existing pill and lockCheck is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(apiCoreServiceMock.unlockFunction).not.toHaveBeenCalled();
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, undefined);
    });

    it('should pass modalRef to navigateRoute when lockCheck is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, false, modalRefMock);

      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRefMock);
    });

    it('should handle isSameEncounter returning object without route', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: null });
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef, undefined);
    });
  });

  describe('openReviewInNewPill1', () => {
    const functionCode = 'CR' as MidasFunctions;
    const patientOID = 100;
    const encounterOID = 200;
    const episodeOID = 300;
    const theData = { LockID: 888 };
    const messageRef = {} as any;

    it('should do nothing when fromNewReview is true', () => {
      service.fromNewReview = true;

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(openItemsServiceMock.getItemByProp).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to existing pill when same episode is already open', () => {
      service.fromNewReview = false;
      const pillKey = `${functionCode}|${patientOID}|${encounterOID}|${episodeOID}`;
      openItemsServiceMock.getItemByProp.and.returnValue({ route: '/existing-route-1' });

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(openItemsServiceMock.getItemByProp).toHaveBeenCalledWith('componentKey', pillKey);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/existing-route-1']);
    });

    it('should unlock and navigate when same encounter exists and fromMegaMenu is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-enc', lockID: 777 });
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false, true);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 777 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef);
    });

    it('should set fromNewReview and navigate when same encounter exists and fromMegaMenu is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '/same-enc', lockID: 777 });

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(service.fromNewReview).toBeTrue();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/same-enc']);
    });

    it('should unlock and navigate when no existing pill and lockCheck is true', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, true);

      expect(apiCoreServiceMock.unlockFunction).toHaveBeenCalledWith({ LockID: 888 });
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef);
    });

    it('should navigate directly when no existing pill and lockCheck is false', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue(null);
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(apiCoreServiceMock.unlockFunction).not.toHaveBeenCalled();
      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef);
    });

    it('should handle isSameEncounter returning object with falsy route', () => {
      service.fromNewReview = false;
      openItemsServiceMock.getItemByProp.and.returnValue(null);
      openItemsServiceMock.isSameEncounter.and.returnValue({ route: '' });
      spyOn(service, 'navigateRoute');

      service.openReviewInNewPill1(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef, false);

      expect(service.navigateRoute).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, messageRef);
    });
  });

  describe('navigateRoute', () => {
    it('should create Navigation instance and call navigate without modalRef', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      const functionCode = 'CR' as MidasFunctions;
      const patientOID = 100;
      const encounterOID = 200;
      const episodeOID = 300;
      const messageRef = {} as any;

      service.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef);

      expect(navigateSpy).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, '', messageRef, undefined);
    });

    it('should pass modalRef to Navigation.navigate when provided', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      const functionCode = 'CR' as MidasFunctions;
      const patientOID = 100;
      const encounterOID = 200;
      const episodeOID = 300;
      const messageRef = {} as any;
      const modalRefMock = { hide: jasmine.createSpy('hide'), setClass: jasmine.createSpy('setClass') } as any;

      service.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRefMock);

      expect(navigateSpy).toHaveBeenCalledWith(functionCode, patientOID, encounterOID, episodeOID, '', messageRef, modalRefMock);
    });
  });
});
