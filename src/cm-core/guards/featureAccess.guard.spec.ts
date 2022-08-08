import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FeatureAccessGuard } from './featureAccess.guard';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { CoreService as ApiCoreService, AuthService as ApiAuthService } from 'projects/cm-midas-api';

describe('FeatureAccessGuard', () => {
  let guard: FeatureAccessGuard;

  beforeEach(() => {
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
      ],
      providers: [BsModalService, ComponentLoaderFactory, PositioningService, ApiCoreService, ApiAuthService],
    });
    guard = TestBed.inject(FeatureAccessGuard);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });
});
