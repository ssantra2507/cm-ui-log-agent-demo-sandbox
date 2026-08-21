import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ExpensesTabComponent } from './expenses-tab.component';

describe('ExpensesTabComponent', () => {
  let component: ExpensesTabComponent;
  let fixture: ComponentFixture<ExpensesTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  const buildExpenseRow = (): UntypedFormGroup =>
    fb.group({
      Item: [{ OID: 0, Code: '', Name: '' }],
      Source: [{ OID: 0, Code: '', Name: '' }],
      Total: [{ value: '', disabled: true }],
      Amount: fb.array([]),
    });

  const buildAmountRow = (amount: string): UntypedFormGroup =>
    fb.group({
      DateOfExpenditure: [''],
      Amount: [amount],
      Files: fb.array([]),
    });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ExpensesTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        FormBuilder,
        CMValidators,
        BsModalService,
        HomeService,
        CoreService,
        ApiCoreService,
        AuthService,
        AuthenticationService,
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}) } } },
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = TestBed.inject(FormBuilder);

    component.theForm = fb.group({
      Expenses: fb.array([]),
      TotalItems: [{ value: '', disabled: true }],
      Files: fb.array([]),
    });

    // Wires the line-total signals to theForm.valueChanges (without rendering the template,
    // whose custom form controls have no value accessor in the test env).
    component.ngOnInit();
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should default selectedExpenseIndex to -1 (no expense selected)', () => {
      expect(component.selectedExpenseIndex()).toEqual(-1);
    });
  });

  // verifies getArray resolves a named FormArray off theForm
  describe('getArray', () => {
    it('should return the Expenses FormArray', () => {
      expect(component.getArray('Expenses')).toBe(component.theForm.get('Expenses') as UntypedFormArray);
    });
  });

  // verifies getExpenseAmounts resolves the Amount[] child array for a given parent Expenses row
  describe('getExpenseAmounts', () => {
    it('should return the Amount FormArray for the given expense index', () => {
      component.getArray('Expenses').push(buildExpenseRow());

      const amounts = component.getExpenseAmounts(0);

      expect(amounts).toBeTruthy();
      expect(amounts.length).toEqual(0);
    });

    it('should return undefined when the expense index does not exist', () => {
      expect(component.getExpenseAmounts(0)).toBeUndefined();
    });
  });

  // verifies selectedExpenseAmounts returns null when nothing is selected, and the child array when a row is selected
  describe('selectedExpenseAmounts', () => {
    it('should return null when selectedExpenseIndex is -1', () => {
      expect(component.selectedExpenseAmounts()).toBeNull();
    });

    it('should return the Amount FormArray for the selected expense', () => {
      component.getArray('Expenses').push(buildExpenseRow());
      component.selectedExpenseIndex.set(0);

      expect(component.selectedExpenseAmounts()).toBe(component.getExpenseAmounts(0));
    });
  });

  // verifies the row builders passed as [rowBuilder] to the Expenses / Expense Details
  // cm-eh-expandable-grid instances
  describe('expenseRowBuilder', () => {
    it('should build a fresh Expenses row group with Item/Source/Total/Amount', () => {
      const row = component.expenseRowBuilder();

      expect(row.get('Item')).toBeTruthy();
      expect(row.get('Source')).toBeTruthy();
      expect(row.get('Total')).toBeTruthy();
      expect(row.get('Amount')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      expect(component.expenseRowBuilder()).not.toBe(component.expenseRowBuilder());
    });
  });

  describe('detailRowBuilder', () => {
    it('should build a fresh Amount-detail row group with DateOfExpenditure/Amount/Files', () => {
      const row = component.detailRowBuilder();

      expect(row.get('DateOfExpenditure')).toBeTruthy();
      expect(row.get('Amount')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });
  });

  // verifies onExpenseRowExpanded — wired to the Expenses cm-eh-expandable-grid's (rowExpanded), which
  // also fires after Add/Duplicate — repoints the Expense Details grid at the expanded/new/cloned row
  describe('onExpenseRowExpanded', () => {
    it('should select the expanded expense row', () => {
      component.onExpenseRowExpanded(2);

      expect(component.selectedExpenseIndex()).toEqual(2);
    });
  });

  // verifies expenseLineTotal = Σ child Amounts for a given expense row (ComputeLineItemSum, WorkersComp.vb:2897)
  describe('expenseLineTotal', () => {
    it('should sum the Amount values of all detail rows for the given expense', () => {
      const expense = buildExpenseRow();
      (expense.get('Amount') as UntypedFormArray).push(buildAmountRow('100.00'));
      (expense.get('Amount') as UntypedFormArray).push(buildAmountRow('50.50'));
      component.getArray('Expenses').push(expense);

      expect(component.expenseLineTotal(0)).toEqual(150.5);
    });

    it('should return 0 when the expense has no detail rows', () => {
      component.getArray('Expenses').push(buildExpenseRow());

      expect(component.expenseLineTotal(0)).toEqual(0);
    });

    it('should return 0 when the expense index does not exist', () => {
      expect(component.expenseLineTotal(0)).toEqual(0);
    });

    it('should treat a non-numeric Amount value as 0', () => {
      const expense = buildExpenseRow();
      (expense.get('Amount') as UntypedFormArray).push(buildAmountRow('not-a-number'));
      component.getArray('Expenses').push(expense);

      expect(component.expenseLineTotal(0)).toEqual(0);
    });
  });

  // verifies totalExpenses = Σ all expense line totals (ComputeSumForAllExpenses, WorkersComp.vb:2921)
  describe('totalExpenses', () => {
    it('should sum every expense line total', () => {
      const expenseOne = buildExpenseRow();
      (expenseOne.get('Amount') as UntypedFormArray).push(buildAmountRow('100.00'));
      const expenseTwo = buildExpenseRow();
      (expenseTwo.get('Amount') as UntypedFormArray).push(buildAmountRow('25.00'));
      component.getArray('Expenses').push(expenseOne);
      component.getArray('Expenses').push(expenseTwo);

      expect(component.totalExpenses()).toEqual(125);
    });

    it('should return 0 when there are no expenses', () => {
      expect(component.totalExpenses()).toEqual(0);
    });
  });
});
