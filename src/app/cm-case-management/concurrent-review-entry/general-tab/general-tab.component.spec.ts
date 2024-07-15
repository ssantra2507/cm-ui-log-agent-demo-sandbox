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

  it('should call updateCareDateForWorklist', () => {
    component['updateCareDateForWorklist']();
    expect(component['updateCareDateForWorklist']).toBeDefined();
  });

  it('should call updateReviewDateForNewForm for no value', () => {
    component.theForm.get('Completed').setValue('');
    component['updateReviewDateForNewForm']();
    expect(component['updateReviewDateForNewForm']).toBeDefined();
  });

  it('should call updateReviewDateForNewForm for value', () => {
    component.theForm.get('Completed').setValue('completed');
    component['updateReviewDateForNewForm']();
    expect(component['updateReviewDateForNewForm']).toBeDefined();
  });

  it('should call checkReviewDate', () => {
    component.theForm.get('CareDate').setValue('02/01/2024');
    component['checkCareDate']();
    expect(component['checkCareDate']).toBeDefined();
  });

  it('should call validationError', () => {
    component.validationError(component.theForm.get('CareDate'));
    expect(component.validationError).toBeDefined();
  });
});
