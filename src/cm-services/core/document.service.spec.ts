import { DocumentService } from './document.service';
import { of } from 'rxjs';

describe('DocumentService', () => {
  let service: DocumentService;
  let api: jasmine.SpyObj<any>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiCoreService', ['documentCMHasList', 'getDocumentList']);
    service = new DocumentService(api);
  });

  it('emits correct length when hasList is true', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    api.getDocumentList.and.returnValue(of({ Items: [1, 2] }));

    service.DocumentCount({} as any).subscribe((count) => {
      expect(count).toBe(2);
    });
  });
  it('emits actual length when hasList = true and Items present', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    const items = ['a', 'b', 'c'];
    api.getDocumentList.and.returnValue(of({ Items: items }));

    service.DocumentCount({} as any).subscribe((count) => {
      expect(count).toBe(items.length);
      expect(service.documentLength).toBe(items.length);
    });
  });

  it('emits 0 when hasList = true but Items is null/undefined', async () => {
    api.documentCMHasList.and.returnValue(of(true));
    api.getDocumentList.and.returnValue(of({ Items: null }));

    service.DocumentCount({} as any).subscribe((count) => {
      expect(count).toBe(0);
      expect(service.documentLength).toBe(0);
    });
  });
});
