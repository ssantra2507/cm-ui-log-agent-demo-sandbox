import { TestBed, async, ComponentFixture, fakeAsync } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { AppComponent } from './app.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ToastrModule } from 'ngx-toastr';
import { CoreService as ApiCoreService, AuthService as ApiAuthService } from 'projects/cm-midas-api';
import { LoginComponent } from './login/login.component';
import { HomeComponent } from './home/home.component';
import { CriticalErrorComponent } from './ui/pages/criticalerror/criticalerror.component';
import { routes } from './app-routing.module'
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { AuthenticationService } from 'src/cm-services/public-api';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

describe('AppComponent', () => {
  beforeEach(async() => {
    TestBed.configureTestingModule({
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
      declarations: [AppComponent],
      providers: [BsModalService, ComponentLoaderFactory, PositioningService, ApiCoreService, ApiAuthService],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.debugElement.componentInstance;
    expect(app).toBeTruthy();
  });



});


  // --- routing ---
  // describe('Routing: routingApp',()=>{

  //   let location: Location;
  //   let router: Router;
  
  //   let component: AppComponent;
  //   let fixture: ComponentFixture<AppComponent>;
  
  //   beforeEach(async()=>{
  
  //     await TestBed.configureTestingModule({
  //       declarations:[
  //         LoginComponent,
  //         HomeComponent,
  //         AppComponent,
  //         CriticalErrorComponent
  //       ],
  //       imports:[
  //         RouterTestingModule.withRoutes(routes),
  //         HttpClientTestingModule,
  //         FormsModule, ReactiveFormsModule,
  //         NgIdleKeepaliveModule.forRoot(),
  //         ToastrModule.forRoot({
  //           positionClass: 'toast-bottom-center',
  //           preventDuplicates: true,
  //           timeOut: 4000,
  //           closeButton: true,
  //           tapToDismiss: true,
  //         }),
  //       ],
  //       providers:[
  //         AuthenticationService,
  //         EnvironmentService,
  //         FieldRulesService,
  //         RulesService,
  //         BsModalService, 
  //         ComponentLoaderFactory, 
  //         PositioningService, 
  //         ApiCoreService, 
  //         ApiAuthService  
  //       ]
  //     }).compileComponents();
  
  //   });
  
  //   beforeEach(fakeAsync(()=>{
  //     location = TestBed.inject(Location);
  //     router =  TestBed.inject(Router);
  
  //     fixture = TestBed.createComponent(AppComponent);
  //     component = fixture.componentInstance;
  //     fixture.detectChanges();
  
  //     router.initialNavigation();
  //   }));
  
  //   // it('should create the app', () => {
  //   //   const fixture = TestBed.createComponent(AppComponent);
  //   //   const app = fixture.debugElement.componentInstance;
  //   //   expect(app).toBeTruthy();
  //   // });
    
  //   it('testcase for default path /login', fakeAsync(()=>{
  //     fixture.detectChanges();
  //     fixture.whenStable().then(()=>{
  //         router.navigate(['']).then(()=>{
  //             expect(location.path()).toEqual('/login');
  //         });
  //     })
  // }));
  
  // });