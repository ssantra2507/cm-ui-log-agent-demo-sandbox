import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { FormBuilder, FormsModule, UntypedFormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { MidasFunctions } from 'projects/cm-midas-api';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DocumentDetailsComponent } from 'src/cm-core/modal/dictlookup/document-details/document-details.component';
import { extReporTrackDocument, ReportType } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { DocumentListStorageEntity, DocumentListUtility } from 'src/cm-model/document-list-storage-entity';
import { MidasUser } from 'src/cm-model/user';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

@Component({
  selector: 'cm-app-user-report-process',
  standalone: true,
  imports: [CommonModule, FormsModule, NgxSpinnerModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './user-report-processing.component.html',
  styleUrl: './user-report-processing.component.scss',
})
export class UserReportProcessComponent
  extends ModuleComponent<DocumentListUtility, DocumentListStorageEntity>
  implements OnInit
{
  private midasUser: MidasUser;
  userReportForm: UntypedFormGroup;
  fb: FormBuilder = new FormBuilder();
  outputList:ISymplDropdownOption[] = [
      { key: 'tab', text: 'Open in new Tab' },
      { key: 'excel', text: 'Export to excel' },
      { key: 'pdf', text: 'Save as PDF' },
      { key: 'text', text: 'Save as text file' },
    ]
  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    protected modalRef: BsModalRef,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    protected toastService: ToastNotificationService,
    public cdRef: ChangeDetectorRef,
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService
    );
  }
  
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode: this.functionCode });
    }
    this.userReportForm = this.getDefaultForm();
    this.userReportForm.get('ReportCreteria.report')?.valueChanges.subscribe(()=>{
      this.userReportForm.get('ReportCreteria.reportType')?.setValue('ReportTRack Document');
    })
  }
  
  getDefaultForm(): UntypedFormGroup {
    const reportCreteria = this.fb.group({
      report: ['', [Validators.required]],
      reportType: ['', [Validators.required]],
      output: ['', [Validators.required]]
    });

    return this.fb.group({
      ReportCreteria: reportCreteria,
    });
  }
  
  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Reports',
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'User Reports' });
  }
  
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }
  
  protected getDataToStore(): DocumentListStorageEntity {
    return {
      functionCode: this.functionCode,
      theData: this.theData,
      encounterOID: this.encounterOID,
      patientOID: this.patientOID,
      patient: this.patient,
    };
  }
  
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: null };
  }
  
  /** clean up form data before save. */
  protected cleanUpForm(): void {
    // Clear empty fields
  }
  
  public onOutputChange(value){
    this.userReportForm.get('ReportCreteria.output')?.setValue(value);
  }
  public openDocumentDetail(){
    let doctype = true;
    let documentDetails:extReporTrackDocument = {
        "Report": {
            "AssociatedViewName": "",
            "Comments": "",
            "CreatedBy": {
                "OID": 754,
                "Name": "Krishnamoorthy,Archana",
                "Code": "AYS"
            },
            "DataFont": "Courier New",
            "DataFontSize": 10,
            "DataFontStyle": 0,
            "DataFontColor": -16777216,
            "DataSources": [
                {
                    "SQLSchema": "CSQL",
                    "SQLTableName": "Patient",
                    "FilemanFileNumber": 70,
                    "JoinType": "equi",
                    "MultiTable": false,
                    "DisplayName": "Patient",
                    "Y": 0,
                    "X": 0,
                    "Width": 0,
                    "Height": 0,
                    "PrimaryKeys": [
                        "CSQL.Patient.LFN"
                    ],
                    "SQLMultiTable": "",
                    "ReferencesFacility": false
                },
                {
                    "SQLSchema": "CSQL",
                    "SQLTableName": "Encounter",
                    "FilemanFileNumber": 72,
                    "JoinType": "equi",
                    "MultiTable": false,
                    "DisplayName": "Encounter",
                    "Y": 0,
                    "X": 0,
                    "Width": 0,
                    "Height": 0,
                    "PrimaryKeys": [
                        "CSQL.Encounter.LFN"
                    ],
                    "SQLMultiTable": "",
                    "ReferencesFacility": false
                }
            ],
            "DateCreated": "5/17/2017,7:29 AM",
            "FriendlyName": "",
            "HorizontalFieldPadding": 1,
            "HTMLTabularCellBorders": 0,
            "HTMLTabularHeaderColor": -1,
            "HTMLTabularFooterColor": -1,
            "HTMLWSRecordDivider": 1,
            "LabelFont": "Courier New",
            "LabelFontSize": 10,
            "LabelFontStyle": 0,
            "LabelFontColor": -16777216,
            "Landscape": false,
            "LastUpdate": "5/17/2017,7:32 AM",
            "LineSpacing": 1,
            "LinkInfo": [
                {
                    "DisplayableData": "Patient.(Patient ID) --> Encounter.Patient...",
                    "SQLSchemaFrom": "CSQL",
                    "SQLTableFrom": "Patient",
                    "SQLFieldFrom": "LFN",
                    "SQLSchemaTo": "CSQL",
                    "SQLTableTo": "Encounter",
                    "SQLFieldTo": "Patient"
                }
            ],
            "MarginTop": 0.5,
            "MarginBottom": 0.5,
            "MarginLeft": 0.25,
            "MarginRight": 0.25,
            "Message": "",
            "Name": "AXK_BUG65376_LNKDOC",
            "OID": 8906,
            "LockID": 818581,
            "LockMessage": "",
            "PageLength": 11,
            "PageWidth": 8.5,
            "Parameters": [
                {
                    "OID": 9251,
                    "ParameterType": "Data",
                    "DisplayName": "Birth Date",
                    "DataSourceFields": [
                        "CSQL.Patient.DOB"
                    ],
                    "DatesRelative": false,
                    "Monthly": false,
                    "IndAllFacilities": false,
                    "Operator": "GreaterThan",
                    "PredicateValues": [
                        {
                            "OID": 0,
                            "Name": "1/1/2015"
                        }
                    ],
                    "LogicalJoin": "AND",
                    "ContainerParameterOID": 0,
                    "PromptForValues": false,
                    "PredicateValuesIsCode": false,
                    "SpecialLookup": "",
                    "Mandatory": false,
                    "DisplayInSelCritSpFld": true,
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "IndexedString": false,
                    "HasMethod": false,
                    "HasCollection": false,
                    "ReferencesFacility": false,
                    "ReferencesOrganization": false
                }
            ],
            "PreserveManualLinking": false,
            "PreviewSampleSize": 0,
            "ReportItems": [
                {
                    "OID": 207305,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "",
                    "Visible": true,
                    "X": 0,
                    "Y": 0,
                    "Width": 10,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 2,
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 0,
                    "SectionName": "Page Header",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 0,
                    "DataType": 0,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                },
                {
                    "OID": 207306,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "",
                    "Visible": true,
                    "X": 0,
                    "Y": 0,
                    "Width": 10,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 2,
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 0,
                    "SectionName": "Details",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 1,
                    "DataType": 0,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                },
                {
                    "OID": 207307,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "Patient (Patient ID)",
                    "Visible": true,
                    "X": 0.25,
                    "Y": 0.3125,
                    "Width": 1.1875,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 0,
                    "SourceData": [
                        "CSQL.Patient.LFN"
                    ],
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 207306,
                    "SectionName": "",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 2,
                    "DataType": 1,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                },
                {
                    "OID": 207308,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "Encounter_Patient... Name",
                    "Visible": true,
                    "X": 1.5,
                    "Y": 0.3125,
                    "Width": 1.4375,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 0,
                    "SourceData": [
                        "CSQL.Encounter.Patient",
                        "CSQL.Patient.Name"
                    ],
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 207306,
                    "SectionName": "",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 3,
                    "DataType": 0,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                },
                {
                    "OID": 207309,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "",
                    "Visible": true,
                    "X": 0,
                    "Y": 0,
                    "Width": 10,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 2,
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 0,
                    "SectionName": "Grand Total",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 4,
                    "DataType": 0,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                },
                {
                    "OID": 207310,
                    "CustomFormats": {
                        "ClockTypeSymbol": "AM/PM",
                        "ClockTypeSymbolPosition": "Trailing",
                        "ClockType": "24hr",
                        "CustomNumber": false,
                        "DateOrder": "MDY",
                        "DateTimeFormat": "",
                        "DayFormat": "d",
                        "DayofWeekPosition": "Leading",
                        "DayofWeekType": "None",
                        "DayofWeekEncl": "None",
                        "GrpDigit": "Default",
                        "HourFormat": "hh",
                        "LeadingZero": "Yes",
                        "MinuteFormat": "mm",
                        "MonthFormat": "M",
                        "NbrDigits": 0,
                        "NbrType": "Numeric",
                        "SecondFormat": "None",
                        "SeparatorDayofWeek": "",
                        "SeparatorPrefix": "",
                        "SeparatorFirst": "/",
                        "SeparatorSecond": "/",
                        "SeparatorSuffix": "",
                        "SeparatorHourMinute": ":",
                        "SeparatorMinuteSecond": ":",
                        "UseParen": "Default",
                        "UsrDefNbrFmtMask": "",
                        "YearFormat": "yyyy"
                    },
                    "DisplayName": "",
                    "Visible": true,
                    "X": 0,
                    "Y": 0,
                    "Width": 10,
                    "HasCollection": false,
                    "HasMethod": false,
                    "Height": 0,
                    "WordWrap": false,
                    "SuppressDuplicates": false,
                    "OrderBy": 0,
                    "DisplayOnFirstPageOnly": false,
                    "DisplayOnLastPageOnly": false,
                    "AssociatedReportItemOID": 0,
                    "Justification": "N",
                    "ExcelDataType": 0,
                    "SpecialFormatCode": "",
                    "Font": "Courier New",
                    "FontSize": 10,
                    "FontStyle": 0,
                    "FontColor": -16777216,
                    "Type": 2,
                    "RightClickCode": "",
                    "RightClickSourceSchemaTable": "",
                    "ContainerReportItemOID": 0,
                    "SectionName": "Page Footer",
                    "OrderPrecedence": 0,
                    "GroupTotalType": 0,
                    "ItemID": 5,
                    "DataType": 0,
                    "FormulaOID": 0,
                    "TimeAsText": false,
                    "SortAsYYNbr": false,
                    "YYNbrFormat": false
                }
            ],
            "ReportStyle": 3,
            "SuppressDetails": false,
            "Tracer": "",
            "UpdateBy": {
                "OID": 754,
                "Name": "Krishnamoorthy,Archana",
                "Code": "AYS"
            },
            "IsProtected": false,
            "ProtectPassword": "",
            "SeekerSaveDocWithChecklist": false
        },
        "Functions": [
            {
                "ReportName": "AXK_BUG65376_LNKDOC",
                "ReportOID": 8906,
                "FocusName": "",
                "FocusOID": 0,
                "FunctionName": "Patient Registration Entry",
                "FunctionCode": "REG",
                "PrimaryDataSource": "CSQL.Patient",
                "PrimaryDataSourceOID": 343,
                "ChildDataSource": "",
                "ChildDataSourceOID": 0
            },
            {
                "ReportName": "AXK_BUG65376_LNKDOC",
                "ReportOID": 8906,
                "FocusName": "",
                "FocusOID": 0,
                "FunctionName": "Encounter or Discharge Entry",
                "FunctionCode": "EE",
                "PrimaryDataSource": "CSQL.Encounter",
                "PrimaryDataSourceOID": 357,
                "ChildDataSource": "",
                "ChildDataSourceOID": 0
            }
        ],
        "EnvelopeSize": "Size 6 3/4",
        "EnvelopeHeight": 0,
        "EnvelopeWidth": 0,
        "ReportType": "Word Envelope"
    }
    const modalOptions = Utilities.getModalOptions<DocumentDetailsComponent>(
      {
        lookuptitle: 'Single Document List',
        fieldLabelText: 'Document details',
        data: documentDetails,
        reportType: doctype,
        functionCode: this.functionCode,
        patientOID: this.patientOID+"",
        encounterOID: this.encounterOID+"",
        episodeOID: this.episodeOID+"",
      },
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(DocumentDetailsComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }

  public async saveForm(){}
  
  public compileReport(){
    console.log(this.userReportForm);
  }
}
