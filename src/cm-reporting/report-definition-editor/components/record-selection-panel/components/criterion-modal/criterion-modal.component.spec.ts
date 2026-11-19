import { Component, forwardRef, Input, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { VALUE_REQUIRED_MESSAGE } from '../../../../services/criteria-tree';
import { fieldKey } from '../../../../services/field-tree';
import { ParameterType } from '../../../../services/record-selection-data';
import { CriterionModalComponent, CriterionModalResult } from './criterion-modal.component';

/** Stand-in for CmCoreModule's cm-date, as indicator-criterion-modal.component.spec.ts:18-30. */
@Component({
  selector: 'cm-date',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StubDateComponent), multi: true }],
})
class StubDateComponent implements ControlValueAccessor {
  @Input() cmclass: string;
  @Input() disabled: boolean;
  writeValue(): void {}
  registerOnChange(): void {}
  registerOnTouched(): void {}
  setDisabledState(): void {}
}

describe('CriterionModalComponent (legacy SelectionCriteria.vb)', () => {
  let fixture: ComponentFixture<CriterionModalComponent>;
  let component: CriterionModalComponent;
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let reporting: jasmine.SpyObj<ReportingService>;
  let confirmed: Subject<unknown>;

  const lastName = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'LastName', DisplayName: 'Last Name', SQLDataType: 'String' };
  const provider = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'PCP', DisplayName: 'PCP', ForeignKeyTo: 'CSQL.Providers' };
  const providerName = { SQLSchema: 'CSQL', SQLTable: 'Providers', SQLField: 'Name', DisplayName: 'Name', DefaultField: true };
  const patient: ReporTrackDataSource = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient', Fields: [lastName, provider] };

  const create = (overrides: Partial<CriterionModalComponent> = {}): CriterionModalComponent => {
    fixture = TestBed.createComponent(CriterionModalComponent);
    const comp = fixture.componentInstance;
    comp.trees = [patient];
    comp.formulas = [];
    comp.tempOid = -1;
    comp.logicalJoin = 'AND';
    comp.containerOid = 0;
    comp.readOnly = false;
    Object.assign(comp, overrides);
    fixture.detectChanges();
    return comp;
  };

  beforeEach(async () => {
    confirmed = new Subject();
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    modalService = jasmine.createSpyObj('BsModalService', ['show']);
    modalService.show.and.returnValue({ content: { confirmed }, onHide: new Subject() } as never);
    reporting = jasmine.createSpyObj('ReportingService', ['getFormula', 'getDataSourceField', 'getTraversalSource']);
    reporting.getTraversalSource.and.returnValue(of({ SQLTableName: 'Providers', Fields: [providerName] }));
    reporting.getDataSourceField.and.returnValue(of(lastName));

    await TestBed.configureTestingModule({
      imports: [CriterionModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: BsModalService, useValue: modalService },
        { provide: ReportingService, useValue: reporting },
      ],
    })
      .overrideComponent(CriterionModalComponent, {
        remove: { imports: [CmCoreModule] },
        add: { imports: [StubDateComponent] },
      })
      .compileComponents();
    component = create();
  });

  it('onFieldPicked on a non-traversable field picks it immediately', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    expect(component.fieldKeys()).toEqual([fieldKey(lastName)]);
    expect(component.displayName()).toBe('Last Name');
    expect(component.hasSelection()).toBeTrue();
  });

  it('onFieldPicked on a traversable field loads the inline attribute level and preselects the default field', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: provider });
    expect(reporting.getTraversalSource).toHaveBeenCalledWith('CSQL.Providers', 0);
    expect(component.attributeLevels()[0].chosen).toEqual(providerName);
    expect(component.fieldKeys()).toEqual([fieldKey(provider), fieldKey(providerName)]);
  });

  it('onAttribute re-picks when the user chooses a different attribute, opening the traversal dialog for a pointer field', () => {
    // Its own SQLField: onAttribute finds the field by Schema.Table.Field, so sharing providerName's would pick that one.
    const deepFk = {
      ...providerName,
      SQLField: 'Spec',
      DisplayName: 'Specialty',
      ForeignKeyTo: 'CSQL.Specialties',
      DefaultField: false,
    };
    reporting.getTraversalSource.and.returnValue(of({ SQLTableName: 'Providers', Fields: [providerName, deepFk] }));
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: provider });
    component.onAttribute(new CustomEvent('x', { detail: fieldKey(deepFk) }));
    expect(modalService.show).toHaveBeenCalled();
    const deeper = { SQLSchema: 'CSQL', SQLTable: 'Specialties', SQLField: 'Group', DisplayName: 'Group' };
    confirmed.next([deeper]);
    expect(component.fieldKeys()).toEqual([fieldKey(provider), fieldKey(deepFk), fieldKey(deeper)]);
  });

  it('onFormulaPicked clears the field pick and names the criterion "<formula> (Formula)"', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    component.onFormulaPicked({ OID: 5, DisplayName: 'Age', ResultDataType: 'Numeric' } as never);
    expect(component.isFormula()).toBeTrue();
    expect(component.displayName()).toBe('Age (Formula)');
    expect(component.fieldKeys()).toEqual([]);
  });

  it('onKind switches chooser and clears any pick', () => {
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
    component.onKind('formula');
    expect(component.fieldSource()).toBe('formula');
    expect(component.fieldKeys()).toEqual([]);
    component.onKind('formula'); // same kind -> no-op, no throw
  });

  describe('validationError', () => {
    it('requires a field or formula selection first', () => {
      expect(component.validationError()).toBe('Select a field.');
      component.onKind('formula');
      expect(component.validationError()).toBe('Select a formula.');
    });

    it('is empty in "Ask when running" mode once a field is picked', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      component.onMode('report');
      expect(component.validationError()).toBe('');
    });

    it('is empty for a valueless operator even in Now mode', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      component.onMode('now');
      component.onOperator(new CustomEvent('x', { detail: 'IsEntered' }));
      expect(component.validationError()).toBe('');
    });

    it('requires a value in Now mode for a plain operator', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      component.onMode('now');
      expect(component.validationError()).toBe(VALUE_REQUIRED_MESSAGE);
    });

    it('rejects an invalid-cache character in the value', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      component.onMode('now');
      component.onText('value1', new CustomEvent('x', { detail: 'bad~value' }));
      expect(component.validationError()).toBe('Cannot contain ~');
    });
  });

  describe('save', () => {
    it('does nothing when invalid, and sets submitted + errorMessage', () => {
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.save();
      expect(saved.length).toBe(0);
      expect(component.submitted()).toBeTrue();
      expect(component.errorMessage()).toBe('Select a field.');
    });

    it('builds a new Data criterion in "Ask when running" mode', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.save();
      expect(saved.length).toBe(1);
      expect(saved[0].parameter).toEqual(
        jasmine.objectContaining({
          ParameterType: ParameterType.Data,
          DisplayName: 'Last Name',
          PromptForValues: true,
          PredicateValues: [],
        })
      );
      expect(modalRef.hide).toHaveBeenCalled();
    });

    it('builds a Now-mode criterion with the typed value', () => {
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      component.onMode('now');
      component.onText('value1', new CustomEvent('x', { detail: 'Smith' }));
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.save();
      expect(saved[0].parameter.PromptForValues).toBeFalse();
      expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 0, Name: 'Smith' }]);
    });

    it('builds a formula criterion carrying FormulaOID and no fields', () => {
      component.onFormulaPicked({ OID: 9, DisplayName: 'Age', ResultDataType: 'Numeric' } as never);
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.save();
      expect(saved[0].parameter.FormulaOID).toBe(9);
      expect(saved[0].parameter.DataSourceFields).toEqual([]);
    });

    it('is a no-op when readOnly', () => {
      component = create({ readOnly: true });
      component.onFieldPicked({ source: patient, sourcePath: [patient], field: lastName });
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      component.save();
      expect(saved.length).toBe(0);
    });
  });

  it('ngOnInit re-hydrates an existing field criterion for edit', () => {
    const existing: ReporTrackReportParameter = {
      OID: 7,
      ParameterType: ParameterType.Data,
      DisplayName: 'Last Name',
      DataSourceFields: [fieldKey(lastName)],
      Operator: 'EqualTo',
      PromptForValues: false,
      PredicateValues: [{ OID: 0, Name: 'Smith' }],
      PredicateValuesIsCode: false,
      DisplayInSelCritSpFld: true,
    };
    component = create({ parameter: existing });
    expect(component.fieldKeys()).toEqual([fieldKey(lastName)]);
    expect(component.value1()).toBe('Smith');
    expect(component.mode()).toBe('now');
  });

  it('close hides the modal without emitting', () => {
    const saved: CriterionModalResult[] = [];
    component.saved.subscribe((s) => saved.push(s));
    component.close();
    expect(modalRef.hide).toHaveBeenCalled();
    expect(saved.length).toBe(0);
  });

  describe('branch / function coverage', () => {
    const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });

    const dictField = {
      SQLSchema: 'CSQL',
      SQLTable: 'Patient',
      SQLField: 'Service',
      DisplayName: 'Service',
      SQLDataType: 'String',
      LookupType: 'Standard',
      LookupDictionary: 'Services',
    };
    const codeField = { ...dictField, SQLField: 'CODE', DisplayName: 'Service Code' };
    const dateField = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'DOB', DisplayName: 'DOB', SQLDataType: 'Date' };
    const encounterField = { ...lastName, SQLField: 'Enc', DisplayName: 'Encounter', LookupType: 'Encounter' };
    const notInEnumField = { ...dictField, SQLField: 'Odd', LookupDictionary: 'NotDefinedInEnum' };
    const collectionField = { ...lastName, SQLField: 'Notes', DisplayName: 'Notes_COL' };

    const pick = (field: object): void =>
      component.onFieldPicked({ source: patient, sourcePath: [patient], field } as never);

    const op = (name: string): void => component.onOperator(detail(name));

    const collect = (): CriterionModalResult[] => {
      const saved: CriterionModalResult[] = [];
      component.saved.subscribe((s) => saved.push(s));
      return saved;
    };

    /** The next dialog is the dictionary lookup; `picked` is its selectedData on close. */
    const lookupReturns = (picked: object[]): Subject<void> => {
      const hide = new Subject<void>();
      modalService.show.and.returnValue({ content: { selectedData: picked }, onHide: hide } as never);
      return hide;
    };

    const today = (): string => {
      const d = new Date();
      return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
    };

    describe('title and choosers', () => {
      it('titles a new unfixed criterion, a fixed kind, and an edit', () => {
        expect(component.title()).toBe('Add data / formula criterion');
        component = create({ kind: 'formula' });
        expect(component.title()).toBe('Add formula');
        component = create({ parameter: { OID: 3, DataSourceFields: [fieldKey(lastName)] } });
        expect(component.title()).toBe('Edit field');
      });

      it('lists only saved formulas and filters them by the search term', () => {
        component = create({
          formulas: [
            { OID: 1, DisplayName: 'Age' },
            { OID: 0, DisplayName: 'Unsaved' },
            { OID: 2, DisplayName: 'Length of stay' },
          ],
        });
        expect(component.filteredFormulas().map((f) => f.OID)).toEqual([1, 2]);
        component.onFormulaSearch(detail('AGE'));
        expect(component.filteredFormulas().map((f) => f.OID)).toEqual([1]);
        component.onFormulaSearch({ target: { value: 'stay' } } as unknown as Event);
        expect(component.filteredFormulas().map((f) => f.OID)).toEqual([2]);
        component.onFormulaSearch({ target: null } as unknown as Event);
        expect(component.filteredFormulas().length).toBe(2);
      });

      it('selectedFieldKey follows the pick, or the pending pointer field', () => {
        expect(component.selectedFieldKey()).toBe('');
        pick(lastName);
        expect(component.selectedFieldKey()).toBe(fieldKey(lastName));
        pick(provider);
        expect(component.selectedFieldKey()).toBe(fieldKey(provider));
      });

      it('onFormulaPicked is ignored for no formula or while read-only', () => {
        component.onFormulaPicked(null);
        expect(component.isFormula()).toBeFalse();
        component = create({ readOnly: true });
        component.onFormulaPicked({ OID: 5, DisplayName: 'Age' });
        expect(component.isFormula()).toBeFalse();
      });

      it('a formula with no name or type still becomes a named formula criterion', () => {
        component.onFormulaPicked({ OID: 5 });
        expect(component.displayName()).toBe(' (Formula)');
        expect(component.formulaResultType()).toBe('');
      });
    });

    describe('inline attribute', () => {
      it('sorts the attribute options and reports the chosen key', () => {
        reporting.getTraversalSource.and.returnValue(
          of({ SQLTableName: 'Providers', Fields: [{ ...providerName, SQLField: 'Z', DisplayName: 'Zip', DefaultField: false }, providerName] })
        );
        pick(provider);
        const level = component.attributeLevels()[0];
        expect(component.attributeOptions(level).map((o) => o.text)).toEqual(['Name', 'Zip']);
        expect(component.attributeKey(level)).toBe(fieldKey(providerName));
        expect(component.attributeKey({ source: level.source, chosen: null })).toBe('');
      });

      it('reports a pointer table with no fields', () => {
        reporting.getTraversalSource.and.returnValue(of({ SQLTableName: 'Providers', Fields: [] }));
        pick(provider);
        expect(component.attributeError()).toContain('CSQL.Providers');
        expect(component.attributeLoading()).toBeFalse();
      });

      it('reports a failed pointer-table load', () => {
        reporting.getTraversalSource.and.returnValue(throwError(() => new Error('boom')));
        pick(provider);
        expect(component.attributeError()).toContain('Unable to locate the data source');
        expect(component.attributeLoading()).toBeFalse();
      });

      it('waits for a choice when the pointer table has no default field', () => {
        reporting.getTraversalSource.and.returnValue(of({ SQLTableName: 'Providers', Fields: [{ ...providerName, DefaultField: false }] }));
        pick(provider);
        expect(component.attributeLevels()[0].chosen).toBeNull();
        expect(component.hasSelection()).toBeFalse();
      });

      it('ignores an unknown attribute key, and a plain attribute opens no dialog', () => {
        pick(provider);
        component.onAttribute(detail('nope'));
        expect(component.fieldKeys()).toEqual([fieldKey(provider), fieldKey(providerName)]);
        component.onAttribute(detail(fieldKey(providerName)));
        expect(modalService.show).not.toHaveBeenCalled();
      });

      it('picking a plain field after a pointer clears the pending pointer', () => {
        pick(provider);
        pick(lastName);
        expect(component.pendingField()).toBeNull();
        expect(component.attributeLevels()).toEqual([]);
      });

      it('switching Field / Formula clears a pending pointer', () => {
        pick(provider);
        component.onKind('formula');
        expect(component.pendingField()).toBeNull();
        expect(component.attributeLevels()).toEqual([]);
      });
    });

    describe('value modes and operators', () => {
      it('reads the value timing, text and displayable inputs', () => {
        component.onMode('now');
        expect(component.mode()).toBe('now');
        component.onText('value1', detail(42));
        expect(component.value1()).toBe('');
        component.onDisplayable(detail(false));
        expect(component.displayable()).toBeFalse();
      });

      it('an *Entered operator forces Now mode and saves no values', () => {
        pick(lastName);
        op('IsEntered');
        expect(component.effectiveMode()).toBe('now');
        const saved = collect();
        component.save();
        expect(saved[0].parameter.PromptForValues).toBeFalse();
        expect(saved[0].parameter.PredicateValues).toEqual([]);
      });

      it('defaults a blank operator event to EqualTo', () => {
        op(undefined);
        expect(component.operator()).toBe('EqualTo');
      });

      describe('range (Between)', () => {
        beforeEach(() => {
          pick(lastName);
          component.onMode('now');
          op('Between');
        });

        it('requires both values', () => {
          component.onText('value1', detail('A'));
          expect(component.validationError()).toBe(VALUE_REQUIRED_MESSAGE);
          component.submitted.set(true);
          expect(component.valueError('value2')).toBe('Required');
        });

        it('posts low then high, never as codes', () => {
          component.onText('value1', detail(' A '));
          component.onText('value2', detail('M'));
          const saved = collect();
          component.save();
          expect(saved[0].parameter.PredicateValues).toEqual([
            { OID: 0, Name: 'A' },
            { OID: 0, Name: 'M' },
          ]);
          expect(saved[0].parameter.PredicateValuesIsCode).toBeFalse();
        });
      });

      describe('list (InList)', () => {
        beforeEach(() => {
          pick(lastName);
          component.onMode('now');
          op('InList');
        });

        it('adds, edits and removes list rows, never below one row', () => {
          component.addListValue();
          component.onListText(0, detail('A'));
          component.onListText(1, detail('B'));
          component.onListText(1, detail(7));
          expect(component.listValues()).toEqual(['A', 'B']);
          component.removeListValue(0);
          expect(component.listValues()).toEqual(['B']);
          component.removeListValue(0);
          expect(component.listValues()).toEqual(['']);
        });

        it('requires at least one value and rejects invalid characters per row', () => {
          expect(component.validationError()).toBe(VALUE_REQUIRED_MESSAGE);
          component.submitted.set(true);
          expect(component.valueError('list', 0)).toBe('Required');
          component.addListValue();
          component.onListText(1, detail('a^b'));
          expect(component.valueError('list', 0)).toBe('');
          expect(component.valueError('list', 1)).toBe('Cannot contain ^');
          expect(component.validationError()).toBe('Cannot contain ^');
        });

        it('posts the non-blank rows', () => {
          component.onListText(0, detail('A'));
          component.addListValue();
          component.addListValue();
          component.onListText(2, detail('C'));
          const saved = collect();
          component.save();
          expect(saved[0].parameter.PredicateValues).toEqual([
            { OID: 0, Name: 'A' },
            { OID: 0, Name: 'C' },
          ]);
        });

        it('a value error shows on the field, not the dialog line', () => {
          component.addListValue();
          component.onListText(0, detail('x~y'));
          component.save();
          expect(component.errorMessage()).toBe('');
          expect(component.valueError('list', 0)).toBe('Cannot contain ~');
        });
      });

      it('value errors stay hidden before a save attempt and in report mode', () => {
        pick(lastName);
        expect(component.valueError('value1')).toBe('');
        component.submitted.set(true);
        expect(component.valueError('value1')).toBe('');
        component.onMode('now');
        expect(component.valueError('value1')).toBe('Required');
        component.onText('value1', detail('~'));
        expect(component.valueError('value1')).toBe('Cannot contain ~');
        component.onText('value1', detail('~^\\'));
        expect(component.valueError('value1')).toBe('Cannot contain ^, ~, or \\');
        component.onText('value1', detail('a^b\\'));
        expect(component.valueError('value1')).toBe('Cannot contain ^ or \\');
      });

      it('resolves a date shortcut on a date field and keeps other text as typed', () => {
        pick(dateField);
        component.onMode('now');
        component.onText('value1', detail('t'));
        let saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 0, Name: today() }]);

        component = create();
        pick(dateField);
        component.onMode('now');
        component.onText('value1', detail(' 1/2/2024 '));
        saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 0, Name: '1/2/2024' }]);
      });

      it('a formula criterion with a date result type resolves date shortcuts too', () => {
        component.onFormulaPicked({ OID: 5, DisplayName: 'Admit', ResultDataType: 'Moment' });
        expect(component.isDateField()).toBeTrue();
      });
    });

    describe('date control (legacy DateField, SelectionCriteria.vb:635-659)', () => {
      const dateValues = (): string[] =>
        fixture.debugElement.queryAll(By.css('cm-date')).map((d) => d.attributes['data-testid']);

      beforeEach(() => {
        pick(dateField);
        component.onMode('now');
      });

      it('uses the date box for a non-lookup date field, except Like', () => {
        expect(component.usesDateControl()).toBeTrue();
        op('IsLike');
        expect(component.usesDateControl()).toBeFalse();
        op('IsNotLike');
        expect(component.usesDateControl()).toBeFalse();
        op('Between');
        expect(component.usesDateControl()).toBeTrue();
      });

      it('keeps text for a non-date field, a date dictionary lookup, and uses the date box for a date formula', () => {
        pick(lastName);
        expect(component.usesDateControl()).toBeFalse();
        pick({ ...dictField, SQLDataType: 'Date' });
        expect(component.usesDateControl()).toBeFalse();
        component.onFormulaPicked({ OID: 5, DisplayName: 'Admit', ResultDataType: 'Date' });
        expect(component.usesDateControl()).toBeTrue();
      });

      it('renders cm-date for single, range and list values', () => {
        fixture.detectChanges();
        expect(dateValues()).toEqual(['rde-criterion-value-1']);
        op('Between');
        fixture.detectChanges();
        expect(dateValues()).toEqual(['rde-criterion-value-1', 'rde-criterion-value-2']);
        op('InList');
        component.addListValue();
        fixture.detectChanges();
        expect(dateValues()).toEqual(['rde-criterion-list-value-0', 'rde-criterion-list-value-1']);
        op('IsLike');
        fixture.detectChanges();
        expect(dateValues()).toEqual([]);
      });

      it('no longer shows the date shortcut hint', () => {
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).not.toContain('Dates accept');
      });

      it('onDate and onListDate store the picked date, blank for null', () => {
        component.onDate('value1', '10/01/2026');
        component.onDate('value2', null);
        expect(component.value1()).toBe('10/01/2026');
        expect(component.value2()).toBe('');
        op('InList');
        component.addListValue();
        component.onListDate(1, '10/02/2026');
        component.onListDate(0, null);
        expect(component.listValues()).toEqual(['', '10/02/2026']);
      });

      it('rejects an impossible date that new Date would roll over (02/30/2021)', () => {
        component.submitted.set(true);
        component.onDate('value1', '02/30/2021');
        expect(component.valueError('value1')).toBe('Invalid date');
        expect(component.validationError()).toBe('Invalid date');
        component.onDate('value1', '02/28/2021');
        expect(component.valueError('value1')).toBe('');
      });

      // AB#1804925: a year >= 2700 used to get its own "Must be before 2700" message; that branch
      // was collapsed into the generic "Invalid date" to match every other date field app-wide.
      it('rejects a date before 1/1/1800 and from 2700 on, under the field', () => {
        component.submitted.set(true);
        component.onDate('value1', '10/14/1700');
        expect(component.valueError('value1')).toBe('Invalid date');
        expect(component.validationError()).toBe('Invalid date');
        component.onDate('value1', '01/01/2700');
        expect(component.valueError('value1')).toBe('Invalid date');
        component.onDate('value1', '12/31/2699');
        expect(component.valueError('value1')).toBe('');
        expect(component.validationError()).toBe('');
      });

      it('a bad date blocks save with the error on the field, not the dialog line', () => {
        component.onDate('value1', '10/14/1700');
        const saved = collect();
        component.save();
        expect(saved.length).toBe(0);
        expect(component.errorMessage()).toBe('');
        expect(component.valueError('value1')).toBe('Invalid date');
      });

      it('a Between with Start after End flags both values and blocks save', () => {
        op('Between');
        component.onDate('value1', '10/08/2026');
        component.onDate('value2', '10/01/2026');
        const saved = collect();
        component.save();
        expect(saved.length).toBe(0);
        expect(component.valueError('value1')).toBe('Start cannot be after End');
        expect(component.valueError('value2')).toBe('End cannot be before Start');
        expect(component.validationError()).toBe('Start cannot be after End');
      });

      it('a Between in order, or with an out-of-bounds end, reports no ordering error', () => {
        op('Between');
        component.submitted.set(true);
        component.onDate('value1', '10/01/2026');
        component.onDate('value2', '10/08/2026');
        expect(component.valueError('value1')).toBe('');
        expect(component.valueError('value2')).toBe('');
        component.onDate('value2', '01/01/2700');
        expect(component.valueError('value1')).toBe('');
        expect(component.valueError('value2')).toBe('Invalid date');
        expect(component.validationError()).toBe('Invalid date');
      });

      it('a Between posts the two dates low then high', () => {
        op('Between');
        component.onDate('value1', '10/01/2026');
        component.onDate('value2', '10/08/2026');
        const saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([
          { OID: 0, Name: '10/01/2026' },
          { OID: 0, Name: '10/08/2026' },
        ]);
      });

      it('checks each list row against the date bounds only', () => {
        op('InList');
        component.submitted.set(true);
        component.onListDate(0, '10/08/2026');
        component.addListValue();
        component.onListDate(1, '10/01/1700');
        expect(component.valueError('list', 0)).toBe('');
        expect(component.valueError('list', 1)).toBe('Invalid date');
        expect(component.validationError()).toBe('Invalid date');
      });

      it('applies no date bounds to a non-date field', () => {
        pick(lastName);
        component.submitted.set(true);
        component.onText('value1', detail('10/14/1700'));
        expect(component.valueError('value1')).toBe('');
        expect(component.validationError()).toBe('');
      });

      describe('errors on tab-out, before Save', () => {
        it('shows a date format error once the value is tabbed out of', () => {
          component.onDate('value1', '10/14/1700');
          expect(component.valueError('value1')).toBe('');
          component.markBlurred('value1');
          expect(component.valueError('value1')).toBe('Invalid date');
        });

        it('shows the generic "Invalid date" (not "Must be before 2700") on tab-out', () => {
          component.onDate('value1', '01/01/2800');
          component.markBlurred('value1');
          expect(component.valueError('value1')).toBe('Invalid date');
        });

        it('keeps Required submit-only: an empty tabbed-out value shows nothing until Save', () => {
          component.markBlurred('value1');
          expect(component.valueError('value1')).toBe('');
          component.submitted.set(true);
          expect(component.valueError('value1')).toBe('Required');
        });

        it('only flags the value that was tabbed out of', () => {
          op('Between');
          component.onDate('value1', '10/14/1700');
          component.onDate('value2', '10/14/1700');
          component.markBlurred('value1');
          expect(component.valueError('value1')).toBe('Invalid date');
          expect(component.valueError('value2')).toBe('');
        });

        it('invalid characters show live while typing; onValueBlur still marks the value blurred', () => {
          pick(lastName);
          component.onMode('now');
          component.onText('value1', detail('abc'));
          expect(component.valueError('value1')).toBe('');
          component.onText('value1', detail('~'));
          expect(component.valueError('value1')).toBe('Cannot contain ~');
          component.onText('value1', detail('~^\\'));
          expect(component.valueError('value1')).toBe('Cannot contain ^, ~, or \\');
          component.onValueBlur('value1');
          expect(component.blurred().has('value1')).toBeTrue();
          expect(component.valueError('value1')).toBe('Cannot contain ^, ~, or \\');
        });

        it('onListBlur marks only that list row blurred, so only it shows its date error', () => {
          op('InList');
          component.addListValue();
          component.addListValue();
          component.onListDate(1, '10/01/1700');
          component.onListDate(2, '10/01/1700');
          component.onListBlur(1);
          expect(component.blurred().has('list-1')).toBeTrue();
          expect(component.valueError('list', 0)).toBe('');
          expect(component.valueError('list', 1)).toBe('Invalid date');
          expect(component.valueError('list', 2)).toBe('');
          component.markBlurred('list', 2);
          expect(component.valueError('list', 2)).toBe('Invalid date');
        });

        it('an all-empty list shows Required on the first row only after Save', () => {
          op('InList');
          component.onListBlur(0);
          expect(component.valueError('list', 0)).toBe('');
          component.submitted.set(true);
          expect(component.valueError('list', 0)).toBe('Required');
        });

        it('a new field pick, formula pick or kind switch clears the tab-out state', () => {
          component.markBlurred('value1');
          pick(dateField);
          expect(component.blurred().size).toBe(0);
          component.markBlurred('value1');
          component.onFormulaPicked({ OID: 5, DisplayName: 'Admit', ResultDataType: 'Date' });
          expect(component.blurred().size).toBe(0);
          component.markBlurred('value1');
          component.onKind(component.fieldSource() === 'field' ? 'formula' : 'field');
          expect(component.blurred().size).toBe(0);
        });
      });
    });

    describe('lookups that only allow report-time values', () => {
      it('refuses Now values for an Encounter lookup, on the dialog line', () => {
        pick(encounterField);
        expect(component.nowUnsupported()).toBeTrue();
        component.onMode('now');
        component.onText('value1', detail('X'));
        component.save();
        expect(component.errorMessage()).toBe('Values for this field can only be chosen at report time in this release.');
      });

      it('still allows a value-less operator', () => {
        pick(encounterField);
        op('IsNotEntered');
        expect(component.validationError()).toBe('');
      });

      it('treats a Standard lookup with no enum dictionary as report-time only', () => {
        pick(notInEnumField);
        expect(component.nowUnsupported()).toBeTrue();
        expect(component.isDictionaryLookup()).toBeFalse();
      });
    });

    describe('dictionary lookups', () => {
      it('picks terms (not text) for EqualTo, and text for GreaterThan or a range', () => {
        pick(dictField);
        expect(component.picksTerms()).toBeTrue();
        op('GreaterThan');
        expect(component.picksTerms()).toBeFalse();
        op('Between');
        expect(component.picksTerms()).toBeFalse();
      });

      it('a single pick replaces the term; a picked term without an OID is ignored', () => {
        pick(dictField);
        let hide = lookupReturns([{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]);
        component.openLookup();
        const options = modalService.show.calls.mostRecent().args[1] as unknown as {
          initialState: { selectionMode: string; ignoreList: number[]; dictionary: string };
        };
        expect(options.initialState.selectionMode).toBe('single');
        expect(options.initialState.ignoreList).toEqual([]);
        expect(options.initialState.dictionary).toBe('Services');
        hide.next();
        expect(component.terms()).toEqual([{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]);

        hide = lookupReturns([{ OID: 0, Name: 'none' }]);
        component.openLookup();
        hide.next();
        expect(component.terms().length).toBe(1);
      });

      it('a list pick adds only new terms and tells the lookup what is already chosen', () => {
        pick(dictField);
        op('InList');
        let hide = lookupReturns([{ OID: 1, Name: 'A' }, { OID: 2, Name: 'B' }]);
        component.openLookup();
        hide.next();
        hide = lookupReturns([{ OID: 2, Name: 'B' }, { OID: 3, Name: 'C' }]);
        component.openLookup();
        const options = modalService.show.calls.mostRecent().args[1] as unknown as {
          initialState: { selectionMode: string; ignoreList: number[] };
        };
        expect(options.initialState.selectionMode).toBe('multiple');
        expect(options.initialState.ignoreList).toEqual([1, 2]);
        hide.next();
        expect(component.terms().map((t) => t.OID)).toEqual([1, 2, 3]);
        component.removeTerm(0);
        expect(component.terms().map((t) => t.OID)).toEqual([2, 3]);
      });

      it('requires a term after a save attempt', () => {
        pick(dictField);
        component.onMode('now');
        expect(component.termsError()).toBe('');
        component.save();
        expect(component.termsError()).toBe('Required');
        expect(component.valueError('value1')).toBe('');
      });

      it('posts a single term by OID and name', () => {
        pick(dictField);
        component.onMode('now');
        component.terms.set([{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]);
        const saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 1, Name: 'Cardiology' }]);
        expect(saved[0].parameter.PredicateValuesIsCode).toBeFalse();
        expect(component.termText({ OID: 1, Name: 'Cardiology', Code: 'CAR' })).toBe('Cardiology');
      });

      it('a .CODE field posts codes: a single code with OID 0, a list keeping each OID', () => {
        pick(codeField);
        expect(component.returnsCode()).toBeTrue();
        expect(component.termText({ OID: 1, Name: 'Cardiology', Code: 'CAR' })).toBe('CAR');
        expect(component.termText({ OID: 1, Name: 'Cardiology', Code: '' })).toBe('Cardiology');
        component.onMode('now');
        component.terms.set([{ OID: 1, Name: 'Cardiology', Code: 'CAR' }]);
        let saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 0, Name: '', Code: 'CAR' }]);
        expect(saved[0].parameter.PredicateValuesIsCode).toBeTrue();

        component = create();
        pick(codeField);
        component.onMode('now');
        op('InList');
        component.terms.set([{ OID: 1, Name: 'A', Code: 'AA' }, { OID: 2, Name: 'B', Code: 'BB' }]);
        saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([
          { OID: 1, Name: '', Code: 'AA' },
          { OID: 2, Name: '', Code: 'BB' },
        ]);
      });

      it('a non-code list posts each term by OID and name', () => {
        pick(dictField);
        component.onMode('now');
        op('InList');
        component.terms.set([{ OID: 1, Name: 'A', Code: 'AA' }]);
        const saved = collect();
        component.save();
        expect(saved[0].parameter.PredicateValues).toEqual([{ OID: 1, Name: 'A' }]);
      });

      it('changing the operator clears the chosen terms', () => {
        pick(dictField);
        component.terms.set([{ OID: 1, Name: 'A' }]);
        op('NotEqualTo');
        expect(component.terms()).toEqual([]);
      });
    });

    describe('editing an existing criterion', () => {
      it('a formula criterion takes its result type from the offered formulas', () => {
        component = create({
          formulas: [{ OID: 5, DisplayName: 'Admit', ResultDataType: 'Date' }],
          parameter: { OID: 3, FormulaOID: 5, DataSourceFields: [], DisplayName: 'Admit (Formula)' },
        });
        expect(component.fieldSource()).toBe('formula');
        expect(component.formulaResultType()).toBe('Date');
        expect(reporting.getFormula).not.toHaveBeenCalled();
      });

      it('a formula not offered for these sources is read for its type', () => {
        reporting.getFormula.and.returnValue(of({ OID: 5, ResultDataType: 'Numeric' } as never));
        component = create({ parameter: { OID: 3, FormulaOID: 5, DataSourceFields: [] } });
        expect(reporting.getFormula).toHaveBeenCalledWith(5);
        expect(component.formulaResultType()).toBe('Numeric');
      });

      it('a failed formula read leaves the type blank', () => {
        reporting.getFormula.and.returnValue(throwError(() => new Error('boom')));
        component = create({ parameter: { OID: 3, FormulaOID: 5, DataSourceFields: [] } });
        expect(component.formulaResultType()).toBe('');
      });

      it('a formula read with no result leaves the type blank', () => {
        reporting.getFormula.and.returnValue(of(null));
        component = create({ parameter: { OID: 3, FormulaOID: 5 } });
        expect(component.formulaResultType()).toBe('');
      });

      /**
       * Same shape as the field-side race above, on the formula's own async path: a formula not offered in
       * `this.formulas` is read via `getFormula`, not synchronously, so saving before it answers must not
       * stamp a wrong type over the already-correct persisted one — the formula was never swapped.
       */
      it('keeps the original DataType when saved before the async formula-type read resolves', () => {
        const pending = new Subject<unknown>();
        reporting.getFormula.and.returnValue(pending as never);
        component = create({
          parameter: { OID: 3, FormulaOID: 5, DataSourceFields: [], PromptForValues: true, DataType: 'Date' },
        });
        expect(component.formulaResultType()).toBe(''); // Still loading.
        const saved = collect();
        component.save();
        expect(saved[0].parameter.DataType).toBe('Date');
        // Answering late must not retroactively change anything already saved.
        pending.next({ OID: 5, ResultDataType: 'Numeric' });
      });

      it('re-picking a different formula resolves its own type instead of keeping the old one', () => {
        component = create({
          formulas: [{ OID: 5, DisplayName: 'Admit', ResultDataType: 'Date' }],
          parameter: { OID: 3, FormulaOID: 5, DataSourceFields: [], PromptForValues: true, DataType: 'Date' },
        });
        component.onFormulaPicked({ OID: 9, DisplayName: 'TotalCost', ResultDataType: 'Numeric' } as never);
        const saved = collect();
        component.save();
        expect(saved[0].parameter.DataType).toBe('Numeric');
        expect(saved[0].parameter.FormulaOID).toBe(9);
      });

      it('shows code values as codes, prompted criteria as report-time, and hidden output', () => {
        component = create({
          parameter: {
            OID: 3,
            DataSourceFields: [fieldKey(codeField)],
            PromptForValues: true,
            PredicateValuesIsCode: true,
            PredicateValues: [{ OID: 0, Name: 'Alpha', Code: 'A' }, { OID: 0, Name: 'Beta', Code: 'B' }],
            DisplayInSelCritSpFld: false,
          },
        });
        expect(component.mode()).toBe('report');
        expect(component.value1()).toBe('A');
        expect(component.value2()).toBe('B');
        expect(component.listValues()).toEqual(['A', 'B']);
        expect(component.displayable()).toBeFalse();
      });

      it('an edit with no stored operator or values gets EqualTo and one empty row', () => {
        component = create({ parameter: { OID: 3 } });
        expect(component.operator()).toBe('EqualTo');
        expect(component.listValues()).toEqual(['']);
        expect(component.value1()).toBe('');
        expect(reporting.getDataSourceField).not.toHaveBeenCalled();
      });

      it('a failed last-field read leaves no field type', () => {
        reporting.getDataSourceField.and.returnValue(throwError(() => new Error('boom')));
        component = create({ parameter: { OID: 3, DataSourceFields: [fieldKey(lastName)] } });
        expect(component.lastField()).toBeNull();
      });

      /**
       * `ngOnInit` resolves an EXISTING criterion's field type over HTTP (`getDataSourceField`), not
       * synchronously. Saving before that call answers must not corrupt the stored type: `lastField()` is
       * still null at that point, so `dataTypeName()` falls through to `fieldSqlDataType('')` →
       * `StringValue` → the truthy string `'String'` — which used to win over the correct persisted
       * `DataType` every time (SUP: "Selection criteria response type like date etc. is not showing
       * sometimes"). The field was never re-picked, so the original type is still authoritative.
       */
      it('keeps the original DataType when saved before the async field-type read resolves', () => {
        const pending = new Subject<typeof dateField>();
        reporting.getDataSourceField.and.returnValue(pending);
        component = create({
          parameter: {
            OID: 3,
            DataSourceFields: [fieldKey(dateField)],
            Operator: 'GreaterThan',
            PromptForValues: true,
            DataType: 'Date',
          },
        });
        expect(component.lastField()).toBeNull(); // Still loading.
        const saved = collect();
        component.save();
        expect(saved[0].parameter.DataType).toBe('Date');
        // Answering late must not retroactively change anything already saved.
        pending.next(dateField);
      });

      it('still resolves the correct DataType when the async read answers before Save', () => {
        reporting.getDataSourceField.and.returnValue(of(dateField));
        component = create({
          parameter: {
            OID: 3,
            DataSourceFields: [fieldKey(dateField)],
            Operator: 'GreaterThan',
            PromptForValues: true,
            DataType: 'Date',
          },
        });
        expect(component.lastField()).toEqual(dateField);
        const saved = collect();
        component.save();
        expect(saved[0].parameter.DataType).toBe('Date');
      });

      it('saving the same field keeps its right-click operation and formula', () => {
        const original: ReporTrackReportParameter = {
          OID: 3,
          DataSourceFields: [fieldKey(lastName)],
          Operator: 'EqualTo',
          PromptForValues: true,
          RightClickCode: 'MIDS_NTH',
          RightClickSourceSchemaTable: 'CSQL.Patient',
          FormulaOID: 8,
        };
        component = create({ parameter: original });
        const saved = collect();
        component.save();
        expect(saved[0].parameter).toEqual(
          jasmine.objectContaining({ OID: 3, RightClickCode: 'MIDS_NTH', RightClickSourceSchemaTable: 'CSQL.Patient', FormulaOID: 8 })
        );
      });

      it('a same-field edit without right-click data saves empty strings and formula 0', () => {
        component = create({ parameter: { OID: 3, DataSourceFields: [fieldKey(lastName)], PromptForValues: true } });
        const saved = collect();
        component.save();
        expect(saved[0].parameter).toEqual(jasmine.objectContaining({ RightClickCode: '', RightClickSourceSchemaTable: '', FormulaOID: 0 }));
      });

      it('re-picking a different field drops the old right-click operation', () => {
        component = create({
          parameter: { OID: 3, DataSourceFields: [fieldKey(lastName)], RightClickCode: 'MIDS_NTH', PromptForValues: true },
        });
        pick(dateField);
        const saved = collect();
        component.save();
        expect(saved[0].parameter.RightClickCode).toBe('');
        expect(saved[0].parameter.FormulaOID).toBe(0);
      });
    });

    it('flags a collection field and records whether any hop has a method', () => {
      pick({ ...collectionField, HasMethod: true });
      const saved = collect();
      component.save();
      expect(saved[0].parameter.HasCollection).toBeTrue();
      expect(saved[0].parameter.HasMethod).toBeTrue();
      expect(saved[0].sourcePath).toEqual([patient]);
    });

    it('ngOnDestroy completes the saved emitter', () => {
      let completed = false;
      component.saved.subscribe({ complete: () => (completed = true) });
      component.ngOnDestroy();
      expect(completed).toBeTrue();
    });
  });
});
