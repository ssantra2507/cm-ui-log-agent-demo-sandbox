import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { ROUTES, Route } from '@angular/router';

import { ApiModule as MidasApiModule } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationGuard } from 'src/cm-core/guards/authentication.guard';
import { CanDeactivateGuard } from 'src/cm-core/guards/canDeactivate.guard';
import { FeatureAccessGuard } from 'src/cm-core/guards/featureAccess.guard';
import { CmQualityManagementModule } from './cm-quality-management.module';
import { QualityManagementRoutingModule } from './cm-quality-management-routing.module';

describe('CmQualityManagementModule', () => {
  it('should create an instance', () => {
    expect(new CmQualityManagementModule()).toBeTruthy();
  });

  describe('declarations', () => {
    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [
          CmQualityManagementModule,
          MidasApiModule,
          HttpClientTestingModule,
          RouterTestingModule,
          NgIdleKeepaliveModule.forRoot(),
          ToastrModule.forRoot(),
        ],
      }).compileComponents();
    });

    it('should provide CMValidators', () => {
      expect(TestBed.inject(CMValidators)).toBeTruthy();
    });
  });
});

describe('QualityManagementRoutingModule', () => {
  let routes: Route[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, QualityManagementRoutingModule],
    });
    routes = (TestBed.inject(ROUTES) as Route[][]).flat();
  });

  it('should create an instance', () => {
    expect(new QualityManagementRoutingModule()).toBeTruthy();
  });

  it('should no longer register drug therapy routes', () => {
    expect(routes.some((r) => r.path?.startsWith('drug-therapy/'))).toBeFalse();
  });

  it('should guard the generic quality management routes', () => {
    const qmRoutes = routes.filter((r) => r.path?.startsWith('qualitymanagement/'));
    expect(qmRoutes.length).toBe(2);
    qmRoutes.forEach((route) => {
      expect(route.canActivate).toEqual([AuthenticationGuard, FeatureAccessGuard]);
      expect(route.canDeactivate).toEqual([CanDeactivateGuard]);
      expect(route.runGuardsAndResolvers).toBe('pathParamsChange');
    });
  });
});
