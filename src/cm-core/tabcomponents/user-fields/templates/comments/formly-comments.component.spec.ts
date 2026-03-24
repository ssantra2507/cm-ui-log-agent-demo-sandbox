import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { FormlyCommentsComponent } from './formly-comments.component';
import { NO_ERRORS_SCHEMA, Directive } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import * as testData from 'src/cm-app/app/test-data/variables';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { FormControl } from '@angular/forms';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}
xdescribe('FormlyCommentsComponent', () => {
  let component: FormlyCommentsComponent;
  let modalService: BsModalService;
  let commentModalRef: BsModalRef;
  let fixture: ComponentFixture<FormlyCommentsComponent>;
  const defaultCSS = 'form-control form-icon-field';
  const invalidCSS = 'form-control form-icon-field-invalid';
  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [FormlyCommentsComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        ApiCoreService,
        ApiAuthService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormlyCommentsComponent);
    modalService = TestBed.inject(BsModalService);
    component = fixture.componentInstance;
    // fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });
});
