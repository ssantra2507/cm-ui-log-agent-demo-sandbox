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

  it('should generate legend items from indicators with all enabled by default', () => {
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
    expect(component.legendItems[0].enabled).toBe(true);
    expect(component.legendItems[1].enabled).toBe(true);
    expect(component.legendItems[2].enabled).toBe(true);
    expect(component.legendItems[0].oid).toBe(1);
    expect(component.legendItems[1].oid).toBe(2);
    expect(component.legendItems[2].oid).toBe(3);
    // Check that colors are assigned
    expect(component.legendItems[0].color).toBeDefined();
    expect(component.legendItems[1].color).toBeDefined();
  });

  it('should toggle legend item state on click', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
    ];

    component.setIndicators(mockIndicators);
    const item = component.legendItems[0];
    expect(item.enabled).toBe(true);

    component.onItemClick(item);
    fixture.detectChanges();
    expect(item.enabled).toBe(false);

    component.onItemClick(item);
    fixture.detectChanges();
    expect(item.enabled).toBe(true);
  });

  it('should emit legend updates with enabledOIDs', (done) => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
      { OID: 3, Name: 'Test Indicator 3', Code: 'TI3' },
    ];

    component.indicators = mockIndicators;
    component.setIndicators(mockIndicators);

    component.legendsUpdated.subscribe((data) => {
      expect(data.allIndicators).toEqual(mockIndicators);
      expect(data.enabledOIDs).toEqual([1, 3]);
      done();
    });

    // Disable the second item
    component.legendItems[1].enabled = false;

    // Trigger the emit (onItemClick calls emitLegendUpdates after a timeout)
    component.onItemClick(component.legendItems[1]);
  });

  it('should handle indicators with missing names', () => {
    const mockIndicators: DictTerm[] = [{ OID: 1, Code: 'TI1' }];

    component.setIndicators(mockIndicators);

    expect(component.legendItems.length).toBe(1);
    expect(component.legendItems[0].name).toBe('Unnamed Indicator');
  });

  it('should save previous state before toggle', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
    ];

    component.setIndicators(mockIndicators);

    // Initially all enabled
    expect(component.legendItems[0].enabled).toBe(true);
    expect(component.legendItems[1].enabled).toBe(true);

    // Toggle first item
    component.onItemClick(component.legendItems[0]);
    expect(component.legendItems[0].enabled).toBe(false);

    // Rollback should restore to true
    component.rollbackToggle();
    expect(component.legendItems[0].enabled).toBe(true);
  });

  it('should clear previous state', () => {
    const mockIndicators: DictTerm[] = [{ OID: 1, Name: 'Test Indicator 1', Code: 'TI1' }];

    component.setIndicators(mockIndicators);
    component.onItemClick(component.legendItems[0]);

    component.clearPreviousState();

    // After clearing, rollback should have no effect
    const currentState = component.legendItems[0].enabled;
    component.rollbackToggle();
    expect(component.legendItems[0].enabled).toBe(currentState);
  });

  it('should handle toggle change via checkbox', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
    ];

    spyOn(component.legendsUpdated, 'emit');
    component.setIndicators(mockIndicators);

    // Simulate checkbox click
    component.onCheckboxClick();
    component.onToggleChange();

    // Should trigger change detection and emit after timeout
    expect(component.legendsUpdated.emit).toHaveBeenCalled();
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

  it('should handle setIndicators with enabled state and color map', () => {
    const mockIndicators: DictTerm[] = [
      { OID: 1, Name: 'Test Indicator 1', Code: 'TI1' },
      { OID: 2, Name: 'Test Indicator 2', Code: 'TI2' },
      { OID: 3, Name: 'Test Indicator 3', Code: 'TI3' },
    ];

    const enabledOIDs = new Set([1, 3]);
    const colorMap = new Map([
      [1, '#ff0000'],
      [2, '#00ff00'],
      [3, '#0000ff'],
    ]);

    component.setIndicators(mockIndicators, enabledOIDs, colorMap);

    expect(component.legendItems[0].enabled).toBe(true);
    expect(component.legendItems[1].enabled).toBe(false);
    expect(component.legendItems[2].enabled).toBe(true);
    expect(component.legendItems[0].color).toBe('#ff0000');
    expect(component.legendItems[1].color).toBe('#00ff00');
    expect(component.legendItems[2].color).toBe('#0000ff');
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
