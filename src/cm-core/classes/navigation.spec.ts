import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { AuthenticationService, OpenitemsService, LockingService, EncounterService } from 'src/cm-services/public-api';
import { Navigation } from './navigation';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

describe('Navigation', () => {
  let testNavigation: Navigation;
  let toastr: ToastrService;
  let router: Router;
  let authService: AuthenticationService;
  let modalService: BsModalService;
  let openItemsService: OpenitemsService;
  let lockingService: LockingService;
  let encounterService: EncounterService;
  let toastService: ToastNotificationService;

  beforeEach(() => {
    testNavigation = new Navigation(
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
    expect(testNavigation).toBeTruthy();
  });
});
