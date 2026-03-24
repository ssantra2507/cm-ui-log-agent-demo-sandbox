import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { LinkMidasToADComponent } from './link-midas-to-ad.component';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { CmCoreModule } from 'src/cm-core/public_api';
import { AuthenticationService } from 'src/cm-services/public-api';
import { of } from 'rxjs';
import { ToastrModule } from 'ngx-toastr';
import { CoreService as ApiCoreService, AuthService as ApiAuthService } from 'projects/cm-midas-api';

describe('LinkMidasToADComponent', () => {
  let linkmidasRef: BsModalRef;
  let authService: AuthenticationService;
  let component: LinkMidasToADComponent;
  let fixture: ComponentFixture<LinkMidasToADComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [LinkMidasToADComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        BsModalRef,
        ApiCoreService,
        ApiAuthService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(LinkMidasToADComponent);
    component = fixture.componentInstance;
    linkmidasRef = TestBed.inject(BsModalRef);
    authService = TestBed.inject(AuthenticationService);
    fixture.detectChanges();
  });

  it('Test', () => {
    expect(true).toBeTruthy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`close`, () => {
    it(`should close`, () => {
      // Arrange
      component.formClosed = false;

      // Act
      component.close();

      // Assert
      expect(component.formClosed).toEqual(true);
    });
  });
});
