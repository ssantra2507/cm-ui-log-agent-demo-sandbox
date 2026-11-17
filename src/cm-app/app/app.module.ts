import { DatePipe } from '@angular/common';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, APP_INITIALIZER, ErrorHandler, NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BrowserModule, Title } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive'; // this includes NgIdleModule but includes keepalive providers for easy wireup
import { NgSelectModule } from '@ng-select/ng-select';
import 'focus-within-polyfill';
import { ModalModule } from 'ngx-bootstrap/modal';
import { BS_MODAL_PROVIDERS } from 'src/cm-core/classes/bs-modal-providers';
import { SortableModule } from 'ngx-bootstrap/sortable';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerModule } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { ColorPickerModule } from 'primeng/colorpicker';
import { MenubarModule } from 'primeng/menubar';
import { MegaMenuModule } from 'primeng/megamenu';
import { SliderModule } from 'primeng/slider';
import { ApiModule as MidasApiModule, Configuration } from 'projects/cm-midas-api';
import { FavoritelookupComponent } from 'src/cm-app/app/ui/sidebar/favoritelookup/favoritelookup.component';
import { GlobalErrorHandler } from 'src/cm-core/classes/errorhandler';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { cmFormDefinitionModule } from 'src/cm-form-definition/cm-form-definition.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { CmRdeModule } from 'src/cm-rde/cm-rde.module';
import { CoreService } from 'src/cm-services/core/core.service';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { LoaderInterceptor } from 'src/cm-services/core/loader-interceptor.service';
import { TokenInterceptorService } from 'src/cm-services/public-api';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { ToastComponent } from 'src/cm-core/toast/toast.component';
import { DashboardComponent } from 'src/cm-dashboard/dashboard/dashboard.component';
import { UiModule } from '../app/ui/ui.module';
import { AboutComponent } from './about/about.component';
import { AddReminderComponent } from './addreminder/addreminder.component';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { ChangepasswordComponent } from './changepassword/changepassword.component';
import { FocusUnauthLoginComponent } from './focus-unauth/component/focus-unauth-login/focus-unauth-login.component';
import { HomeComponent } from './home/home.component';
import { LinkMidasToADComponent } from './link-midas-to-ad/link-midas-to-ad.component';
import { LoginComponent } from './login/login.component';
import { RdeLoginComponent } from './rde/component/rde-login/rde-login.component';
import { SettingsComponent } from './settings/settings.component';
import { UserpromptsComponent } from './userprompts/userprompts.component';

// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function getRuntimeEnvironment(environmentService: EnvironmentService) {
  return (): Promise<void> => {
    return environmentService.buildEnvironmentConfiguration();
  };
}

// Pre-fetch review criteria site parameters to avoid menu flicker
// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function preloadReviewCriteriaParameters(coreService: CoreService) {
  return (): Promise<void> => {
    return forkJoin([
      coreService.getSiteParameter('INTERQUALMRS?'),
      coreService.getSiteParameter('MCG GUIDELINES?'),
    ]).pipe(
      catchError(() => of(null))
    ).toPromise().then(() => undefined);
  };
}

@NgModule({
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  declarations: [
    AppComponent,
    FavoritelookupComponent,
    LoginComponent,
    HomeComponent,
    ChangepasswordComponent,
    SettingsComponent,
    UserpromptsComponent,
    AboutComponent,
    AddReminderComponent,
    RdeLoginComponent,
    LinkMidasToADComponent,
    FocusUnauthLoginComponent,
  ],
  imports: [
    BrowserModule,
    CmCoreModule,
    HttpClientModule,
    NgIdleKeepaliveModule.forRoot(),
    ToastrModule.forRoot({
      positionClass: 'toast-bottom-center',
      preventDuplicates: true,
      timeOut: 4000,
      closeButton: true,
      tapToDismiss: true,
    }),
    UiModule,
    AppRoutingModule,
    BrowserAnimationsModule,
    NgxSpinnerModule,
    TypeaheadModule,
    ModalModule,
    SortableModule,
    ReactiveFormsModule,
    FormsModule,
    CmRdeModule,
    TabsModule,
    ColorPickerModule,
    SliderModule,
    TooltipModule,
    MidasApiModule,
    MenubarModule,
    MegaMenuModule,
    NgSelectModule,
    cmFormDefinitionModule,
    SymplBindingModule,
    SymplFormBindingModule,
    ToastComponent,
    DashboardComponent,
  ],
  providers: [
    { provide: APP_INITIALIZER, useFactory: getRuntimeEnvironment, deps: [EnvironmentService], multi: true },
    { provide: APP_INITIALIZER, useFactory: preloadReviewCriteriaParameters, deps: [CoreService], multi: true },
    {
      provide: Configuration,
      useFactory: () =>
        new Configuration({
          // eslint-disable-next-line @typescript-eslint/dot-notation
          basePath: window['_distEnv']['apiUrl'],
        }),
      multi: false,
    },
    DatePipe,
    {
      provide: HTTP_INTERCEPTORS,
      useClass: TokenInterceptorService,
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: LoaderInterceptor,
      multi: true,
    },
    Title,
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    HelpService,
    ...BS_MODAL_PROVIDERS,
    HttpClientModule,
  ],
  exports: [FavoritelookupComponent],
  bootstrap: [AppComponent],
})
export class AppModule {}
