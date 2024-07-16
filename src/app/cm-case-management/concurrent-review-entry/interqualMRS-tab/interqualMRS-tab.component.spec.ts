import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Utilities } from 'src/app/cm-core/classes/utilities';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { AuthService, CoreService } from 'projects/cm-midas-api';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { InterqualMRSTabComponent } from './interqualMRS-tab.component';

xdescribe('InterQualMRSTabomponent', () => {
  let component: InterqualMRSTabComponent;
  let fixture: ComponentFixture<InterqualMRSTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        InterqualMRSTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(InterqualMRSTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      PAComments: [''],
    });
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
