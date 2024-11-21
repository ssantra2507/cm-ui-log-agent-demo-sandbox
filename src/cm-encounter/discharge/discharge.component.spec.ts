import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { DischargeComponent } from './discharge.component';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/public_api';
import { DatePipe } from '@angular/common';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Injectable, NO_ERRORS_SCHEMA } from '@angular/core';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { MidasUser } from 'src/cm-model/user';
import { EncounterService, OpenitemsService } from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  RegistrationService as ApiRegistrationService,
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { PatientService } from 'src/cm-services/public-api';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { IdleExpiry } from '@ng-idle/core';
import { RulesService } from 'src/cm-services/core/rules.service';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('DischargeComponent', () => {
  let component: DischargeComponent;
  let openItemsService: OpenitemsService;
  let fixture: ComponentFixture<DischargeComponent>;
  let encounterService: EncounterService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DischargeComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgIdleKeepaliveModule.forRoot(),
        FormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        TypeaheadModule.forRoot(),
        BsDatepickerModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        PopoverModule.forRoot(),
      ],
      providers: [
        BsModalService,
        DatePipe,
        BsModalRef,
        CMValidators,
        HelpService,
        { provide: IdleExpiry, useClass: MockExpiry },
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiRiskService,
        PatientService,
        CommonPropertiesService,
        RulesService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                EpisodeOID: 1,
              }),
            },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: false },
    }).compileComponents();
  });

  beforeEach(() => {
    const th = new TestHarness();
    const mUser: MidasUser = th.getDefaultUser();
    fixture = TestBed.createComponent(DischargeComponent);
    component = fixture.componentInstance;
    component.encounterOID = 1;
    openItemsService = TestBed.inject(OpenitemsService);
    openItemsService.initializeItemList();
    encounterService = TestBed.inject(EncounterService);

    spyOn(encounterService, 'isDischargeTypeOutpatient').and.callFake(() => of(false));

    fixture.detectChanges();
  });

  it('should create', () => {
    spyOn(component, 'ngOnInit').and.callFake(() => null);
    spyOn(component, 'initializePageTracking').and.callFake(() => null);
    component.encounterOID = 1;
    expect(component).toBeTruthy();
  });
});
