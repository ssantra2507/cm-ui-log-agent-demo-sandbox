import { HttpErrorResponse } from '@angular/common/http';
import { DictLookupResults, DictTerm } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { LookupSpec } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { DictRef } from '../models/rule-indicator-processing-tab';

/**
 * Opens the shared multi-select dictionary lookup (`cm-app-dictlookup-select-value`, T0.8) for one grid and
 * resolves to the picked terms — `[]` when the user closes it with ✕ or Cancel.
 *
 * The standalone `DictlookupSelectValueComponent` is used rather than the `cm-dictionary` modal because the
 * latter hard-codes `dictName = SmarTrackRules` (`dictlookup.component.ts:166`); this one passes the
 * dictionary and filter straight to `DictLookupExecute`. `ignoreList` must be an array (the component reads
 * `ignoreList[0]`), and it is left empty on purpose: entries listed there are pre-checked and re-returned by
 * `save()`, so duplicate terms are rejected by the caller instead (D-33).
 *
 * The lookup returns OIDs as strings (`parseRowForDisplay`), so every OID is coerced to a number here.
 *
 * `addlParams.PageSize` (user feedback — remove pagination, load every result and scroll instead):
 * `DictlookupSelectValueComponent` only shows its pager when the server's own `PageCount` is greater
 * than 1 — a request-side knob, not something a CSS override on this modal could ever reach. 5000 covers
 * every RIP dictionary this lookup is used against (even the biggest, Worklists, tops out in the low
 * hundreds), so in practice `PageCount` is always 1 and the pager never renders; results beyond what
 * fits on screen are reachable by scrolling the grid itself (`.page-content`'s own `overflow: auto`),
 * same as the user's own second-choice fix.
 *
 * `emptyResults` (user feedback — Modify Job Queue's Indicator-based Rules): the lookup still opens the
 * same way, but is handed an empty local dataset (`localDataSearch`) instead of a `dictionary` to query,
 * so it shows "No results found." rather than ever hitting the server for this one case. `PageCount: 1` is
 * part of that empty payload, not an afterthought: `loadLocalData()` (the `localDataSearch` branch) never
 * touches `paging`, so without it the pager's own `[hidden]` check falls through to `paging.TotalBatches`
 * — left `undefined` from the component's own `{} as Paging` default — and `undefined <= 1` is `false`,
 * which would show a broken, data-less pager. `data.PageCount <= 1` is the same check's first clause, so
 * setting it hides the pager the same way an everyday one-page dictionary search already does.
 */
export const openTermLookup = (
  modalService: BsModalService,
  spec: LookupSpec,
  title: string,
  fieldLabel: string,
  emptyResults = false
): Observable<DictRef[]> => {
  const emptyData: DictLookupResults = { Title: title, Results: [], ColumnHeaders: [], PageCount: 1 };
  const modalOptions = Utilities.getModalOptions<DictlookupSelectValueComponent>(
    {
      ...(emptyResults
        ? { localDataSearch: true, data: emptyData }
        : { dictionary: spec.dictionary, filter: spec.filter, functionCode: spec.functionCode }),
      title,
      lookuptitle: title,
      fieldLabelText: fieldLabel,
      selectionMode: 'multiple',
      ignoreList: [],
      searchSelectors: ['Description', 'Code'],
    },
    'dictionary-lookup-modal rule-indicator-dictionary-lookup-modal',
    false
  );
  const modalRef = modalService.show(DictlookupSelectValueComponent, modalOptions);
  // The ref's own hide event, not the service-wide one: the lookup can open a nested Indicator details
  // modal, and that modal closing must not be read as the lookup closing.
  const hidden$ = (modalRef?.onHidden ?? modalService.onHidden) as Observable<unknown>;
  return hidden$.pipe(
    take(1),
    map(() => {
      const content = modalRef?.content;
      if (!content || content.isClosedByXButton !== false) {
        return [];
      }
      return (content.selectedData ?? [])
        .map((term: DictTerm) => ({ OID: Number(term?.OID) || 0, Code: term?.Code ?? '', Name: term?.Name ?? '' }))
        .filter((term: DictRef) => term.OID > 0);
    })
  );
};

/**
 * The text to show for a failed processing call. The server's 400 / 403 body (a plain string from
 * `BadRequest("...")`) is surfaced as-is; otherwise a generic line.
 */
export const processingErrorText = (err: unknown, fallback: string): string => {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as unknown;
    if (typeof body === 'string' && body.trim()) {
      const text = body.trim();
      return text.startsWith('"') && text.endsWith('"') ? text.slice(1, -1) : text;
    }
    if (body && typeof body === 'object' && typeof (body as { title?: string }).title === 'string') {
      return (body as { title: string }).title;
    }
    if (err.status === 403) {
      return 'You do not have permission to perform this action.';
    }
  }
  return fallback;
};
