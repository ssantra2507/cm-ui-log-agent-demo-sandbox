import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { CriticalErrorComponent } from './criticalerror.component';

describe('CriticalErrorComponent', () => {
  let component: CriticalErrorComponent;
  let fixture: ComponentFixture<CriticalErrorComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CriticalErrorComponent],
      imports: [
        RouterTestingModule,
        HttpClientTestingModule,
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
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CriticalErrorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`Close`, () => {
    it(`should route to home`, () => {
      // Arrange
      const navigateSpy = spyOn(component.router, 'navigate').and.callThrough();

      // Act
      component.close();

      // Assert
      expect(navigateSpy).toHaveBeenCalled();
    });
  });
});
