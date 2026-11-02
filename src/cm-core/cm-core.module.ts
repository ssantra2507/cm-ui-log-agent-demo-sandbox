import { CommonModule } from '@angular/common';
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { FormGroupDirective, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { FormlyBootstrapModule } from '@ngx-formly/bootstrap';
import { FormlyModule } from '@ngx-formly/core';
import { FormlySelectModule } from '@ngx-formly/core/select';
import { NgxDatatableModule } from '@swimlane/ngx-datatable';
import { BsDatepickerModule } from 'ngx-bootstrap/datepicker';
import { ModalModule } from 'ngx-bootstrap/modal';
import { SortableModule } from 'ngx-bootstrap/sortable';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { TimepickerModule } from 'ngx-bootstrap/timepicker';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerModule } from 'ngx-spinner';
import { CheckboxModule } from 'primeng/checkbox';
import { ListboxModule } from 'primeng/listbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TableModule } from 'primeng/table';
import { LoaderInterceptor } from 'src/cm-services/core/loader-interceptor.service';
import { TokenInterceptorService } from 'src/cm-services/public-api';
import { NgxExtendedPdfViewerModule } from 'ngx-extended-pdf-viewer';
import { Utilities } from './classes/utilities';
import { CommentComponent } from './controls/comment/comment.component';
import { DateComponent } from './controls/date/date.component';
import { DictionaryComponent } from './controls/dictionary/dictionary.component';
import { DictionaryLocalComponent } from './controls/dictionarylocal/dictionarylocal.component';
import { DictionaryMultRComponent } from './controls/dictionarymultr/dictionarymultr.component';
import { FieldRulesIconComponent } from './controls/field-rules-icon/field-rules-icon.component';
import { MultitextComponent } from './controls/multitext/multitext.component';
import { PasswordComponent } from './controls/password/password.component';
import { TextComponent } from './controls/text/text.component';
import { TimeComponent } from './controls/time/time.component';
import { CustomTypeaheadDirective } from './directives/custom-typeahead.directive';
import { LongPressDirective } from './directives/long-press-tooltip.directive';
import { DateSyntaxValidatorDirective } from './directives/date-syntax-validator.directive';
import { DraggableDirective } from './directives/draggable.directive';
import { AttachfileComponent } from './modal/attachfile/attachfile.component';
import { DetailMessageComponent } from './modal/detailmessage/detailmessage.component';
import { DictLookupComponent } from './modal/dictlookup/dictlookup.component';
import { EpisodeselectComponent } from './modal/episodeselect/episodeselect.component';
import { FieldRulesMessageComponent } from './modal/fieldrulesmessage/fieldrulesmessage.component';
import { RemoteDataentryLookupComponent } from './modal/openremotedataentry/openremotedataentry.component';
import { FocuslookupComponent } from './modal/focuslookup/focuslookup.component';
import { GridCommentComponent } from './modal/gridcomment/gridcomment.component';
import { MessageComponent } from './modal/message/message.component';
import { PatientlookupComponent } from './modal/patientlookup/patientlookup.component';
import { ProcesslookupComponent } from './modal/processlookup/processlookup.component';
import { SelectfocusComponent } from './modal/selectfocus/selectfocus.component';
import { AttributionComponent } from './tabcomponents/attribution/attribution.component';
import { CommentsComponent } from './tabcomponents/comments/comments.component';
import { InterviewsComponent } from './tabcomponents/interviews/interviews.component';
import { NonPatientComponent } from './tabcomponents/non-patient/non-patient.component';
import { OutcomesComponent } from './tabcomponents/outcomes/outcomes.component';
import { ReferralsComponent } from './tabcomponents/referrals/referrals.component';
import { FormlyCategoricalComponent } from './tabcomponents/user-fields/templates/categorical/formly-categorical.component';
import { FormlyCheckboxComponent } from './tabcomponents/user-fields/templates/checkbox/formly-checkbox.component';
import { FormlyCommentsComponent } from './tabcomponents/user-fields/templates/comments/formly-comments.component';
import { CommonIconsComponent } from './tabcomponents/user-fields/templates/common-icons/common-icons.component';
import { FormlyDateTimeComponent } from './tabcomponents/user-fields/templates/date-time/date-time.component';
import { FormlyDateComponent } from './tabcomponents/user-fields/templates/date/date.component';
import { FormlyDictionaryComponent } from './tabcomponents/user-fields/templates/dictionary/formly-dictionary.component';
import { FormlyDictionaryMultrComponent } from './tabcomponents/user-fields/templates/dictionary-multr/formly-dictionary-multr.component';
import { FormlyEncounterLookupComponent } from './tabcomponents/user-fields/templates/encounter-lookup/formly-encounter-lookup.component';
import { DatatableTypeComponent } from './tabcomponents/user-fields/templates/grid/grid-type.component';
import { FormlyHtmlComponent } from './tabcomponents/user-fields/templates/html/formly-html.component';
import { RadioGroupTemplateComponent } from './tabcomponents/user-fields/templates/radio-group/radio-group-template.component';
import { FormlySelectComponent } from './tabcomponents/user-fields/templates/select/formly-select.component';
import { FormlyTabTypeComponent } from './tabcomponents/user-fields/templates/tabs/formly-tabs.component';
import { FormlyTextComponent } from './tabcomponents/user-fields/templates/text/formly-text.component';
import { FormlyTimePickerComponent } from './tabcomponents/user-fields/templates/time-picker/formly-time-picker.component';
import { FormlyMultitextComponent } from './tabcomponents/user-fields/templates/multitext/formly-multitext.component';
import { ProcessFocusMultiselectComponent } from './tabcomponents/user-fields/templates/process-focus-multiselect/process-focus-multiselect.component';
import { PatientEncounterMultiselectComponent } from './tabcomponents/user-fields/templates/patient-encounter-multiselect/patient-encounter-multiselect.component';
import { UserFieldsComponent } from './tabcomponents/user-fields/user-fields.component';
import { DateTimeWrapperComponent } from './tabcomponents/user-fields/wrappers/date-time-wrapper.component';
import { HorizontalWrapperComponent } from './tabcomponents/user-fields/wrappers/horizontal-wrapper.component';
import { MultiTextWrapperComponent } from './tabcomponents/user-fields/wrappers/multi-text-wrapper.component';
import { WitnessesComponent } from './tabcomponents/witnesses/witnesses.component';
import { SelectFromListComponent } from './tabcomponents/user-fields/templates/select-from-list/select-from-list.component';
import { CMValidators } from './classes/validators';
import { IosFixesDirective } from './directives/iosfix-datepicker.directive';
import { RemoveCharsPipe } from './pipes/remove-chars.pipe';
import { SanitizeHtmlPipe } from './pipes/safehtml.pipe';
import { SanitizeUrlPipe } from './pipes/safeUrl.pipe';
import { FileViewerComponent } from './modal/fileviewer/fileviewer.component';
import { UserFieldsDefinitionComponent } from './modal/user-fields-definition/user-fields-definition.component';
import { RdeParameterLookupComponent } from './modal/rde-parameter-lookup/rde-parameter-lookup.component';
import { NumericOnlyDirective } from './directives/numeric-only.directive';
import { StaticdropdownComponent } from './controls/staticdropdown/staticdropdown.component';
import { AddToDictionaryModalComponent } from './modal/dictlookup/addToDictionary/addToDictionary.component';
import { SupportSiteEpisodeselectComponent } from './modal/support-site-episode/supportSiteEpisode.component';
import { ToastComponent } from './toast/toast.component';
import { IndicatordetailsComponent } from './modal/dictlookup/indicatordetails/indicatordetails.component';

