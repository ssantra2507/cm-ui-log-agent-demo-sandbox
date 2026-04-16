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
  });

  describe('@Input/@Output BINDINGS', () => {
    it('should have submitClicked EventEmitter', () => {
      expect(component.submitClicked).toBeTruthy();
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

    it('should skip non-object items in array', () => {
      component['generateColumnsFromData']([null, undefined, 'string', { name: 'test' }]);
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
  });

  describe('pagedDocuments', () => {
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
      expect(component.pagedDocuments.length as number).toBe(10);
    });

    it('should return second page with remaining documents', () => {
      component.currentPage = 1;
      expect(component.pagedDocuments.length as number).toBe(5);
    });

    it('should return empty when currentPage is beyond data', () => {
      component.currentPage = 5;
      expect(component.pagedDocuments.length as number).toBe(0);
    });
  });

  describe('formatHeader', () => {
    it('should replace underscores with spaces', () => {
      expect(component.formatHeader('some_header_name')).toBe('some header name');
    });

    it('should return same string when no underscores', () => {
      expect(component.formatHeader('header')).toBe('header');
    });

    it('should handle empty string', () => {
      expect(component.formatHeader('')).toBe('');
    });
  });

  describe('isAllSelected', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.pageSize = 10;
      component.currentPage = 0;
    });

    it('should return true when all paged docs are selected', () => {
      component.selectedDocuments = [...sampleDocs];
      expect(component.isAllSelected()).toBeTrue();
    });

    it('should return false when not all paged docs are selected', () => {
      component.selectedDocuments = [sampleDocs[0]];
      expect(component.isAllSelected()).toBeFalse();
    });

    it('should return false when no documents on page', () => {
      component.modalData.documents = [];
      expect(component.isAllSelected()).toBeFalse();
    });
  });

  describe('isIndeterminate', () => {
    beforeEach(() => {
      component.modalData.documents = [...sampleDocs];
      component.pageSize = 10;
      component.currentPage = 0;
    });

    it('should return true when some but not all are selected', () => {
      component.selectedDocuments = [sampleDocs[0]];
      expect(component.isIndeterminate()).toBeTrue();
    });

    it('should return false when all are selected', () => {
      component.selectedDocuments = [...sampleDocs];
      expect(component.isIndeterminate()).toBeFalse();
    });

    it('should return false when none are selected', () => {
      component.selectedDocuments = [];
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
    });

    it('should select all paged documents when checked', () => {
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(3);
      expect(component.selectedRows).toEqual([1, 2, 3]);
    });

    it('should not duplicate already selected documents', () => {
      component.selectedDocuments = [sampleDocs[0]];
      component.selectedRows = [1];
      const event = { target: { checked: true } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(3);
      expect(component.selectedRows.length).toBe(3);
    });

    it('should deselect all paged documents when unchecked', () => {
      component.selectedDocuments = [...sampleDocs];
      component.selectedRows = [1, 2, 3];
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });

    it('should not remove docs not on current page when unchecking', () => {
      const extraDoc = { id: 99, name: 'Extra' };
      component.selectedDocuments = [...sampleDocs, extraDoc];
      component.selectedRows = [1, 2, 3, 99];
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      // extraDoc is not in pagedDocuments, so it stays
      expect(component.selectedDocuments).toContain(extraDoc);
      expect(component.selectedRows).toContain(99);
    });

    it('should handle uncheck when doc not in selectedDocuments (idx === -1)', () => {
      component.selectedDocuments = [];
      component.selectedRows = [];
      const event = { target: { checked: false } } as any;
      expect(() => component.toggleSelectAll(event)).not.toThrow();
      expect(component.selectedDocuments.length).toBe(0);
    });

    it('should handle uncheck when doc id not in selectedRows (idIdx === -1)', () => {
      // doc is in selectedDocuments but its id is not in selectedRows
      component.selectedDocuments = [sampleDocs[0]];
      component.selectedRows = [];
      const event = { target: { checked: false } } as any;
      component.toggleSelectAll(event);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });
  });

  describe('toggleSelection', () => {
    beforeEach(() => {
      component.selectedDocuments = [];
      component.selectedRows = [];
    });

    it('should add document when not selected (docIndex === -1)', () => {
      const doc = { id: 10, name: 'New' };
      component.toggleSelection(doc);
      expect(component.selectedDocuments).toContain(doc);
      expect(component.selectedRows).toContain(10);
    });

    it('should remove document when already selected (docIndex !== -1)', () => {
      const doc = { id: 10, name: 'Existing' };
      component.selectedDocuments = [doc];
      component.selectedRows = [10];
      component.toggleSelection(doc);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });

    it('should handle removal when id not in selectedRows (idPos === -1)', () => {
      const doc = { id: 10, name: 'Existing' };
      component.selectedDocuments = [doc];
      component.selectedRows = []; // id not present
      component.toggleSelection(doc);
      expect(component.selectedDocuments.length).toBe(0);
      expect(component.selectedRows.length).toBe(0);
    });

    it('should handle removal when id IS in selectedRows (idPos > -1)', () => {
      const doc = { id: 5, name: 'Test' };
      component.selectedDocuments = [doc];
      component.selectedRows = [5];
      component.toggleSelection(doc);
      expect(component.selectedRows).not.toContain(5);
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
  });

  describe('close', () => {
    it('should hide the modal', () => {
      component.close();
      expect(modalRefMock.hide).toHaveBeenCalled();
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
  });
});
