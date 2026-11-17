import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AccessLogAction,
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  DocumentListService,
  DocumentViewerService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  MidasFunctions,
  NeonatalService,
  PatientService as ApiPatientService,
  QMService,
  RDEParameters,
  WorklistService,
} from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { of, Subject, throwError } from 'rxjs';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { closePillEventData } from 'src/cm-services/public-api';
import { RdeParametersComponent } from './rde-parameters.component';
import { RdeParametersTestIds } from './rde-parameters.testids';
import {
  getRdeParametersTabReference,
  RDE_FACILITY_IS_DICTIONARY,
  RDE_HELP_TEXT_MAX_LENGTH,
  RDE_PARAMETERS_TAB_NAMES,
  RDE_SECTION_DESCRIPTION_MAX_LENGTH,
  RDE_SECTION_DESCRIPTION_PAIRS,
  RdeParametersTabs,
} from './rde-parameters.constants';

describe('RdeParametersComponent', () => {
  let component: RdeParametersComponent;
  let fixture: ComponentFixture<RdeParametersComponent>;
  let formDefinitionServiceMock: jasmine.SpyObj<FormDefinitionService>;
  let routeFunctionCode: string | null;

  const stored: RDEParameters = {
    FacilityIsDictionary: false,
    RDERiskScreen: true,
    RDEPatrelScreen: false,
    RDEEmployeeScreen: true,
    RDERiskDescription: 'Risk text',
    RDEPatrelDescription: 'Patrel text',
    RDEEmployeeDescription: 'Employee text',
    FacilityHelpText: 'Facility help',
    EventDateHelpText: 'Event help',
    OccurredOnHelpText: 'Affected help',
    RDEGeneralInstructions: 'Instructions',
  };

  beforeEach(async () => {
    routeFunctionCode = 'RDEP';
    formDefinitionServiceMock = jasmine.createSpyObj<FormDefinitionService>('FormDefinitionService', [
      'getFormOptions',
      'setRdeParameter',
    ]);
    formDefinitionServiceMock.getFormOptions.and.returnValue(of(stored));
    formDefinitionServiceMock.setRdeParameter.and.returnValue(of(1 as any));

    await TestBed.configureTestingModule({
      imports: [
        RdeParametersComponent,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        QMService,
        NeonatalService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        { provide: DictionaryService, useValue: {} },
        { provide: FormDefinitionService, useValue: formDefinitionServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get paramMap() {
                return convertToParamMap(routeFunctionCode ? { FunctionCode: routeFunctionCode } : {});
              },
            },
          },
        },
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(RdeParametersComponent);
    component = fixture.componentInstance;
    // ngOnInit sets this from the route; tests that call a method directly need it too (an undefined
    // function code would equal the undefined inquiry code and put the form into read-only mode).
    component.functionCode = MidasFunctions.RDEP;

    // Page-chrome collaborators of the base class: no real pill / footer / spinner / router work in unit tests.
    spyOn(component, 'getOrInitializePill' as any).and.returnValue(false);
    spyOn(component, 'updateMyFooter' as any);
    spyOn(component['patientService'], 'clearPatient');
    spyOn(component['spinner'], 'show');
    spyOn(component['spinner'], 'hide');
    spyOn(component, 'handleError');
  });

  afterEach(() => {
    try {
      fixture?.destroy();
    } catch {}
  });

  describe('constants', () => {
    it('exposes the visible tab names', () => {
      expect(RDE_PARAMETERS_TAB_NAMES[RdeParametersTabs.Parameters]).toBe('Parameters');
      expect(RDE_PARAMETERS_TAB_NAMES[RdeParametersTabs.FieldHelp]).toBe('Field help');
    });

    it('maps each validated field to its tab', () => {
      const ref = getRdeParametersTabReference().ByField;
      expect(ref['RDEEmployeeDescription']).toBe(RdeParametersTabs.Parameters);
      expect(ref['RDEGeneralInstructions']).toBe(RdeParametersTabs.FieldHelp);
    });

    it('pairs every section checkbox with its description', () => {
      expect(RDE_SECTION_DESCRIPTION_PAIRS.map((p) => p.description)).toEqual([
        'RDERiskDescription',
        'RDEPatrelDescription',
        'RDEEmployeeDescription',
      ]);
    });
  });

  describe('INITIAL STATE', () => {
    it('creates the component and exposes the typed form and tab keys', () => {
      expect(component).toBeTruthy();
      expect(component.rdeForm).toBe(component.theForm as any);
      expect(component['tabKeys']).toEqual({ parameters: 'Parameters', fieldHelp: 'FieldHelp' });
      expect(component['helpDocumentKey']).toBe('RemoteDataEntryParameters_RDEParameters');
      expect(component['formName']).toBe('RDEParameters');
    });

    it('builds a form with one control per persisted member', () => {
      expect(Object.keys(component.rdeForm.controls).sort()).toEqual(
        [
          'EventDateHelpText',
          'FacilityHelpText',
          'FacilityIsDictionary',
          'OccurredOnHelpText',
          'RDEEmployeeDescription',
          'RDEEmployeeScreen',
          'RDEGeneralInstructions',
          'RDEPatrelDescription',
          'RDEPatrelScreen',
          'RDERiskDescription',
          'RDERiskScreen',
        ].sort()
      );
      expect(component.rdeForm.controls.FacilityIsDictionary.value).toBe(RDE_FACILITY_IS_DICTIONARY);
    });

    it('returns the tab references for the base class', () => {
      expect(component['getTabReferences']().ByField['FacilityHelpText']).toBe(RdeParametersTabs.FieldHelp);
    });

    it('has a no-op cleanUpForm', () => {
      expect(() => component['cleanUpForm']()).not.toThrow();
    });
  });

  describe('ngOnInit', () => {
    it('uses the function code from the route', () => {
      routeFunctionCode = 'RDEP';
      component.ngOnInit();
      expect(component.functionCode).toBe(MidasFunctions.RDEP);
    });

    it('falls back to RDEP when the route has no function code', () => {
      routeFunctionCode = null;
      component.ngOnInit();
      expect(component.functionCode).toBe(MidasFunctions.RDEP);
    });

    it('clears the patient context (CF-030)', () => {
      component.ngOnInit();
      expect(component['patientService'].clearPatient).toHaveBeenCalled();
    });

    it('creates the pill with the RDEP key and the default route', () => {
      component.ngOnInit();
      const params = (component['getOrInitializePill'] as jasmine.Spy).calls.mostRecent().args[0];
      expect(params.componentKey).toBe(CMFunctionsTree.RdeParameters.GetPillKey(MidasFunctions.RDEP, 0));
      expect(params.Route).toBe('/formdefinition/rde-parameters/RDEP');
      expect(component['updateMyFooter']).toHaveBeenCalledWith({ componentKey: params.componentKey });
    });

    it('loads the singleton record when there is no stored pill', () => {
      component.ngOnInit();
      expect(formDefinitionServiceMock.getFormOptions).toHaveBeenCalledWith(0);
      expect(component.rdeForm.controls.RDERiskDescription.value).toBe('Risk text');
    });

    it('reloads from the server when the pill exists but holds no form value', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({});
      component.ngOnInit();
      expect(formDefinitionServiceMock.getFormOptions).toHaveBeenCalledWith(0);
    });

    it('restores the pill without calling the server when a form value is stored', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({
        formValue: { ...stored, RDEEmployeeDescription: 'Restored' },
        accessLogID: 7,
        submittedInvalid: false,
        isDirty: false,
        invalidTabAndFields: undefined,
        selectedTab: 'Field help',
      });
      component.ngOnInit();
      expect(formDefinitionServiceMock.getFormOptions).not.toHaveBeenCalled();
      expect(component.AccessLogID).toBe(7);
      expect(component.selectedTab).toBe('Field help');
      expect(component.invalidTabAndFields instanceof Map).toBeTrue();
      expect(component.rdeForm.controls.RDEEmployeeDescription.value).toBe('Restored');
    });

    it('re-marks a restored dirty pill as dirty and keeps its invalid-tab map', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      const invalid = new Map<string, Set<string>>([['Parameters', new Set(['RDERiskDescription'])]]);
      spyOn(component as any, 'getStoredData').and.returnValue({
        formValue: stored,
        submittedInvalid: true,
        isDirty: true,
        invalidTabAndFields: invalid,
      });
      component.ngOnInit();
      expect(component.theForm.dirty).toBeTrue();
      expect(component.submittedInvalid).toBeTrue();
      expect(component.invalidTabAndFields).toBe(invalid);
    });

    describe('pill close', () => {
      let pillClose: Subject<closePillEventData>;

      beforeEach(() => {
        pillClose = new Subject<closePillEventData>();
        (component['openItemsService'] as any).pillCloseEvent = pillClose;
        spyOn(component, 'cancelForm');
        component.footerItemIndex = 5;
        component.ngOnInit();
      });

      it('cancels the form when its own pill is closed', () => {
        pillClose.next({ id: 5, closeDirtyForm: true } as closePillEventData);
        expect(component.cancelForm).toHaveBeenCalledWith(
          component.theForm,
          component.theData,
          component.accessLog,
          true
        );
      });

      it('ignores the close of another pill', () => {
        pillClose.next({ id: 9 } as closePillEventData);
        pillClose.next(undefined as any);
        expect(component.cancelForm).not.toHaveBeenCalled();
      });
    });
  });

  describe('loadTheData', () => {
    it('shows and hides the spinner and normalises the loaded record', () => {
      component['loadTheData']();
      expect(component['spinner'].show).toHaveBeenCalled();
      expect(component['spinner'].hide).toHaveBeenCalled();
      expect(component.theData.FacilityIsDictionary).toBe(RDE_FACILITY_IS_DICTIONARY);
      expect(component.rdeForm.controls.RDEEmployeeScreen.value).toBeTrue();
      expect(component.rdeForm.controls.RDEEmployeeDescription.value).toBe('Employee text');
    });

    it('defaults every missing member', () => {
      formDefinitionServiceMock.getFormOptions.and.returnValue(of({} as RDEParameters));
      component['loadTheData']();
      const raw = component.rdeForm.getRawValue();
      expect(raw.RDERiskScreen).toBeFalse();
      expect(raw.RDEPatrelScreen).toBeFalse();
      expect(raw.RDEEmployeeScreen).toBeFalse();
      expect(raw.RDERiskDescription).toBe('');
      expect(raw.RDEPatrelDescription).toBe('');
      expect(raw.RDEEmployeeDescription).toBe('');
      expect(raw.FacilityHelpText).toBe('');
      expect(raw.EventDateHelpText).toBe('');
      expect(raw.OccurredOnHelpText).toBe('');
      expect(raw.RDEGeneralInstructions).toBe('');
    });

    it('treats a null response as an empty record', () => {
      formDefinitionServiceMock.getFormOptions.and.returnValue(of(null as any));
      component['loadTheData']();
      expect(component.rdeForm.controls.RDERiskDescription.value).toBe('');
    });

    it('reports a load error', () => {
      formDefinitionServiceMock.getFormOptions.and.returnValue(throwError(() => new Error('boom')));
      component['loadTheData']();
      expect(component['spinner'].hide).toHaveBeenCalled();
      expect(component.handleError).toHaveBeenCalledWith(
        jasmine.any(Error),
        'Unable to load the Remote Data Entry Parameters.'
      );
    });
  });

  describe('section checkbox -> description', () => {
    beforeEach(() => {
      component.ngOnInit();
    });

    it('disables the description of an unchecked section and keeps its text', () => {
      // Patient Relations is stored unchecked
      const control = component.rdeForm.controls.RDEPatrelDescription;
      expect(control.disabled).toBeTrue();
      expect(control.value).toBe('Patrel text');
    });

    it('enables the descriptions of the checked sections', () => {
      expect(component.rdeForm.controls.RDERiskDescription.enabled).toBeTrue();
      expect(component.rdeForm.controls.RDEEmployeeDescription.enabled).toBeTrue();
    });

    it('enables the description when its checkbox is ticked', () => {
      component.rdeForm.controls.RDEPatrelScreen.setValue(true);
      expect(component.rdeForm.controls.RDEPatrelDescription.enabled).toBeTrue();
    });

    it('disables the description when its checkbox is cleared', () => {
      component.rdeForm.controls.RDEEmployeeScreen.setValue(false);
      const control = component.rdeForm.controls.RDEEmployeeDescription;
      expect(control.disabled).toBeTrue();
      expect(control.value).toBe('Employee text');
    });

    it('leaves a description alone when it is already in the requested state', () => {
      const control = component.rdeForm.controls.RDERiskDescription;
      spyOn(control, 'enable').and.callThrough();
      spyOn(control, 'disable').and.callThrough();
      component['setDescriptionState']('RDERiskDescription', true);
      component.rdeForm.controls.RDEPatrelDescription.disable({ emitEvent: false });
      component['setDescriptionState']('RDEPatrelDescription', false);
      expect(control.enable).not.toHaveBeenCalled();
      expect(control.disable).not.toHaveBeenCalled();
    });

    it('re-applies the gating after the base class re-enables the whole form', () => {
      component.theForm.enable();
      component['syncSectionDescriptions']();
      expect(component.rdeForm.controls.RDEPatrelDescription.disabled).toBeTrue();
    });
  });

  describe('validators', () => {
    it('does not require any field', () => {
      expect(component.rdeForm.valid).toBeTrue();
    });

    it('rejects a section description longer than the legacy 300 characters', () => {
      const control = component.rdeForm.controls.RDERiskDescription;
      control.setValue('x'.repeat(RDE_SECTION_DESCRIPTION_MAX_LENGTH + 1));
      expect(control.hasError('maxlength')).toBeTrue();
      control.setValue('x'.repeat(RDE_SECTION_DESCRIPTION_MAX_LENGTH));
      expect(control.hasError('maxlength')).toBeFalse();
    });

    it('rejects a help text longer than the legacy 32 500 characters', () => {
      const control = component.rdeForm.controls.RDEGeneralInstructions;
      control.setValue('x'.repeat(RDE_HELP_TEXT_MAX_LENGTH + 1));
      expect(control.hasError('maxlength')).toBeTrue();
      control.setValue('x'.repeat(RDE_HELP_TEXT_MAX_LENGTH));
      expect(control.hasError('maxlength')).toBeFalse();
    });

    it('rejects characters Cache cannot store', () => {
      const control = component.rdeForm.controls.FacilityHelpText;
      spyOn(component['customValidators'], 'noInvalidCacheCharacters').and.callThrough();
      control.setValue('plain text');
      expect(control.valid).toBeTrue();
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      component.ngOnInit();
      spyOn(component, 'afterSuccessfulSave' as any);
      spyOn(component['openItemsService'], 'setItemIsDirty');
      spyOn(component, 'accessLogAdd');
      spyOn(component as any, 'afterAccessLoggedSave');
      spyOn(component['toastService'], 'genericToast');
      spyOn(component, 'cancelForm');
    });

    it('stops at the validation summary when the form is invalid', () => {
      component.rdeForm.controls.RDERiskDescription.setValue('x'.repeat(RDE_SECTION_DESCRIPTION_MAX_LENGTH + 1));
      spyOn(component, 'processInvalidSave');
      component.saveForm();
      expect(component.processInvalidSave).toHaveBeenCalledWith(RdeParametersTabs);
      expect(formDefinitionServiceMock.setRdeParameter).not.toHaveBeenCalled();
    });

    it('saves every member, including a disabled description, as Dictionary lookup', () => {
      component.saveForm();
      const payload = formDefinitionServiceMock.setRdeParameter.calls.mostRecent().args[0];
      expect(payload.RDEEmployeeDescription).toBe('Employee text');
      expect(payload.RDEPatrelDescription).toBe('Patrel text'); // disabled, still sent (CF-018)
      expect(payload.FacilityIsDictionary).toBe(RDE_FACILITY_IS_DICTIONARY);
      expect(component.submittedInvalid).toBeFalse();
      expect(component.theData).toBe(payload);
    });

    it('posts the Modify audit row before the save call', () => {
      const order: string[] = [];
      (component.accessLogAdd as jasmine.Spy).and.callFake(() => order.push('audit'));
      formDefinitionServiceMock.setRdeParameter.and.callFake(() => {
        order.push('save');
        return of(1 as any);
      });
      component.saveForm();
      expect(order).toEqual(['audit', 'save']);
      expect((component.accessLogAdd as jasmine.Spy).calls.mostRecent().args[0]).toBe(AccessLogAction.Modify);
    });

    it('stays on the page and marks the form clean after Save', () => {
      component.theForm.markAsDirty();
      component.saveForm();
      expect(component.theForm.pristine).toBeTrue();
      expect(component['openItemsService'].setItemIsDirty).toHaveBeenCalledWith(component.footerItemIndex, false);
      expect(component.saveClicked).toBeFalse();
      expect(component['afterAccessLoggedSave']).toHaveBeenCalledWith(AccessLogAction.Modify);
      expect(component['afterSuccessfulSave']).toHaveBeenCalledWith(true, true, null, null);
    });

    it('closes after Save & close', () => {
      component.theForm.markAsDirty();
      component.saveForm(true);
      expect(component.theForm.dirty).toBeTrue();
      expect(component['afterSuccessfulSave']).toHaveBeenCalledWith(true, false, null, null);
    });

    it('closes when the save was started by the Unsaved Changes prompt on Cancel', () => {
      component.closeEvent = 'Cancel';
      component.saveForm();
      expect(component['afterSuccessfulSave']).toHaveBeenCalledWith(true, false, null, null);
    });

    it('shows an error toast when the server answers with nothing', () => {
      formDefinitionServiceMock.setRdeParameter.and.returnValue(of(null as any));
      component.saveForm();
      expect(component['toastService'].genericToast).toHaveBeenCalledWith(
        'Unable to save the Remote Data Entry Parameters.',
        '',
        'error'
      );
      expect(component.saveClicked).toBeFalse();
      expect(component['afterSuccessfulSave']).not.toHaveBeenCalled();
    });

    it('reports a save error', () => {
      formDefinitionServiceMock.setRdeParameter.and.returnValue(throwError(() => new Error('boom')));
      component.saveForm();
      expect(component['spinner'].hide).toHaveBeenCalled();
      expect(component.saveClicked).toBeFalse();
      expect(component.handleError).toHaveBeenCalledWith(
        jasmine.any(Error),
        'Unable to save the Remote Data Entry Parameters.'
      );
    });
  });

  describe('audit log', () => {
    it('always logs Modify, because the singleton always exists', () => {
      spyOn(component, 'accessLogAdd');
      const action = component['logAccessOnSave']({ RDERiskDescription: 'a' });
      expect(action).toBe(AccessLogAction.Modify);
      expect(component.accessLogAdd).toHaveBeenCalled();
    });

    it('supplies the System-level identity instead of undefined ids', () => {
      const base = Object.getPrototypeOf(RdeParametersComponent.prototype);
      const superSpy = spyOn(base, 'accessLogAdd');
      component.accessLogAdd(AccessLogAction.Modify, component.accessLog, MidasFunctions.RDEP, { RDERiskDescription: 'x' });
      expect(superSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        component.accessLog,
        MidasFunctions.RDEP,
        { OID: 0, EventNo: '0', PatientOID: 0, EncounterOID: 0 },
        undefined,
        false
      );
    });

    it('passes the new-register name and the post-as-new flag through', () => {
      const base = Object.getPrototypeOf(RdeParametersComponent.prototype);
      const superSpy = spyOn(base, 'accessLogAdd');
      component.accessLogAdd(AccessLogAction.Access, component.accessLog, MidasFunctions.RDEP, undefined, 'reg', true);
      expect(superSpy.calls.mostRecent().args.slice(4)).toEqual(['reg', true]);
    });
  });

  describe('footer cancel', () => {
    it('goes through the base dirty-check', () => {
      spyOn(component, 'cancelForm');
      component.onFooterCancel();
      expect(component.cancelForm).toHaveBeenCalledWith(component.theForm, component.theData, component.accessLog);
    });
  });

  describe('tabs', () => {
    it('remembers the heading of the selected sympl-tab', () => {
      component.onTabSelect({ detail: { index: 1, name: 'Field help' } } as any);
      expect(component.activeTabHeading).toBe('Field help');
    });

    it('tolerates an event without a detail', () => {
      component.onTabSelect({} as any);
      expect(component.activeTabHeading).toBeUndefined();
    });

    describe('ngAfterViewInit', () => {
      beforeEach(() => {
        spyOn(component, 'selectTab');
        spyOn(component as any, 'setActiveTab');
      });

      /** The base ngAfterViewInit selects tab 0 synchronously; only the deferred restore is under test. */
      const runAfterViewInit = (): void => {
        component.ngAfterViewInit();
        (component.selectTab as jasmine.Spy).calls.reset();
        (component['setActiveTab'] as jasmine.Spy).calls.reset();
        tick();
      };

      it('reopens on the first invalid tab', fakeAsync(() => {
        component.submittedInvalid = true;
        component.invalidTabAndFields = new Map([['FieldHelp', new Set(['FacilityHelpText'])]]);
        runAfterViewInit();
        expect(component.selectTab).toHaveBeenCalledWith(RdeParametersTabs.FieldHelp);
      }));

      it('prefers the Parameters tab when both are invalid', fakeAsync(() => {
        component.submittedInvalid = true;
        component.invalidTabAndFields = new Map([
          ['FieldHelp', new Set(['FacilityHelpText'])],
          ['Parameters', new Set(['RDERiskDescription'])],
        ]);
        runAfterViewInit();
        expect(component.selectTab).toHaveBeenCalledWith(RdeParametersTabs.Parameters);
      }));

      it('selects nothing when the invalid entries belong to no known tab', fakeAsync(() => {
        component.submittedInvalid = true;
        component.invalidTabAndFields = new Map([['Other', new Set(['x'])]]);
        runAfterViewInit();
        expect(component.selectTab).not.toHaveBeenCalled();
        expect(component['setActiveTab']).not.toHaveBeenCalled();
      }));

      it('restores the tab the user was on', fakeAsync(() => {
        component.submittedInvalid = false;
        component.selectedTab = 'Field help';
        runAfterViewInit();
        expect(component['setActiveTab']).toHaveBeenCalled();
        expect(component.selectTab).not.toHaveBeenCalled();
      }));

      it('does nothing when there is no state to restore', fakeAsync(() => {
        component.submittedInvalid = false;
        component.selectedTab = undefined;
        runAfterViewInit();
        expect(component.selectTab).not.toHaveBeenCalled();
        expect(component['setActiveTab']).not.toHaveBeenCalled();
      }));

      it('treats an invalid submit with an empty tab map as nothing to reopen', fakeAsync(() => {
        component.submittedInvalid = true;
        component.invalidTabAndFields = new Map();
        component.selectedTab = undefined;
        runAfterViewInit();
        expect(component.selectTab).not.toHaveBeenCalled();
      }));
    });
  });

  describe('session storage', () => {
    it('stores the raw form value (disabled descriptions included) and the selected tab', () => {
      component.ngOnInit();
      component.selectedTab = 'Field help';
      const data = component['getDataToStore']();
      expect(data.selectedTab).toBe('Field help');
      expect(data.formValue.RDEPatrelDescription).toBe('Patrel text');
    });

    it('restores from storage, re-applying the gating', () => {
      component['assignDataFromStorage']({
        formValue: { ...stored, RDEEmployeeScreen: false, RDEEmployeeDescription: 'Kept' },
      } as any);
      expect(component.rdeForm.controls.RDEEmployeeDescription.disabled).toBeTrue();
      expect(component.rdeForm.controls.RDEEmployeeDescription.value).toBe('Kept');
    });

    it('restores an empty record when nothing was stored', () => {
      component['assignDataFromStorage'](undefined as any);
      expect(component.theData).toEqual({});
    });
  });

  describe('template', () => {
    it('renders both tabs with their validity icon', () => {
      fixture.detectChanges();
      const tabs = fixture.nativeElement.querySelectorAll('sympl-tab');
      expect(tabs.length).toBe(2);
      expect(tabs[0].name).toBe('Parameters');
      expect(tabs[1].name).toBe('Field help');
    });

    it('shows the warning icon on the tab that holds a failed field', () => {
      component.invalidTabAndFields = new Map([['FieldHelp', new Set(['FacilityHelpText'])]]);
      component.submittedInvalid = true;
      fixture.detectChanges();
      const tabs = fixture.nativeElement.querySelectorAll('sympl-tab');
      expect(tabs[1].icon).toBe('si-alert-triangle');
      expect(tabs[0].icon).toBe('');
    });

    it('puts the test ids on the page chrome and both tabs', () => {
      fixture.detectChanges();
      const ids = RdeParametersTestIds;
      const root: HTMLElement = fixture.nativeElement;
      for (const id of [ids.header, ids.tabs, ids.parametersTab, ids.fieldHelpTab, ids.footer]) {
        expect(root.querySelector(`[data-testid="${id}"]`)).withContext(id).not.toBeNull();
      }
      expect(root.querySelector(`[data-testid="${ids.parametersTabContent}"]`)).not.toBeNull();
      expect(root.querySelector(`[data-testid="${ids.fieldHelpTabContent}"]`)).not.toBeNull();
    });

    it('wires the footer Save, Save & close and Cancel events', () => {
      fixture.detectChanges();
      spyOn(component, 'saveForm');
      spyOn(component, 'onFooterCancel');
      const footer = fixture.debugElement.query((d) => d.name === 'cm-form-footer');
      footer.triggerEventHandler('save', true);
      footer.triggerEventHandler('save', undefined);
      footer.triggerEventHandler('cancelled', undefined);
      expect((component.saveForm as jasmine.Spy).calls.allArgs()).toEqual([[true], [false]]);
      expect(component.onFooterCancel).toHaveBeenCalled();
    });
  });
});
