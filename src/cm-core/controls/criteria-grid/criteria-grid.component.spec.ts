import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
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
  NeonatalService as ApiNeonatalService,
  BaseField,
  BaseFieldTypes,
  DictFilter,
  DocumentListService,
  DocumentViewerService,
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

import { multiArrayName } from './criteria-field-options';
import { CriteriaGridComponent } from './criteria-grid.component';
import { provideCriteriaGrid } from './criteria-grid.providers';
import { CriteriaGridRow } from './criteria-grid.types';
import { CriteriaCheckboxComponent } from './types/criteria-checkbox.component';
import { CriteriaDropdownComponent } from './types/criteria-dropdown.component';
import { CriteriaMultiComponent } from './types/criteria-multi.component';

/**
 * The criteria panel has no legacy-equivalent widget, so its column order, per-row editor selection and
 * per-row error routing are asserted directly. The grid also OWNS the `Fields` form build, so the shape it
 * leaves behind for the host's positional save path is pinned here too.
 */
describe('CriteriaGridComponent', () => {
  let component: CriteriaGridComponent;
  let fixture: ComponentFixture<CriteriaGridComponent>;
  let fb: UntypedFormBuilder;

  const criterion = (over: Partial<BaseField> = {}): BaseField =>
    ({ FieldType: BaseFieldTypes.TextSingle, Label: 'A criterion', ...over }) as BaseField;

  const row = (field: BaseField, over: Partial<CriteriaGridRow> = {}): CriteriaGridRow => ({ Field: field, ...over });

  /** The host supplies an EMPTY `Fields` array — the grid builds every row group into it. */
  const hostForm = (): UntypedFormGroup => fb.group({ Fields: fb.array([]) });

  /** The response-column lookup of the first row. The Provider column is a lookup too, so the column is
   *  part of the selector. */
  const responseLookup = (): DictionaryComponent =>
    fixture.debugElement.query(By.css('td:nth-child(3) cm-dictionary')).componentInstance as DictionaryComponent;

  const responseMulti = (): DictionaryMultRComponent =>
    fixture.debugElement.query(By.css('cm-dictionarymultr')).componentInstance as DictionaryMultRComponent;

  const multiCell = (): CriteriaMultiComponent =>
    fixture.debugElement.query(By.directive(CriteriaMultiComponent)).componentInstance as CriteriaMultiComponent;

  const dropdownCell = (): CriteriaDropdownComponent =>
    fixture.debugElement.query(By.directive(CriteriaDropdownComponent)).componentInstance as CriteriaDropdownComponent;

  const checkboxCell = (): CriteriaCheckboxComponent =>
    fixture.debugElement.query(By.directive(CriteriaCheckboxComponent)).componentInstance as CriteriaCheckboxComponent;

  const render = (rows: Array<CriteriaGridRow>, inquiry = false): UntypedFormGroup => {
    const form = hostForm();
    fixture.componentRef.setInput('theForm', form);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('isInquiry', inquiry);
    fixture.detectChanges();
    return form;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // CmCoreModule is imported for real: the row editors are actual ControlValueAccessors
      // (cm-text / cm-date / cm-dictionary / cm-comment). Its DI chain needs the generated API services.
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
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({}) } },
        },
        BsModalService,
        BsModalRef,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        ...provideCriteriaGrid(),
        { provide: ApiQMService, useValue: jasmine.createSpyObj('QMService', ['getObstetricsLockStatus']) },
        { provide: ApiNeonatalService, useValue: jasmine.createSpyObj('NeonatalService', ['getNeonatalLockStatus']) },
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

      expect(fixture.nativeElement.querySelector('p-table')).toBeTruthy();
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
      expect(fixture.nativeElement.querySelector('td:nth-child(2) cm-dictionary')).toBeNull();
    });

    it('should reserve the row height each response family needs', () => {
      render([
        row(criterion({ FieldType: BaseFieldTypes.CombinedDateTime })),
        row(criterion({ FieldType: BaseFieldTypes.Comments })),
        row(criterion({ FieldType: BaseFieldTypes.SelectMultipleFromLookup, Dictionary: 'Providers_1' })),
        row(criterion({ FieldType: BaseFieldTypes.YesNo })),
      ]);

      expect(fixture.nativeElement.querySelector('tr.criteria-datetime-row')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('tr.criteria-comment-row')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('tr.criteria-multi-row')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('tr.criteria-dropdown-row')).toBeTruthy();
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
      const emitted: Array<number> = [];
      render([row(criterion(), { HelpText: 'first' }), row(criterion(), { HelpText: 'second' })]);
      component.instruction.subscribe((index) => emitted.push(index));

      fixture.nativeElement.querySelectorAll('.criteria-help')[1].click();

      expect(emitted).toEqual([1]);
    });

    it('should show a grid-backed criterion read-only rather than blanking it', () => {
      render([
        row(
          criterion({
            FieldType: BaseFieldTypes.TextMultiple,
            Label: 'Multi',
            Values: [
              { Name: 'One', OID: 0 },
              { Name: 'Two', OID: 0 },
            ],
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

  describe('form build', () => {
    it('should build one group per criterion into the array the host already owns, keyed by position', () => {
      const form = render([row(criterion()), row(criterion({ FieldType: BaseFieldTypes.CombinedDateTime }))]);

      expect((form.get('Fields') as UntypedFormArray).length).toBe(2);
      expect(form.get('Fields.0.Response')).toBeTruthy();
      expect(form.get('Fields.1.Response')).toBeTruthy();
      expect(form.get('Fields.1.Response2')).toBeTruthy();
    });

    it('should build only the controls the criterion actually needs', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup }))]);

      expect(form.get('Fields.0.ResponseTerm')).toBeTruthy();
      expect(form.get('Fields.0.Response')).toBeNull();
    });

    it('should give a literal row no response control and no Provider control', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Literal }))]);

      expect(form.get('Fields.0.Response')).toBeNull();
      expect(form.get('Fields.0.Provider')).toBeNull();
    });

    it('should seed each control from the criterion values without dirtying the form', () => {
      const form = render([
        row(criterion({ Values: [{ Name: 'Typed answer', OID: 0 }] })),
        row(criterion({ FieldType: BaseFieldTypes.CheckBox, Values: [{ Name: 'Y', OID: 0 }] })),
        row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup, Values: [{ Name: 'Smith', OID: 42 }] })),
      ]);

      expect(form.get('Fields.0.Response').value).toBe('Typed answer');
      expect(form.get('Fields.1.Response').value).toBeTrue();
      expect(form.get('Fields.2.ResponseTerm').value).toEqual({ Name: 'Smith', OID: 42 });
      expect(form.pristine).toBeTrue();
    });

    it('should seed the Provider column from the row', () => {
      const form = render([row(criterion(), { Provider: { Name: 'Smith,John', OID: 42 } })]);

      expect(form.get('Fields.0.Provider').value).toEqual({ Name: 'Smith,John', OID: 42 });
    });

    it('should replace every row rather than appending when the criteria change', () => {
      const form = hostForm();
      fixture.componentRef.setInput('theForm', form);
      fixture.componentRef.setInput('rows', [row(criterion()), row(criterion())]);
      fixture.detectChanges();

      fixture.componentRef.setInput('rows', [row(criterion({ Label: 'Only one' }))]);
      fixture.detectChanges();

      expect((form.get('Fields') as UntypedFormArray).length).toBe(1);
      expect(component.cells().map((cell) => cell.label)).toEqual(['Only one']);
    });

    it('should require a mandatory criterion and leave an optional one valid', () => {
      const form = render([row(criterion({ Mandatory: true })), row(criterion())]);

      expect(form.get('Fields.0.Response').valid).toBeFalse();
      expect(form.get('Fields.1.Response').valid).toBeTrue();
    });

    it('should reject invalid cache characters on a comment criterion, same as a text criterion', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Comments }))]);

      form.get('Fields.0.Response').setValue('bad ^ value');

      expect(form.get('Fields.0.Response').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should show required and text-validation messages for a comment criterion in one place, not two', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Comments, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      // No separate outer message span left over from the required check.
      expect(fixture.nativeElement.querySelector('.criteria-validation-message')).toBeNull();
      // The single message renders inside cm-comment's own error slot.
      expect(fixture.nativeElement.querySelectorAll('.text-invalid').length).toBe(1);
      expect(fixture.nativeElement.querySelector('.error--spl-char').textContent.trim()).toBe('Required');

      form.get('Fields.0.Response').setValue('bad ^ value');
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelectorAll('.text-invalid').length).toBe(1);
      expect(fixture.nativeElement.querySelector('.error--spl-char').textContent.trim()).toContain('Cannot contain');
    });

    it('should mark a mandatory comment criterion invalid, so SelectFirstInvalidDirective can find it', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.Comments, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      const textarea = fixture.debugElement.query(By.css('cm-comment textarea')).nativeElement as HTMLTextAreaElement;
      expect(textarea.className).toContain('form-icon-field-invalid');
    });

    it('should flag invalid characters in a comment as the user types, before any blur', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Comments }))]);
      const textarea = fixture.debugElement.query(By.css('cm-comment textarea')).nativeElement as HTMLTextAreaElement;

      textarea.value = 'bad ^ value';
      textarea.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      // The outer Response control only syncs on blur — proves the message came from the live typed
      // text inside cm-comment, not from a value that has already round-tripped through it.
      expect(form.get('Fields.0.Response').value).toBe('');
      expect(fixture.nativeElement.querySelector('.error--spl-char').textContent.trim()).toContain('Cannot contain');
    });

    it('should clear the comment required message as the user types, before any blur', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Comments, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.error--spl-char').textContent.trim()).toBe('Required');

      const textarea = fixture.debugElement.query(By.css('cm-comment textarea')).nativeElement as HTMLTextAreaElement;
      textarea.value = 'now filled in';
      textarea.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(form.get('Fields.0.Response').value).toBe('');
      expect(fixture.nativeElement.querySelector('.error--spl-char')).toBeNull();
    });

    it('should require a mandatory SelectSingleFromLookup criterion left untouched', () => {
      const form = render([
        row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup, Mandatory: true })),
      ]);

      expect(form.get('Fields.0.ResponseTerm').value).toEqual({ Name: '', OID: 0 });
      expect(form.get('Fields.0.ResponseTerm').valid).toBeFalse();
    });

    it('should require a mandatory SelectSingleFromList criterion', () => {
      const form = render([
        row(
          criterion({
            FieldType: BaseFieldTypes.SelectSingleFromList,
            Mandatory: true,
            SelectItems: [{ InternalValue: 'A', ExternalValue: 'Option A' }],
          })
        ),
      ]);

      expect(form.get('Fields.0.Response').valid).toBeFalse();
      expect(form.valid).toBeFalse();
    });

    it('should never require a literal row — it has no editor to fill in', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Literal, Mandatory: true }))]);

      expect(form.valid).toBeTrue();
    });

    it('should not throw when the host form carries no Fields array', () => {
      fixture.componentRef.setInput('theForm', fb.group({}));
      fixture.componentRef.setInput('rows', [row(criterion())]);

      expect(() => fixture.detectChanges()).not.toThrow();
      expect(component.cells()).toEqual([]);
    });
  });

  describe('inquiry mode', () => {
    it('should disable every response control, leaving the form itself untouched by the grid', () => {
      const form = render([row(criterion()), row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup }))], true);

      expect(form.get('Fields.0.Response').disabled).toBeTrue();
      expect(form.get('Fields.1.ResponseTerm').disabled).toBeTrue();
      expect(form.get('Fields.0.Provider').disabled).toBeTrue();
    });

    it('should disable a ReadOnly criterion even when the form is editable', () => {
      const form = render([row(criterion({ ReadOnly: true })), row(criterion())]);

      expect(form.get('Fields.0.Response').disabled).toBeTrue();
      expect(form.get('Fields.1.Response').enabled).toBeTrue();
    });

    it('should grey out an inquiry-mode dropdown criterion the same way as every other field', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))], true);

      const symplDropdown = fixture.nativeElement.querySelector('sympl-dropdown') as HTMLElement & {
        readOnly?: boolean;
      };
      // `disabled` alone only dims sympl-dropdown (opacity); `readOnly` is what gives it the same
      // grey background every other field gets in inquiry mode (cm-date/cm-dictionary bind both).
      expect(symplDropdown.readOnly).toBeTrue();
    });

    // A Literal row's group holds no controls, and an empty FormGroup reports `enabled` — so one left
    // alone keeps the Fields array, and the whole form, reading enabled while every editor is disabled.
    it('should disable a control-less Literal row so the Fields array reports disabled', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Literal })), row(criterion())], true);

      expect(form.get('Fields.0').disabled).toBeTrue();
      expect(form.get('Fields').disabled).toBeTrue();
    });

    it('should leave a Literal row enabled when the form is editable', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Literal })), row(criterion())]);

      expect(form.get('Fields.0').enabled).toBeTrue();
      expect(form.get('Fields').enabled).toBeTrue();
    });

    // The record-locked prompt lets the user open a contended record as read-only, so inquiry flips
    // AFTER the grid has already built every row editable.
    it('should disable the rows when inquiry is turned on after the grid has built', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.Literal })), row(criterion())]);

      fixture.componentRef.setInput('isInquiry', true);
      fixture.detectChanges();

      expect(form.get('Fields.1.Response').disabled).toBeTrue();
      expect(form.get('Fields.1.Provider').disabled).toBeTrue();
      expect(form.get('Fields').disabled).toBeTrue();
    });

    it('should keep a ReadOnly criterion disabled when inquiry is turned back off', () => {
      const form = render([row(criterion({ ReadOnly: true })), row(criterion())], true);

      fixture.componentRef.setInput('isInquiry', false);
      fixture.detectChanges();

      expect(form.get('Fields.0.Response').disabled).toBeTrue();
      expect(form.get('Fields.1.Response').enabled).toBeTrue();
    });
  });

  describe('response blur wiring', () => {
    // cm-text/cm-comment/cm-date only re-emit their OWN inner control's blur under `onblur` — a plain
    // (blur) on the host tag never fires (blur does not bubble, and the host itself is never the focused
    // element). This proves the actual DOM event reaches `responseBlur`, not just that it compiles.
    const expectBlurReaches = (field: BaseField, selector: string): void => {
      render([row(field)]);
      const emitted: Array<number> = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      fixture.debugElement.query(By.css(selector)).nativeElement.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(emitted).toEqual([0]);
    };

    it('should raise responseBlur when the rendered text input actually blurs', () => {
      expectBlurReaches(criterion({ FieldType: BaseFieldTypes.TextSingle }), 'cm-text input');
    });

    it('should raise responseBlur when the rendered numeric input actually blurs', () => {
      expectBlurReaches(criterion({ FieldType: BaseFieldTypes.Numeric }), 'cm-text input');
    });

    it('should raise responseBlur when the rendered date input actually blurs', () => {
      expectBlurReaches(criterion({ FieldType: BaseFieldTypes.DateField }), 'cm-date input');
    });
  });

  describe('numeric criteria', () => {
    const renderedText = (): TextComponent =>
      fixture.debugElement.query(By.css('cm-text')).componentInstance as TextComponent;

    it('should render the numeric response with MaxLength 30, not 60 (FieldProcessingBaseForm.vb:2576)', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.Numeric }))]);

      expect(renderedText().maxlength).toBe(30);
    });

    it('should render a plain text response with MaxLength 60 (FieldProcessingBaseForm.vb:2559)', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.TextSingle }))]);

      expect(renderedText().maxlength).toBe(60);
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

      expect(form.get(multiArrayName(0))).toBeTruthy();
      expect(form.get(multiArrayName(2))).toBeTruthy();
      expect(form.get(`Fields.0.${multiArrayName(0)}`)).toBeFalsy();
    });

    it('should seed the control from the stored terms without dirtying the row', () => {
      const form = render([
        row(
          multiCriterion({
            Values: [
              { Name: 'Smith,John', OID: 42 },
              { Name: 'Doe,Jane', OID: 43 },
            ],
          })
        ),
      ]);

      expect(responseMulti().fa.length).toBe(3);
      expect(form.get('Fields.0.ResponseTerms').value).toEqual([
        { Name: 'Smith,John', OID: 42 },
        { Name: 'Doe,Jane', OID: 43 },
      ]);
      expect(form.get('Fields.0.ResponseTerms').pristine).toBeTrue();
    });

    it('should mirror a new selection onto the row and dirty it', () => {
      const form = render([row(multiCriterion())]);

      multiCell().onChanged([
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
        { Term: '', TermName: '' },
      ]);

      expect(form.get('Fields.0.ResponseTerms').value).toEqual([{ Name: 'Smith,John', OID: 42 }]);
      expect(form.get('Fields.0.ResponseTerms').dirty).toBeTrue();
    });

    it('should leave the row alone when the control re-emits an unchanged selection', () => {
      const form = render([row(multiCriterion({ Values: [{ Name: 'Smith,John', OID: 42 }] }))]);

      multiCell().onChanged([
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
        { Term: '', TermName: '' },
      ]);

      expect(form.get('Fields.0.ResponseTerms').pristine).toBeTrue();
    });

    it('should reject a duplicate selection', () => {
      const form = render([row(multiCriterion())]);

      multiCell().onChanged([
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
        { Term: { Name: 'Smith,John', OID: 42 }, TermName: 'Smith,John' },
      ]);

      expect(form.get('Fields.0.ResponseTerms').hasError('duplicates')).toBeTrue();
    });

    it('should pin the row height and scroll the selection inside the cell', () => {
      render([row(multiCriterion())]);

      const frame = fixture.nativeElement.querySelector('tr.criteria-multi-row .criteria-multi-frame') as HTMLElement;

      expect(frame).toBeTruthy();
      expect(getComputedStyle(frame).overflowY).toBe('auto');
      expect(frame.clientHeight).toBeGreaterThan(0);
    });
  });

  describe('dropdown responses', () => {
    it('should write the chosen value, dirty the row and run the criterion validation', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      const emitted: Array<number> = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      dropdownCell().onChanged({ detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe('Y');
      expect(form.get('Fields.0.Response').dirty).toBeTrue();
      expect(emitted).toEqual([0]);
    });

    it('should clear the response when the dropdown is cleared', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      form.get('Fields.0.Response').setValue('Y');

      dropdownCell().onChanged({ detail: undefined } as unknown as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBe('');
    });

    it('should do nothing when the value has not changed', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.YesNo }))]);
      form.get('Fields.0.Response').setValue('Y');
      form.get('Fields.0.Response').markAsPristine();
      const emitted: Array<number> = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      dropdownCell().onChanged({ detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').pristine).toBeTrue();
      expect(emitted).toEqual([]);
    });

    it('should offer the criterion its own option list', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.YesNoNABlank }))]);

      expect(dropdownCell().optionList.length).toBe(4);
    });

    it('should mark a mandatory dropdown criterion invalid, so SelectFirstInvalidDirective can find it', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.YesNo, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(dropdownCell().cmClass()).toBe('form-icon-field-invalid');
    });

    it('should show the Required message in the plain span, not via sympl-dropdown\'s own error slot', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.YesNo, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.criteria-validation-message').textContent.trim()).toBe('Required');
    });

    it('should reach the real sympl-dropdown element with the invalid class, and never render its own sympl-error (icon)', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.YesNo, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      const symplDropdown = fixture.nativeElement.querySelector('sympl-dropdown') as HTMLElement;
      expect(symplDropdown.classList.contains('form-icon-field-invalid')).toBeTrue();
      expect(fixture.nativeElement.querySelector('sympl-error')).toBeNull();
    });
  });

  describe('checkbox responses', () => {
    it('should accept a boolean detail', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);

      checkboxCell().onChanged({ detail: true } as CustomEvent<boolean>);

      expect(form.get('Fields.0.Response').value).toBeTrue();
      expect(form.get('Fields.0.Response').dirty).toBeTrue();
    });

    it('should accept the string details the Alloy check box emits', () => {
      const form = render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);
      const cell = checkboxCell();

      cell.onChanged({ detail: 'true' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBeTrue();

      cell.onChanged({ detail: 'false' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBeFalse();

      cell.onChanged({ detail: 'Y' } as CustomEvent<string>);

      expect(form.get('Fields.0.Response').value).toBeTrue();
    });

    it('should not raise the blur validation — a check box has no blur in legacy', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.CheckBox }))]);
      const emitted: Array<number> = [];
      component.responseBlur.subscribe((index) => emitted.push(index));

      checkboxCell().onChanged({ detail: true } as CustomEvent<boolean>);

      expect(emitted).toEqual([]);
    });
  });

  describe('validation display', () => {
    it('should show no message before a save attempt on an untouched required row', () => {
      render([row(criterion({ Mandatory: true }))]);

      expect(fixture.nativeElement.querySelector('.criteria-validation-message')).toBeNull();
    });

    it('should show Required for a mandatory SelectSingleFromLookup criterion left untouched', () => {
      render([row(criterion({ FieldType: BaseFieldTypes.SelectSingleFromLookup, Mandatory: true }))]);
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.criteria-validation-message')).not.toBeNull();
    });

    it('should show a plain "Required" rather than a per-criterion message — the row it renders under already identifies the criterion', () => {
      const form = render([row(criterion({ Mandatory: true, Label: 'Discharge summary present' }))]);
      form.get('Fields.0.Response').setErrors({ required: true });
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.text-invalid').textContent.trim()).toBe('Required');
    });

    it('should mark the editor invalid so its icon affordances stay visible (CF-012)', () => {
      const form = render([row(criterion({ Mandatory: true }))]);
      form.get('Fields.0.Response').setErrors({ required: true });
      fixture.componentRef.setInput('submittedInvalid', true);
      fixture.detectChanges();

      const text = fixture.debugElement.query(By.css('cm-text')).componentInstance as TextComponent;

      expect(text.cmclass).toBe('form-icon-field-invalid');
    });
  });
});
