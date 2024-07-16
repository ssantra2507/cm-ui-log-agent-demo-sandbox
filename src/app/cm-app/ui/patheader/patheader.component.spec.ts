import { HttpClientTestingModule } from '@angular/common/http/testing';
import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { PatHeaderComponent } from './patheader.component';
import { AuthenticationService, PatientService } from 'src/app/cm-services/public-api';
import { of } from 'rxjs';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { getSamplePatient } from 'src/app/cm-core/classes/testharness';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, ModalModule, BsModalRef } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { Utilities } from 'src/app/cm-core/classes/utilities';

describe('PatHeaderComponent', () => {
  let component: PatHeaderComponent;
  let fixture: ComponentFixture<PatHeaderComponent>;

  beforeEach(async () => {
    // mockPatientService = jasmine.createSpyObj(['getPatient', 'isPatientSelected', 'InitializeExpansion']);

    await TestBed.configureTestingModule({
      declarations: [PatHeaderComponent],
      imports: [
        HttpClientTestingModule,
        PopoverModule.forRoot(),
        TooltipModule.forRoot(),
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ModalModule.forRoot(),
      ],
      providers: [
        AuthenticationService,
        PatientService,
        BsModalService,
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        Utilities,
        BsModalRef,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(PatHeaderComponent);
    component = fixture.componentInstance;
    component.patientService.setPatient(getSamplePatient());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('toggles expansion', () => {
    component.patientService.expanded = false;
    component.toggleExpansion();
    expect(component.getExpansion()).toBeTruthy();
    component.toggleExpansion();
    expect(component.getExpansion()).toBeFalsy();
  });
});
