import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConcurrentReviewEntryComponent } from './concurrent-review-entry.component';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { HCMConcurrentReviewConcurrentReviews } from 'projects/cm-midas-api/model/hCMConcurrentReviewConcurrentReviews';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { FooterComponent } from '../footer/footer.component';
import { HeaderComponent } from '../header/header.component';
import { GeneralTabComponent } from '../general-tab/general-tab.component';
import { HCMService } from 'projects/cm-midas-api';
import { Idle } from '@ng-idle/core/public-api';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('ConcurrentReviewEntryComponent', () => {
  let component: ConcurrentReviewEntryComponent;
  let fixture: ComponentFixture<ConcurrentReviewEntryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ConcurrentReviewEntryComponent,
        CmCoreModule,
        CommonModule,
        NgxSpinnerModule,
        FooterComponent,
        HeaderComponent,
        GeneralTabComponent,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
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
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ConcurrentReviewEntryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call toggleExpandCollapseBtn for Accordion', () => {
    component['toggleExpandCollapseBtn']('detailsAccordion');
    expect(component['toggleExpandCollapseBtn']).toBeDefined();
  });

  it('should call getHCMEntryFormStatus for complete', () => {
    const formStatus: HCMConcurrentReviewConcurrentReviews = {
      Completed: 'Complete',
      PendingReason: '',
    };
    component['getHCMEntryFormStatus'](formStatus);
    expect(component['getHCMEntryFormStatus']).toBeDefined();
  });

  it('should call getHCMEntryFormStatus for pending', () => {
    const formStatus: HCMConcurrentReviewConcurrentReviews = {
      Completed: '',
      PendingReason: 'pending reasons',
    };
    component['getHCMEntryFormStatus'](formStatus);
    expect(component['getHCMEntryFormStatus']).toBeDefined();
  });

  it('should call getHCMEntryFormStatus for new', () => {
    const formStatus: HCMConcurrentReviewConcurrentReviews = {
      Completed: '',
      PendingReason: '',
    };
    component['getHCMEntryFormStatus'](formStatus);
    expect(component['getHCMEntryFormStatus']).toBeDefined();
  });
});
