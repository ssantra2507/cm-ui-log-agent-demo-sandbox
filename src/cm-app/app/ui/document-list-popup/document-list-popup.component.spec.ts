import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DocumentListPopupComponent } from './document-list-popup.component';

describe('DocumentListPopupComponent', () => {
  let component: DocumentListPopupComponent;
  let fixture: ComponentFixture<DocumentListPopupComponent>;

  const modalRefMock = {
    hide: jasmine.createSpy('hide'),
  };

  const cdMock = {
    detectChanges: jasmine.createSpy('detectChanges'),
    markForCheck: jasmine.createSpy('markForCheck'),
  };

  const sampleDocs = [
    { id: 1, name: 'Doc A', type: 'PDF' },
    { id: 2, name: 'Doc B', type: 'Word' },
    { id: 3, name: 'Doc C', type: 'Excel' },
  ];

  beforeEach(async () => {
    modalRefMock.hide.calls.reset();
    cdMock.markForCheck.calls.reset();

    await TestBed.configureTestingModule({
      imports: [DocumentListPopupComponent],
      providers: [
        { provide: BsModalRef, useValue: modalRefMock },
        { provide: ChangeDetectorRef, useValue: cdMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(DocumentListPopupComponent, {
        set: { imports: [], schemas: [NO_ERRORS_SCHEMA] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DocumentListPopupComponent);
    component = fixture.componentInstance;

    // Inject the mock ChangeDetectorRef into the component
    component['cd'] = cdMock as any;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have default modalData', () => {
      expect(component.modalData.popupTitle).toBe('');
      expect(component.modalData.actionBtnText).toBe('');
      expect(component.modalData.documents).toEqual([]);
      expect(component.modalData.docAddedList).toEqual([]);
      expect(component.modalData.action).toBe('');
    });

    it('should have empty selectedDocuments and selectedRows', () => {
      expect(component.selectedDocuments).toEqual([]);
      expect(component.selectedRows).toEqual([]);
    });

    it('should have default pageSize and currentPage', () => {
      expect(component.pageSize).toBe(10);
      expect(component.currentPage).toBe(0);
    });

    it('should have empty cols', () => {
      expect(component.cols).toEqual([]);
    });

    it('should initialize private selectedRowsSet as empty', () => {
      expect(component['selectedRowsSet'].size).toBe(0);
    });
  });

  describe('@Input/@Output BINDINGS', () => {
    it('should have submitClicked EventEmitter', () => {
      expect(component.submitClicked).toBeTruthy();
    });

    it('should accept modalData input', () => {
      component.modalData = {
        popupTitle: 'Test Title',
        actionBtnText: 'Test Button',
        documents: sampleDocs,
        docAddedList: [1],
        action: 'download',
      };
      expect(component.modalData.popupTitle).toBe('Test Title');
    });
  });

  describe('ngOnInit', () => {
    it('should generate columns from documents', () => {
      component.modalData.documents = [...sampleDocs];
      component.ngOnInit();
      expect(component.cols.length).toBe(2); // name, type (id excluded)
      expect(component.cols.find((c) => c.field === 'name')).toBeTruthy();
      expect(component.cols.find((c) => c.field === 'type')).toBeTruthy();
    });

    it('should not include id in columns', () => {
      component.modalData.documents = [...sampleDocs];
      component.ngOnInit();
      expect(component.cols.find((c) => c.field === 'id')).toBeUndefined();
    });

    it('should handle empty documents array', () => {
      component.modalData.documents = [];
      component.ngOnInit();
      expect(component.cols).toEqual([]);
    });
  });

  describe('generateColumnsFromData (private)', () => {
    it('should set cols to empty when arr is null', () => {
      component['generateColumnsFromData'](null);
      expect(component.cols).toEqual([]);
    });

    it('should set cols to empty when arr is empty', () => {
      component['generateColumnsFromData']([]);
      expect(component.cols).toEqual([]);
    });

    it('should set cols to empty when arr is undefined', () => {
      component['generateColumnsFromData'](undefined);
      expect(component.cols).toEqual([]);
    });

    it('should skip null items in array', () => {
      component['generateColumnsFromData']([null, { name: 'test' }]);
      expect(component.cols.length).toBe(1);
      expect(component.cols[0].field).toBe('name');
    });

    it('should skip undefined items in array', () => {
      component['generateColumnsFromData']([undefined, { name: 'test' }]);
      expect(component.cols.length).toBe(1);
      expect(component.cols[0].field).toBe('name');
    });

    it('should skip non-object items in array', () => {
      component['generateColumnsFromData'](['string', 123, true, { name: 'test' }]);
      expect(component.cols.length).toBe(1);
      expect(component.cols[0].field).toBe('name');
    });

    it('should deduplicate keys across multiple items', () => {
      component['generateColumnsFromData']([
        { name: 'A', type: 'X' },
        { name: 'B', status: 'Y' },
      ]);
      expect(component.cols.length).toBe(3); // name, type, status
    });

    it('should map keys to field and header', () => {
      component['generateColumnsFromData']([{ title: 'Test' }]);
      expect(component.cols[0]).toEqual({ field: 'title', header: 'title' });
    });

    it('should exclude id field from columns', () => {
      component['generateColumnsFromData']([{ id: 1, name: 'Test', type: 'PDF' }]);
      expect(component.cols.find((c) => c.field === 'id')).toBeUndefined();
      expect(component.cols.length).toBe(2);
    });
  });

  describe('pagedDocuments GETTER', () => {
    beforeEach(() => {
      // Create 15 docs to test pagination
      component.modalData.documents = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Doc ${i + 1}`,
      }));
      component.pageSize = 10;
    });

    it('should return first page of documents', () => {
      component.currentPage = 0;
      expect(component.pagedDocuments.length).toBe(10);
      expect(component.pagedDocuments[0].id).toBe(1);
      expect(component.pagedDocuments[9].id).toBe(10);
    });

    it('should return second page with remaining documents', () => {
      component.currentPage = 1;
      expect(component.pagedDocuments.length).toBe(5);
      expect(component.pagedDocuments[0].id).toBe(11);
      expect(component.pagedDocuments[4].id).toBe(15);
    });

    it('should return empty when currentPage is beyond data', () => {
      component.currentPage = 5;
      expect(component.pagedDocuments.length).toBe(0);
    });

    it('should handle page 0 correctly', () => {
      component.currentPage = 0;
      const paged = component.pagedDocuments;
      expect(paged.length).toBe(10);
      expect(paged[0].id).toBe(1);
    });

    it('should calculate slice correctly for different page sizes', () => {
      component.pageSize = 5;
      component.currentPage = 2;
      const paged = component.pagedDocuments;
      expect(paged.length).toBe(5);
      expect(paged[0].id).toBe(11);
    });
  });

  describe('formatHeader', () => {
    it('should replace underscores with spaces', () => {
      expect(component.formatHeader('some_header_name')).toBe('some header name');
    });

    it('should replace multiple consecutive underscores', () => {
      expect(component.formatHeader('header__name')).toBe('header  name');
    });

    it('should return same string when no underscores', () => {
      expect(component.formatHeader('header')).toBe('header');
    });

    it('should handle empty string', () => {
      expect(component.formatHeader('')).toBe('');
    });

    it('should handle string with only underscores', () => {
      expect(component.formatHeader('___')).toBe('   ');
    });
  });

  describe('isAllSelected', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.pageSize = 10;
      component.currentPage = 0;
      component['selectedRowsSet'].clear();
    });

    it('should return true when all paged doc IDs are in selectedRowsSet', () => {
      sampleDocs.forEach((doc) => component['selectedRowsSet'].add(doc.id));
      expect(component.isAllSelected()).toBeTrue();
    });

    it('should return false when not all paged docs are selected', () => {
      component['selectedRowsSet'].add(sampleDocs[0].id);
      expect(component.isAllSelected()).toBeFalse();
    });

    it('should return false when no documents on page', () => {
      component.modalData.documents = [];
      expect(component.isAllSelected()).toBeFalse();
    });

    it('should return false when selectedRowsSet is empty', () => {
      expect(component.isAllSelected()).toBeFalse();
    });

    it('should return true only when every paged document ID is in the set', () => {
      component['selectedRowsSet'].add(sampleDocs[0].id);
      component['selectedRowsSet'].add(sampleDocs[1].id);
      expect(component.isAllSelected()).toBeFalse();
      component['selectedRowsSet'].add(sampleDocs[2].id);
      expect(component.isAllSelected()).toBeTrue();
    });
  });

  describe('isIndeterminate', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.pageSize = 10;
      component.currentPage = 0;
      component['selectedRowsSet'].clear();
    });

    it('should return true when some but not all are selected', () => {
      component['selectedRowsSet'].add(sampleDocs[0].id);
      expect(component.isIndeterminate()).toBeTrue();
    });

    it('should return true when two out of three are selected', () => {
      component['selectedRowsSet'].add(sampleDocs[0].id);
      component['selectedRowsSet'].add(sampleDocs[1].id);
      expect(component.isIndeterminate()).toBeTrue();
    });

    it('should return false when all are selected', () => {
      sampleDocs.forEach((doc) => component['selectedRowsSet'].add(doc.id));
      expect(component.isIndeterminate()).toBeFalse();
    });

    it('should return false when none are selected', () => {
      expect(component.isIndeterminate()).toBeFalse();
    });

    it('should return false when selectedCount is 0', () => {
      component['selectedRowsSet'].clear();
      expect(component.isIndeterminate()).toBeFalse();
    });

    it('should return false when selectedCount equals page length', () => {
      sampleDocs.forEach((doc) => component['selectedRowsSet'].add(doc.id));
      expect(component.isIndeterminate()).toBeFalse();
    });
  });

  describe('toggleSelectAll', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.pageSize = 10;
      component.currentPage = 0;
      component.selectedDocuments = [];
      component.selectedRows = [];
      component['selectedRowsSet'].clear();
      cdMock.markForCheck.calls.reset();
    });

    it('should select all paged documents when checked', () => {
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(3);
      expect(component.selectedRows).toEqual([1, 2, 3]);
      expect(component['selectedRowsSet'].size).toBe(3);
    });

    it('should not duplicate already selected documents', () => {
      component['selectedRowsSet'].add(1);
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(3);
      expect(component.selectedRows.length).toBe(3);
      expect(component['selectedRowsSet'].size).toBe(3);
    });

    it('should deselect all paged documents when unchecked', () => {
      sampleDocs.forEach((doc) => {
        component['selectedRowsSet'].add(doc.id);
      });
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
      expect(component['selectedRowsSet'].size).toBe(0);
    });

    it('should not remove docs not on current page when unchecking', () => {
      component['selectedRowsSet'].add(1);
      component['selectedRowsSet'].add(99);
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      // ID 99 is not in pagedDocuments, so it stays
      expect(component['selectedRowsSet'].has(99)).toBeTrue();
      expect(component.selectedRows).toContain(99);
    });

    it('should call markForCheck after selecting all', () => {
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(cdMock.markForCheck).toHaveBeenCalledTimes(1);
    });

    it('should call markForCheck after deselecting all', () => {
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(cdMock.markForCheck).toHaveBeenCalledTimes(1);
    });

    it('should sync arrays with set when checking', () => {
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedRows.length).toBe(component['selectedRowsSet'].size);
      expect(component.selectedDocuments.length).toBe(3);
    });

    it('should sync arrays with set when unchecking', () => {
      sampleDocs.forEach((doc) => {
        component['selectedRowsSet'].add(doc.id);
      });
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedRows.length).toBe(component['selectedRowsSet'].size);
      expect(component.selectedDocuments.length).toBe(0);
    });

    it('should handle checking when all docs already selected', () => {
      sampleDocs.forEach((doc) => {
        component['selectedRowsSet'].add(doc.id);
      });
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component['selectedRowsSet'].size).toBe(3);
    });

    it('should handle unchecking when no docs selected', () => {
      component.modalData.documents = [...sampleDocs];
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component['selectedRowsSet'].size).toBe(0);
    });

    it('should add doc IDs to Set when not already present (isChecked branch)', () => {
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      sampleDocs.forEach((doc) => {
        expect(component['selectedRowsSet'].has(doc.id)).toBeTrue();
      });
    });

    it('should delete doc IDs from Set when unchecking', () => {
      sampleDocs.forEach((doc) => component['selectedRowsSet'].add(doc.id));
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      sampleDocs.forEach((doc) => {
        expect(component['selectedRowsSet'].has(doc.id)).toBeFalse();
      });
    });
  });

  describe('toggleSelection', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.selectedDocuments = [];
      component.selectedRows = [];
      component['selectedRowsSet'].clear();
      cdMock.markForCheck.calls.reset();
    });

    it('should add document ID when not in Set', () => {
      const doc = sampleDocs[0];
      component.toggleSelection(doc);
      expect(component['selectedRowsSet'].has(doc.id)).toBeTrue();
      expect(component.selectedRows).toContain(doc.id);
      expect(component.selectedDocuments.length).toBe(1);
    });

    it('should remove document ID when already in Set', () => {
      const doc = sampleDocs[0];
      component['selectedRowsSet'].add(doc.id);
      component.toggleSelection(doc);
      expect(component['selectedRowsSet'].has(doc.id)).toBeFalse();
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });

    it('should call markForCheck after adding', () => {
      const doc = sampleDocs[0];
      component.toggleSelection(doc);
      expect(cdMock.markForCheck).toHaveBeenCalledTimes(1);
    });

    it('should call markForCheck after removing', () => {
      const doc = sampleDocs[0];
      component['selectedRowsSet'].add(doc.id);
      component.toggleSelection(doc);
      expect(cdMock.markForCheck).toHaveBeenCalledTimes(1);
    });

    it('should sync arrays with set after adding', () => {
      const doc = sampleDocs[0];
      component.toggleSelection(doc);
      expect(component.selectedRows.length).toBe(1);
      expect(component.selectedRows[0]).toBe(doc.id);
      expect(component.selectedDocuments.length).toBe(1);
    });

    it('should sync arrays with set after removing', () => {
      const doc = sampleDocs[0];
      component['selectedRowsSet'].add(doc.id);
      component.toggleSelection(doc);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });

    it('should handle multiple toggles correctly', () => {
      const doc = sampleDocs[0];
      component.toggleSelection(doc);
      expect(component['selectedRowsSet'].has(doc.id)).toBeTrue();
      component.toggleSelection(doc);
      expect(component['selectedRowsSet'].has(doc.id)).toBeFalse();
      component.toggleSelection(doc);
      expect(component['selectedRowsSet'].has(doc.id)).toBeTrue();
    });

    it('should maintain consistency between Set and arrays', () => {
      const doc1 = sampleDocs[0];
      const doc2 = sampleDocs[1];
      component.toggleSelection(doc1);
      component.toggleSelection(doc2);
      expect(component.selectedRows.length).toBe(component['selectedRowsSet'].size);
      expect(component.selectedDocuments.length).toBe(2);
    });
  });

  describe('isDocumentSelected', () => {
    beforeEach(() => {
      component['selectedRowsSet'].clear();
    });

    it('should return true when document is in Set', () => {
      const doc = { id: 1, name: 'Test' };
      component['selectedRowsSet'].add(doc.id);
      expect(component.isDocumentSelected(doc)).toBeTrue();
    });

    it('should return false when document is not in Set', () => {
      const doc = { id: 1, name: 'Test' };
      expect(component.isDocumentSelected(doc)).toBeFalse();
    });

    it('should return false when Set is empty', () => {
      const doc = { id: 1, name: 'Test' };
      expect(component.isDocumentSelected(doc)).toBeFalse();
    });

    it('should work correctly for documents with same ID regardless of object reference', () => {
      const doc1 = { id: 1, name: 'Test' };
      const doc2 = { id: 1, name: 'Test Updated' };
      component['selectedRowsSet'].add(doc1.id);
      expect(component.isDocumentSelected(doc1)).toBeTrue();
      expect(component.isDocumentSelected(doc2)).toBeTrue();
    });
  });

  describe('onPageChange', () => {
    it('should set currentPage from event detail page minus 1', () => {
      component.onPageChange({ detail: { page: 3 } });
      expect(component.currentPage).toBe(2);
    });

    it('should default to page 0 when detail.page is undefined', () => {
      component.onPageChange({ detail: {} });
      expect(component.currentPage).toBe(0); // (1) - 1 = 0 via ?? 1
    });

    it('should default to page 0 when detail is undefined', () => {
      component.onPageChange({});
      expect(component.currentPage).toBe(0);
    });

    it('should handle page 1 correctly', () => {
      component.onPageChange({ detail: { page: 1 } });
      expect(component.currentPage).toBe(0);
    });

    it('should handle large page numbers', () => {
      component.onPageChange({ detail: { page: 100 } });
      expect(component.currentPage).toBe(99);
    });
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should call hide exactly once', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalledTimes(1);
    });
  });

  describe('addToDocumentList', () => {
    it('should emit selectedRows via submitClicked', () => {
      spyOn(component.submitClicked, 'emit');
      component.selectedRows = [1, 3, 5];
      component.addToDocumentList();
      expect(component.submitClicked.emit).toHaveBeenCalledWith([1, 3, 5]);
    });

    it('should hide the modal', () => {
      component.addToDocumentList();
      expect(modalRefMock.hide).toHaveBeenCalled();
    });

    it('should emit empty array when no rows selected', () => {
      spyOn(component.submitClicked, 'emit');
      component.selectedRows = [];
      component.addToDocumentList();
      expect(component.submitClicked.emit).toHaveBeenCalledWith([]);
    });

    it('should emit then hide in correct order', () => {
      const emitSpy = spyOn(component.submitClicked, 'emit');
      component.selectedRows = [1, 2];
      component.addToDocumentList();
      expect(emitSpy).toHaveBeenCalledBefore(modalRefMock.hide as any);
    });
  });

  describe('INTEGRATION TESTS', () => {
    it('should maintain consistency when selecting and deselecting across pages', () => {
      component.modalData.documents = Array.from({ length: 15 }, (_, i) => ({
        id: i + 1,
        name: `Doc ${i + 1}`,
      }));
      component.pageSize = 10;
      component.currentPage = 0;

      // Select all on page 1
      const selectEvent = { target: { checked: true } } as any;
      component.toggleSelectAll(selectEvent);
      expect(component.selectedRows.length).toBe(10);

      // Go to page 2
      component.currentPage = 1;
      // Select all on page 2
      component.toggleSelectAll(selectEvent);
      expect(component.selectedRows.length).toBe(15);

      // Deselect all on page 2
      const deselectEvent = { target: { checked: false } } as any;
      component.toggleSelectAll(deselectEvent);
      expect(component.selectedRows.length).toBe(10); // Only page 1 remains
    });

    it('should handle individual selection after select all', () => {
      component.modalData.documents = [...sampleDocs];
      component.currentPage = 0;

      // Select all
      const selectAllEvent = { target: { checked: true } } as any;
      component.toggleSelectAll(selectAllEvent);
      expect(component.selectedRows.length).toBe(3);

      // Deselect one
      component.toggleSelection(sampleDocs[1]);
      expect(component.selectedRows.length).toBe(2);
      expect(component.selectedRows).not.toContain(2);
    });
  });
});
