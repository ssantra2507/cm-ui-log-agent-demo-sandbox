import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResetpasswordComponent } from './resetpassword.component';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthService as ApiAuthService, CoreService as ApiCoreService, HelpService } from 'projects/cm-midas-api';
import { ToastrModule } from 'ngx-toastr';
import { UntypedFormBuilder } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('ResetpasswordComponent', () => {
  let component: ResetpasswordComponent;
  let fixture: ComponentFixture<ResetpasswordComponent>;

  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ResetpasswordComponent,
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [{ provide: UntypedFormBuilder, useValue: formBuilder }, ApiAuthService, ApiCoreService, HelpService],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetpasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
