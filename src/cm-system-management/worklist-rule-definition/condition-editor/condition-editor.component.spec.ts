import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject } from 'rxjs';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { flattenConditions, nestConditions } from '../models/condition-tree';
import { ConditionEditorComponent } from './condition-editor.component';

/** Condition editor spec (T15b / T15c entry points): add, delete, AND/OR/Custom, values, Edit... guard. */
describe('ConditionEditorComponent', () => {
  let fixture: ComponentFixture<ConditionEditorComponent>;
  let component: ConditionEditorComponent;
  let api: jasmine.SpyObj<WorklistRuleDefinitionApiService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let answers: string[];
  let shown: string[];

  beforeEach(() => {
    answers = [];
    shown = [];
    api = jasmine.createSpyObj('WorklistRuleDefinitionApiService', ['newCondition', 'validateCondition']);
    api.newCondition.and.returnValue(of({ Variable: { OID: 44, Name: 'HCM:Review Date' }, ConditionType: 'FreeText' }));
    api.validateCondition.and.returnValue(of({ ValidResult: true }));
    modalService = jasmine.createSpyObj('BsModalService', ['show'], { onHidden: new Subject() });
    modalService.show.and.callFake(((_type: unknown, options: { initialState?: { message?: string } }) => {
      shown.push(`${options?.initialState?.message ?? ''}`);
      const value = answers.length ? answers.shift() : 'ok';
      const confirmed = value !== 'cancel';
      return { content: { formsaved: confirmed, value: confirmed ? value : '' }, onHidden: of(undefined), hide: () => undefined } as unknown as BsModalRef;
    }) as never);

    TestBed.configureTestingModule({
      imports: [ConditionEditorComponent],
      providers: [
        { provide: WorklistRuleDefinitionApiService, useValue: api },
        { provide: BsModalService, useValue: modalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(ConditionEditorComponent, { set: { template: '', imports: [], styles: [] } });
    fixture = TestBed.createComponent(ConditionEditorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('conditions', []);
    fixture.componentRef.setInput('logicMode', 'And');
    fixture.detectChanges();
  });

  it('picking a Module:Field on the add row calls condition/new and appends the condition', () => {
    let edits = 0;
    component.edited.subscribe(() => edits++);
    component.fieldControl.setValue({ OID: 44, Name: 'HCM:Review Date', Code: '' });
    expect(api.newCondition).toHaveBeenCalledWith(44);
    expect(component.conditions().length).toBe(1);
    expect(component.conditions()[0].cond.LogicalOperator).toBe('And');
    expect(component.selection()).toEqual({ level: -1, index: 0, add: false });
    expect(edits).toBe(1);
  });

  it('a new condition in OR mode joins with Or', () => {
    fixture.componentRef.setInput('logicMode', 'Or');
    component.fieldControl.setValue({ OID: 44, Name: 'X', Code: '' });
    expect(component.conditions()[0].cond.LogicalOperator).toBe('Or');
  });

  it('Delete Condition removes a top-level condition only', () => {
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' } }, { GroupName: 'G' }, { Variable: { OID: 2, Name: 'B' }, ContainedBy: 'G' }]));
    component.select({ level: 1, index: 0, add: false });
    expect(component.canDeleteCondition()).toBeFalse();
    component.select({ level: -1, index: 1, add: false });
    expect(component.canDeleteCondition()).toBeFalse();
    component.select({ level: -1, index: 0, add: false });
    component.deleteCondition();
    expect(flattenConditions(component.conditions()).map((c) => c.Variable?.Name ?? c.GroupName)).toEqual(['G', 'B']);
  });

  it('switching from custom logic to AND asks first; OK dissolves the groups', () => {
    component.conditions.set(
      nestConditions([{ Variable: { OID: 1, Name: 'A' } }, { GroupName: 'G' }, { Variable: { OID: 2, Name: 'B' }, ContainedBy: 'G' }])
    );
    fixture.componentRef.setInput('logicMode', 'Custom');
    answers = ['ok'];
    component.onLogicModeChanged({ detail: 'And' } as CustomEvent<string>);
    expect(shown[0]).toContain('This indicator contains custom condition logic.');
    expect(component.logicMode()).toBe('And');
    expect(flattenConditions(component.conditions()).map((c) => c.Variable?.Name ?? c.GroupName)).toEqual(['A', 'B']);
  });

  it('Cancel keeps the custom logic', () => {
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' }, NotCondition: true }, { Variable: { OID: 2, Name: 'B' } }]));
    fixture.componentRef.setInput('logicMode', 'Custom');
    answers = ['cancel'];
    component.onLogicModeChanged({ detail: 'Or' } as CustomEvent<string>);
    expect(component.logicMode()).toBe('Custom');
    expect(component.conditions()[0].cond.NotCondition).toBeTrue();
  });

  it('Given fewer than 2 conditions, Edit... says "Customized logic can only be defined on two or more conditions."', () => {
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' } }]));
    component.openCustomizeLogic();
    expect(shown[0]).toBe('Customized logic can only be defined on two or more conditions.');
  });

  it('Is Not Entered clears the values; Has Value with a text value is validated then committed with "="', () => {
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' }, ConditionType: 'FreeText', ConditionValues: [] }]));
    component.select({ level: -1, index: 0, add: false });
    component.addValueRow();
    component.valueRows.at(0).controls.text.setValue('abc');
    component.onTextBlur(0);
    expect(api.validateCondition).toHaveBeenCalledWith({ VarOID: 1, Input: 'abc' });
    expect(component.conditions()[0].cond.ConditionValues).toEqual([{ Value: { OID: 0, Name: '=abc' } }]);
    component.onValueChoiceChanged({ detail: 'missing' } as CustomEvent<string>);
    expect(component.conditions()[0].cond.CheckIfDataMissing).toBeTrue();
    expect(component.conditions()[0].cond.ConditionValues).toEqual([]);
  });

  it('a value the server rejects is reverted with its message', () => {
    api.validateCondition.and.returnValue(of({ ValidResult: false, ValidationMessage: 'Bad range' }));
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'R' }, ConditionType: 'Range', ConditionValues: [] }]));
    component.select({ level: -1, index: 0, add: false });
    component.addValueRow();
    component.valueRows.at(0).controls.text.setValue('x');
    component.onTextBlur(0);
    expect(component.valueRows.at(0).controls.text.value).toBe('');
    expect(shown).toContain('Bad range');
  });

  it('read-only hides the add row and disables the values', () => {
    component.conditions.set(nestConditions([{ Variable: { OID: 1, Name: 'A' }, ConditionType: 'FreeText', ConditionValues: [{ Value: { Name: '=a' } }] }]));
    fixture.componentRef.setInput('readOnly', true);
    fixture.detectChanges();
    expect(component.rows().some((r) => r.kind === 'add')).toBeFalse();
    expect(component.selection()).toEqual({ level: -1, index: 0, add: false });
    expect(component.valueRows.disabled).toBeTrue();
  });
});
