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
import { DrugTherapyComponent } from './drug-therapy/drug-therapy.component';
import { DrugTherapyGeneralComponent } from './drug-therapy/general/drug-therapy-general.component';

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

    it('should declare DrugTherapyComponent', () => {
      expect(TestBed.createComponent(DrugTherapyComponent)).toBeTruthy();
    });

    it('should declare DrugTherapyGeneralComponent', () => {
      expect(TestBed.createComponent(DrugTherapyGeneralComponent)).toBeTruthy();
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

  it('should register the drug therapy route with a lock id', () => {
    const route = routes.find(
      (r) => r.path === 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID/:LockID'
    );
    expect(route).toBeTruthy();
    expect(route?.component).toBe(DrugTherapyComponent);
  });

  it('should register the drug therapy route without a lock id', () => {
    const route = routes.find((r) => r.path === 'drug-therapy/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID');
    expect(route).toBeTruthy();
    expect(route?.component).toBe(DrugTherapyComponent);
  });

  it('should order the drug therapy routes before the generic quality management routes', () => {
    const firstDrug = routes.findIndex((r) => r.path?.startsWith('drug-therapy/'));
    const firstGeneric = routes.findIndex((r) => r.path?.startsWith('qualitymanagement/'));
    expect(firstDrug).toBeGreaterThanOrEqual(0);
    expect(firstDrug).toBeLessThan(firstGeneric);
  });

  it('should guard both drug therapy routes', () => {
    const drugRoutes = routes.filter((r) => r.path?.startsWith('drug-therapy/'));
    expect(drugRoutes.length).toBe(2);
    drugRoutes.forEach((route) => {
      expect(route.canActivate).toEqual([AuthenticationGuard, FeatureAccessGuard]);
      expect(route.canDeactivate).toEqual([CanDeactivateGuard]);
      expect(route.runGuardsAndResolvers).toBe('pathParamsChange');
    });
  });
});
