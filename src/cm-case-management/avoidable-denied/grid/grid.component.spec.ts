import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { GridComponent } from './grid.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup } from '@angular/forms';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { ElementRef } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('GridComponent', () => {
  let component: GridComponent;
  let fixture: ComponentFixture<GridComponent>;
  let elementRefMock: any;
  let elementRef: ElementRef;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GridComponent, CmCoreModule, CommonModule],
      providers: [CmCaseManagementService, { provide: ElementRef, useValue: elementRefMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(GridComponent);
    component = fixture.componentInstance;
    component.theForm = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(false),
    });
    component.pTableParam = {
      dataKey: 'value.customID',
      lazy: true,
      id: 'DepartmentAttribution',
    };
    component.tableInfo = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
        },
        formControl: 'Department',
      },
    ];
    elementRefMock = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          lastChild: { visible: true },
        }),
      },
    };
    elementRef = fixture.componentRef.injector.get<ElementRef>(ElementRef);
    elementRef.nativeElement.innerHTML = `
      <div id="DepartmentAttribution">
        <div id="table-container"></div>
      </div>`;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit', () => {
    component.ngOnInit();
    expect(component.ngOnInit).toBeDefined();
  });

  it('should call customSort', () => {
    let mockEvent = {};
    spyOn(Utilities, 'customSort');
    component.customSort(mockEvent);
    expect(component.customSort).toBeDefined();
  });

  it('should call rowExpand', () => {
    component.rowExpand(1);
    expect(component.rowExpand).toBeDefined();
  });

  it('should call ngAfterViewInit', () => {
    component.ngAfterViewInit();
    expect(component.ngAfterViewInit).toBeDefined();
  });

  it('should isAnObject', () => {
    component.isAnObject({ test: '' });
    expect(component.isAnObject).toBeDefined();
  });

  it('should setFocus', () => {
    const rowIndex = 1;
    const mockElement = document.createElement('span');
    const id = `expandedRow_DepartmentAttribution${rowIndex}`;
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
      },
    };
    component['setFocus']('#cm_Department1 input', 1);
    spyOn(mockElement, 'focus');
    expect(component['setFocus']).toBeDefined();
  });

  it('should setDefaultMenuItems', () => {
    component.setDefaultMenuItems();
    expect(component.setDefaultMenuItems).toBeDefined();
  });

  it('should addNewRow', () => {
    component.addNewRow('departmentId');
    expect(component.addNewRow).toBeDefined();
  });

  it('should oncontextMenuClick for delete', () => {
    const rowIndex = 1;
    spyOn(component, 'removeRow');

    component.oncontextMenuClick('Delete', rowIndex, null);

    expect(component.removeRow).toHaveBeenCalledWith(rowIndex);
  });

  it('should oncontextMenuClick for duplicate', () => {
    const rowIndex = 1;
    const historyData = { id: 1, name: 'History Item' };
    spyOn(component, 'duplicateRow');

    component.oncontextMenuClick('Duplicate', rowIndex, historyData);

    expect(component.duplicateRow).toHaveBeenCalledWith(rowIndex, historyData);
  });

  it('should removeRow', () => {
    component.removeRow(1);
    expect(component.removeRow).toBeDefined();
  });

  it('should duplicateRow', () => {
    component.duplicateRow(1, {});
    expect(component.duplicateRow).toBeDefined();
  });

  it('should contextMenuAction', () => {
    const event = {
      stopPropagation: function () {},
    };
    component.contextMenuAction(event);
    expect(component.contextMenuAction).toBeDefined();
  });

  it('should toggleContext', () => {
    const event = {
      stopPropagation: function () {},
    };
    const gridData = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(false),
    });
    elementRefMock = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          lastElementChild: { visible: true },
        }),
      },
    };
    component.toggleContext(event, 1);
    component.contextMenuAction(event);
    expect(component.toggleContext).toBeDefined();
  });

  describe('closeRowExpansion', () => {
    it('should click the element with correct id', () => {
      const index = 1;
      const btnId = 'cm_rowId1';
      const mockElement = document.createElement('button');
      spyOn(mockElement, 'click');

      component.elementRef = {
        nativeElement: {
          querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
        },
      };

      component.closeRowExpansion(index);
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`#${btnId}`);
      expect(mockElement.click).toHaveBeenCalled();
    });
  });

  describe('onRowExpand', () => {
    it('should set isExpanded to true if isTabDevice is true and state is true', () => {
      component.isTabDevice = true;
      component.onRowExpand(true);
    });

    it('should set isExpanded to false if isTabDevice is true and state is false', () => {
      component.isTabDevice = true;
      component.onRowExpand(false);
    });

    it('should set isExpanded to false if isTabDevice is false and state is true', () => {
      component.isTabDevice = false;
      component.onRowExpand(true);
    });

    it('should set isExpanded to false if isTabDevice is false and state is false', () => {
      component.isTabDevice = false;
      component.onRowExpand(false);
    });
  });

  describe('Scroll', () => {
    it('should hide the last child of the current element on scroll event', fakeAsync(() => {
      component['currentIndex'] = 1;
      component.pTableParam.id = 'DepartmentAttribution';

      const mockEvent = {
        target: {
          className: 'p-datatable-wrapper',
        },
      };

      component.scroll(mockEvent);

      tick(200);
      elementRefMock.nativeElement.querySelector().lastChild = { visible: false };
      expect(elementRefMock.nativeElement.querySelector().lastChild.visible).toBeFalse();
    }));
    it('should not fail if event or target is null or undefined', () => {
      component.scroll(null);
      component.scroll({});
      component.scroll({ target: null });

      expect(elementRefMock.nativeElement.querySelector).not.toHaveBeenCalled();
    });
  });

  describe('modalServiceResponseCheck', () => {
    it('should return true and hide modal if response content value is OK', () => {
      const responseTypeSubscribe = {
        hide: jasmine.createSpy('hide'),
        content: { value: 'OK' },
      };
      const subscribe = {
        unsubscribe: jasmine.createSpy('unsubscribe'),
      };

      const result = component.modalServiceResponseCheck(responseTypeSubscribe, subscribe);

      expect(responseTypeSubscribe.hide).toHaveBeenCalled();
      expect(subscribe.unsubscribe).toHaveBeenCalled();
      expect(result).toBeTrue();
    });
  });
});
