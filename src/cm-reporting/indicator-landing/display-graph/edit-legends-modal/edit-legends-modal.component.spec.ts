import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EditLegendsModalComponent, LegendItem } from './edit-legends-modal.component';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';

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

  it('should initialize with empty legend items', () => {
    expect(component.legendItems.length).toBe(0);
  });

  it('should set legend items via setLegendItems method', () => {
    const mockLegendItems: LegendItem[] = [
      { name: 'Test Indicator 1 (Facility A)', color: '#ff0000' },
      { name: 'Test Indicator 2 (Facility A)', color: '#00ff00' },
      { name: 'Test Indicator 3 (Facility A)', color: '#0000ff' },
    ];

    component.setLegendItems(mockLegendItems);

    expect(component.legendItems.length).toBe(3);
    expect(component.legendItems[0].name).toBe('Test Indicator 1 (Facility A)');
    expect(component.legendItems[0].color).toBe('#ff0000');
    expect(component.legendItems[1].name).toBe('Test Indicator 2 (Facility A)');
    expect(component.legendItems[1].color).toBe('#00ff00');
    expect(component.legendItems[2].name).toBe('Test Indicator 3 (Facility A)');
    expect(component.legendItems[2].color).toBe('#0000ff');
  });

  it('should handle empty legend items array', () => {
    component.setLegendItems([]);
    expect(component.legendItems.length).toBe(0);
  });

  it('should replace existing legend items when setLegendItems is called', () => {
    const firstSet: LegendItem[] = [
      { name: 'Item 1', color: '#111111' },
      { name: 'Item 2', color: '#222222' },
    ];

    const secondSet: LegendItem[] = [
      { name: 'Item 3', color: '#333333' },
      { name: 'Item 4', color: '#444444' },
      { name: 'Item 5', color: '#555555' },
    ];

    component.setLegendItems(firstSet);
    expect(component.legendItems.length).toBe(2);

    component.setLegendItems(secondSet);
    expect(component.legendItems.length).toBe(3);
    expect(component.legendItems[0].name).toBe('Item 3');
    expect(component.legendItems[2].name).toBe('Item 5');
  });

  it('should maintain legend item properties', () => {
    const mockItems: LegendItem[] = [{ name: 'Test Item', color: '#abcdef' }];

    component.setLegendItems(mockItems);

    expect(component.legendItems[0].name).toBe('Test Item');
    expect(component.legendItems[0].color).toBe('#abcdef');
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

  it('should handle undefined modalRef gracefully in open()', () => {
    component.modalRef = undefined as any;

    expect(() => component.open()).not.toThrow();
  });

  it('should handle undefined modalRef gracefully in close()', () => {
    component.modalRef = undefined as any;

    expect(() => component.close()).not.toThrow();
  });

  it('should handle legend items with long names', () => {
    const mockItems: LegendItem[] = [
      {
        name: 'Very Long Indicator Name That Might Wrap Multiple Lines (Facility with Very Long Name)',
        color: '#123456',
      },
    ];

    component.setLegendItems(mockItems);

    expect(component.legendItems[0].name).toContain('Very Long Indicator Name');
    expect(component.legendItems[0].color).toBe('#123456');
  });

  it('should handle multiple legend items with same color', () => {
    const mockItems: LegendItem[] = [
      { name: 'Item 1', color: '#ff0000' },
      { name: 'Item 2', color: '#ff0000' },
      { name: 'Item 3', color: '#ff0000' },
    ];

    component.setLegendItems(mockItems);

    expect(component.legendItems.length).toBe(3);
    expect(component.legendItems.every((item) => item.color === '#ff0000')).toBe(true);
  });

  it('should maintain reference to legend items array', () => {
    const mockItems: LegendItem[] = [{ name: 'Item 1', color: '#111111' }];

    component.setLegendItems(mockItems);

    expect(component.legendItems).toBe(mockItems);
    expect(component.legendItems).not.toBe([]);
  });
});
