import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleIndicatorProcessingApiService } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { DeleteState, emptyDeleteState, WORKLIST_OPTIONS, WorklistOption } from '../../models/rule-indicator-processing-tab';
import { CONFIRM_DELETE_MESSAGE, DELETE_CALLOUTS } from '../../models/rule-indicator-processing.constants';
import { buildTermRow } from '../../shared/term-grid/term-row-form';
import { DeleteEntriesTabComponent } from './delete-entries-tab.component';

describe('DeleteEntriesTabComponent (T10)', () => {
  let fixture: ComponentFixture<DeleteEntriesTabComponent>;
  let component: DeleteEntriesTabComponent;
  let api: jasmine.SpyObj<RuleIndicatorProcessingApiService>;
  let toast: jasmine.SpyObj<ToastNotificationService>;
  let emitted: DeleteState[];
  let dialogValue: string | null;
  let dialogs: string[];
  let lookupResult: { OID: number; Code: string; Name: string }[];
  let dictionaryService: jasmine.SpyObj<DictionaryService>;

  beforeEach(() => {
    api = jasmine.createSpyObj('RuleIndicatorProcessingApiService', ['deleteItems']);
    api.deleteItems.and.returnValue(of(''));
    dialogValue = 'delete';
    dialogs = [];
    lookupResult = [];
    const modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
        return { content: { formsaved: dialogValue !== null, value: dialogValue }, onHidden: of(undefined) };
      }
      if (component === DictlookupSelectValueComponent) {
        return { content: { isClosedByXButton: false, selectedData: lookupResult }, onHidden: of(undefined) };
      }
      return { content: {}, onHidden: of(undefined) };
    }) as never);
    toast = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [], ColumnHeaders: [], PageCount: 1 }));

    TestBed.configureTestingModule({
      imports: [DeleteEntriesTabComponent],
      providers: [
        CMValidators,
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: jasmine.createSpyObj('CoreService', ['getSiteParameter']) },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalService },
        { provide: ToastNotificationService, useValue: toast },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    TestBed.overrideComponent(DeleteEntriesTabComponent, { set: { template: '', imports: [] } });
  });

  const create = (restored: DeleteState | null = null, readOnly = false) => {
    fixture = TestBed.createComponent(DeleteEntriesTabComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('restoredState', restored);
    fixture.componentRef.setInput('readOnly', readOnly);
    emitted = [];
    component.stateChange.subscribe((s) => emitted.push(s));
    fixture.detectChanges();
  };

  const withRows = (option: DeleteState['selectedOption'], oids: number[]): DeleteState => {
    const state = emptyDeleteState();
    state.selectedOption = option;
    state.rowsByOption[option] = oids.map((oid) => ({ OID: oid, Code: `C${oid}`, Name: `Rule ${oid}` }));
    return state;
  };

  it('applies restoredState once (one emission) and coerces a tampered option', () => {
    create({ ...withRows('Focus', [1]), selectedOption: 'Nope' } as unknown as DeleteState);
    expect(emitted.length).toBe(1);
    expect(emitted[0].selectedOption).toBe('Worklists');
    expect(emitted[0].rowsByOption.Focus.length).toBe(1);
    fixture.destroy();
    expect(emitted.length).toBe(1);
  });

  it('shows the Required error immediately on restore for a row whose term was already blanked (Home and back, no prior Delete attempt needed)', () => {
    create(withRows('Worklists', [0]));
    const row = component.gridArray('Worklists').at(0);
    expect(row.controls.term.touched).toBeTrue();
    expect(row.controls.term.dirty).toBeTrue();
  });

  it('leaves a validly-termed restored row pristine (no spurious touch)', () => {
    create(withRows('Worklists', [5]));
    const row = component.gridArray('Worklists').at(0);
    expect(row.controls.term.touched).toBeFalse();
    expect(row.controls.term.dirty).toBeFalse();
  });

  it('restores a prior Delete attempt\'s revealed inline error across a pill round-trip (Home and back)', () => {
    const state = withRows('Worklists', [0]);
    state.errorsRevealed = true;
    create(state);
    const row = component.gridArray('Worklists').at(0);
    expect(row.controls.term.touched).toBeTrue();
    expect(row.controls.term.dirty).toBeTrue();
  });

  describe('rail switch gate (T12, parity with Process/Modify Job Queue)', () => {
    it('blocks a rail switch when the option being left has an empty-term row, and surfaces its inline error', () => {
      create(withRows('Worklists', [5]));
      component.gridArray('Worklists').at(0).get('term').setValue({ OID: 0, Code: '', Name: '' });
      const switched = component.selectOption('Focus');
      expect(switched).toBeFalse();
      expect(component.selectedOption()).toBe('Worklists');
      expect(component.gridArray('Worklists').at(0).controls.term.touched).toBeTrue();
      // A rail switch gate surfacing the error must not raise the tab warning icon by itself (AB).
      expect(component.hasValidationError()).toBeFalse();
    });

    it('switches straight through when the option being left is clean', () => {
      create(withRows('Worklists', [5]));
      expect(component.selectOption('Focus')).toBeTrue();
      expect(component.selectedOption()).toBe('Focus');
    });

    it('switches straight through in read-only mode even with an invalid row (no Add/Remove/Delete anyway)', () => {
      create(withRows('Worklists', [5]), true);
      component.gridArray('Worklists').at(0).get('term').setValue({ OID: 0, Code: '', Name: '' });
      expect(component.selectOption('Focus')).toBeTrue();
      expect(component.selectedOption()).toBe('Focus');
    });
  });

  it('shows the BR-4/BR-5 callout per option, never "cannot be undone"', () => {
    create();
    expect(component.callout()).toBe(DELETE_CALLOUTS.Worklists);
    component.selectOption('Focus');
    expect(component.callout()).toBe(DELETE_CALLOUTS.Focus);
    expect(Object.values(DELETE_CALLOUTS).some((c) => c.includes('cannot be undone'))).toBeFalse();
  });

  it('maps the DeleteOption per option (DW / DF / DP; Indicator-based DW) after a destructive confirm', () => {
    for (const [option, code] of [
      ['Worklists', 'DW'],
      ['IndicatorBased', 'DW'],
      ['Focus', 'DF'],
      ['PatientTracking', 'DP'],
    ] as const) {
      api.deleteItems.calls.reset();
      create(withRows(option, [1, 2]));
      component.onDelete();
      expect(dialogs[dialogs.length - 1]).toContain(CONFIRM_DELETE_MESSAGE.split(' ').slice(0, 6).join(' '));
      const body = api.deleteItems.calls.mostRecent().args[0];
      expect(body.DeleteOption).toBe(code);
      expect(body.DeleteItems.map((i) => i.Item.OID)).toEqual([1, 2]);
    }
  });

  it('shows an info popup naming the option when Delete is clicked with no rows in the grid', () => {
    create();
    expect(component.rowCount()).toBe(0);
    component.onDelete();
    expect(dialogs.some((d) => d.includes('Add Worklists to the grid before continuing.'))).toBeTrue();
    expect(api.deleteItems).not.toHaveBeenCalled();
  });

  it('sends nothing when the confirm is cancelled (CF-008)', () => {
    create(withRows('Worklists', [1]));
    dialogValue = null;
    component.onDelete();
    expect(api.deleteItems).not.toHaveBeenCalled();
    expect(component.rowCount()).toBe(1);
  });

  it('blocks Delete when a row was added then cleared back to an empty term, with no confirm dialog (AB — matches Process/Modify)', () => {
    create(withRows('Worklists', [5]));
    // The term cell is its own editable cm-dictionary — clearing it in place (not removing the row)
    // is the repro: the row stays in the grid, but its only mandatory column is now empty.
    component.gridArray('Worklists').at(0).get('term').setValue({ OID: 0, Code: '', Name: '' });
    component.onDelete();
    expect(dialogs.length).toBe(0);
    expect(api.deleteItems).not.toHaveBeenCalled();
    expect(component.rowCount()).toBe(1);
  });

  it('submitDirect (Unsaved-Changes "Save Changes") also blocks on an empty-term row and still settles', () => {
    create(withRows('Worklists', [5]));
    component.gridArray('Worklists').at(0).get('term').setValue({ OID: 0, Code: '', Name: '' });
    let settled = 0;
    component.settled.subscribe(() => settled++);
    component.submitDirect();
    expect(api.deleteItems).not.toHaveBeenCalled();
    expect(settled).toBe(1);
  });

  it('shows the server message (BR-14) as a toast when there is one, otherwise the count toast', () => {
    create(withRows('Worklists', [1]));
    api.deleteItems.and.returnValue(of('12 entries were deleted.'));
    let succeeded = 0;
    component.deleteSucceeded.subscribe(() => succeeded++);
    component.onDelete();
    expect(toast.genericToast).toHaveBeenCalledWith('Delete Entries Success', '12 entries were deleted.', 'success');
    expect(component.rowCount()).toBe(0);
    expect(succeeded).toBe(1);

    create(withRows('Focus', [1, 2]));
    api.deleteItems.and.returnValue(of(''));
    component.onDelete();
    expect(toast.genericToast).toHaveBeenCalledWith('Delete Success!', '2 entries cleared.', 'success');
  });

  // AB: submitDirect() (the shell's Unsaved-Changes "Save Changes" path) used to always show the generic
  // cleared-count toast, never the server's own message — so Save Changes and the tab's own Delete button
  // showed two different toasts for the same delete. It must now match onDelete() exactly.
  it('submitDirect shows the same server-message-or-count toast as onDelete (AB)', () => {
    create(withRows('Worklists', [1]));
    api.deleteItems.and.returnValue(of('12 entries were deleted.'));
    let succeeded = 0;
    component.deleteSucceeded.subscribe(() => succeeded++);
    component.submitDirect();
    expect(toast.genericToast).toHaveBeenCalledWith('Delete Entries Success', '12 entries were deleted.', 'success');
    expect(component.rowCount()).toBe(0);
    expect(succeeded).toBe(1);

    create(withRows('Focus', [1, 2]));
    api.deleteItems.and.returnValue(of(''));
    component.submitDirect();
    expect(toast.genericToast).toHaveBeenCalledWith('Delete Success!', '2 entries cleared.', 'success');
  });

  it('surfaces a 400 body through the error toast and keeps the rows', () => {
    create(withRows('Worklists', [1]));
    api.deleteItems.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: 'DeleteItems must contain at least one rule.' })));
    component.onDelete();
    expect(toast.genericToast).toHaveBeenCalledWith('Unable to delete', 'DeleteItems must contain at least one rule.', 'error');
    expect(component.rowCount()).toBe(1);
  });

  it('adds terms from the lookup without reference-date checks', () => {
    create();
    lookupResult = [{ OID: 5, Code: 'C5', Name: 'Rule 5' }];
    component.onAdd();
    expect(component.rowCount()).toBe(1);
  });

  it('read-only: no add, no remove, no delete', () => {
    create(withRows('Worklists', [1]), true);
    component.onAdd();
    component.onRemove(0);
    component.onDelete();
    expect(component.rowCount()).toBe(1);
    expect(api.deleteItems).not.toHaveBeenCalled();
  });

  describe('dictDataFor', () => {
    it('fetches the current option’s LOOKUP_SPECS dictionary via the service', (done) => {
      create();
      dictionaryService.getDictionary.and.returnValue(of({ Title: '', Results: [{ OID: 1, Code: 'C1', Name: 'W' }], ColumnHeaders: [], PageCount: 1 }));
      component.dictDataFor().subscribe((result) => {
        expect(dictionaryService.getDictionary).toHaveBeenCalledWith(
          'SmarTrackRules_136',
          jasmine.objectContaining({ Filter: 'SmarTrackProcessingWorklist', PageSize: 5000 }),
          false
        );
        expect((result.Results as { Results: unknown }).Results).toEqual([{ OID: 1, Code: 'C1', Name: 'W' }]);
        done();
      });
    });

    it('re-keys the fetch by the selected option (Indicator-based → MonitorIndicatorRules)', () => {
      create();
      component.selectOption('IndicatorBased');
      component.dictDataFor().subscribe();
      expect(dictionaryService.getDictionary).toHaveBeenCalledWith('MonitorIndicatorRules', jasmine.anything(), false);
    });
  });

  describe('dictionaryFor', () => {
    it('resolves the current option’s LOOKUP_SPECS entry to a DictionaryEnum-keyed binding, with STPW', () => {
      create();
      expect(component.dictionaryFor()).toEqual({
        dictionaryKey: 'SmarTrackRules',
        filter: 'SmarTrackProcessingWorklist',
        functionCode: MidasFunctions.STPW,
      });
    });

    it('re-keys the binding by the selected option (Indicator-based → MonitorIndicatorRules)', () => {
      create();
      component.selectOption('IndicatorBased');
      expect(component.dictionaryFor()).toEqual({ dictionaryKey: 'MonitorIndicatorRules', functionCode: MidasFunctions.STPW });
    });
  });

  describe('tab warning icon gating (errorsRevealed, user feedback: parity with Process/Modify Job Queue)', () => {
    const pushBlankTerm = (option: WorklistOption) => {
      const cv = TestBed.inject(CMValidators);
      component.gridArray(option).push(buildTermRow(cv, 'none', { term: { OID: 0, Code: '', Name: '' }, start: '', end: '', monthsBack: '' }));
    };

    it('stays false while a row is merely added/cleared, with no Delete attempt', () => {
      create();
      pushBlankTerm('Worklists');
      expect(component.hasValidationError()).toBeFalse();
    });

    it('becomes true once Delete is actually clicked against an invalid row', () => {
      create();
      pushBlankTerm('Worklists');
      component.onDelete();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once submitDirect (Unsaved-Changes Save Changes) hits the same invalid row', () => {
      create();
      pushBlankTerm('Worklists');
      component.submitDirect();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('becomes true once the shell reveals errors on Cancel, even with no prior Delete attempt', () => {
      create();
      pushBlankTerm('Worklists');
      expect(component.hasValidationError()).toBeFalse();
      component.revealErrors();
      expect(component.hasValidationError()).toBeTrue();
    });

    it('drops back to false once the offending row is fixed, even though errorsRevealed stays set', () => {
      create();
      pushBlankTerm('Worklists');
      component.onDelete();
      expect(component.hasValidationError()).toBeTrue();
      component.gridArray('Worklists').at(0).get('term').setValue({ OID: 7, Code: 'C7', Name: 'Rule 7' });
      expect(component.hasValidationError()).toBeFalse();
    });

    it('applies the same gating to every delete option (Worklists, Focus Entries, Patient Tracking, Indicator-based Rules)', () => {
      for (const option of WORKLIST_OPTIONS) {
        create();
        pushBlankTerm(option);
        component.selectOption(option);
        expect(component.hasValidationError()).toBeFalse();
        component.onDelete();
        expect(component.hasValidationError()).toBeTrue();
      }
    });
  });
});
