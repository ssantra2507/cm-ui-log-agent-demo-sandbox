import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { MenuService } from './menu.service';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { AuthService as ApiAuthService, CoreService as ApiCoreService } from 'projects/cm-midas-api';

describe('MenuService', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ModalModule.forRoot()
      ],
      providers: [
        BsModalService,
        BsModalRef,
        ComponentLoaderFactory,
        PositioningService,
        AuthenticationService,
        ApiAuthService,
        CoreService,
        ApiCoreService,
      ],
    })
  );

  it('should be created', () => {
    const service: MenuService = TestBed.inject(MenuService);
    expect(service).toBeTruthy();
  });
});
