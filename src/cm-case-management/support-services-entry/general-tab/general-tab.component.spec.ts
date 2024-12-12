import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GeneralTabComponent } from './general-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, HCMService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';

describe('GeneralTabComponent', () => {
  let component: GeneralTabComponent;
  let fixture: ComponentFixture<GeneralTabComponent>;
  let dateOfServiceValue, dateEnteredValue, completedValue;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        GeneralTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [PatientService, CoreService, HCMService, AuthenticationService, AuthService, WorklistService],
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      DateEntered:new FormControl(''),
      DateOfService:new FormControl(''),
      Completed: new FormControl(''),
    });
    dateOfServiceValue = component.theForm.controls.DateOfService;
    dateEnteredValue = component.theForm.controls.DateEntered;
    completedValue = component.theForm.controls.Completed;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit', () => {
    component.ngOnInit();
    expect(component.asterisksMessage).toEqual(constantRDE.asterisksMessage);
  });
  it('should call when dateOfService value is empty and complete is false', () =>  {
    component.ngOnInit();
    expect(dateOfServiceValue.value).toBe('');
    completedValue.setValue(false);
    dateEnteredValue.setValue('12/12/2024');
    expect(dateOfServiceValue.value).toBe('12/12/2024');
  });
  it('should call when dateOfService value is empty and complete is true', () =>  {
    completedValue.setValue(true);
    dateEnteredValue.setValue('12/12/2024');
    component.ngOnInit();
    expect(dateOfServiceValue.value).toBe('');
  });
  it('should call when dateOfService not empty and complete is true', () => {
    completedValue.setValue(true);
    dateEnteredValue.setValue('12/12/2024');
    component.ngOnInit();
    expect(dateOfServiceValue.value).toBe('');
  });
});