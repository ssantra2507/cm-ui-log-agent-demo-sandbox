import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ruleMatrix } from '../models/worklist-rule-definition.matrix';
import { WorklistRuleGeneralTabComponent } from './worklist-rule-general-tab.component';

/** General tab (engg-task T3c): computed inline errors (CF-001), monitor / module / copy events. */
describe('WorklistRuleGeneralTabComponent', () => {
  let fixture: ComponentFixture<WorklistRuleGeneralTabComponent>;
  let component: WorklistRuleGeneralTabComponent;
  let form: FormGroup;

  const errors = (): Record<string, string> =>
    (component as unknown as { errors: () => Record<string, string> }).errors();
  const call = (name: string, ...args: unknown[]): unknown =>
    (component as unknown as Record<string, (...a: unknown[]) => unknown>)[name](...args);

  beforeEach(async () => {
    form = new FormGroup({
      Monitor: new FormControl('', [Validators.required]),
      Module: new FormControl(null),
      Focus: new FormControl(null),
      ElapsedField: new FormControl(null),
      ElapsedTime: new FormControl('', [Validators.maxLength(5)]),
      Conditions: new FormControl([]),
      Active: new FormControl(true),
    });
    await TestBed.configureTestingModule({ imports: [WorklistRuleGeneralTabComponent] })
      .overrideComponent(WorklistRuleGeneralTabComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' } })
      .compileComponents();
    fixture = TestBed.createComponent(WorklistRuleGeneralTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('matrix', ruleMatrix('Worklist', '', false));
    fixture.componentRef.setInput('functionCode', 'STDW');
    fixture.detectChanges();
  });

  it('holds a lone required error until a Save attempt (PO-6 Monitor level)', () => {
    form.get('Monitor')?.markAsTouched();
    expect(errors().Monitor).toBe('');
    fixture.componentRef.setInput('submittedInvalid', true);
    expect(errors().Monitor).toBe('Required');
  });

  it('shows a format error as soon as the field is touched, and follows the form without a revision input', () => {
    const elapsed = form.get('ElapsedTime');
    elapsed?.setValue('123456');
    elapsed?.markAsTouched();
    expect(errors().ElapsedTime).not.toBe('');
    elapsed?.setValue('12');
    expect(errors().ElapsedTime).toBe('');
  });

  it('shows the conditions error only after a Save attempt', () => {
    form.get('Conditions')?.setErrors({ customPattern: 'Correct the highlighted condition errors.' });
    form.get('Conditions')?.markAsTouched();
    expect(errors().Conditions).toBe('');
    fixture.componentRef.setInput('submittedInvalid', true);
    form.get('Conditions')?.setErrors({ customPattern: 'Correct the highlighted condition errors.' });
    expect(errors().Conditions).toBe('Correct the highlighted condition errors.');
  });

  it('raises a monitor change only for a different, editable monitor', () => {
    const emitted: string[] = [];
    component.monitorSelected.subscribe((key) => emitted.push(key));
    call('onMonitor', 'Module');
    fixture.componentRef.setInput('monitor', 'Module');
    call('onMonitor', 'Module');
    fixture.componentRef.setInput('readOnly', true);
    call('onMonitor', 'Encounter');
    expect(emitted).toEqual(['Module']);
  });

  it('keeps the current monitor radio checked until the editor accepts the change (declined confirmation)', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [WorklistRuleGeneralTabComponent] }).overrideComponent(WorklistRuleGeneralTabComponent, {
      set: {
        imports: [],
        schemas: [NO_ERRORS_SCHEMA],
        template: `@for (key of ['Registrant', 'Module']; track key) {
          <input #monitorRadio type="radio" name="wrd-monitor" [value]="key" [checked]="monitor() === key" (change)="onMonitor(key)" />
        }`,
      },
    });
    const radioFixture = TestBed.createComponent(WorklistRuleGeneralTabComponent);
    radioFixture.componentRef.setInput('form', form);
    radioFixture.componentRef.setInput('matrix', ruleMatrix('Worklist', 'Registrant', false));
    radioFixture.componentRef.setInput('functionCode', 'STDW');
    radioFixture.componentRef.setInput('monitor', 'Registrant');
    radioFixture.detectChanges();
    const [registrant, module] = Array.from(radioFixture.nativeElement.querySelectorAll('input') as NodeListOf<HTMLInputElement>);

    module.click();
    radioFixture.detectChanges();
    expect(registrant.checked).toBeTrue();
    expect(module.checked).toBeFalse();

    radioFixture.componentRef.setInput('monitor', 'Module');
    radioFixture.detectChanges();
    expect(registrant.checked).toBeFalse();
    expect(module.checked).toBeTrue();
  });

  it('raises Copy from only for a real term', () => {
    const copied: unknown[] = [];
    component.copyFromSelected.subscribe((term) => copied.push(term));
    call('onCopyFrom', { OID: 0, Name: '' });
    call('onCopyFrom', { OID: 9, Name: 'Src' });
    expect(copied).toEqual([{ OID: 9, Name: 'Src' }]);
  });

  it('raises Rule summary and lets go of the button focus, so no focus border stays behind', () => {
    let requested = 0;
    component.summaryRequested.subscribe(() => requested++);
    const button = document.createElement('button');
    document.body.appendChild(button);
    button.focus();
    expect(document.activeElement).toBe(button);
    call('onRuleSummary');
    expect(requested).toBe(1);
    expect(document.activeElement).not.toBe(button);
    button.remove();
  });
});
