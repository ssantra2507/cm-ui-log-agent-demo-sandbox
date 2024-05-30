import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CertificationsTabComponent } from './certifications-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';

describe('CertificationsTabComponent', () => {
  let component: CertificationsTabComponent;
  let fixture: ComponentFixture<CertificationsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CertificationsTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [PatientService, CoreService, AuthenticationService, AuthService, WorklistService],
    }).compileComponents();
    fixture = TestBed.createComponent(CertificationsTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      DateOfReview: new FormControl(''),
      TimeOfReview: new FormControl(''),
      CareDate: new FormControl(''),
      LevelOfCare: new FormControl(''),
      ReviewCategory: new FormControl(''),
      ReviewedBy: new FormControl(''),
      ReviewLocation: new FormControl(''),
      SeverityOfIllness: new FormControl(''),
      IntensityOfService: new FormControl(''),
      Completed: new FormControl(''),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngAfterViewInit', () => {
    component.ngAfterViewInit();
    expect(component.ngAfterViewInit).toBeDefined();
  });
});
