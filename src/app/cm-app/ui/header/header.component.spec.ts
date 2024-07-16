import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ModalModule } from 'ngx-bootstrap/modal';
// import { DesktopIconComponent } from 'src/app/cm-integration/component/desktop-icon/desktop-icon.component';
import { AuthenticationService, HomeService } from 'src/app/cm-services/public-api';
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
  EncounterService as ApiEncounterService,
  RDEService as ApiRDEService,
  HomeService as ApiHomeService,
  HelpService as ApiHelpService,
  FocusService,
} from 'projects/cm-midas-api';
import { Router } from '@angular/router';
import { Location } from '@angular/common';

import { HelpService } from 'src/app/cm-help/service/help.service';
import { DesktopIconService } from 'src/app/cm-integration/service/desktop-icon.service';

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
  let router: Router;
  let authServiceSpy;
  let homeservice: HomeService;

  beforeEach(async () => {
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    let location = Location;
    await TestBed.configureTestingModule({
      declarations: [
        HeaderComponent,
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
          provider: AuthenticationService,
          useClass: MockAuthenticationService,
        },
        ApiCoreService,
        ApiAuthService,
        ApiPatientService,
        ApiEncounterService,
        ApiRDEService,
        FocusService,
        HomeService,
        HelpService,
        ApiHomeService,
        ApiHelpService,
        DesktopIconService,
        IntegrationService,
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

  xit('Favorites Enabled', () => {
    // const oldFavorites = localStorage.getItem('ShowFavorites');
    // fixture.detectChanges();
    // localStorage.setItem('ShowFavorites', 'Y');
    // expect(component.FavoritesEnabled()).toBeTruthy();
    // localStorage.setItem('ShowFavorites', '');
    // expect(component.FavoritesEnabled()).toBeTruthy();
    // localStorage.setItem('ShowFavorites', oldFavorites);
  });

  xit('Reminders Enabled', () => {
    // const oldReminders = localStorage.getItem('ShowReminderNotes');
    // localStorage.setItem('ShowReminderNotes', 'Y');
    // expect(component.RemindersEnabled()).toBeTruthy();
    // localStorage.setItem('ShowReminderNotes', '');
    // expect(component.RemindersEnabled()).toBeTruthy();
    // localStorage.setItem('ShowReminderNotes', oldReminders);
  });

  it('Side Bar Enabled', () => {
    const oldFavorites = localStorage.getItem('ShowFavorites');
    const oldReminders = localStorage.getItem('ShowReminderNotes');
    localStorage.setItem('ShowFavorites', 'Y');
    localStorage.setItem('ShowReminderNotes', 'Y');
    expect(component.sideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', 'Y');
    localStorage.setItem('ShowReminderNotes', 'N');
    expect(component.sideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', 'N');
    localStorage.setItem('ShowReminderNotes', 'Y');
    expect(component.sideBarEnabled()).toBeTruthy();
    localStorage.setItem('ShowFavorites', oldFavorites);
    localStorage.setItem('ShowReminderNotes', oldReminders);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
