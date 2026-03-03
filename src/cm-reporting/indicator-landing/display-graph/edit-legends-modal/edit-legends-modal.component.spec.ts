import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EditLegendsModalComponent } from './edit-legends-modal.component';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { DictTerm } from 'projects/cm-midas-api';

describe('EditLegendsModalComponent', () => {
  let component: EditLegendsModalComponent;
  let fixture: ComponentFixture<EditLegendsModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditLegendsModalComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(EditLegendsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default 4 legend items when no indicators provided', () => {
    component.ngOnInit();
    expect(component.legendItems.length).toBe(4);
  });

  it('should have correct default legend item names and colors', () => {
    component.ngOnInit();
    const expectedItems = [
      { name: 'ED Wait Times', color: '#5b9bd5' },
      { name: 'Surgical Site Infections', color: '#ed7d31' },
      { name: 'Lab Turnaround Time Analysis', color: '#a5a5a5' },
      { name: 'Monthly Census Report', color: '#ffc000' },
    ];

    component.legendItems.forEach((item, index) => {
      expect(item.name).toBe(expectedItems[index].name);
      expect(item.color).toBe(expectedItems[index].color);
    });
  });

  it('should generate legend items from indicators', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
      { OID: 3, Name: 'Test Indicator 3', Code: 'TI3' },
    ];

    component.setIndicators(mockIndicators);

    expect(component.legendItems.length).toBe(3);
    expect(component.legendItems[0].name).toBe('Test Indicator 1');
    expect(component.legendItems[1].name).toBe('Test Indicator 2');
    expect(component.legendItems[2].name).toBe('Test Indicator 3');
    expect(component.legendItems[0].color).toBe('#5b9bd5');
    expect(component.legendItems[1].color).toBe('#ed7d31');
  });

  it('should handle indicators with missing names', () => {
    const mockIndicators: DictTerm[] = [{ OID: 1, Code: 'TI1' }];

    component.setIndicators(mockIndicators);

    expect(component.legendItems.length).toBe(1);
    expect(component.legendItems[0].name).toBe('Unnamed Indicator');
  });

  it('should open modal when open() is called', () => {
    const mockModal = {
      open: jasmine.createSpy('open'),
    };
    component.modalRef = { nativeElement: mockModal } as any;

    component.open();

    expect(mockModal.open).toHaveBeenCalled();
  });

  it('should close modal when close() is called', () => {
    const mockModal = {
      close: jasmine.createSpy('close'),
    };
    component.modalRef = { nativeElement: mockModal } as any;

    component.close();

    expect(mockModal.close).toHaveBeenCalled();
  });

  it('should close modal when onClose() is called', () => {
    spyOn(component, 'close');

    component.onClose();

    expect(component.close).toHaveBeenCalled();
  });
});
