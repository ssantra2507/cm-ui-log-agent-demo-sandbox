import { HttpClientTestingModule } from '@angular/common/http/testing';
import { inject, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import { AuthService as ApiAuthService, CoreService as ApiCoreService } from 'projects/cm-midas-api';
import { DesktopIconService } from './desktop-icon.service';

// TODO: Fix tests.
// Argument of type '"Windows"' is not assignable to parameter of type 'Expected<HostOS>'.
xdescribe('Service: DesktopIcon', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        DesktopIconService,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
      ],
    });
  });

  it('should create', inject([DesktopIconService], (service: DesktopIconService) => {
    expect(service).toBeTruthy();
  }));
});
