import { NgModule, ModuleWithProviders, SkipSelf, Optional } from '@angular/core';
import { Configuration } from './configuration';
import { HttpClient } from '@angular/common/http';


import { AuthService } from './api/auth.service';
import { BEEIntegrationService } from './api/bEEIntegration.service';
import { CCMService } from './api/cCM.service';
import { CoreService } from './api/core.service';
import { DashboardService } from './api/dashboard.service';
import { DocumentListService } from './api/documentList.service';
import { DocumentViewerService } from './api/documentViewer.service';
import { EmployeeService } from './api/employee.service';
import { EncounterService } from './api/encounter.service';
import { FocusService } from './api/focus.service';
import { HCMService } from './api/hCM.service';
import { HelpService } from './api/help.service';
import { HomeService } from './api/home.service';
import { InfectionControlService } from './api/infectionControl.service';
import { IndicatorDefinitionService } from './api/indicatorDefinition.service';
import { IndicatorProfileService } from './api/indicatorProfile.service';
import { InfectionService } from './api/infection.service';
import { IntegrationService } from './api/integration.service';
import { InterQualIntegrationService } from './api/interQualIntegration.service';
import { MCGIntegrationService } from './api/mCGIntegration.service';
import { NeonatalService } from './api/neonatal.service';
import { PatientService } from './api/patient.service';
import { QMService } from './api/qM.service';
import { RDEService } from './api/rDE.service';
import { RapidSpellAPIService } from './api/rapidSpellAPI.service';
import { RegistrationService } from './api/registration.service';
import { ReporTrackService } from './api/reporTrack.service';
import { RiskService } from './api/risk.service';
import { ScheduleReportingService } from './api/scheduleReporting.service';
import { StandardReportService } from './api/standardReport.service';
import { WorklistService } from './api/worklist.service';
import { WorklistRuleDefinitionService } from './api/worklistRuleDefinition.service';

@NgModule({
  imports:      [],
  declarations: [],
  exports:      [],
  providers: [
    AuthService,
    BEEIntegrationService,
    CCMService,
    CoreService,
    DashboardService,
    DocumentListService,
    DocumentViewerService,
    EmployeeService,
    EncounterService,
    FocusService,
    HCMService,
    HelpService,
    HomeService,
    InfectionControlService,
    IndicatorDefinitionService,
    IndicatorProfileService,
    InfectionService,
    IntegrationService,
    InterQualIntegrationService,
    MCGIntegrationService,
    NeonatalService,
    PatientService,
    QMService,
    RDEService,
    RapidSpellAPIService,
    RegistrationService,
    ReporTrackService,
    RiskService,
    ScheduleReportingService,
    StandardReportService,
    WorklistService,
    WorklistRuleDefinitionService ]
})
export class ApiModule {
    public static forRoot(configurationFactory: () => Configuration): ModuleWithProviders<ApiModule> {
        return {
            ngModule: ApiModule,
            providers: [ { provide: Configuration, useFactory: configurationFactory } ]
        };
    }

    constructor( @Optional() @SkipSelf() parentModule: ApiModule,
                 @Optional() http: HttpClient) {
        if (parentModule) {
            throw new Error('ApiModule is already loaded. Import in your base AppModule only.');
        }
        if (!http) {
            throw new Error('You need to import the HttpClientModule in your AppModule! \n' +
            'See also https://github.com/angular/angular/issues/20575');
        }
    }
}
