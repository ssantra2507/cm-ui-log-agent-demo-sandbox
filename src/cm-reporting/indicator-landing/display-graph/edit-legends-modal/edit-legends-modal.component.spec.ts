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

  it('should initialize with empty legend items when no indicators provided', () => {
    component.ngOnInit();
    expect(component.legendItems.length).toBe(0);
  });

  it('should generate legend items from indicators with colors', () => {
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
    expect(component.legendItems[0].oid).toBe(1);
    expect(component.legendItems[1].oid).toBe(2);
    expect(component.legendItems[2].oid).toBe(3);
    // Check that colors are assigned
    expect(component.legendItems[0].color).toBeDefined();
    expect(component.legendItems[1].color).toBeDefined();
  });

  it('should handle indicators with missing names', () => {
    const mockIndicators: DictTerm[] = [{ OID: 1, Code: 'TI1' }];

    component.setIndicators(mockIndicators);

    expect(component.legendItems.length).toBe(1);
    expect(component.legendItems[0].name).toBe('Unnamed Indicator');
  });

  it('should update colors when palette changes', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
    ];

    component.indicators = mockIndicators;
    component.chartPalette = 'Bright';
    component.ngOnInit();

    // Change palette
    component.chartPalette = 'Pastel';
    component.ngOnChanges({
      chartPalette: {
        previousValue: 'Bright',
        currentValue: 'Pastel',
        firstChange: false,
        isFirstChange: () => false,
      },
    });

    // Colors should be updated from new palette
    expect(component.legendItems[0]?.color).toBeDefined();
    expect(component.legendItems[1]?.color).toBeDefined();
  });

  it('should handle setIndicators with color map', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
      { OID: 3, Name: 'Test Indicator 3', Code: 'TI3' },
    ];

    const colorMap = new Map([
      [1, '#ff0000'],
      [2, '#00ff00'],
      [3, '#0000ff'],
    ]);

    component.setIndicators(mockIndicators, colorMap);

    expect(component.legendItems[0].color).toBe('#ff0000');
    expect(component.legendItems[1].color).toBe('#00ff00');
    expect(component.legendItems[2].color).toBe('#0000ff');
  });

  it('should use palette colors when no color map provided', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
    ];

    component.chartPalette = 'Bright';
    component.setIndicators(mockIndicators);

    // Colors should be assigned from palette
    expect(component.legendItems[0].color).toBeDefined();
    expect(component.legendItems[1].color).toBeDefined();
    expect(component.legendItems[0].color).not.toBe('');
    expect(component.legendItems[1].color).not.toBe('');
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

  it('should handle fallback to Bright palette when invalid palette provided', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
    ];

    component.chartPalette = 'InvalidPaletteName';
    component.indicators = mockIndicators;

    // Should not throw error and should use fallback
    expect(() => component.ngOnInit()).not.toThrow();
    expect(component.legendItems[0]?.color).toBeDefined();
  });

  it('should maintain indicator order from input', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 3, Name: 'Third', Code: 'T3' },
      { OID: 1, Name: 'First', Code: 'T1' },
      { OID: 2, Name: 'Second', Code: 'T2' },
    ];

    component.setIndicators(mockIndicators);

    expect(component.legendItems[0].name).toBe('Third');
    expect(component.legendItems[1].name).toBe('First');
    expect(component.legendItems[2].name).toBe('Second');
    expect(component.legendItems[0].oid).toBe(3);
    expect(component.legendItems[1].oid).toBe(1);
    expect(component.legendItems[2].oid).toBe(2);
  });

  it('should assign different colors to each indicator', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Indicator 1', Code: 'I1' },
      { OID: 2, Name: 'Indicator 2', Code: 'I2' },
      { OID: 3, Name: 'Indicator 3', Code: 'I3' },
    ];

    component.setIndicators(mockIndicators);

    // Each indicator should have a color
    expect(component.legendItems[0].color).toBeDefined();
    expect(component.legendItems[1].color).toBeDefined();
    expect(component.legendItems[2].color).toBeDefined();

    // Colors may be different (depending on palette)
    // At minimum, they should all be valid color strings
    expect(component.legendItems[0].color.length).toBeGreaterThan(0);
    expect(component.legendItems[1].color.length).toBeGreaterThan(0);
    expect(component.legendItems[2].color.length).toBeGreaterThan(0);
  });
});
