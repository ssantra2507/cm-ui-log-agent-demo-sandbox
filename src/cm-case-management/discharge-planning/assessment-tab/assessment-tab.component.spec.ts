import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssessmentTabComponent } from './assessment-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HCMService,
  HomeService,
  PatientService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

describe('AssessmentTabComponent', () => {
  let component: AssessmentTabComponent;
  let fixture: ComponentFixture<AssessmentTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AssessmentTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [
        Utilities,
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        BsModalService,
        CMValidators,
        FormBuilder,
        HCMService,
        HomeService,
        PatientService
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AssessmentTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      PAComments: [''],
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
