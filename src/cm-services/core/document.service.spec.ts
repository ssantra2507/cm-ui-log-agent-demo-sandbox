import { DocumentService } from './document.service';
import { of } from 'rxjs';

describe('DocumentService', () => {
  let service: DocumentService;
  let api: jasmine.SpyObj<any>;
  let apiGroupCount: jasmine.SpyObj<any>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiCoreService', ['documentCMHasList', 'getDocumentList']);
    apiGroupCount = jasmine.createSpyObj('DocumentListService', ['documentListFromGroupCount']);
  });

  it('emits correct PageCount when hasList is true', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    api.getDocumentList.and.returnValue(of({ PageCount: 5 }));

    service.documentCount({} as any).subscribe((count) => {
      expect(count).toBe(5);
    });
  });
  it('emits correct PageCount when hasList is true', async () => {
    apiGroupCount.documentListFromGroupCount.and.returnValue(of({ PageCount: 5 }));
    service.documentgroupCount({} as any).subscribe((count) => {
      expect(count).toBe(5);
    });
  });
  it('emits actual PageCount when hasList = true and PageCount present', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    const pageCount = 10;
    api.getDocumentList.and.returnValue(of({ PageCount: pageCount }));

    service.documentCount({} as any).subscribe((count) => {
      expect(count).toBe(pageCount);
    });
  });

  it('emits 0 when hasList = true but PageCount is null/undefined', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    api.getDocumentList.and.returnValue(of({ PageCount: null }));

    service.documentCount({} as any).subscribe((count) => {
      expect(count).toBe(0);
    });
  });
});
