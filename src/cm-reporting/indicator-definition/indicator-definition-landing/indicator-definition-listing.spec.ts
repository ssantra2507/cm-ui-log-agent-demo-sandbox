import { BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictFilter, DictLookupResults, SmarTrackRules } from 'projects/cm-midas-api';
import { Observable, of, Subject } from 'rxjs';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { IndicatorListRow } from 'src/cm-model/indicator-definition';
import {
  ALL_STATUSES_KEY,
  ALL_TYPES_KEY,
  askIndicatorMessage,
  buildIndicatorFilterParameter,
  buildIndicatorSearch,
  hasIndicatorFilters,
  INDICATOR_LIST_COLUMNS,
  INDICATOR_LIST_DEFAULT_PAGE_SIZE,
  INDICATOR_LIST_PAGE_SIZES,
  INDICATOR_STATUS_FILTER_OPTIONS,
  INDICATOR_TYPE_FILTER_OPTIONS,
  indicatorListParameters,
  isActiveIndicatorRow,
  isManualIndicatorRow,
  NO_INDICATOR_FILTERS,
  stashIndicatorCopySource,
  stashIndicatorPreLoad,
  supportsActiveToggle,
  takeIndicatorCopySource,
  takeIndicatorPreLoad,
  toIndicatorRows,
} from './indicator-definition-listing';

const ALL_HEADERS = ['Description', 'Code', 'Type', 'Monitoring', 'Status', 'Last Modified'];

const row = (patch: Partial<IndicatorListRow> = {}): IndicatorListRow => ({
  OID: 1,
  Name: 'Falls',
  Code: 'F1',
  Type: 'Count',
  Monitoring: '',
  Status: 'Active',
  LastModified: '',
  ...patch,
});

const lookup = (dict: unknown[] | null, headers: string[] | undefined = ALL_HEADERS): DictLookupResults =>
  ({ ColumnHeaders: headers, Results: dict === null ? null : { Dict: dict } }) as unknown as DictLookupResults;

