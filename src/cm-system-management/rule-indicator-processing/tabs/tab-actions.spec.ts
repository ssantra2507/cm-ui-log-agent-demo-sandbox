import { DestroyRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { DictRef } from '../models/rule-indicator-processing-tab';
import { DELETE_GRIDS } from '../models/rule-indicator-processing.constants';
import { SelectionFailure } from '../models/rule-indicator-processing.validation';
import { buildTermArray, TermRowArray } from '../shared/term-grid/term-row-form';
import {
  addLookedUpTerms,
  AddTermsContext,
  RIP_CHECK_TITLE,
  screenTerms,
  surfaceSelectionFailure,
  SurfaceFailureContext,
  touchAllRows,
} from './tab-actions';

describe('tab-actions (T12)', () => {
  let cv: CMValidators;
  let service: jasmine.SpyObj<RuleIndicatorProcessingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let dialogs: string[];
  let lookupResult: DictRef[];
  let lookupClosedByX: boolean;
  let destroyRef: DestroyRef;

  const term = (OID: number, Name = `T${OID}`): DictRef => ({ OID, Code: `C${OID}`, Name });

  beforeEach(() => {
    cv = new CMValidators();
    service = jasmine.createSpyObj('RuleIndicatorProcessingService', ['loadQueue', 'checkReferenceDate', 'checkSystemIndicator', 'isQueuedForTonight']);
    service.checkReferenceDate.and.returnValue(of(''));
    service.checkSystemIndicator.and.returnValue(of(false));
    service.isQueuedForTonight.and.returnValue(false);
    service.loadQueue.and.returnValue(of({} as never));
    dialogs = [];
    lookupResult = [];
    lookupClosedByX = false;
    modalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount'], { onHidden: of(undefined) });
    modalService.show.and.callFake(((component: unknown, options: { initialState?: Record<string, unknown> }) => {
      if (component === MessageComponent) {
        dialogs.push(`${options?.initialState?.message}`);
        return { content: {}, onHidden: of(undefined) };
      }
      if (component === DictlookupSelectValueComponent) {
        return { content: { isClosedByXButton: lookupClosedByX, selectedData: lookupResult }, onHidden: of(undefined) };
      }
      return { content: {}, onHidden: of(undefined) };
    }) as never);
    toastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast']);
    // No real injection context is needed — the Observable chains below all resolve synchronously
    // (of(...)), so takeUntilDestroyed never needs to actually unregister anything mid-test.
    destroyRef = { onDestroy: () => () => undefined } as unknown as DestroyRef;
  });

  // ─── screenTerms ────────────────────────────────────────────────────────

  describe('screenTerms', () => {
    const baseCtx = (array: TermRowArray): AddTermsContext => ({
      modalService,
      service,
      cv,
      array,
      spec: DELETE_GRIDS.Worklists,
      lookupKey: 'delete.Worklists.0',
      checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: null },
      destroyRef,
    });

    it('rejects duplicates already in the grid and reports them, without calling any check', (done) => {
      const array = buildTermArray(cv, 'none', [{ term: term(1), start: '', end: '', monthsBack: '' }]);
      screenTerms(baseCtx(array), [term(1), term(2)]).subscribe((result) => {
        expect(result.accepted).toEqual([term(2)]);
        expect(result.messages.length).toBe(1);
        expect(result.messages[0]).toContain('T1');
        expect(service.checkReferenceDate).not.toHaveBeenCalled();
        done();
      });
    });

    it('returns no accepted terms and reports the duplicate when every candidate is a duplicate', (done) => {
      const array = buildTermArray(cv, 'none', [{ term: term(1), start: '', end: '', monthsBack: '' }]);
      screenTerms({ ...baseCtx(array) }, [term(1)]).subscribe((result) => {
        expect(result.accepted).toEqual([]);
        expect(result.messages.length).toBe(1);
        expect(result.messages[0]).toContain('T1');
        done();
      });
    });

    it('rejects a term when the reference-date check returns a message', (done) => {
      service.checkReferenceDate.and.returnValue(of('No reference date on file.'));
      const array = buildTermArray(cv, 'none', []);
      const ctx = { ...baseCtx(array), checks: { referenceDate: true, systemIndicator: false, runTonightCaveat: null } };
      screenTerms(ctx, [term(1)]).subscribe((result) => {
        expect(result.accepted).toEqual([]);
        expect(result.messages).toEqual(['No reference date on file.']);
        done();
      });
    });

    it('falls back to an error message when the reference-date check errors', (done) => {
      service.checkReferenceDate.and.returnValue(throwError(() => new Error('boom')));
      const array = buildTermArray(cv, 'none', []);
      const ctx = { ...baseCtx(array), checks: { referenceDate: true, systemIndicator: false, runTonightCaveat: null } };
      screenTerms(ctx, [term(1, 'Rule One')]).subscribe((result) => {
        expect(result.accepted).toEqual([]);
        expect(result.messages[0]).toContain('reference date of Rule One could not be checked');
        done();
      });
    });

    it('accepts the term and warns when the system-indicator check is true', (done) => {
      service.checkSystemIndicator.and.returnValue(of(true));
      const array = buildTermArray(cv, 'none', []);
      const ctx = { ...baseCtx(array), checks: { referenceDate: false, systemIndicator: true, runTonightCaveat: null } };
      screenTerms(ctx, [term(1, 'Rule One')]).subscribe((result) => {
        expect(result.accepted).toEqual([term(1, 'Rule One')]);
        expect(result.messages.length).toBe(1);
        done();
      });
    });

    it('accepts the term with no warning when the system-indicator check errors (swallowed)', (done) => {
      service.checkSystemIndicator.and.returnValue(throwError(() => new Error('boom')));
      const array = buildTermArray(cv, 'none', []);
      const ctx = { ...baseCtx(array), checks: { referenceDate: false, systemIndicator: true, runTonightCaveat: null } };
      screenTerms(ctx, [term(1)]).subscribe((result) => {
        expect(result.accepted).toEqual([term(1)]);
        expect(result.messages).toEqual([]);
        done();
      });
    });

    it('uses the already-loaded queue (no loadQueue call) and warns when the term is queued for Run Tonight', (done) => {
      service.isQueuedForTonight.and.returnValue(true);
      const array = buildTermArray(cv, 'none', []);
      const ctx: AddTermsContext = { ...baseCtx(array), checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: { profile: false } }, queue: { Worklists: [] } as never };
      screenTerms(ctx, [term(1)]).subscribe((result) => {
        expect(service.loadQueue).not.toHaveBeenCalled();
        expect(result.messages.length).toBe(1);
        done();
      });
    });

    it('loads the queue when none was supplied, and keeps the term silently when it is not queued for tonight', (done) => {
      const array = buildTermArray(cv, 'none', []);
      const ctx: AddTermsContext = { ...baseCtx(array), checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: { profile: true } } };
      screenTerms(ctx, [term(1)]).subscribe((result) => {
        expect(service.loadQueue).toHaveBeenCalledTimes(1);
        expect(result.accepted).toEqual([term(1)]);
        expect(result.messages).toEqual([]);
        done();
      });
    });

    it('treats a failed queue load as "no queue" rather than erroring the whole screen', (done) => {
      service.loadQueue.and.returnValue(throwError(() => new Error('boom')));
      const array = buildTermArray(cv, 'none', []);
      const ctx: AddTermsContext = { ...baseCtx(array), checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: { profile: false } } };
      screenTerms(ctx, [term(1)]).subscribe((result) => {
        expect(result.accepted).toEqual([term(1)]);
        done();
      });
    });
  });

  // ─── addLookedUpTerms ───────────────────────────────────────────────────

  describe('addLookedUpTerms', () => {
    const ctxFor = (array: TermRowArray | undefined): AddTermsContext => ({
      modalService,
      service,
      cv,
      array: array as TermRowArray,
      spec: DELETE_GRIDS.Worklists,
      lookupKey: 'delete.Worklists.0',
      checks: { referenceDate: false, systemIndicator: false, runTonightCaveat: null },
      destroyRef,
    });

    it('does nothing when the array is missing', () => {
      addLookedUpTerms(ctxFor(undefined));
      expect(modalService.show).not.toHaveBeenCalled();
    });

    it('opens the lookup without dirtying existing rows when the array is already invalid (user feedback — clicking Add should not reveal errors)', () => {
      const array = buildTermArray(cv, 'date', [{ term: term(1), start: '', end: '04/01/2026', monthsBack: '' }]);
      lookupResult = [];
      addLookedUpTerms(ctxFor(array));
      expect(modalService.show).toHaveBeenCalled();
      const row = array.at(0);
      expect(row.controls.start.touched).toBeFalse();
      expect(row.controls.start.dirty).toBeFalse();
    });

    it('adds nothing when the lookup resolves with no terms (closed by X)', () => {
      const array = buildTermArray(cv, 'none', []);
      lookupClosedByX = true;
      lookupResult = [term(1)];
      addLookedUpTerms(ctxFor(array));
      expect(array.length).toBe(0);
      expect(dialogs.length).toBe(0);
    });

    it('appends every accepted term and shows no popup when there are no messages', () => {
      const array = buildTermArray(cv, 'none', []);
      lookupResult = [term(1, 'Rule One'), term(2, 'Rule Two')];
      addLookedUpTerms(ctxFor(array));
      expect(array.length).toBe(2);
      expect(array.at(0).controls.term.value).toEqual(term(1, 'Rule One'));
      expect(dialogs.length).toBe(0);
    });

    it('appends accepted terms and shows the joined check messages as one popup', () => {
      service.checkSystemIndicator.and.returnValue(of(true));
      const array = buildTermArray(cv, 'none', []);
      lookupResult = [term(1, 'Rule One')];
      const ctx = { ...ctxFor(array), checks: { referenceDate: false, systemIndicator: true, runTonightCaveat: null } };
      addLookedUpTerms(ctx);
      expect(array.length).toBe(1);
      expect(dialogs.length).toBe(1);
    });
  });

  // ─── touchAllRows ───────────────────────────────────────────────────────

  describe('touchAllRows', () => {
    it('dirties and touches every row of every given array, skipping undefined arrays', () => {
      const array1 = buildTermArray(cv, 'date', [{ term: term(1), start: '', end: '', monthsBack: '' }]);
      const array2 = buildTermArray(cv, 'date', [{ term: term(2), start: '', end: '', monthsBack: '' }]);
      touchAllRows([array1, undefined, array2]);
      for (const array of [array1, array2]) {
        const row = array.at(0);
        expect(row.controls.start.touched).toBeTrue();
        expect(row.controls.start.dirty).toBeTrue();
        expect(row.controls.end.dirty).toBeTrue();
        expect(row.controls.monthsBack.dirty).toBeTrue();
        expect(row.controls.term.dirty).toBeTrue();
      }
    });
  });

  // ─── surfaceSelectionFailure ────────────────────────────────────────────

  describe('surfaceSelectionFailure', () => {
    const host = (): HTMLElement => {
      const el = document.createElement('div');
      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-testid', 'grid-end-0');
      const input = document.createElement('input');
      wrapper.appendChild(input);
      el.appendChild(wrapper);
      return el;
    };

    const failure = (reason: SelectionFailure['reason']): SelectionFailure => ({
      ok: false,
      reason,
      field: 'End Date',
      gridIndex: 0,
      rowIndex: 0,
      control: 'end',
    });

    it('mandatory: marks the cell touched/dirty, focuses it, and does not toast', () => {
      const array = buildTermArray(cv, 'date', [{ term: term(1), start: '01/01/2026', end: '', monthsBack: '' }]);
      const hostEl = host();
      const input = hostEl.querySelector('input') as HTMLInputElement;
      spyOn(input, 'focus');
      const ctx: SurfaceFailureContext = { toastService, host: hostEl, array, result: failure('mandatory'), gridTestId: 'grid' };
      surfaceSelectionFailure(ctx);
      expect(array.at(0).controls.end.touched).toBeTrue();
      expect(array.at(0).controls.end.dirty).toBeTrue();
      expect(toastService.genericToast).not.toHaveBeenCalled();
      expect(input.focus).toHaveBeenCalled();
    });

    it('invalid: marks the cell, toasts "Cannot Save Form", and still focuses it', () => {
      const array = buildTermArray(cv, 'date', [{ term: term(1), start: '01/01/2026', end: '02/01/2026', monthsBack: '' }]);
      const hostEl = host();
      const input = hostEl.querySelector('input') as HTMLInputElement;
      spyOn(input, 'focus');
      const ctx: SurfaceFailureContext = { toastService, host: hostEl, array, result: failure('invalid'), gridTestId: 'grid' };
      surfaceSelectionFailure(ctx);
      expect(toastService.genericToast).toHaveBeenCalledWith('Cannot Save Form', 'One or more problems found', 'error');
      expect(input.focus).toHaveBeenCalled();
    });

    it('builds the months-back cell id from "months", not the control name', () => {
      const el = document.createElement('div');
      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-testid', 'grid-months-0');
      const input = document.createElement('input');
      wrapper.appendChild(input);
      el.appendChild(wrapper);
      spyOn(input, 'focus');
      const array = buildTermArray(cv, 'monthsBack', [{ term: term(1), start: '', end: '', monthsBack: '' }]);
      const ctx: SurfaceFailureContext = {
        toastService,
        host: el,
        array,
        result: { ok: false, reason: 'mandatory', field: 'Months Back', gridIndex: 0, rowIndex: 0, control: 'monthsBack' },
        gridTestId: 'grid',
      };
      surfaceSelectionFailure(ctx);
      expect(input.focus).toHaveBeenCalled();
    });

    it('does nothing to the row when the array is undefined, and does not throw focusing a missing host', () => {
      const ctx: SurfaceFailureContext = { toastService, host: undefined as unknown as HTMLElement, array: undefined, result: failure('mandatory'), gridTestId: 'grid' };
      expect(() => surfaceSelectionFailure(ctx)).not.toThrow();
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('does not throw when the row index is out of range', () => {
      const array = buildTermArray(cv, 'date', [{ term: term(1), start: '', end: '', monthsBack: '' }]);
      const ctx: SurfaceFailureContext = { toastService, host: host(), array, result: { ...failure('invalid'), rowIndex: 9 }, gridTestId: 'grid' };
      expect(() => surfaceSelectionFailure(ctx)).not.toThrow();
      expect(toastService.genericToast).toHaveBeenCalled();
    });
  });

  it('RIP_CHECK_TITLE is the shared add-time dialog title', () => {
    expect(RIP_CHECK_TITLE).toBe('Rule & Indicator Processing');
  });
});
