import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FooterComponent } from './footer.component';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormArray, UntypedFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NO_ERRORS_SCHEMA, Directive } from '@angular/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ModalModule } from 'ngx-bootstrap/modal';
import {
  OpenitemsService,
  LockingService,
  RegistrationService,
  AuthenticationService,
} from 'src/app/cm-services/public-api';
import { Router } from '@angular/router';
import { MessageComponent } from 'src/app/cm-core/modal/message/message.component';
import { of } from 'rxjs';
import * as testData from '../../test-data/variables';
import { CMComponent } from 'src/app/cm-model/core';
import { RemindernoteService } from 'src/app/cm-services/app/remindernote.service';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

class TestingComponent {}

xdescribe('FooterComponent', () => {
  let router: Router;
  let openitemsService: OpenitemsService;
  let modalService: BsModalService;
  let reminderNoteService: RemindernoteService;
  let lockingService: LockingService;
  let authenticationService: AuthenticationService;
  let registrationService: RegistrationService;
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [FooterComponent, MessageComponent],
      imports: [
        ReactiveFormsModule,
        RouterTestingModule.withRoutes([
          { path: 'home', component: TestingComponent },
          { path: 'worklist', component: TestingComponent },
        ]),
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalRef,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
      ],
    })
      //.overrideModule(BrowserDynamicTestingModule, { set: { entryComponents: [MessageComponent] } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    router = TestBed.get(Router);
    openitemsService = TestBed.get(OpenitemsService);
    modalService = TestBed.get(BsModalService);
    reminderNoteService = TestBed.get(RemindernoteService);
    lockingService = TestBed.get(LockingService);
    authenticationService = TestBed.get(AuthenticationService);
    registrationService = TestBed.get(RegistrationService);
    fixture.detectChanges();
  });

  beforeEach(() => {
    component.midasUser = testData.midasUser;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`pillClick`, () => {
    it(`should not select pill and navigate`, () => {
      // Arrange
      const openItem = {
        name: 'test',
        id: 1,
        description: 'test',
        descriptionMod: 'test',
        descriptionType: 'test',
        selected: true,
        route: '',
        isDirty: false,
        isHidden: true,
        componentKey: 'test',
        traversalIndex: -1,
        blockClose: false,
      };
      component.openitems = [openItem];
      const selectItemSpy = spyOn(openitemsService, 'selectItem').and.callThrough();
      const navigateSpy = spyOn(router, 'navigate').and.callThrough();

      // Act
      component.pillClick(0);

      // Assert
      expect(selectItemSpy).not.toHaveBeenCalled();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it(`should select pill and navigate`, () => {
      // Arrange
      const openItem = {
        name: 'test',
        id: 0,
        description: 'test',
        descriptionMod: 'test',
        descriptionType: 'test',
        selected: false,
        route: '',
        isDirty: false,
        isHidden: true,
        componentKey: 'test',
        traversalIndex: -1,
        blockClose: false,
      };
      component.openitems = [openItem];
      const selectItemSpy = spyOn(openitemsService, 'selectItem').and.callThrough();
      const navigateSpy = spyOn(router, 'navigate').and.callThrough();

      // Act
      component.pillClick(0);

      // Assert
      expect(selectItemSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(['']);
    });
  });

  describe(`pillclose`, () => {
    it(`should close pill`, () => {
      // Arrange
      const cmComponent: CMComponent = {
        name: 'test',
        id: 1,
        description: 'test',
        descriptionMod: 'test',
        descriptionType: 'test',
        selected: false,
        route: 'test',
        isDirty: false,
        isHidden: false,
        componentKey: 'test',
        traversalIndex: -1,
        blockClose: false,
      };
      spyOn(openitemsService, 'getItem').and.returnValue(cmComponent);
      spyOn(sessionStorage, 'getItem').and.returnValue(
        JSON.stringify({
          InitialSubject: 'test',
          LocalSubject: 'test',
          InitialMessage: 'test',
          LocalMessage: 'test',
          Note: {
            Subject: 'test',
            OID: 1,
            Name: 'test',
          },
          riskEvent: 'test',
          patientData: 'test',
          componentKey: 'RN|',
        })
      );
      const getUserSpy = spyOn(authenticationService, 'getUser').and.returnValue(testData.midasUser);

      // Act
      component.pillClose(0);

      // Assert
    });
  });

  describe(`RemovePill`, () => {
    it(`should remove pill`, () => {
      // Arrange
      const openItem = {
        name: 'test',
        id: 0,
        description: 'test',
        descriptionMod: 'test',
        descriptionType: 'test',
        selected: true,
        route: '',
        isDirty: false,
        isHidden: true,
        componentKey: 'RN|',
        traversalIndex: -1,
        blockClose: false,
      };
      component.openitems = [openItem];
      spyOn(openitemsService, 'removeItem').and.returnValue([]);
      const sessionRemoveItem = spyOn(sessionStorage, 'removeItem').and.callThrough();

      // Act
      component.pillClose(0);

      // Assert
      expect(sessionRemoveItem).toHaveBeenCalled();
    });
  });
});
