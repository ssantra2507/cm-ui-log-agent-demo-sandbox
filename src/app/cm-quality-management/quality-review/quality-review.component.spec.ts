import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  FocusService as ApiFocusService,
  HelpService as ApiHelpService,
  HelpService,
  PatientService as ApiPatientService,
  QMService as ApiQMService,
  RDEService as ApiRDEService,
  RiskService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';
import { QMService } from 'src/app/cm-services/public-api';

import { QualityReviewComponent } from './quality-review.component';
import { NgxSpinnerService } from 'ngx-spinner';

describe('QualityReviewComponent', () => {
  let component: QualityReviewComponent;
  let fixture: ComponentFixture<QualityReviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [QualityReviewComponent],
      imports: [
        FormsModule,
        ReactiveFormsModule,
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
        NgxSpinnerService,
        FormsModule,
        ReactiveFormsModule,
      ],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        CMValidators,
        HelpService,
        Utilities,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
        ApiQMService,
        QMService,
        RiskService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(QualityReviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
