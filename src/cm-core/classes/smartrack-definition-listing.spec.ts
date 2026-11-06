import { EventEmitter } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictLookupResults } from 'projects/cm-midas-api';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';

import {
  askSmarTrackMessage,
  buildSmarTrackFilterParameter,
  buildSmarTrackSearch,
  mapSmarTrackListRows,
  SMARTRACK_ALL_STATUSES_KEY,
  SMARTRACK_ALL_TYPES_KEY,
  SMARTRACK_STATUS_FILTER_OPTIONS,
  smarTrackStatusSeverity,
  stashSessionValue,
  takeSessionValue,
} from './smartrack-definition-listing';

interface Row {
  OID: number;
  Name: string;
  Code: string;
  LastModified: string;
}

const FIELDS: Readonly<Record<string, keyof Row>> = { Name: 'Name', Code: 'Code', 'Last Modified': 'LastModified' };
const empty = (): Row => ({ OID: 0, Name: '', Code: '', LastModified: '' });

describe('smartrack-definition-listing', () => {
  describe('buildSmarTrackSearch', () => {
    it('lists everything for blank, ? and /', () => {
      expect(buildSmarTrackSearch('')).toBe('?');
      expect(buildSmarTrackSearch(null)).toBe('?');
      expect(buildSmarTrackSearch(' ? ')).toBe('?');
      expect(buildSmarTrackSearch('/')).toBe('?');
    });

    it('sends plain text as a contains term', () => {
      expect(buildSmarTrackSearch(' falls ')).toBe('[falls');
    });

    it('passes the user\'s own grammar through', () => {
      expect(buildSmarTrackSearch('A[B')).toBe('A[B');
      expect(buildSmarTrackSearch(']like')).toBe(']like');
    });
  });

  describe('filters', () => {
    it('builds TypeCode^Status', () => {
      expect(buildSmarTrackFilterParameter({ type: 'W', status: '' })).toBe('W^');
      expect(buildSmarTrackFilterParameter({ type: '', status: 'Active' })).toBe('^Active');
      expect(buildSmarTrackFilterParameter({ type: '', status: '' })).toBe('^');
    });

    it('offers all / Active / Inactive with a real "all" key', () => {
      expect(SMARTRACK_ALL_TYPES_KEY).toBe('all');
      expect(SMARTRACK_STATUS_FILTER_OPTIONS.map((o) => o.key)).toEqual([SMARTRACK_ALL_STATUSES_KEY, 'Active', 'Inactive']);
    });

    it('maps Active to success and anything else to primary', () => {
      expect(smarTrackStatusSeverity(' active ')).toBe('success');
      expect(smarTrackStatusSeverity('Inactive')).toBe('primary');
      expect(smarTrackStatusSeverity(null)).toBe('primary');
    });
  });

  describe('mapSmarTrackListRows', () => {
    let warn: jasmine.Spy;
    beforeEach(() => (warn = spyOn(console, 'warn')));

    it('maps by header name, tolerating spelling differences, and falls back to DisplayValue for Name', () => {
      const response = {
        ColumnHeaders: ['Name', 'Code', 'Last Modified'],
        Results: {
          Dict: [
            { OID: '7', Name: 'Falls', Code: 'F1', LastModified: '1/2/2026' },
            { OID: 8, DisplayValue: 'Shown', Code: { Name: 'Obj' } },
          ],
        },
      } as unknown as DictLookupResults;
      expect(mapSmarTrackListRows<Row>(response, FIELDS, empty)).toEqual([
        { OID: 7, Name: 'Falls', Code: 'F1', LastModified: '1/2/2026' },
        { OID: 8, Name: 'Shown', Code: 'Obj', LastModified: '' },
      ]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('uses the fallback headers and warns once per screen for a missing column', () => {
      const response = { Results: { Dict: [] } } as unknown as DictLookupResults;
      mapSmarTrackListRows<Row>(response, FIELDS, empty, ['Name', 'Code'], 'Spec listing A');
      mapSmarTrackListRows<Row>(response, FIELDS, empty, ['Name', 'Code'], 'Spec listing A');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.calls.mostRecent().args[0]).toContain('Spec listing A');
    });

    it('returns no rows for an empty response', () => {
      expect(mapSmarTrackListRows<Row>(null, FIELDS, empty)).toEqual([]);
    });
  });

  describe('session hand-off', () => {
    afterEach(() => sessionStorage.removeItem('SpecPrefix|3'));

    it('stashes and takes a value once', () => {
      stashSessionValue('SpecPrefix|', 3, { a: 1 });
      expect(takeSessionValue<{ a: number }>('SpecPrefix|', 3)).toEqual({ a: 1 });
      expect(takeSessionValue('SpecPrefix|', 3)).toBeNull();
    });

    it('drops a malformed value', () => {
      sessionStorage.setItem('SpecPrefix|3', '{bad');
      expect(takeSessionValue('SpecPrefix|', 3)).toBeNull();
      expect(sessionStorage.getItem('SpecPrefix|3')).toBeNull();
    });
  });

  describe('askSmarTrackMessage', () => {
    it('opens a cm-message and emits the pressed button value', () => {
      const onHidden = new EventEmitter<void>();
      const ref = { content: { value: 'yes' }, onHidden };
      const modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
      modalService.show.and.returnValue(ref as never);
      let value = '';
      askSmarTrackMessage(modalService, 'Midas', 'Proceed?', [], MessageIcon.info).subscribe((v) => (value = v));
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(modalService.show.calls.mostRecent().args[1].ignoreBackdropClick).toBeTrue();
      onHidden.emit();
      expect(value).toBe('yes');
    });
  });
});
