import { HttpErrorResponse } from '@angular/common/http';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { LookupSpec } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { openTermLookup, processingErrorText } from './term-lookup';

describe('term-lookup', () => {
  // ─── openTermLookup ───────────────────────────────────────────────────

  describe('openTermLookup', () => {
    let modalService: jasmine.SpyObj<BsModalService>;
    let modalRefContent: { isClosedByXButton?: boolean; selectedData?: unknown } | undefined;
    let modalRefOnHidden: unknown;
    const spec: LookupSpec = { dictionary: 'WorklistRules', filter: undefined };

    beforeEach(() => {
      modalRefContent = { isClosedByXButton: false, selectedData: [] };
      modalRefOnHidden = of(undefined);
      modalService = jasmine.createSpyObj('BsModalService', ['show'], { onHidden: of(undefined) });
      modalService.show.and.callFake(
        (() => ({ content: modalRefContent, onHidden: modalRefOnHidden })) as never
      );
    });

    it('opens in multiple-select mode', () => {
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { selectionMode?: string } };
      expect(options.initialState?.selectionMode).toBe('multiple');
    });

    it('passes the dictionary and filter through when not using empty results', () => {
      openTermLookup(modalService, { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingFocus' }, 'Title', 'Field').subscribe();
      const options = modalService.show.calls.mostRecent().args[1] as {
        initialState?: { dictionary?: string; filter?: string; localDataSearch?: boolean };
      };
      expect(options.initialState?.dictionary).toBe('SmarTrackRules_136');
      expect(options.initialState?.filter).toBe('SmarTrackProcessingFocus');
      expect(options.initialState?.localDataSearch).toBeUndefined();
    });

    it('passes the functionCode through to the lookup modal when the spec carries one', () => {
      openTermLookup(
        modalService,
        { dictionary: 'SmarTrackRules_136', filter: 'SmarTrackProcessingWorklist', functionCode: 'STPW' },
        'Title',
        'Field'
      ).subscribe();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState?: { functionCode?: string } };
      expect(options.initialState?.functionCode).toBe('STPW');
    });

    it('passes an empty local dataset instead of a dictionary when emptyResults is true', () => {
      openTermLookup(modalService, spec, 'Empty Title', 'Field', true).subscribe();
      const options = modalService.show.calls.mostRecent().args[1] as {
        initialState?: { localDataSearch?: boolean; dictionary?: string; data?: { PageCount: number } };
      };
      expect(options.initialState?.localDataSearch).toBeTrue();
      expect(options.initialState?.dictionary).toBeUndefined();
      expect(options.initialState?.data?.PageCount).toBe(1);
    });

    it('resolves [] when the lookup is closed by the X button', (done) => {
      modalRefContent = { isClosedByXButton: true, selectedData: [{ OID: '5', Code: 'C', Name: 'N' }] };
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe((terms) => {
        expect(terms).toEqual([]);
        done();
      });
    });

    it('resolves [] when the modal ref has no content', (done) => {
      modalRefContent = undefined;
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe((terms) => {
        expect(terms).toEqual([]);
        done();
      });
    });

    it('maps selectedData OIDs to numbers and filters out OID <= 0', (done) => {
      modalRefContent = {
        isClosedByXButton: false,
        selectedData: [
          { OID: '12', Code: 'C1', Name: 'One' },
          { OID: '0', Code: 'C2', Name: 'Zero' },
          { OID: undefined, Code: 'C3', Name: 'NoOid' },
        ],
      };
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe((terms) => {
        expect(terms).toEqual([{ OID: 12, Code: 'C1', Name: 'One' }]);
        done();
      });
    });

    it('defaults missing Code/Name to empty strings', (done) => {
      modalRefContent = { isClosedByXButton: false, selectedData: [{ OID: '7' }] };
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe((terms) => {
        expect(terms).toEqual([{ OID: 7, Code: '', Name: '' }]);
        done();
      });
    });

    it('falls back to the modal service-wide onHidden when the ref has none', (done) => {
      modalRefOnHidden = undefined;
      modalRefContent = { isClosedByXButton: false, selectedData: [{ OID: '3', Code: 'C', Name: 'N' }] };
      openTermLookup(modalService, spec, 'Title', 'Field').subscribe((terms) => {
        expect(terms).toEqual([{ OID: 3, Code: 'C', Name: 'N' }]);
        done();
      });
    });
  });

  // ─── processingErrorText ────────────────────────────────────────────────

  describe('processingErrorText', () => {
    const fallback = 'Something went wrong.';

    it('returns a quoted string body unwrapped', () => {
      const err = new HttpErrorResponse({ error: '"Bad request body."', status: 400 });
      expect(processingErrorText(err, fallback)).toBe('Bad request body.');
    });

    it('returns a plain (unquoted) string body as-is', () => {
      const err = new HttpErrorResponse({ error: 'Unquoted message.', status: 400 });
      expect(processingErrorText(err, fallback)).toBe('Unquoted message.');
    });

    it('returns the title of an object body', () => {
      const err = new HttpErrorResponse({ error: { title: 'Object title message.' }, status: 400 });
      expect(processingErrorText(err, fallback)).toBe('Object title message.');
    });

    it('returns a permission message for a 403 with no usable body', () => {
      const err = new HttpErrorResponse({ error: null, status: 403 });
      expect(processingErrorText(err, fallback)).toBe('You do not have permission to perform this action.');
    });

    it('returns the fallback for a non-403 with no usable body', () => {
      const err = new HttpErrorResponse({ error: null, status: 500 });
      expect(processingErrorText(err, fallback)).toBe(fallback);
    });

    it('returns the fallback when the body is a blank string', () => {
      const err = new HttpErrorResponse({ error: '   ', status: 500 });
      expect(processingErrorText(err, fallback)).toBe(fallback);
    });

    it('returns the fallback for a non-HttpErrorResponse error', () => {
      expect(processingErrorText(new Error('boom'), fallback)).toBe(fallback);
    });
  });
});
