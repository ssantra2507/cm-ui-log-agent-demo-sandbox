import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { messageHtml } from 'src/cm-core/controls/smartrack-condition-builder/smartrack-condition-builder.messages';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { WRD_MESSAGES } from '../models/worklist-rule-definition.constants';
import { ruleMatrix } from '../models/worklist-rule-definition.matrix';
import { newRecipientRow, WorklistRuleAssigneeTabComponent } from './worklist-rule-assignee-tab.component';

/** Assignee tab (engg-task T3e): one primary assignee, e-mail presence checks, recipients (CF-021). */
describe('WorklistRuleAssigneeTabComponent', () => {
  let fixture: ComponentFixture<WorklistRuleAssigneeTabComponent>;
  let component: WorklistRuleAssigneeTabComponent;
  let form: FormGroup;
  let api: { employeeEmailCheck: jasmine.Spy; providerEmailCheck: jasmine.Spy };
  let messages: string[];
  let answers: string[];

  const c =(): Record<string, (...args: unknown[]) => unknown> =>
    component as unknown as Record<string, (...args: unknown[]) => unknown>;
  const recipients = (): FormArray => form.get('Recipients') as FormArray;

  beforeEach(async () => {
    messages = [];
    answers = [];
    api = {
      employeeEmailCheck: jasmine.createSpy('employeeEmailCheck').and.returnValue(of({ HasEmail: true })),
      providerEmailCheck: jasmine.createSpy('providerEmailCheck').and.returnValue(of({ HasEmail: true })),
    };
    form = new FormGroup({
      AssignKind: new FormControl('Employee'),
      AssignTo: new FormControl(null),
      SendEmail: new FormControl('No'),
      ProviderAssignTo: new FormControl(null),
      SendProviderEmail: new FormControl('No'),
      VirtualWorklist: new FormControl(null),
      Recipients: new FormArray([]),
    });
    await TestBed.configureTestingModule({
      imports: [WorklistRuleAssigneeTabComponent],
      providers: [
        { provide: WorklistRuleDefinitionApiService, useValue: api },
        {
          provide: BsModalService,
          useValue: {
            show: (_t: unknown, options: { initialState?: { message?: string } }) => {
              messages.push(`${options?.initialState?.message ?? ''}`);
              return { content: { value: answers.shift() ?? 'ok' }, onHidden: of(undefined) };
            },
          },
        },
      ],
    })
      .overrideComponent(WorklistRuleAssigneeTabComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA], template: '' } })
      .compileComponents();
    fixture = TestBed.createComponent(WorklistRuleAssigneeTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('form', form);
    fixture.componentRef.setInput('matrix', ruleMatrix('Worklist', 'Module', true));
    fixture.componentRef.setInput('functionCode', 'STDW');
    fixture.detectChanges();
  });

  it('a new recipient row defaults to Daily (L3497-3505)', () => {
    c().addRecipient();
    expect(recipients().length).toBe(1);
    expect(recipients().at(0).get('EmailOption')?.value).toBe('Daily');
  });

  it('CF-021: Add is refused while a row is invalid; Remove always works', () => {
    c().addRecipient();
    expect(c().canAddRecipient()).toBeFalse();
    c().addRecipient();
    expect(recipients().length).toBe(1);
    c().removeRecipient(0);
    expect(recipients().length).toBe(0);
  });

  it('AB#1789078: the invalid-row hint waits for an inline error on the new row', () => {
    c().addRecipient();
    expect(c().canAddRecipient()).toBeFalse();
    expect(c().showInvalidRowHint()).toBeFalse();
    recipients().at(0).get('Recipient')?.markAsTouched();
    expect(c().showInvalidRowHint()).toBeTrue();
  });

  it('AB#1789078: a blocked Add surfaces the row errors and the hint', () => {
    c().addRecipient();
    c().addRecipient();
    expect(c().showInvalidRowHint()).toBeTrue();
  });

  it('AB#1789078: the hint shows for an untouched invalid row once Save was tried', () => {
    c().addRecipient();
    fixture.componentRef.setInput('submittedInvalid', true);
    expect(c().showInvalidRowHint()).toBeTrue();
  });

  it('refuses a recipient without an e-mail address with the legacy message (L3487)', async () => {
    api.employeeEmailCheck.and.returnValue(of({ HasEmail: false }));
    recipients().push(newRecipientRow());
    const row = recipients().at(0);
    row.get('Recipient')?.setValue({ OID: 5, Name: 'Brown, M' });
    await c().onRecipientChanged(row, { OID: 5, Name: 'Brown, M' });
    expect(row.get('Recipient')?.value).toBeNull();
    expect(messages[0]).toContain('Brown, M does not have an e-mail address defined.');
  });

  describe('switching Assign to (bug 1789066)', () => {
    const selectEmployee = (): void => {
      form.get('AssignTo')?.setValue({ OID: 1, Name: 'E' });
      form.get('SendEmail')?.setValue('Daily');
      c().primeLoadedValues();
    };

    it('asks first, then clears the employee side and the recipients on Yes (D-19, L3562-3571)', async () => {
      selectEmployee();
      recipients().push(newRecipientRow({ OID: 2, Name: 'R' }));
      answers.push('yes');
      await c().onKindChange('Provider');
      expect(messages).toEqual([messageHtml(WRD_MESSAGES.assignToProviderConfirm)]);
      expect(form.get('AssignKind')?.value).toBe('Provider');
      expect(form.get('AssignTo')?.value).toBeNull();
      expect(form.get('SendEmail')?.value).toBe('No');
      expect(recipients().length).toBe(0);
      expect(c().recipientsEditable()).toBeFalse();
    });

    it('raises no Send email popup when the employee lookup echoes the clear', async () => {
      selectEmployee();
      form.get('AssignTo')?.valueChanges.subscribe((value) => {
        if (value === null) {
          void c().onAssignToChanged({ OID: 0, Name: '', Code: '' });
        }
      });
      answers.push('yes');
      await c().onKindChange('Provider');
      await fixture.whenStable();
      expect(messages).toEqual([messageHtml(WRD_MESSAGES.assignToProviderConfirm)]);
    });

    it('keeps everything on No', async () => {
      selectEmployee();
      answers.push('no');
      await c().onKindChange('Provider');
      expect(form.get('AssignKind')?.value).toBe('Employee');
      expect(form.get('AssignTo')?.value).toEqual({ OID: 1, Name: 'E' });
      expect(form.get('SendEmail')?.value).toBe('Daily');
    });

    it('switches without asking when nothing is selected', async () => {
      await c().onKindChange('Provider');
      expect(messages).toEqual([]);
      expect(form.get('AssignKind')?.value).toBe('Provider');
    });

    it('asks before clearing a selected provider', async () => {
      form.get('AssignKind')?.setValue('Provider');
      form.get('ProviderAssignTo')?.setValue({ OID: 3, Name: 'P' });
      form.get('SendProviderEmail')?.setValue('Daily');
      c().primeLoadedValues();
      answers.push('yes');
      await c().onKindChange('Employee');
      expect(messages).toEqual([messageHtml(WRD_MESSAGES.assignToEmployeeConfirm)]);
      expect(form.get('AssignKind')?.value).toBe('Employee');
      expect(form.get('ProviderAssignTo')?.value).toBeNull();
      expect(form.get('SendProviderEmail')?.value).toBe('No');
    });
  });

  it('resets the employee Send email to None when no employee is selected', async () => {
    await c().onSendEmailChanged({ detail: 'Daily' } as unknown as Event);
    expect(messages).toEqual([messageHtml(WRD_MESSAGES.employeeRequiredEnterRecipient)]);
    expect(messages[0]).toContain('other than "None"');
    expect(form.get('SendEmail')?.value).toBe('No');
  });

  it('resets the provider Send email to None when no provider is selected', async () => {
    form.get('AssignKind')?.setValue('Provider');
    await c().onSendEmailChanged({ detail: 'Daily' } as unknown as Event);
    expect(messages).toEqual([messageHtml(WRD_MESSAGES.providerRequiredEnterRecipient)]);
    expect(form.get('SendProviderEmail')?.value).toBe('No');
  });

  it('resets Send email to None when the assignee has no e-mail address (L2644-2667)', async () => {
    api.employeeEmailCheck.and.returnValue(of({ HasEmail: false }));
    form.get('AssignTo')?.setValue({ OID: 7, Name: 'Chen, J' });
    await c().onSendEmailChanged({ detail: 'Daily' } as unknown as Event);
    expect(form.get('SendEmail')?.value).toBe('No');
    expect(messages[0]).toContain('Chen, J does not have an e-mail address defined.');
  });

  it('no recipients for Monitor = Indicator (L5357-5360)', () => {
    fixture.componentRef.setInput('matrix', ruleMatrix('Worklist', 'Indicator', true));
    expect(c().recipientsEditable()).toBeFalse();
  });

  describe('a locked dropdown ignores a type-ahead change', () => {
    it('Send email while read-only', async () => {
      form.get('AssignTo')?.setValue({ OID: 7, Name: 'Chen, J' });
      fixture.componentRef.setInput('readOnly', true);
      await c().onSendEmailChanged({ detail: 'Daily' } as unknown as Event);
      expect(form.get('SendEmail')?.value).toBe('No');
      expect(messages).toEqual([]);
    });

    it('a recipient Send email while the recipients are locked', () => {
      recipients().push(newRecipientRow({ OID: 2, Name: 'R' }));
      fixture.componentRef.setInput('matrix', ruleMatrix('Worklist', 'Indicator', true));
      c().onRecipientOption(recipients().at(0), { detail: 'MultipleTimes' } as unknown as Event);
      expect(recipients().at(0).get('EmailOption')?.value).toBe('Daily');
    });
  });

  it('accepts Send email for Monitor = Indicator (bug 1789066)', async () => {
    fixture.componentRef.setInput('matrix', ruleMatrix('Worklist', 'Indicator', true));
    form.get('AssignTo')?.setValue({ OID: 7, Name: 'Chen, J' });
    await c().onSendEmailChanged({ detail: 'Daily' } as unknown as Event);
    expect(form.get('SendEmail')?.value).toBe('Daily');
  });
});
