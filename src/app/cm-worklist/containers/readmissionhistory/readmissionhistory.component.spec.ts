import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { TableModule } from 'primeng/table';
import { ReadmissionhistoryComponent } from './readmissionhistory.component';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';

describe('ReadmissionhistoryComponent', () => {
  let component: ReadmissionhistoryComponent;
  let fixture: ComponentFixture<ReadmissionhistoryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ReadmissionhistoryComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        CmCoreModule,
        TableModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ReadmissionhistoryComponent);
    component = fixture.componentInstance;
    component.patientOID = 1;
    component.encounterOID = 1;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
