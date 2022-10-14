import { async, ComponentFixture, fakeAsync, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { ModalModule } from 'ngx-bootstrap/modal';
// import { DesktopIconComponent } from 'src/cm-integration/component/desktop-icon/desktop-icon.component';
import { AuthenticationService, HomeService, LogoutReason  } from 'src/cm-services/public-api';
import { DebugElement, Directive } from '@angular/core';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { MenubarModule } from 'primeng/menubar';
import * as testData from '../../test-data/variables';
import { ToastrModule } from 'ngx-toastr';
import {
  IntegrationService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  PatientService as ApiPatientService,
  RDEService as ApiRDEService,
} from 'projects/cm-midas-api';
import { Router } from '@angular/router';
import { event } from 'jquery';
import { By } from '@angular/platform-browser';
import { Location } from '@angular/common';
import { RdeService } from 'src/cm-services/core/rde.service';
import {
  ChangeDetectorRef,
} from '@angular/core';

import { MenuService } from 'src/cm-services/core/menu.service';

@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let debugElement: DebugElement;
  let autheService: AuthenticationService;
  let router:Router
  let authServiceSpy;
  let homeservice: HomeService;

  beforeEach(async() => {
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    let location = Location;
    await TestBed.configureTestingModule({
      declarations: [HeaderComponent, 
        // DesktopIconComponent
      ],
      imports: [
        FormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        TooltipModule.forRoot(),
        MenubarModule,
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
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        ApiRDEService,
        IntegrationService,
        AuthenticationService,
        HomeService,
        RdeService,
        ChangeDetectorRef,
        BsModalRef,
        LogoutReason,
        MenuService
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    debugElement = fixture.debugElement;
    autheService = debugElement.injector.get(AuthenticationService);
    homeservice = debugElement.injector.get(HomeService);
    authServiceSpy = spyOn(autheService, 'generateToken').and.callFake(() => {});
    fixture.detectChanges();
  });

  it('Favorites Enabled', () => {
    const oldFavorites = localStorage.getItem('ShowFavorites');
    fixture.detectChanges();
    localStorage.setItem('ShowFavorites', 'Y');
    // expect(component.FavoritesEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', '');
    // expect(component.FavoritesEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', oldFavorites);
  });

  it('Reminders Enabled', () => {
    const oldReminders = localStorage.getItem('ShowReminderNotes');
    localStorage.setItem('ShowReminderNotes', 'Y');
    // expect(component.RemindersEnabled()).toBeTruthy();
    localStorage.setItem('ShowReminderNotes', '');
    // expect(component.RemindersEnabled()).toBeTruthy();
    localStorage.setItem('ShowReminderNotes', oldReminders);
  });

  it('Side Bar Enabled', () => {
    const oldFavorites = localStorage.getItem('ShowFavorites');
    const oldReminders = localStorage.getItem('ShowReminderNotes');
    localStorage.setItem('ShowFavorites', 'Y');
    localStorage.setItem('ShowReminderNotes', 'Y');
    // expect(component.SideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', 'Y');
    localStorage.setItem('ShowReminderNotes', 'N');
    // expect(component.SideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', 'N');
    localStorage.setItem('ShowReminderNotes', 'Y');
    // expect(component.SideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', oldFavorites);
    localStorage.setItem('ShowReminderNotes', oldReminders);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });


});
