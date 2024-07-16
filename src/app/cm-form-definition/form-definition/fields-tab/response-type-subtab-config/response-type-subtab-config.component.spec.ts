import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ResponseTypeSubtabConfigComponent } from './response-type-subtab-config.component';
import { TestBed } from '@angular/core/testing';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { RdeService } from 'src/app/cm-services/core/rde.service';
import { AuthService, CoreService, FocusService, RDEService, PatientService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';

xdescribe('ResponseTypeSubtabConfig', () => {
  let fixture;
  let component;
  let rdeService: RdeService;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;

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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [],
      imports: [
        ReactiveFormsModule,
        BrowserAnimationsModule,
        HttpClientTestingModule,
        FormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        RdeService,
        FormDefinitionService,
        FieldTabService,
        RDEService,
        BsModalService,
        CoreService,
        FocusService,
        AuthService,
        PatientService,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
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
        CMValidators,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ResponseTypeSubtabConfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    rdeService = TestBed.inject(RdeService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);
  });
  afterEach(() => {
    fixture.destroy();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
