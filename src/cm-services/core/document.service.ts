import { ChangeDetectorRef, Injectable } from '@angular/core';
import { UntypedFormArray } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  ReporTrackDocumentListQuery,
  ReporTrackDocumentList,
  DocumentListService,
  DocumentCMDocListUIUXDto,
  MidasFunctions,
  DocumentCMDocListUIUXResponse,
} from 'projects/cm-midas-api';
import { map, Observable, of } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  constructor(private apiCoreService: ApiCoreService, private documentListService: DocumentListService) {}

  public uiAllCMDocsLUSet(WordDocsOnly: boolean, bInclInquiry: boolean): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.allCMDocsLUSet(WordDocsOnly, bInclInquiry);
  }

  public getFunctionCode(functionString: string): Observable<string> {
    return this.documentListService.reporTrackFunctionCodeGet(JSON.stringify(functionString));
  }

  public uIReporTrackLetterModuleLUBuild(bInclInquiry: boolean): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.reporTrackLetterModuleLUBuild(bInclInquiry);
  }
  public uIDocumentGroupLUSet(bInclInquiry: boolean): Observable<boolean> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentGroupLUSet(bInclInquiry);
  }

  public documentCount(Item: ReporTrackDocumentListQuery, moduleFunctionCode?: MidasFunctions): Observable<number> {
    const { FunctionCode, EncounterOID = 0, PatientOID = 0 } = Item ?? {};

    if (moduleFunctionCode !== 'CMDL') {
      const shouldReturnZero =
        (FunctionCode === 'EE' && (EncounterOID === 0 || Number(PatientOID) === 0)) ||
        (FunctionCode === 'REG' && Number(PatientOID) === 0);

      if (shouldReturnZero) {
        return of(0);
      }
    }
    return this.apiCoreService.documentCMDocListGetCount(Item);
  }
  public documentgroupCount(Item: ReporTrackDocumentListQuery): Observable<number> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentListFromGroupCount(Item);
  }
  public documentGenerateList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentList> {
    return this.apiCoreService.getDocumentList(Item).pipe(
      map((response) => {
        return response;
      })
    );
  }

  public documentGenerateGroupList(Item: ReporTrackDocumentListQuery): Observable<ReporTrackDocumentList> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return this.documentListService.documentSeekerListFromGroup(Item);
  }

  public documentCMDocListUIUX(item: DocumentCMDocListUIUXDto): Observable<DocumentCMDocListUIUXResponse> {
    return this.documentListService.documentCMDocListUIUX(item);
  }

  public refreshDocumentCount(
    formArray: UntypedFormArray,
    cdRef: ChangeDetectorRef,
    valueData?: ReporTrackDocumentListQuery,
    countOfList?: (value: ReporTrackDocumentListQuery) => void
  ): number {
    let documentLength = 0;
    if (formArray) {
      documentLength = formArray.length;
      cdRef.markForCheck();
      cdRef.detectChanges();
    }
    if (valueData && countOfList) {
      countOfList(valueData);
    }
    return documentLength;
  }
}
