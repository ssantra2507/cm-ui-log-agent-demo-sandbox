import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleIndicatorProcessingApiService } from 'src/cm-services/system-management/rule-indicator-processing-api.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { DeleteState, emptyDeleteState } from '../../models/rule-indicator-processing-tab';
import { CONFIRM_DELETE_MESSAGE, DELETE_CALLOUTS } from '../../models/rule-indicator-processing.constants';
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

    TestBed.configureTestingModule({
      imports: [DeleteEntriesTabComponent],
      providers: [
        CMValidators,
        RuleIndicatorProcessingService,
        { provide: RuleIndicatorProcessingApiService, useValue: api },
        { provide: CoreService, useValue: jasmine.createSpyObj('CoreService', ['getSiteParameter']) },
        { provide: DictionaryService, useValue: jasmine.createSpyObj('DictionaryService', ['getDictionary']) },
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

  it('shows the server message (BR-14) as a toast when there is one, otherwise the count toast', () => {
    create(withRows('Worklists', [1]));
    api.deleteItems.and.returnValue(of('12 entries were deleted.'));
    let succeeded = 0;
    component.deleteSucceeded.subscribe(() => succeeded++);
    component.onDelete();
    expect(toast.genericToast).toHaveBeenCalledWith('Delete Entries', '12 entries were deleted.', 'success');
    expect(component.rowCount()).toBe(0);
    expect(succeeded).toBe(1);

    create(withRows('Focus', [1, 2]));
    api.deleteItems.and.returnValue(of(''));
    component.onDelete();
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
});
