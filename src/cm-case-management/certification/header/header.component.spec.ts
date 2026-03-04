import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { UntypedFormBuilder } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  CoreService,
  AuthService,
  DocumentViewerService,
} from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthenticationService, HomeService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let fb = new UntypedFormBuilder();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HeaderComponent,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        ApiHelpService,
        ApiHomeService,
        HomeService,
        HelpService,
        CoreService,
        DocumentViewerService,
        AuthService,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should emit validateFormEmitter when validateForm is called', () => {
    // Arrange
    spyOn(component.validateFormEmitter, 'emit');

    // Act
    component.validateForm('singledocument');

    // Assert
    expect(component.validateFormEmitter.emit).toHaveBeenCalledWith('singledocument');
  });
  it('should emit documentListToastEmitter event when documentListToast is called', () => {
    // Arrange
    component.documentListToastEmitter = jasmine.createSpyObj('EventEmitter', ['emit']);

    // Act
    component.documentListToast();

    // Assert
    expect(component.documentListToastEmitter.emit).toHaveBeenCalled();
  });
});
