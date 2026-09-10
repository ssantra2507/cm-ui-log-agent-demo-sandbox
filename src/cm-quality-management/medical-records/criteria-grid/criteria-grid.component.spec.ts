import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
  QMService as ApiQMService,
  BaseField,
  BaseFieldTypes,
  DictFilter,
  DocumentListService,
  DocumentViewerService,
  FocusFocusField,
  HCMService,
  RDEService,
  WorklistService,
} from 'projects/cm-midas-api';

import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { DictionaryMultRComponent } from 'src/cm-core/controls/dictionarymultr/dictionarymultr.component';
import { TextComponent } from 'src/cm-core/controls/text/text.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';

import { selectedTerms } from '../criteria-field';

import { CriteriaGridComponent } from './criteria-grid.component';

/**
 * The criteria panel is the part of Medical Records with no legacy-equivalent widget, so its column order,
 * per-row editor selection and per-row error routing are asserted directly.
 */
describe('CriteriaGridComponent', () => {
  let component: CriteriaGridComponent;
  let fixture: ComponentFixture<CriteriaGridComponent>;
  let fb: UntypedFormBuilder;

  const criterion = (over: Partial<BaseField> = {}): BaseField =>
    ({ FieldType: BaseFieldTypes.TextSingle, Label: 'A criterion', ...over } as BaseField);

  const row = (field: BaseField, over: Partial<FocusFocusField> = {}): FocusFocusField =>
    ({ Field: field, Provider: { Name: '', OID: 0 }, ...over } as FocusFocusField);

  /** Builds the parent form the grid binds to, one `Fields` group per supplied criterion. Seeded the way
   *  `MedicalRecordsComponent.buildFieldRows` seeds it, so the multi mirror starts in sync. */
  const formFor = (rows: Array<FocusFocusField>): UntypedFormGroup =>
    fb.group({
      Fields: fb.array(
        rows.map((row) =>
          fb.group({
            Response: [''],
            Response2: [''],
            ResponseTerm: [null],
            ResponseTerms: [selectedTerms(row?.Field?.Values ?? [])],
            Provider: [null],
          })
        )
      ),
    });

  /** The response-column lookup control of the first row (the Provider column is a lookup too). */
  const responseLookup = (): DictionaryComponent =>
    fixture.debugElement.query(By.css('cm-dictionary[formControlName="ResponseTerm"]'))
      .componentInstance as DictionaryComponent;

  /** The response-column multi-select control of the first row. */
  const responseMulti = (): DictionaryMultRComponent =>
    fixture.debugElement.query(By.css('cm-dictionarymultr')).componentInstance as DictionaryMultRComponent;

  /** Renders the grid against a set of criteria and returns the parent form. */
  const render = (rows: Array<FocusFocusField>): UntypedFormGroup => {
    const form = formFor(rows);
    fixture.componentRef.setInput('theForm', form);
    fixture.componentRef.setInput('fields', rows);
    fixture.detectChanges();
    return form;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // CmCoreModule is imported for real: the row editors are actual ControlValueAccessors
      // (cm-text / cm-date / cm-dictionary / cm-comment), and NO_ERRORS_SCHEMA cannot satisfy
      // formControlName (NG01203). Its DI chain needs the generated API services below.
      imports: [
        CriteriaGridComponent,
        CmCoreModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        ApiEncounterService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        HCMService,
        Router,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({}) } } },
        BsModalService,
        BsModalRef,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        { provide: ApiQMService, useValue: jasmine.createSpyObj('QMService', ['getObstetricsLockStatus']) },
        { provide: RDEService, useValue: jasmine.createSpyObj('RDEService', ['getUserFormLibrary', 'getUserForm']) },
        { provide: RdeService, useValue: jasmine.createSpyObj('RdeService', ['getRdeFormStateParams']) },
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(CriteriaGridComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    render([]);

    expect(component).toBeTruthy();
  });

  describe('layout', () => {
    it('should render the columns as Criteria | Provider | Response (AC 3.1)', () => {
      render([row(criterion())]);

      const headers = Array.from(fixture.nativeElement.querySelectorAll('th')).map((th: HTMLElement) =>
        th.textContent.trim()
      );

      expect(headers).toEqual(['Criteria', 'Provider', 'Response']);
    });

    it('should scroll the body with a pinned header (AC 3.2)', () => {
      render([row(criterion())]);
      const table = fixture.nativeElement.querySelector('p-table');

      expect(table).toBeTruthy();
      expect(component.scrollHeight()).toBe('35.75rem');
    });

    it('should render one row per criterion, in server order', () => {
      render([
        row(criterion({ Label: 'First' })),
        row(criterion({ Label: 'Second' })),
        row(criterion({ Label: 'Third' })),
      ]);

      const labels = Array.from(fixture.nativeElement.querySelectorAll('td.criteria-label')).map((td: HTMLElement) =>
        td.textContent.trim()
      );

      expect(labels).toEqual(['First', 'Second', 'Third']);
    });

    it('should show the empty-state message when there are no criteria yet', () => {
      render([]);

      expect(fixture.nativeElement.textContent).toContain('No criteria has been added.');
    });

    it('should style a Literal row as a section heading rather than an editor row', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.Literal, Label: 'SECTION A' }))]);

      expect(fixture.nativeElement.querySelector('tr.criteria-literal-row')).toBeTruthy();
    });

    it('should keep the full criterion text reachable when the cell clips it (CF-022)', () => {
      const label = 'A very long criterion label that will not fit the column';
      render([row(criterion({ Label: label }))]);

      expect(fixture.nativeElement.querySelector('td.criteria-label').getAttribute('title')).toBe(label);
    });

    it('should hide the instruction affordance for a criterion with no help text', () => {
      render([row(criterion({ Label: 'No help' }))]);

      expect(fixture.nativeElement.querySelector('.criteria-help')).toBeNull();
    });

    it('should offer the instruction affordance for a criterion that carries help text', () => {
      render([row(criterion({ Label: 'Has help' }), { HelpText: 'Do this' })]);

      expect(fixture.nativeElement.querySelector('.criteria-help')).toBeTruthy();
    });

    it('should emit instruction with the row index when the affordance is clicked', () => {
      const emitted: number[] = [];
      render([row(criterion(), { HelpText: 'first' }), row(criterion(), { HelpText: 'second' })]);
      component.instruction.subscribe((index) => emitted.push(index));

      const buttons = fixture.nativeElement.querySelectorAll('.criteria-help');
      buttons[1].click();

      expect(emitted).toEqual([1]);
    });

    it('should show a grid-backed criterion read-only rather than blanking it', () => {
      render([
        row(
          criterion({
            FieldType: BaseFieldTypes.TextMultiple,
            Label: 'Multi',
            Values: [{ Name: 'One', OID: 0 }, { Name: 'Two', OID: 0 }],
          })
        ),
      ]);

      expect(fixture.nativeElement.textContent).toContain('One, Two');
    });

    it('should restrict a lookup criterion to its shortlisted terms rather than the whole dictionary', () => {
      render([
        row(
          criterion({
            FieldType: BaseFieldTypes.SelectSingleFromLookup,
            Dictionary: 'Providers_1',
            DictLookupID: '27~4',
            DictFilter: '$$SUBCRIT^MEDREC(1,2)',
          })
        ),
      ]);

      const lookup = responseLookup();

      expect(lookup.dictLookupID).toBe('27~4');
      expect(lookup.filter).toBe(DictFilter.BaseFieldFilter);
      expect(lookup.filterParameter).toBe('$$SUBCRIT^MEDREC(1,2)');
    });

    it('should search the whole dictionary for a lookup criterion with no shortlist', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup, Dictionary: 'Providers_1' }))]);

      const lookup = responseLookup();

      expect(lookup.dictLookupID).toBe('');
      expect(lookup.filter).toBe(DictFilter.DefaultValue);
      expect(lookup.filterParameter).toBe('');
    });
  });

  describe('response blur wiring', () => {
    // cm-text/cm-comment/cm-date only re-emit their OWN inner control's blur under `onblur` — a
    // plain (blur) on the host tag never fires (blur does not bubble, and the host itself is never
    // the focused element). This proves the actual DOM event reaches `responseBlur`, not just that
    // the template compiles.
    it('should raise responseBlur when the rendered text input actually blurs', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.TextSingle }))]);
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      fixture.debugElement.query(By.css('cm-text input')).nativeElement.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(emitted).toEqual([0]);
    });

    it('should raise responseBlur when the rendered numeric input actually blurs', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.Numeric }))]);
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      fixture.debugElement.query(By.css('cm-text input')).nativeElement.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(emitted).toEqual([0]);
    });

    it('should raise responseBlur when the rendered date input actually blurs', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.DateField }))]);
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      fixture.debugElement.query(By.css('cm-date input')).nativeElement.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(emitted).toEqual([0]);
    });
  });

  describe('numeric criteria', () => {
    it('should render the numeric response with MaxLength 30, not 60 (FieldProcessingBaseForm.vb:2576)', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.Numeric }))]);

      const text = fixture.debugElement.query(By.css('cm-text')).componentInstance as TextComponent;

      expect(text.maxlength).toBe(30);
    });

    it('should render a plain text response with MaxLength 60 (FieldProcessingBaseForm.vb:2559)', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.TextSingle }))]);

      const text = fixture.debugElement.query(By.css('cm-text')).componentInstance as TextComponent;

      expect(text.maxlength).toBe(60);
    });
  });

  describe('multi-select criteria', () => {
    const multiCriterion = (over: Partial<BaseField> = {}): BaseField =>
      criterion({
        FieldType: BaseFieldTypes.SelectMultipleFromLookup,
        Label: 'Reviewers',
        Dictionary: 'Providers_1',
        ...over,
      });

    it('should render a multi-select editor restricted to the criterion shortlist', () => {
      render([row(multiCriterion({ DictLookupID: '27~4', DictFilter: '$$SUBCRIT^MEDREC(1,2)' }))]);

      const multi = responseMulti();

      expect(multi.dictLookupID).toBe('27~4');
      expect(multi.filter).toBe(DictFilter.BaseFieldFilter);
      expect(multi.filterParameter).toBe('$$SUBCRIT^MEDREC(1,2)');
    });

    it('should give each multi row its own FormArray on the ROOT form, not inside the row group', () => {
      const form = render([row(multiCriterion()), row(criterion()), row(multiCriterion({ Label: 'Second' }))]);

      expect(form.get(component.multiArrayName(0))).toBeTruthy();
      expect(form.get(component.multiArrayName(2))).toBeTruthy();
      expect(form.get('Fields.0.CriteriaMulti0')).toBeFalsy();
    });

    it('should seed the control from the stored terms without dirtying the row', () => {
      const form = render([
        row(multiCriterion({ Values: [{ Name: 'Smith,John', OID: 42 }, { Name: 'Doe,Jane', OID: 43 }] })),
      ]);

      expect(responseMulti().fa.length).toBe(3);
      expect(form.get('Fields.0.ResponseTerms').value).toEqual([
        { Name: 'Smith,John', OID: 42 },
        { Name: 'Doe,Jane', OID: 43 },
      ]);
      expect(form.get('Fields.0.ResponseTerms').pristine).toBe(true);
    });

    it('should mirror a new selection onto the row and dirty it', () => {
      const form = render([row(multiCriterion())]);

      component.onMultiChanged(0, [
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
        { Term: '', TermName: '' },
      ]);

      expect(form.get('Fields.0.ResponseTerms').value).toEqual([{ Name: 'Smith,John', OID: 42 }]);
      expect(form.get('Fields.0.ResponseTerms').dirty).toBe(true);
    });

    it('should leave the row alone when the control re-emits an unchanged selection', () => {
      const form = render([row(multiCriterion({ Values: [{ Name: 'Smith,John', OID: 42 }] }))]);

      component.onMultiChanged(0, [
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
        { Term: '', TermName: '' },
      ]);

      expect(form.get('Fields.0.ResponseTerms').pristine).toBe(true);
    });

    it('should pin the row height and scroll the selection inside the cell', () => {
      render([row(multiCriterion())]);

      const frame = fixture.nativeElement.querySelector('tr.criteria-multi-row .criteria-multi-frame') as HTMLElement;

      expect(frame).toBeTruthy();
      expect(getComputedStyle(frame).overflowY).toBe('auto');
      expect(frame.clientHeight).toBeGreaterThan(0);
    });
  });

  describe('errorControl', () => {
    it('should route a lookup to ResponseTerm, a multi to ResponseTerms and everything else to Response', () => {
      const form = render([
        row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup })),
        row(criterion({ FieldType: BaseFieldTypes.TextSingle })),
        row(criterion({ FieldType: BaseFieldTypes.SelectMultipleFromLookup })),
      ]);

      expect(component.errorControl(0, criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup }))).toBe(
        form.get('Fields.0.ResponseTerm')
      );
      expect(component.errorControl(1, criterion({ FieldType: BaseFieldTypes.TextSingle }))).toBe(
        form.get('Fields.1.Response')
      );
      expect(component.errorControl(2, criterion({ FieldType: BaseFieldTypes.SelectMultipleFromLookup }))).toBe(
        form.get('Fields.2.ResponseTerms')
      );
    });

    it('should not throw for an index with no row group', () => {
      render([]);

      expect(() => component.errorControl(5, criterion())).not.toThrow();
      expect(component.errorControl(5, criterion())).toBeFalsy();
    });
  });

  describe('isMandatory', () => {
    it('should mark a mandatory editable criterion as required', () => {
      expect(component.isMandatory(criterion({ Mandatory: true }))).toBe(true);
      expect(
        component.isMandatory(criterion({ Mandatory: true, FieldType: BaseFieldTypes.SelectMultipleFromLookup }))
      ).toBe(true);
    });

    it('should never mark a literal or grid-backed criterion required — it has no editor', () => {
      expect(component.isMandatory(criterion({ Mandatory: true, FieldType: BaseFieldTypes.Literal }))).toBe(false);
      expect(component.isMandatory(criterion({ Mandatory: true, FieldType: BaseFieldTypes.TextMultiple }))).toBe(false);
    });

    it('should not mark an optional criterion required', () => {
      expect(component.isMandatory(criterion())).toBe(false);
      expect(component.isMandatory(null)).toBe(false);
    });
  });

  describe('onResponseDropdownChanged', () => {
    it('should write the chosen value, dirty the row and run the criterion validation', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      component.onResponseDropdownChanged(0, { detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe('Y');
      expect(form.get('Fields.0.Response').dirty).toBe(true);
      expect(emitted).toEqual([0]);
    });

    it('should clear the response when the dropdown is cleared', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      form.get('Fields.0.Response').setValue('Y');

      component.onResponseDropdownChanged(0, { detail: undefined } as unknown as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe('');
    });

    it('should do nothing when the value has not changed', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      form.get('Fields.0.Response').setValue('Y');
      form.get('Fields.0.Response').markAsPristine();
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      component.onResponseDropdownChanged(0, { detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').pristine).toBe(true);
      expect(emitted).toEqual([]);
    });
  });

  describe('onResponseCheckChanged', () => {
    it('should accept a boolean detail', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);

      component.onResponseCheckChanged(0, { detail: true } as CustomEvent<boolean>);

      expect(form.get('Fields.0.Response').value).toBe(true);
      expect(form.get('Fields.0.Response').dirty).toBe(true);
    });

    it('should accept the string details the Alloy check box emits', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);

      component.onResponseCheckChanged(0, { detail: 'true' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe(true);

      component.onResponseCheckChanged(0, { detail: 'false' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe(false);

      component.onResponseCheckChanged(0, { detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe(true);
    });

    it('should not raise the blur validation — a check box has no blur in legacy', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);
      const emitted: number[] = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      component.onResponseCheckChanged(0, { detail: true } as CustomEvent<boolean>);

      expect(emitted).toEqual([]);
    });
  });

  describe('validation display', () => {
    it('should report no error before a save attempt on an untouched required row', () => {
      const form = render([row(criterion({ Mandatory: true }))]);

      expect(component.hasError(form.get('Fields.0.Response'))).toBe(false);
    });

    it('should show a plain "Required" rather than a per-criterion message — the row it renders under already identifies the criterion', () => {
      const form = render([row(criterion({ Mandatory: true, Label: 'Discharge summary present' }))]);
      const control = form.get('Fields.0.Response');
      control.setErrors({ required: true });
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(component.hasError(control)).toBe(true);
      expect(fixture.nativeElement.querySelector('.text-invalid').textContent.trim()).toBe('Required');
    });
  });
});
