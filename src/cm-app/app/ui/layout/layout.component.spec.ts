import { async, ComponentFixture, TestBed } from '@angular/core/testing';

import { LayoutComponent } from './layout.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ModalModule } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
  HomeService as ApiHomeService,
  CoreService,
} from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { HttpEvent } from '@angular/common/http';

describe('LayoutComponent', () => {
  let component: LayoutComponent;
  let fixture: ComponentFixture<LayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      declarations: [LayoutComponent],
      providers: [ApiCoreService, ApiAuthService, ApiPatientService, ApiRDEService, ApiHomeService, CoreService],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(LayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call PROTOCOL URL site parameter in ngOnInit to start signalR connection', () => {
    let url = 'https://d97mdhidbcm08.midasnet.local/MidasWeb/D97MDHIDBCM08.MIDASNET.LOCAL/FDEV/CMAngular';
    const coreServ = fixture.debugElement.injector.get(CoreService);
    const getSiteParameterSpy = spyOn(coreServ, 'getSiteParameter').and.returnValue(
      of(url as unknown as HttpEvent<string>)
    );
    component.ngOnInit();
    expect(getSiteParameterSpy).toHaveBeenCalled();
  });
});
