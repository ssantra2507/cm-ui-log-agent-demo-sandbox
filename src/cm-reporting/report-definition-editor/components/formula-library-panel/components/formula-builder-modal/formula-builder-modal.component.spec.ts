import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FormulaBuilderModalComponent } from './formula-builder-modal.component';

describe('FormulaBuilderModalComponent (Phase 10, legacy FormulaBuilder)', () => {
  let modalRef: jasmine.SpyObj<BsModalRef>;
  let reporting: jasmine.SpyObj<ReportingService>;
  let modals: jasmine.SpyObj<BsModalService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;

  const create = (setup: Partial<FormulaBuilderModalComponent> = {}): FormulaBuilderModalComponent => {
    const fixture = TestBed.createComponent(FormulaBuilderModalComponent);
    Object.assign(fixture.componentInstance, setup);
    fixture.detectChanges();
    return fixture.componentInstance;
  };
  const detail = <T>(value: T): Event => new CustomEvent('x', { detail: value });
  const patient = { SQLSchema: 'CSQL', SQLTableName: 'Patient', DisplayName: 'Patient' };
  const dob = { SQLSchema: 'CSQL', SQLTable: 'Patient', SQLField: 'DOB', DisplayName: 'Date of Birth' };

  beforeEach(async () => {
    modalRef = jasmine.createSpyObj('BsModalRef', ['hide']);
    reporting = jasmine.createSpyObj('ReportingService', ['formulaNameIsUnique', 'saveFormula', 'releaseReporTrackLock']);
    reporting.formulaNameIsUnique.and.returnValue(of(true));
    reporting.saveFormula.and.returnValue(of(42));
    reporting.releaseReporTrackLock.and.returnValue(of(true));
    modals = jasmine.createSpyObj('BsModalService', ['show']);
    modals.show.and.returnValue({ content: {}, onHidden: of(null) } as unknown as BsModalRef);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    await TestBed.configureTestingModule({
      imports: [FormulaBuilderModalComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRef },
        { provide: ReportingService, useValue: reporting },
        { provide: BsModalService, useValue: modals },
        { provide: ToastNotificationService, useValue: toast },
      ],
    }).compileComponents();
  });

  it('builds and saves a new detail formula through name uniqueness, then Set', () => {
    const component = create({ trees: [patient] });
    const saved: number[] = [];
    component.saved.subscribe((oid) => saved.push(oid));
    component.onName(detail('Age next year'));
    component.addFunction('Year(fld)');
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: dob });
    component.addOperator(')');
    component.addOperator('+');
    component.startNumber();
    component.onNumberText(detail('1'));
    component.commitNumber();
    component.save();
    expect(reporting.formulaNameIsUnique).toHaveBeenCalledWith('Age next year', 0);
    const payload = reporting.saveFormula.calls.mostRecent().args[0] as ReporTrackFormula;
    expect(payload.DisplayableFormulaCode).toBe('Year([Date of Birth])+1');
    expect(payload.SQLFormulaCode).toBe('YEAR([CSQL.Patient.DOB])+1');
    expect(payload.DataSources).toEqual(['CSQL.Patient']);
    expect(payload.FormulaType).toBe('Detail');
    expect(payload.ResultDataType).toBe('Numeric');
    expect(payload.Name).toBeUndefined();
    expect(saved).toEqual([42]);
    expect(modalRef.hide).toHaveBeenCalled();
  });

  /**
   * The server can legitimately return a falsy OID on a real save — reaching `next()` already means the
   * POST succeeded. Gating success on `oid` truthiness showed "Unable to save formula" for a save that had
   * already committed server-side, left the modal open, and skipped the caller's library refresh.
   */
  it('treats a falsy save response as success, not as a failure', () => {
    reporting.saveFormula.and.returnValue(of(0));
    const component = create({ trees: [patient] });
    const saved: number[] = [];
    component.saved.subscribe((oid) => saved.push(oid));
    component.onName(detail('New Formula'));
    component.addFunction('Today');
    component.save();
    expect(saved).toEqual([0]);
    expect(toast.genericToast).not.toHaveBeenCalled();
    expect(modalRef.hide).toHaveBeenCalled();
  });

  /** Same `~ ^ \` rule enforced on Name everywhere else in the app (`CMValidators.noInvalidCacheCharacters`). */
  it('flags a Name with a Cache-reserved character live, and refuses to save it', () => {
    const component = create({ trees: [patient] });
    component.onName(detail('Birth^Date'));
    expect(component.nameError()).toBe('Cannot contain ^');
    component.addFunction('Today');
    component.save();
    expect(reporting.saveFormula).not.toHaveBeenCalled();
    expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Formula', 'One or more problems found', 'error');
  });

  it('clears the Name error once the reserved character is removed', () => {
    const component = create({ trees: [patient] });
    component.onName(detail('Bad~Name'));
    expect(component.nameError()).toBe('Cannot contain ~');
    component.onName(detail('Good Name'));
    expect(component.nameError()).toBe('');
  });

  /** Lists every reserved character actually present, in the fixed `^, ~, \` order — same as every other
   *  `noInvalidCacheCharacters` consumer (e.g. the Encounter Diagnoses Complaints field). */
  it('lists every reserved character present, "x, y, or z" style', () => {
    const component = create({ trees: [patient] });
    component.onName(detail('a^b'));
    expect(component.nameError()).toBe('Cannot contain ^');
    component.onName(detail('a^b~c'));
    expect(component.nameError()).toBe('Cannot contain ^ or ~');
    component.onName(detail('~^\\rishu'));
    expect(component.nameError()).toBe('Cannot contain ^, ~, or \\');
  });

  it('flags a Description with a Cache-reserved character and refuses to save it', () => {
    const component = create({ trees: [patient] });
    component.onName(detail('Good Name'));
    component.onDescription(detail('~^\\rishu2'));
    expect(component.descriptionError()).toBe('Cannot contain ^, ~, or \\');
    component.addFunction('Today');
    component.save();
    expect(reporting.saveFormula).not.toHaveBeenCalled();
    expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Formula', 'One or more problems found', 'error');
  });

  /** Expression-level failures (not Name/Description) set `expressionError`, which drives both the red
   *  border and the message shown under the expression area — the toast itself stays generic, same as
   *  Encounter's "Cannot Save Form" / "One or more problems found". */
  it('flags the expression area with its own message and keeps the toast generic', () => {
    const component = create({ trees: [patient] });
    component.onName(detail('Empty Expression'));
    expect(component.expressionError()).toBe('');
    component.save();
    expect(reporting.saveFormula).not.toHaveBeenCalled();
    expect(component.expressionError()).toBe('Formula is empty.');
    expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Formula', 'One or more problems found', 'error');
    component.addFunction('Today');
    expect(component.expressionError()).toBe('');
  });

  /** The Save button is disabled while Name is empty, so this only matters when a component consumer calls
   *  `save()` directly — but the required message should still land under Name, not just in a toast. */
  it('flags an empty Name with its own message under the field', () => {
    const component = create({ trees: [patient] });
    expect(component.nameRequiredError()).toBe('');
    component.save();
    expect(reporting.saveFormula).not.toHaveBeenCalled();
    expect(component.nameRequiredError()).toBe('Formula Name is empty.');
    expect(toast.genericToast).toHaveBeenCalledWith('Cannot Save Formula', 'One or more problems found', 'error');
    component.onName(detail('Now Named'));
    expect(component.nameRequiredError()).toBe('');
  });

  it('refuses a duplicate name with the legacy message and keeps the dialog open', () => {
    reporting.formulaNameIsUnique.and.returnValue(of(false));
    const component = create({ trees: [patient] });
    component.onName(detail('Dup'));
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: dob });
    component.addOperator('+');
    component.startNumber();
    component.onNumberText(detail('2'));
    component.commitNumber();
    component.save();
    expect(reporting.saveFormula).not.toHaveBeenCalled();
    expect(modals.show).toHaveBeenCalled();
  });

  it('opens an existing formula with its stored expression and echoes it unchanged (D-31)', () => {
    const formula: ReporTrackFormula = {
      OID: 9,
      LockID: 500,
      DisplayName: 'Doubled',
      DisplayableFormulaCode: '[Date of Birth]*2',
      SQLFormulaCode: '[CSQL.Patient.DOB]*2',
      DataSources: ['CSQL.Patient'],
      ResultDataType: 'Integer',
      FormulaType: 'Detail',
      RoutineName: 'mmRTF9',
    };
    const component = create({ formula, trees: [patient] });
    expect(component.isEdit()).toBeTrue();
    expect(component.expressionText()).toBe('[Date of Birth]*2');
    const payload = component.buildPayload('Doubled');
    expect(payload.SQLFormulaCode).toBe('[CSQL.Patient.DOB]*2');
    expect(payload.LockID).toBe(500);
    expect(payload.RoutineName).toBe('mmRTF9');
  });

  it('releases the edit lock when closed without saving', () => {
    const fixture = TestBed.createComponent(FormulaBuilderModalComponent);
    fixture.componentInstance.formula = { OID: 9, LockID: 500, DisplayableFormulaCode: '1+1', SQLFormulaCode: '1+1' };
    fixture.detectChanges();
    fixture.destroy();
    expect(reporting.releaseReporTrackLock).toHaveBeenCalledWith(500);
  });

  it('does not release the lock again after a save (the server releases it)', () => {
    const fixture = TestBed.createComponent(FormulaBuilderModalComponent);
    fixture.componentInstance.formula = { OID: 9, LockID: 500, DisplayName: 'F', DisplayableFormulaCode: '1+1', SQLFormulaCode: '1+1' };
    fixture.detectChanges();
    fixture.componentInstance.save();
    fixture.destroy();
    expect(reporting.saveFormula).toHaveBeenCalled();
    expect(reporting.releaseReporTrackLock).not.toHaveBeenCalled();
  });

  it('builds a combined field with + between items and refuses collection fields', () => {
    const component = create({ trees: [patient] });
    component.onResultType(detail('CombinedField'));
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: dob });
    component.startText();
    component.onFreeText(detail('!'));
    component.commitText();
    expect(component.expressionText()).toBe('[Date of Birth]+"!"');
    component.onFieldPicked({ source: patient, sourcePath: [patient], field: { ...dob, DisplayName: 'Diagnoses_COL' } });
    expect(component.items().length).toBe(2);
  });
});
