import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DischargeInfoTabComponent } from './discharge-info-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';

describe('DischargeInfoTabComponent', () => {
  let component: DischargeInfoTabComponent;
  let fixture: ComponentFixture<DischargeInfoTabComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DischargeInfoTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(DischargeInfoTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      PhysicianDischarge: new FormControl(''),
      DischargeRisks: new FormControl(''),
      DischargeScreens: new FormControl(''),
      DateOfHCMDisch: new FormControl(''),
      Placement: new FormControl(''),
      DischargeStatus: new FormControl(''),
      AttributionDelays: new FormControl(''),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
