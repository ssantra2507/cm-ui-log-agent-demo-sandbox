import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GeneralTabComponent } from './general-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, HCMService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormControl, FormGroup } from '@angular/forms';
import { constantRDE } from 'src/cm-core/classes/constant';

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
      providers: [PatientService, CoreService, HCMService, AuthenticationService, AuthService, WorklistService],
    }).compileComponents();
    fixture = TestBed.createComponent(GeneralTabComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Completed: new FormControl(''),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit', () => {
    component.ngOnInit();
    expect(component.asterisksMessage).toEqual(constantRDE.asterisksMessage);
  });
});
