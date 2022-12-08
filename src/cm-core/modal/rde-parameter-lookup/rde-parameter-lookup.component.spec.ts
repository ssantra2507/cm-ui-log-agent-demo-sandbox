import { HttpClient, HttpHandler } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';

import { RdeParameterLookupComponent } from './rde-parameter-lookup.component';

describe('OpenremotedataentryparameterComponent', () => {
  let component: RdeParameterLookupComponent;
  let fixture: ComponentFixture<RdeParameterLookupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RdeParameterLookupComponent ],
      imports: [
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ReactiveFormsModule
      ],
      providers: [
        HelpService,
        AuthenticationService,
        AuthService,
        OpenitemsService,
        LockingService,
        CoreService,
        BsModalService,
        RDEService,
        FocusService,
        CMValidators
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RdeParameterLookupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
