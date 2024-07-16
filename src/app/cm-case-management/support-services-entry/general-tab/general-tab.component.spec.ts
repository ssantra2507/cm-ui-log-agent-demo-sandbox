import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GeneralTabComponent } from './general-tab.component';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/app/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        GeneralTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [PatientService, CoreService, AuthenticationService, AuthService, WorklistService],
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Completed: new FormControl(''),
    });
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
