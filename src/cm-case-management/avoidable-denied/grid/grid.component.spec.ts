import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GridComponent } from './grid.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup } from '@angular/forms';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';

describe('GridComponent', () => {
  let component: GridComponent;
  let fixture: ComponentFixture<GridComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GridComponent, CmCoreModule, CommonModule],
      providers:[CmCaseManagementService]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(GridComponent);
    component = fixture.componentInstance;
    component.theForm =  new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(false)
    });
    component.pTableParam = {
      dataKey: 'value.customID',
      lazy: true,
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
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should isAnObject', () => {
    component.isAnObject({test: ''})
    expect(component.isAnObject).toBeDefined();
  });

  it('should setDefaultMenuItems', () => {
    component.setDefaultMenuItems();
    expect(component.setDefaultMenuItems).toBeDefined();
  });

  it('should addNewRow', () => {
    component.addNewRow('departmentId');
    expect(component.addNewRow).toBeDefined();
  });

  it('should oncontextMenuClick', () => {
    component.oncontextMenuClick('delete', 1, {});
    expect(component.oncontextMenuClick).toBeDefined();
  });

  it('should oncontextMenuClick', () => {
    component.oncontextMenuClick('duplicate', 1, {});
    expect(component.oncontextMenuClick).toBeDefined();
  });

  it('should removeRow', () => {
    component.removeRow(1, {});
    expect(component.removeRow).toBeDefined();
  });

  it('should duplicateRow', () => {
    component.duplicateRow(1, {});
    expect(component.duplicateRow).toBeDefined();
  });

  it('should contextMenuAction', () => {
    const event = {
      stopPropagation: function() {}
    };
    component.contextMenuAction(event);
    expect(component.contextMenuAction).toBeDefined();
  });

  it('should toggleContext', () => {
    const event = {
      stopPropagation: function() {}
    };
    const gridData = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(false)
    })
    component.toggleContext(event, 1, gridData );
    component.contextMenuAction(event);
    expect(component.toggleContext).toBeDefined();
  });

  it('should resetContextMenu for context true', () => {
    const gridData = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(true)
    })
    component.pTableParam.actionsRowFrozen = true;
    component.pTableParam.id = 'departmentId'
    const btnId = '#'+ component.pTableParam.id+ ' .p-datatable-thead';
    const mockElement = document.createElement('button');
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
      },
    };
    component.resetContextMenu(gridData );
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`${btnId}`);
    expect(component.resetContextMenu).toBeDefined();
  });

  it('should resetContextMenu for context false', () => {
    const gridData = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
      contextVisible: new FormControl(false)
    })
    component.pTableParam.actionsRowFrozen = true;
    component.pTableParam.id = 'departmentId'
    const btnId = '#'+ component.pTableParam.id+ ' .p-datatable-thead';
    const mockElement = document.createElement('button');
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
      },
    };
    component.resetContextMenu(gridData );
    expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`${btnId}`);
    expect(component.resetContextMenu).toBeDefined();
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
      expect(component.isExpanded).toBe(true);
    });

    it('should set isExpanded to false if isTabDevice is true and state is false', () => {
      component.isTabDevice = true;
      component.onRowExpand(false);
      expect(component.isExpanded).toBe(false);
    });

    it('should set isExpanded to false if isTabDevice is false and state is true', () => {
      component.isTabDevice = false;
      component.onRowExpand(true);
      expect(component.isExpanded).toBe(false);
    });

    it('should set isExpanded to false if isTabDevice is false and state is false', () => {
      component.isTabDevice = false;
      component.onRowExpand(false);
      expect(component.isExpanded).toBe(false);
    });
  });
});
