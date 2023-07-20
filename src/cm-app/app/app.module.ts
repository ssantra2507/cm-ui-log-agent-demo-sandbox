import { DatePipe } from '@angular/common';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, APP_INITIALIZER, ErrorHandler, NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BrowserModule, Title } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive'; // this includes NgIdleModule but includes keepalive providers for easy wireup
import { NgSelectModule } from '@ng-select/ng-select';
import { GridsterModule } from 'angular-gridster2';
import { DxReportDesignerModule, DxReportViewerModule } from 'devexpress-reporting-angular';
import { DxChartModule, DxPieChartModule, DxPolarChartModule } from 'devextreme-angular';
import 'focus-within-polyfill';
import { ModalModule, BsModalService } from 'ngx-bootstrap/modal';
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
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { LoaderInterceptor } from 'src/cm-services/core/loader-interceptor.service';
import { TokenInterceptorService } from 'src/cm-services/public-api';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { UiModule } from '../app/ui/ui.module';
import { AboutComponent } from './about/about.component';
import { AddReminderComponent } from './addreminder/addreminder.component';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { ChangepasswordComponent } from './changepassword/changepassword.component';
import { FocusUnauthLoginComponent } from './focus-unauth/component/focus-unauth-login/focus-unauth-login.component';
import { AddWidgetComponent } from './home/dashboard/addwidget.component';
import { DynamicWidgetComponent } from './home/dashboard/dynamicwidget.component';
import { IndicatorWidgetComponent } from './home/dashboard/indicatorWidget.component';
import { IndicatorWidgetSettingsComponent } from './home/dashboard/indicatorWidgetSettings.component';
import { MessagesWidgetComponent } from './home/dashboard/messagesWidget.component';
import { RssWidgetComponent } from './home/dashboard/rssWidget.component';
import { WhitespaceWidgetComponent } from './home/dashboard/whitespaceWidget.component';
import { HomeComponent } from './home/home.component';
import { LinkMidasToADComponent } from './link-midas-to-ad/link-midas-to-ad.component';
import { LoginComponent } from './login/login.component';
import { RdeLoginComponent } from './rde/component/rde-login/rde-login.component';
import { SettingsComponent } from './settings/settings.component';

// eslint-disable-next-line prefer-arrow/prefer-arrow-functions
export function getRuntimeEnvironment(environmentService: EnvironmentService) {
  return (): Promise<void> => {
    return environmentService.buildEnvironmentConfiguration();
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
    AboutComponent,
    AddReminderComponent,
    RdeLoginComponent,
    LinkMidasToADComponent,
    FocusUnauthLoginComponent,
    DynamicWidgetComponent,
    WhitespaceWidgetComponent,
    MessagesWidgetComponent,
    RssWidgetComponent,
    AddWidgetComponent,
    IndicatorWidgetSettingsComponent,
    IndicatorWidgetComponent,
  ],
  imports: [
    DxChartModule,
    DxReportViewerModule,
    DxReportDesignerModule,
    DxPolarChartModule,
    DxPieChartModule,
    DxReportViewerModule,
    BrowserModule,
    GridsterModule,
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
    TypeaheadModule.forRoot(),
    ModalModule.forRoot(),
    SortableModule.forRoot(),
    ReactiveFormsModule,
    FormsModule,
    CmRdeModule,
    TabsModule.forRoot(),
    ColorPickerModule,
    SliderModule,
    TooltipModule.forRoot(),
    MidasApiModule,
    MenubarModule,
    MegaMenuModule,
    NgSelectModule,
    cmFormDefinitionModule,
    SymplBindingModule,
    SymplFormBindingModule,
  ],
  providers: [
    { provide: APP_INITIALIZER, useFactory: getRuntimeEnvironment, deps: [EnvironmentService], multi: true },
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
    BsModalService,
    HttpClientModule,
  ],
  exports: [FavoritelookupComponent],
  bootstrap: [AppComponent],
})
export class AppModule {}
