import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';

import { HCMPayersListComponent } from './payers-list.component';

describe('PayersListComponent', () => {
  let component: HCMPayersListComponent;
  let fixture: ComponentFixture<HCMPayersListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HCMPayersListComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(HCMPayersListComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have isInquiryMode default to false', () => {
      expect(component.isInquiryMode).toBeFalse();
    });

    it('should have payers default to empty array', () => {
      expect(component.payers).toEqual([]);
    });

    it('should have selectedIndex default to 0', () => {
      expect(component.selectedIndex).toBe(0);
    });

    it('should have selectedPayer as an EventEmitter', () => {
      expect(component.selectedPayer).toBeTruthy();
      expect(component.selectedPayer.emit).toBeDefined();
    });
  });

  describe('ngAfterViewInit', () => {
    it('should add selected class and ariaSelected when element is found', fakeAsync(() => {
      component.payers = [
        { key: 0, text: 'Payer A', secondaryText: 'Active' },
        { key: 1, text: 'Payer B', secondaryText: 'Inactive' },
      ];
      component.selectedIndex = 0;
      fixture.detectChanges();

      // Create mock DOM structure matching the template's sympl-list-item elements
      const mockChild = document.createElement('div');
      const mockListItem = document.createElement('sympl-list-item');
      mockListItem.appendChild(mockChild);

      const mockContainer = document.createElement('div');
      mockContainer.appendChild(mockListItem);

      spyOn(component['symplList'].nativeElement, 'querySelectorAll').and.returnValue(
        mockContainer.querySelectorAll('sympl-list-item')
      );

      component.ngAfterViewInit();
      tick(200);

      expect(mockChild.classList.contains('sympl-list-item--selected')).toBeTrue();
      expect(mockChild.ariaSelected).toBe('true');
    }));

    it('should not throw when selected element is not found (falsy path)', fakeAsync(() => {
      component.payers = [];
      component.selectedIndex = 5; // index beyond available items
      fixture.detectChanges();

      // querySelectorAll returns empty NodeList
      spyOn(component['symplList'].nativeElement, 'querySelectorAll').and.returnValue(
        document.createElement('div').querySelectorAll('sympl-list-item')
      );

      component.ngAfterViewInit();
      tick(200);

      // No error thrown — the if (selected) guard prevents classList access
      expect(component).toBeTruthy();
    }));

    it('should select element at the correct selectedIndex', fakeAsync(() => {
      component.selectedIndex = 1;
      fixture.detectChanges();

      const mockChild0 = document.createElement('div');
      const mockListItem0 = document.createElement('sympl-list-item');
      mockListItem0.appendChild(mockChild0);

      const mockChild1 = document.createElement('div');
      const mockListItem1 = document.createElement('sympl-list-item');
      mockListItem1.appendChild(mockChild1);

      const mockContainer = document.createElement('div');
      mockContainer.appendChild(mockListItem0);
      mockContainer.appendChild(mockListItem1);

      spyOn(component['symplList'].nativeElement, 'querySelectorAll').and.returnValue(
        mockContainer.querySelectorAll('sympl-list-item')
      );

      component.ngAfterViewInit();
      tick(200);

      // Index 1 should be selected, not index 0
      expect(mockChild0.classList.contains('sympl-list-item--selected')).toBeFalse();
      expect(mockChild1.classList.contains('sympl-list-item--selected')).toBeTrue();
      expect(mockChild1.ariaSelected).toBe('true');
    }));
  });

  describe('openPayerModal', () => {
    it('should emit index when selectedIndex differs from passed index', () => {
      const eventSpy = spyOn(component.selectedPayer, 'emit');
      component.selectedIndex = 0;

      component.openPayerModal(1);

      expect(eventSpy).toHaveBeenCalledWith(1);
    });

    it('should emit -1 when called with no arguments (default)', () => {
      const eventSpy = spyOn(component.selectedPayer, 'emit');
      component.selectedIndex = 0;

      component.openPayerModal();

      expect(eventSpy).toHaveBeenCalledWith(-1);
    });

    it('should not emit when selectedIndex equals passed index', () => {
      const eventSpy = spyOn(component.selectedPayer, 'emit');
      component.selectedIndex = 1;

      component.openPayerModal(1);

      expect(eventSpy).not.toHaveBeenCalled();
    });

    it('should not emit when selectedIndex is -1 and called with no arguments', () => {
      const eventSpy = spyOn(component.selectedPayer, 'emit');
      component.selectedIndex = -1;

      component.openPayerModal(); // default index = -1

      expect(eventSpy).not.toHaveBeenCalled();
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should show "Add a payer" link when isInquiryMode is false', () => {
      component.isInquiryMode = false;
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const addPayerLink = compiled.querySelector('.sympl-link');
      expect(addPayerLink).toBeTruthy();
      expect(addPayerLink.textContent).toContain('Add a payer');
    });

    it('should hide "Add a payer" link when isInquiryMode is true', () => {
      component.isInquiryMode = true;
      fixture.detectChanges();

      const compiled = fixture.nativeElement as HTMLElement;
      const addPayerLink = compiled.querySelector('.sympl-link');
      expect(addPayerLink).toBeFalsy();
    });

    it('should call openPayerModal when "Add a payer" link is clicked', () => {
      component.isInquiryMode = false;
      fixture.detectChanges();

      const openSpy = spyOn(component, 'openPayerModal');
      const compiled = fixture.nativeElement as HTMLElement;
      const addPayerLink = compiled.querySelector('.sympl-link') as HTMLElement;
      addPayerLink.click();

      expect(openSpy).toHaveBeenCalled();
    });
  });
});