describe('indicator-definition-listing', () => {
  describe('constants', () => {
    it('should offer the page sizes with 25 as the default', () => {
      expect(INDICATOR_LIST_PAGE_SIZES).toEqual([10, 25, 50, 100]);
      expect(INDICATOR_LIST_DEFAULT_PAGE_SIZE).toBe(25);
    });

    it('should start the filter options with a real "all" key', () => {
      expect(INDICATOR_TYPE_FILTER_OPTIONS[0].key).toBe(ALL_TYPES_KEY);
      expect(INDICATOR_TYPE_FILTER_OPTIONS.map((o) => o.key)).toEqual(['all', 'C', 'S', 'R', 'D', 'M']);
      expect(INDICATOR_STATUS_FILTER_OPTIONS.map((o) => o.key)).toEqual([ALL_STATUSES_KEY, 'Active', 'Inactive']);
    });
  });

  describe('buildIndicatorSearch', () => {
    it('should list everything for a blank, "/" or "?" term', () => {
      expect(buildIndicatorSearch(null)).toBe('?');
      expect(buildIndicatorSearch(undefined)).toBe('?');
      expect(buildIndicatorSearch('   ')).toBe('?');
      expect(buildIndicatorSearch('/')).toBe('?');
      expect(buildIndicatorSearch(' ? ')).toBe('?');
    });

    it("should pass the user's own lookup syntax through", () => {
      expect(buildIndicatorSearch('[fall')).toBe('[fall');
      expect(buildIndicatorSearch('A[B')).toBe('A[B');
      expect(buildIndicatorSearch(']fall')).toBe(']fall');
    });

    it('should send any other text as a trimmed contains term', () => {
      expect(buildIndicatorSearch(' falls ')).toBe('[falls');
    });
  });

  describe('filters', () => {
    it('should report whether any filter is set', () => {
      expect(hasIndicatorFilters(NO_INDICATOR_FILTERS)).toBeFalse();
      expect(hasIndicatorFilters({ type: 'C', status: '' })).toBeTrue();
      expect(hasIndicatorFilters({ type: '', status: 'Active' })).toBeTrue();
    });

    it('should build the TypeCode^Status parameter', () => {
      expect(buildIndicatorFilterParameter({ type: 'C', status: 'Active' })).toBe('C^Active');
      expect(buildIndicatorFilterParameter({ type: 'C', status: '' })).toBe('C^');
      expect(buildIndicatorFilterParameter({ type: undefined, status: undefined } as never)).toBe('^');
    });
  });

  describe('indicatorListParameters', () => {
    it('should build the lookup parameters without SearchColumn or MaxToReturn by default', () => {
      expect(indicatorListParameters('fall', 25)).toEqual({
        Filter: DictFilter.IndicatorDefnList,
        FilterParameter: '^',
        DisplayFields: DictDisplayFields.IndicatorDefnList,
        Input: '[fall',
        SearchIndices: 'NameCode',
        PageSize: 25,
      });
    });

    it('should search by Name when the input is blank', () => {
      expect(indicatorListParameters('', 25).SearchIndices).toBe('Name');
    });

    it('should add MaxToReturn and the filters when given', () => {
      const params = indicatorListParameters('', 10, 500, { type: 'R', status: 'Inactive' });
      expect(params.MaxToReturn).toBe(500);
      expect(params.FilterParameter).toBe('R^Inactive');
      expect(params.Input).toBe('?');
    });

    it('should omit MaxToReturn for 0', () => {
      expect('MaxToReturn' in indicatorListParameters('', 10, 0)).toBeFalse();
    });
  });

  describe('toIndicatorRows', () => {
    let warn: jasmine.Spy;
    beforeEach(() => (warn = spyOn(console, 'warn')));

    it('should return no rows for a missing response or result set', () => {
      expect(toIndicatorRows(null)).toEqual([]);
      expect(toIndicatorRows(undefined)).toEqual([]);
      expect(toIndicatorRows(lookup(null))).toEqual([]);
      expect(toIndicatorRows({ ColumnHeaders: ALL_HEADERS } as DictLookupResults)).toEqual([]);
      expect(warn).not.toHaveBeenCalled();
    });

    it('should map the columns by header name', () => {
      const rows = toIndicatorRows(
        lookup([
          {
            OID: '7',
            DisplayValue: 'ignored',
            Description: 'Falls',
            Code: 'F1',
            Type: 'Count',
            Monitoring: 'Unit',
            Status: 'Active',
            'Last Modified': '1/2/2026',
          },
        ])
      );
      expect(rows).toEqual([
        { OID: 7, Name: 'Falls', Code: 'F1', Type: 'Count', Monitoring: 'Unit', Status: 'Active', LastModified: '1/2/2026' },
      ]);
    });

    it('should match keys spelled differently, by prefix, and render objects / nulls', () => {
      const [r] = toIndicatorRows(
        lookup([
          {
            OID: 3,
            description: 'Rate X',
            CODE: null,
            Type: { Name: 'Rate' },
            Monitoring: {},
            StatusText: 'Inactive',
            last_modified: 20260101,
          },
        ])
      );
      expect(r).toEqual({
        OID: 3,
        Name: 'Rate X',
        Code: '',
        Type: 'Rate',
        Monitoring: '',
        Status: 'Inactive',
        LastModified: '20260101',
      });
    });

    it('should fall back to DisplayValue for the name, and to defaults for a null entry', () => {
      const rows = toIndicatorRows(lookup([{ OID: 'x', DisplayValue: 'Shown' }, { OID: 2 }, null]));
      expect(rows[0].OID).toBe(0);
      expect(rows[0].Name).toBe('Shown');
      expect(rows[1].Name).toBe('');
      expect(rows[2]).toEqual({ OID: 0, Name: '', Code: '', Type: '', Monitoring: '', Status: '', LastModified: '' });
    });

    it('should use the fallback headers when the page omits them', () => {
      const rows = toIndicatorRows(lookup([{ OID: 1, Code: 'A' }], []), ALL_HEADERS);
      expect(rows[0].Code).toBe('A');
      expect(warn).not.toHaveBeenCalled();
    });

    it('should warn once per session for a column the server did not send', () => {
      toIndicatorRows(lookup([], ['Description', 'Code', 'Type', 'Monitoring', 'Status']));
      const first = warn.calls.count();
      expect(first).toBeLessThanOrEqual(1);
      if (first) {
        expect(warn.calls.mostRecent().args[0]).toContain('"Last Modified"');
      }
      toIndicatorRows(lookup([], ['Description', 'Code', 'Type', 'Monitoring', 'Status']));
      expect(warn.calls.count()).toBe(first);
    });
  });

  describe('row predicates', () => {
    it('should detect Manual Entry rows', () => {
      expect(isManualIndicatorRow(row({ Type: ' Manual Entry' }))).toBeTrue();
      expect(isManualIndicatorRow(row({ Type: 'manual' }))).toBeTrue();
      expect(isManualIndicatorRow(row({ Type: 'Count' }))).toBeFalse();
      expect(isManualIndicatorRow(row({ Type: undefined }))).toBeFalse();
      expect(isManualIndicatorRow(null)).toBeFalse();
    });

    it('should detect active rows', () => {
      expect(isActiveIndicatorRow(row({ Status: ' ACTIVE ' }))).toBeTrue();
      expect(isActiveIndicatorRow(row({ Status: 'Inactive' }))).toBeFalse();
      expect(isActiveIndicatorRow(row({ Status: undefined }))).toBeFalse();
      expect(isActiveIndicatorRow(undefined)).toBeFalse();
    });

    it('should support the active toggle only for Count, Sum and Days at Risk', () => {
      expect(supportsActiveToggle(row({ Type: 'Count' }))).toBeTrue();
      expect(supportsActiveToggle(row({ Type: 'Days at Risk' }))).toBeTrue();
      expect(supportsActiveToggle(row({ Type: 'Rate' }))).toBeFalse();
      expect(supportsActiveToggle(row({ Type: 'Manual Entry' }))).toBeFalse();
      expect(supportsActiveToggle(null)).toBeTrue();
    });
  });

  describe('INDICATOR_LIST_COLUMNS', () => {
    const column = (field: string) => INDICATOR_LIST_COLUMNS.find((c) => c.field === field);

    it('should show a dash for a blank monitoring level', () => {
      const value = column('Monitoring').value;
      expect(value(row({ Monitoring: 'Unit' }))).toBe('Unit');
      expect(value(row({ Monitoring: '  ' }))).toBe('—');
      expect(value(row({ Monitoring: undefined }))).toBe('—');
      expect(value(null)).toBe('—');
    });

    it('should colour the status tag', () => {
      const severity = column('Status').tagSeverity;
      expect(severity(' Active ', null)).toBe('success');
      expect(severity('Inactive', null)).toBe('primary');
      expect(severity(null, null)).toBe('primary');
    });

    it('should show a dash for a blank status', () => {
      expect(column('Status').emptyText).toBe('—');
    });

    it('should let the Monitoring and Status columns sort as text', () => {
      for (const field of ['Monitoring', 'Status']) {
        expect(column(field).sortable).withContext(field).not.toBe(false);
        expect(column(field).dataType).withContext(field).toBe('string');
      }
    });

    it('should sort Status on its trimmed text, a blank staying empty for emptyText', () => {
      const value = column('Status').value;
      expect(value(row({ Status: ' Inactive' }))).toBe('Inactive');
      expect(value(row({ Status: 'Active ' }))).toBe('Active');
      expect(value(row({ Status: '  ' }))).toBe('');
      expect(value(row({ Status: undefined }))).toBe('');
      expect(value(null)).toBe('');
    });
  });

  describe('copy source stash', () => {
    afterEach(() => sessionStorage.removeItem('IndicatorDefinitionCopy|901'));

    it('should hand a copy source over once', () => {
      stashIndicatorCopySource(901, { Name: 'Copy' } as SmarTrackRules);
      expect(takeIndicatorCopySource(901)).toEqual({ source: { Name: 'Copy' } as SmarTrackRules, from: null });
      expect(takeIndicatorCopySource(901)).toBeNull();
    });

    it('should hand over the indicator the copy came from', () => {
      stashIndicatorCopySource(901, { Name: 'Copy' } as SmarTrackRules, { OID: 7, Name: 'Falls', Code: 'FALL' });
      expect(takeIndicatorCopySource(901).from).toEqual({ OID: 7, Name: 'Falls', Code: 'FALL' });
    });

    it('should stash an empty source for a missing source', () => {
      stashIndicatorCopySource(901, null);
      expect(JSON.parse(sessionStorage.getItem('IndicatorDefinitionCopy|901'))).toEqual({ source: {}, from: null });
    });

    it('should return null for no nonce or a malformed entry', () => {
      expect(takeIndicatorCopySource(0)).toBeNull();
      sessionStorage.setItem('IndicatorDefinitionCopy|901', '{bad');
      expect(takeIndicatorCopySource(901)).toBeNull();
      expect(sessionStorage.getItem('IndicatorDefinitionCopy|901')).toBeNull();
    });
  });

  describe('pre-load stash', () => {
    afterEach(() => sessionStorage.removeItem('IndicatorDefinitionPreLoad|55'));

    it('should hand the pre-load over once', () => {
      stashIndicatorPreLoad(55, { lockId: 4, rule: null, readOnly: true });
      expect(takeIndicatorPreLoad(55)).toEqual({ lockId: 4, rule: null, readOnly: true });
      expect(takeIndicatorPreLoad(55)).toBeNull();
    });

    it('should return null for an invalid OID or a malformed entry', () => {
      expect(takeIndicatorPreLoad(0)).toBeNull();
      sessionStorage.setItem('IndicatorDefinitionPreLoad|55', 'not json');
      expect(takeIndicatorPreLoad(55)).toBeNull();
      expect(sessionStorage.getItem('IndicatorDefinitionPreLoad|55')).toBeNull();
    });
  });

  describe('askIndicatorMessage', () => {
    const buttons = [{ text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }];
    let show: jasmine.Spy;
    const service = (content: unknown, onHidden: Observable<unknown>) => {
      show = jasmine.createSpy('show').and.returnValue({ content, onHidden });
      return { show } as unknown as BsModalService;
    };

    it('should show a cm-message with escaped text and emit the pressed value', () => {
      const values: string[] = [];
      let completed = false;
      askIndicatorMessage(service({ value: 'ok' }, of(undefined)), 'Title', 'a < b', buttons).subscribe({
        next: (v) => values.push(v),
        complete: () => (completed = true),
      });
      expect(values).toEqual(['ok']);
      expect(completed).toBeTrue();
      const [component, options] = show.calls.mostRecent().args;
      expect(component).toBe(MessageComponent);
      expect(options.class).toBe('message-dialog');
      expect(options.ignoreBackdropClick).toBeTrue();
      expect(options.initialState).toEqual({
        title: 'Title',
        message: 'a &lt; b',
        icon: MessageIcon.warning,
        responseButtons: buttons,
      });
    });

    it('should use the given icon and emit blank for no content or no value', () => {
      const values: string[] = [];
      askIndicatorMessage(service(null, of(undefined)), 'T', 'm', buttons, MessageIcon.error).subscribe((v) => values.push(v));
      expect(show.calls.mostRecent().args[1].initialState.icon).toBe(MessageIcon.error);
      askIndicatorMessage(service({}, of(undefined)), 'T', 'm', buttons).subscribe((v) => values.push(v));
      expect(values).toEqual(['', '']);
    });

    it('should emit nothing after an unsubscribe before the dialog closes', () => {
      const hidden = new Subject<unknown>();
      const values: string[] = [];
      const sub = askIndicatorMessage(service({ value: 'ok' }, hidden), 'T', 'm', buttons).subscribe((v) => values.push(v));
      sub.unsubscribe();
      hidden.next(undefined);
      expect(values).toEqual([]);
      expect(hidden.observed).toBeFalse();
    });
  });
});
