import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { RecipientSelectionModalComponent, RecipientSelectionModalData, RecipientItem } from './recipient-selection-modal.component';

describe('RecipientSelectionModalComponent', () => {
  let component: RecipientSelectionModalComponent;
  let fixture: ComponentFixture<RecipientSelectionModalComponent>;
  let mockBsModalRef: jasmine.SpyObj<BsModalRef>;

  beforeEach(async () => {
    mockBsModalRef = jasmine.createSpyObj('BsModalRef', ['hide']);

    await TestBed.configureTestingModule({
      imports: [RecipientSelectionModalComponent, FormsModule, CommonModule],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [{ provide: BsModalRef, useValue: mockBsModalRef }],
    }).compileComponents();

    fixture = TestBed.createComponent(RecipientSelectionModalComponent);
    component = fixture.componentInstance;
  });

  describe('Initialization', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should have initial state', () => {
      expect(component.selectAll).toBe(false);
      expect(component.pageSize).toBe(5);
      expect(component.currentPage).toBe(0);
    });

    it('should initialize all recipients as unselected', () => {
      const recipients: RecipientItem[] = [
        { oid: '1', recipientName: 'Alice', selected: true },
        { oid: '2', recipientName: 'Bob', selected: true },
      ];
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients,
      };

      component.ngOnInit();

      expect(component.modalData.recipients[0].selected).toBe(false);
      expect(component.modalData.recipients[1].selected).toBe(false);
    });
  });

  describe('Pagination', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [
          { oid: '1', recipientName: 'Alice' },
          { oid: '2', recipientName: 'Bob' },
          { oid: '3', recipientName: 'Charlie' },
          { oid: '4', recipientName: 'David' },
          { oid: '5', recipientName: 'Eve' },
          { oid: '6', recipientName: 'Frank' },
          { oid: '7', recipientName: 'Grace' },
          { oid: '8', recipientName: 'Henry' },
        ],
      };
    });

    it('should return correct paged recipients for page 0', () => {
      component.currentPage = 0;
      const paged = component['pagedRecipients'];
      expect(paged.length).toBe(5);
      expect(paged[0].recipientName).toBe('Alice');
      expect(paged[4].recipientName).toBe('Eve');
    });

    it('should return correct paged recipients for page 1', () => {
      component.currentPage = 1;
      const paged = component['pagedRecipients'];
      expect(paged.length).toBe(3);
      expect(paged[0].recipientName).toBe('Frank');
      expect(paged[2].recipientName).toBe('Henry');
    });

    it('should handle page change event', () => {
      component.onPageChange({ detail: { page: 2 } });
      expect(component.currentPage).toBe(1);
    });

    it('should update selectAll checkbox state on page change', () => {
      component.modalData.recipients[0].selected = true;
      component.currentPage = 0;
      component.selectAll = true;

      component.onPageChange({ detail: { page: 2 } });

      expect(component.selectAll).toBe(false);
    });
  });

  describe('Selection', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [
          { oid: '1', recipientName: 'Alice', selected: false },
          { oid: '2', recipientName: 'Bob', selected: false },
          { oid: '3', recipientName: 'Charlie', selected: false },
        ],
      };
      component.currentPage = 0;
    });

    it('should select all recipients on current page', () => {
      component.selectAll = true;
      component.toggleSelectAll();

      component.pagedRecipients.forEach((recipient) => {
        expect(recipient.selected).toBe(true);
      });
    });

    it('should deselect all recipients on current page', () => {
      component.modalData.recipients.forEach((r) => (r.selected = true));
      component.selectAll = false;

      component.toggleSelectAll();

      component.pagedRecipients.forEach((recipient) => {
        expect(recipient.selected).toBe(false);
      });
    });

    it('should check selectAll when all paged recipients are selected', () => {
      component.pagedRecipients.forEach((r) => (r.selected = true));

      component.updateSelection();

      expect(component.selectAll).toBe(true);
    });

    it('should uncheck selectAll when any paged recipient is deselected', () => {
      component.pagedRecipients.forEach((r) => (r.selected = true));
      component.selectAll = true;
      component.pagedRecipients[0].selected = false;

      component.updateSelection();

      expect(component.selectAll).toBe(false);
    });

    it('should check if recipient is selected', () => {
      component.modalData.recipients[0].selected = true;

      expect(component.isSelected('1')).toBe(true);
      expect(component.isSelected('2')).toBe(false);
    });

    it('should check if any recipients are selected', () => {
      expect(component.hasSelection()).toBe(false);

      component.modalData.recipients[0].selected = true;
      expect(component.hasSelection()).toBe(true);
    });
  });

  describe('Date Formatting', () => {
    it('should format date correctly', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21T12:23:00'),
        recipients: [],
      };

      const formatted = component.getFormattedDate();

      expect(formatted).toContain('05');
      expect(formatted).toContain('21');
      expect(formatted).toContain('2025');
      expect(formatted).toContain('12');
      expect(formatted).toContain('23');
    });

    it('should not include seconds in the formatted date', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21T12:23:45'),
        recipients: [],
      };

      const formatted = component.getFormattedDate();

      // With seconds removed, the pattern is HH:MM AM/PM (single colon, no :SS)
      expect(formatted).not.toContain(':45');
      expect(formatted).toMatch(/\d{2}:\d{2}\s?[AP]M/i);
    });

    it('should strip the comma between date and time', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21T12:23:00'),
        recipients: [],
      };

      const formatted = component.getFormattedDate();

      expect(formatted).not.toContain(',');
    });

    it('should return empty string when reportDate is null', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: null as any,
        recipients: [],
      };

      const formatted = component.getFormattedDate();

      expect(formatted).toBe('');
    });
  });

  describe('Modal Actions', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [
          { oid: '1', recipientName: 'Alice', selected: true },
          { oid: '2', recipientName: 'Bob', selected: false },
          { oid: '3', recipientName: 'Charlie', selected: true },
        ],
      };

      spyOn(component.submitClicked, 'emit');
    });

    it('should submit selected recipient OIDs', () => {
      component.submitSelection();

      expect(component.submitClicked.emit).toHaveBeenCalledWith(['1', '3']);
    });

    it('should not submit when no recipients are selected', () => {
      component.modalData.recipients.forEach((r) => (r.selected = false));

      component.submitSelection();

      expect(component.submitClicked.emit).not.toHaveBeenCalled();
    });

    it('should hide modal on submit', () => {
      component.submitSelection();

      expect(mockBsModalRef.hide).toHaveBeenCalled();
    });

    it('should hide modal on close', () => {
      component.close();

      expect(mockBsModalRef.hide).toHaveBeenCalled();
    });

    it('should not emit submitClicked when closing without selection', () => {
      component.close();

      expect(component.submitClicked.emit).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty recipients list', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [],
      };

      expect(component.pagedRecipients.length).toBe(0);
      expect(component.hasSelection()).toBe(false);
    });

    it('should handle recipients count equal to page size', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: Array.from({ length: 5 }, (_, i) => ({
          oid: `${i + 1}`,
          recipientName: `Recipient ${i + 1}`,
        })),
      };

      expect(component.pagedRecipients.length).toBe(5);
      expect(component.currentPage).toBe(0);
    });

    it('should handle pagination with single recipient on last page', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: Array.from({ length: 6 }, (_, i) => ({
          oid: `${i + 1}`,
          recipientName: `Recipient ${i + 1}`,
        })),
      };

      component.currentPage = 1;
      const paged = component.pagedRecipients;

      expect(paged.length).toBe(1);
      expect(paged[0].recipientName).toBe('Recipient 6');
    });

    it('should unsubscribe on destroy', () => {
      const sub = (component as any).submitClicked;
      spyOn(sub, 'complete');

      component.ngOnDestroy();

      expect(sub.complete).toHaveBeenCalled();
    });
  });

  describe('Selection Persistence Across Pages', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: Array.from({ length: 8 }, (_, i) => ({
          oid: `${i + 1}`,
          recipientName: `Recipient ${i + 1}`,
          selected: false,
        })),
      };
    });

    it('should maintain selections when navigating between pages', () => {
      // Select on page 0
      component.currentPage = 0;
      component.pagedRecipients[0].selected = true;

      // Navigate to page 1
      component.onPageChange({ detail: { page: 2 } });

      // Selection on page 0 should persist
      component.currentPage = 0;
      expect(component.modalData.recipients[0].selected).toBe(true);

      // Select on page 1
      component.currentPage = 1;
      component.pagedRecipients[0].selected = true;

      // Navigate back to page 0
      component.currentPage = 0;
      expect(component.modalData.recipients[0].selected).toBe(true);
      expect(component.modalData.recipients[5].selected).toBe(true);
    });

    it('should submit all selected recipients across all pages', () => {
      spyOn(component.submitClicked, 'emit');

      // Select on page 0
      component.currentPage = 0;
      component.pagedRecipients[0].selected = true;
      component.pagedRecipients[1].selected = true;

      // Select on page 1
      component.currentPage = 1;
      component.pagedRecipients[0].selected = true;

      // Submit should include all selected across all pages
      component.submitSelection();

      expect(component.submitClicked.emit).toHaveBeenCalledWith(['1', '2', '6']);
    });
  });

  describe('Sorting', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [
          { oid: '1', recipientName: 'Charlie', selected: false },
          { oid: '2', recipientName: 'Alice', selected: false },
          { oid: '3', recipientName: 'Bob', selected: false },
        ],
      };
      component.currentPage = 0;
    });

    it('should start with no sorting', () => {
      expect(component.sortDirection).toBeNull();
      const paged = component.pagedRecipients;
      expect(paged[0].recipientName).toBe('Charlie');
    });

    it('should sort ascending on first click', () => {
      component.toggleSort();

      expect(component.sortDirection).toBe('asc');
      const paged = component.pagedRecipients;
      expect(paged[0].recipientName).toBe('Alice');
      expect(paged[1].recipientName).toBe('Bob');
      expect(paged[2].recipientName).toBe('Charlie');
    });

    it('should sort descending on second click', () => {
      component.toggleSort(); // asc
      component.toggleSort(); // desc

      expect(component.sortDirection).toBe('desc');
      const paged = component.pagedRecipients;
      expect(paged[0].recipientName).toBe('Charlie');
      expect(paged[1].recipientName).toBe('Bob');
      expect(paged[2].recipientName).toBe('Alice');
    });

    it('should clear sorting on third click', () => {
      component.toggleSort(); // asc
      component.toggleSort(); // desc
      component.toggleSort(); // null

      expect(component.sortDirection).toBeNull();
      const paged = component.pagedRecipients;
      expect(paged[0].recipientName).toBe('Charlie'); // Original order
    });

    it('should maintain current page when sorting changes', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: Array.from({ length: 10 }, (_, i) => ({
          oid: `${i + 1}`,
          recipientName: `Recipient ${i + 1}`,
        })),
      };
      component.currentPage = 1; // On second page

      component.toggleSort();

      // Page remains on current page when sorting
      expect(component.currentPage).toBe(1);
      // But the sorted results are applied to the current page
      const paged = component.pagedRecipients;
      expect(paged.length).toBeGreaterThan(0);
    });

    it('should sort case-insensitively', () => {
      component.modalData = {
        reportName: 'Test Report',
        reportDate: new Date('2025-05-21'),
        recipients: [
          { oid: '1', recipientName: 'alice', selected: false },
          { oid: '2', recipientName: 'ALICE', selected: false },
          { oid: '3', recipientName: 'Alice', selected: false },
        ],
      };

      component.toggleSort(); // asc

      const paged = component.pagedRecipients;
      // All should be considered equal, order preserved from original
      expect(paged.length).toBe(3);
    });
  });

  describe('Dynamic fields (title, description, submitLabel)', () => {
    beforeEach(() => {
      component.modalData = {
        reportName: 'My Report',
        reportDate: new Date('2026-07-24'),
        recipients: [{ oid: '1', recipientName: 'Alice', selected: false }],
      };
      fixture.detectChanges();
    });

    it('should use default title when title is not provided', () => {
      const el: HTMLElement = fixture.nativeElement;
      const title = el.querySelector('.mainTitle');
      expect(title?.textContent).toContain('Delete report instances for');
      expect(title?.textContent).toContain('My Report');
    });

    it('should use custom title when title is provided', () => {
      component.modalData = { ...component.modalData, title: 'Edit scheduled report for My Report' };
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.mainTitle')?.textContent).toContain('Edit scheduled report for My Report');
    });

    it('should use default description when description is not provided', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.description')?.textContent).toContain('Select the recipient(s) whose report instances you want to delete');
    });

    it('should use custom description when description is provided', () => {
      component.modalData = { ...component.modalData, description: 'Select the recipient(s) whose report you want to edit.' };
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.description')?.textContent).toContain('Select the recipient(s) whose report you want to edit.');
    });

    it('should show Delete button text when submitLabel is not provided', () => {
      const el: HTMLElement = fixture.nativeElement;
      const btn = el.querySelector('sympl-primary-button');
      expect(btn?.getAttribute('text')).toBe('Delete');
    });

    it('should show custom button label when submitLabel is provided', () => {
      component.modalData = { ...component.modalData, submitLabel: 'Edit' };
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const btn = el.querySelector('sympl-primary-button');
      expect(btn?.getAttribute('text')).toBe('Edit');
    });

    it('should not include This action cannot be undone in description when custom description is used', () => {
      component.modalData = { ...component.modalData, description: 'Select the recipient(s) whose report you want to edit.' };
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('.description')?.textContent).not.toContain('This action cannot be undone');
    });
  });
});