/** CORE module used for common application functionality */
@NgModule({
  declarations: [
    DictLookupComponent,
    DraggableDirective,
    TextComponent,
    DateComponent,
    PasswordComponent,
    DictionaryComponent,
    CommentComponent,
    DictionaryMultRComponent,
    MessageComponent,
    PatientlookupComponent,
    MultitextComponent,
    EpisodeselectComponent,
    DictionaryLocalComponent,
    TimeComponent,
    AttachfileComponent,
    DateSyntaxValidatorDirective,
    LongPressDirective,
    WitnessesComponent,
    OutcomesComponent,
    CommentsComponent,
    AttributionComponent,
    ReferralsComponent,
    NonPatientComponent,
    InterviewsComponent,
    CommentComponent,
    UserFieldsComponent,
    HorizontalWrapperComponent,
    DateTimeWrapperComponent,
    MultiTextWrapperComponent,
    RadioGroupTemplateComponent,
    FormlySelectComponent,
    FormlyDateComponent,
    FormlyDictionaryComponent,
    FormlyDictionaryMultrComponent,
    FormlyEncounterLookupComponent,
    FormlyTextComponent,
    FormlyMultitextComponent,
    ProcessFocusMultiselectComponent,
    PatientEncounterMultiselectComponent,
    FormlyHtmlComponent,
    FormlyTimePickerComponent,
    FormlyCategoricalComponent,
    FormlyCommentsComponent,
    FormlyCheckboxComponent,
    FormlyTabTypeComponent,
    DatatableTypeComponent,
    CustomTypeaheadDirective,
    LongPressDirective,
    IosFixesDirective,
    FormlyDateTimeComponent,
    RemoteDataentryLookupComponent,
    FocuslookupComponent,
    SelectfocusComponent,
    DetailMessageComponent,
    GridCommentComponent,
    ProcesslookupComponent,
    FieldRulesMessageComponent,
    FieldRulesIconComponent,
    CommonIconsComponent,
    SelectFromListComponent,
    RemoveCharsPipe,
    SanitizeHtmlPipe,
    SanitizeUrlPipe,
    FileViewerComponent,
    UserFieldsDefinitionComponent,
    RdeParameterLookupComponent,
    NumericOnlyDirective,
    StaticdropdownComponent,
    AddToDictionaryModalComponent,
    IndicatordetailsComponent,
    SupportSiteEpisodeselectComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TypeaheadModule.forRoot(),
    BsDatepickerModule.forRoot(),
    SortableModule.forRoot(),
    TableModule,
    CheckboxModule,
    ListboxModule,
    RadioButtonModule,
    ListboxModule,
    HttpClientModule,
    TooltipModule.forRoot(),
    TimepickerModule.forRoot(),
    ModalModule.forRoot(),
    TabsModule.forRoot(),
    FormlyBootstrapModule,
    FormlyModule.forRoot({
      // extras: { immutable: true },
      extras: {
        checkExpressionOn: 'changeDetectionCheck',
      },
      validationMessages: [
        { name: 'required', message: 'This field is required' },
        { name: 'dateSyntax', message: 'Invalid date' },
        { name: 'yearTooHigh', message: 'Must be before 2700' },
        { name: 'invalidCacheCharacters', message: CMValidators.noInvalidCacheCharactersErrMsg },
        { name: 'invalidTime', message: 'Invalid Time.' },
        { name: 'invalidNumber', message: 'Enter a number' },
        { name: 'integer', message: 'Enter an integer' },
        { name: 'currency', message: 'Enter a currency amount' },
        { name: 'invalidNonNegativeInteger', message: 'Enter a non-negative integer' },
        { name: 'invalidNonNegativeNumeric', message: 'Enter a non-negative number' },
        { name: 'invalidPositiveInteger', message: 'Enter a positive integer' },
        { name: 'invalidPositiveNumeric', message: 'Enter a positive number' },
        { name: 'invalidName', message: 'Enter as Lastname,Firstname' },
        { name: 'invalidZip', message: 'Invalid ZIP' },
        { name: 'invalidSSN', message: 'Invalid Social Security Number' },
        { name: 'invalidEmail', message: 'Invalid email' },
        { name: 'invalidPhone', message: 'Enter as (xxx)xxx-xxxx' },
        { name: 'invalidWeight', message: 'Invalid Weight' },
      ],
      types: [
        { name: 'cm-formly-radio-group', component: RadioGroupTemplateComponent },
        { name: 'cm-formly-select', component: FormlySelectComponent },
        { name: 'cm-formly-select-from-list', component: SelectFromListComponent },
        { name: 'cm-formly-date', component: FormlyDateComponent },
        { name: 'cm-formly-time', component: FormlyTimePickerComponent },
        { name: 'cm-formly-categorical', component: FormlyCategoricalComponent },
        { name: 'cm-formly-comments', component: FormlyCommentsComponent },
        { name: 'cm-formly-checkbox', component: FormlyCheckboxComponent },
        {
          name: 'cm-formly-datatable',
          component: DatatableTypeComponent,
          defaultOptions: {
            templateOptions: {
              columnMode: 'force',
              rowHeight: 'auto',
              headerHeight: '20',
              footerHeight: '40',
              scrollbarH: 'true',
              reorderable: 'reorderable',
            },
          },
        },
        { name: 'cm-formly-text', component: FormlyTextComponent },
        { name: 'cm-formly-dictionary', component: FormlyDictionaryComponent },
        { name: 'cm-formly-dictionarymultr', component: FormlyDictionaryMultrComponent },
        { name: 'cm-formly-encounter-lookup', component: FormlyEncounterLookupComponent },
        { name: 'cm-formly-multitext', component: FormlyMultitextComponent },
        { name: 'cm-formly-process-focus-multiselect', component: ProcessFocusMultiselectComponent },
        { name: 'cm-formly-patient-encounter-multiselect', component: PatientEncounterMultiselectComponent },
        { name: 'cm-formly-html', component: FormlyHtmlComponent },
        { name: 'cm-formly-date-time', component: FormlyDateTimeComponent },
        { name: 'cm-formly-tab', component: FormlyTabTypeComponent },
        {
          name: 'formly-group',
          defaultOptions: {
            defaultValue: {},
          },
        },
      ],
      wrappers: [
        { name: 'horizontal-field-wrapper', component: HorizontalWrapperComponent },
        { name: 'date-time-field-wrapper', component: DateTimeWrapperComponent },
        { name: 'multi-text-wrapper', component: MultiTextWrapperComponent },
      ],
    }),
    FormlySelectModule,
    NgSelectModule,
    NgxDatatableModule,
    NgxSpinnerModule,
    NgxExtendedPdfViewerModule,
    ToastComponent,
  ],
  exports: [
    DictLookupComponent,
    TextComponent,
    DateComponent,
    PasswordComponent,
    DictionaryComponent,
    DictionaryLocalComponent,
    CommentComponent,
    DictionaryMultRComponent,
    DraggableDirective,
    MultitextComponent,
    TimeComponent,
    DateSyntaxValidatorDirective,
    WitnessesComponent,
    OutcomesComponent,
    CommentsComponent,
    TableModule,
    AttributionComponent,
    ReferralsComponent,
    NonPatientComponent,
    InterviewsComponent,
    UserFieldsComponent,
    CustomTypeaheadDirective,
    LongPressDirective,
    FieldRulesIconComponent,
    CommonIconsComponent,
    RemoveCharsPipe,
    SanitizeHtmlPipe,
    ReactiveFormsModule,
    NumericOnlyDirective,
    StaticdropdownComponent,
  ],
  providers: [
    FormGroupDirective,
    Utilities,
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
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
/** Core Module Class Declaration */
export class CmCoreModule {}
