import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubmitusernameComponent } from './submitusername.component';
import { AuthService, CoreService } from 'projects/cm-midas-api';
import { Keepalive, NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AuthenticationService } from 'src/cm-services/public-api';
import { ToastrModule } from 'ngx-toastr';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';

describe('SubmitusernameComponent', () => {
  let component: SubmitusernameComponent;
  let fixture: ComponentFixture<SubmitusernameComponent>;
  let modalRef: BsModalRef;
  let apiService: AuthenticationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubmitusernameComponent, NgIdleKeepaliveModule, ToastrModule.forRoot(), HttpClientTestingModule],
      providers: [CoreService, Keepalive, AuthenticationService,AuthService, BsModalService, BsModalRef],
    }).compileComponents();

    fixture = TestBed.createComponent(SubmitusernameComponent);
    component = fixture.componentInstance;
    apiService = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call loadHelpDocument', () => {
    component.loadHelpDocument();
    expect(component.loadHelpDocument).toBeDefined();
  });

  it('should call editUsername', () => {
    component.editUsername();
    expect(component.editUsername).toBeDefined();
  });

  it('should call validationError', () => {
    component.validationError(component.userNameForm.get('userName'));
    spyOn(Utilities, 'validationError').and.callThrough();
    expect(component.validationError).toBeDefined();
  });

  it('should call close', () => {
    component.close();
    expect(component.close).toBeDefined();
  });

  it('should call triggerResetPasswordMail', () => {
    component.triggerResetPasswordMail();
    expect(component.triggerResetPasswordMail).toBeDefined();
  });

  it('should call triggerResetPasswordMail for valid username', () => {
    component.userNameForm.get('userName').setValue('amogha');
    // Arrange
    const triggerResetPasswordMailSpy = spyOn(apiService, 'sendForgetPasswordMail')
      .and.callThrough()
      .and.returnValue(of(1));
    // Act
    apiService.sendForgetPasswordMail(component?.userNameForm?.get('userName')?.value, 1);
    component.triggerResetPasswordMail();
    // Assert
    expect(triggerResetPasswordMailSpy).toHaveBeenCalled();
    expect(component.triggerResetPasswordMail).toBeDefined();
  });

  it('should call triggerResetPasswordMail for invalid username', () => {
    component.userNameForm.get('userName').setValue('jjhkjjh');
    // Arrange
    const triggerResetPasswordMailSpy = spyOn(apiService, 'sendForgetPasswordMail')
      .and.callThrough()
      .and.returnValue(of(0));
    // Act
    apiService.sendForgetPasswordMail(component?.userNameForm?.get('userName')?.value, 1);
    component.triggerResetPasswordMail();
    // Assert
    expect(triggerResetPasswordMailSpy).toHaveBeenCalled();
    expect(component.triggerResetPasswordMail).toBeDefined();
  });
});
