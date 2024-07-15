import { DatePipe } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { ToastrModule } from 'ngx-toastr';
import { TestHarness } from 'src/app/cm-core/classes/testharness';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { CmCoreModule } from 'src/app/cm-core/public_api';
import { HelpService } from 'src/app/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import { MidasUser } from 'src/app/cm-model/user';
import {
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  RegistrationService,
} from 'src/app/cm-services/public-api';
import { of } from 'rxjs';
import { EncounterComponent } from './encounter.component';
import { EncounterGeneralComponent } from './general/general.component';

xdescribe('EncounterComponent', () => {
  let component: EncounterComponent;
  let openItemsService: OpenitemsService;
  let fixture: ComponentFixture<EncounterComponent>;
  let registrationService: RegistrationService;
  let lockingService: LockingService;
  let encounterService: EncounterService;
  let dictionaryService: DictionaryService;
  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [EncounterComponent, EncounterGeneralComponent],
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
        TooltipModule.forRoot(),
      ],
      providers: [
        BsModalService,
        DatePipe,
        BsModalRef,
        CMValidators,
        HelpService,
        RegistrationService,
        LockingService,
        EncounterService,
        ApiRegistrationService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiRiskService,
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
        Utilities,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    const th = new TestHarness();
    const mUser: MidasUser = th.getDefaultUser();
    fixture = TestBed.createComponent(EncounterComponent);
    component = fixture.componentInstance;
    component.encounter = { ExtScreen: {}, EncounterTypeCurrent: { OID: 1 } };
    component.extScreenData = {};
    component.patientOID = 1;
    component.EncounterTypeDefaultOID = 0;
    openItemsService = TestBed.inject(OpenitemsService);
    registrationService = TestBed.inject(RegistrationService);
    lockingService = TestBed.inject(LockingService);
    encounterService = TestBed.inject(EncounterService);
    dictionaryService = TestBed.inject(DictionaryService);

    openItemsService.initializeItemList();

    spyOn(component, 'getEncounterFromDB').and.callFake(() => null);

    spyOn(encounterService, 'getEncounter').and.callFake(() =>
      of({ ExtScreenData: {}, EncounterTypeCurrent: { OID: 1 } })
    );
    spyOn(encounterService, 'isEncounterTypeInpatient').and.callFake(() => of(true));

    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
