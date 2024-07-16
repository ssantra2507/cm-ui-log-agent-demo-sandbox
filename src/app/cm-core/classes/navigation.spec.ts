import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import {
  AuthenticationService,
  OpenitemsService,
  LockingService,
  EncounterService,
} from 'src/app/cm-services/public-api';
import { Navigation } from './navigation';

describe('Navigation', () => {
  let testNavigation: Navigation;
  let toastService: ToastrService;
  let router: Router;
  let authService: AuthenticationService;
  let modalService: BsModalService;
  let openItemsService: OpenitemsService;
  let lockingService: LockingService;
  let encounterService: EncounterService;

  beforeEach(() => {
    testNavigation = new Navigation(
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
