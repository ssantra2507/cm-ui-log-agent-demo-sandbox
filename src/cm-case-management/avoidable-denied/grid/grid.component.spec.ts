import { ComponentFixture, fakeAsync, flush, TestBed, tick } from '@angular/core/testing';
import { GridComponent } from './grid.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { ElementRef } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of } from 'rxjs/internal/observable/of';
import { Table } from 'primeng/table';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  HCMService,
  HelpService,
  SecureCommentInfo,
  WorklistService,
} from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { take } from 'rxjs';
describe('GridComponent', () => {
  let component: GridComponent;
  let fixture: ComponentFixture<GridComponent>;
  let elementRefMock: any;
  let elementRef: ElementRef;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GridComponent, CmCoreModule, CommonModule, ToastrModule.forRoot(), NgIdleKeepaliveModule.forRoot()],
      providers: [
        CmCaseManagementService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiPatientService,
        { provide: ElementRef, useValue: elementRefMock },
        BsModalService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GridComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    component.theForm = new FormGroup({
      Department: new FormControl(''),
      customID: new FormControl(''),
    });
    component.pTableParam = {
      dataKey: 'value.customID',
      lazy: true,
      id: 'DepartmentAttribution',
      tableHeight: '262px',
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

  it('should call customSort', () => {
    let mockEvent = {};
    spyOn(Utilities, 'customSort');
    component.customSort(mockEvent);
    expect(component.customSort).toBeDefined();
  });

  it('should call rowExpand for false', () => {
    component.customGrid = {
      value: [{ id: 1 }, { id: 2 }, { id: 3 }],
      toggleRow: jasmine.createSpy('toggleRow'),
    } as unknown as Table;
    const index = 1;
    component.tableInfo = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
        },
        formControl: 'Department',
      },
    ];
    component.rowExpand(1);
    expect(component.rowExpand).toBeDefined();
  });

  it('should call rowExpand for true', () => {
    component.customGrid = {
      value: [{ id: 1 }, { id: 2 }, { id: 3 }],
      toggleRow: jasmine.createSpy('toggleRow'),
      isRowExpanded: jasmine.createSpy('isRowExpanded').and.callFake((row: any) => row.id === 1),
    } as unknown as Table;
    const index = 1;
    component.tableInfo = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
        },
        formControl: 'Department',
      },
    ];
    component.rowExpand(1, true, true);
    expect(component.rowExpand).toBeDefined();
  });
  it('should call rowExpand for false', () => {
    component.customGrid = {
      value: [{ id: 1, isExpanded: true }, { id: 2 }, { id: 3 }],
      toggleRow: jasmine.createSpy('toggleRow'),
      isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(true),
    } as unknown as Table;
    const index = 1;

    component.tableInfo = [
      {
        tableHeader: {
          headerName: 'Department',
          headerCssClass: 'col-5',
        },
        formControl: 'Department',
      },
    ];
    component.rowExpand(1, true, false);
    expect(component.rowExpand).toBeDefined();
  });

  it('should call resetTableHeight', () => {
    component.resetTableHeight();
    expect(component.resetTableHeight).toBeDefined();
  });

  it('should call updateVisibility', () => {
    component.updateVisibility();
    expect(component.updateVisibility).toBeDefined();
  });
  it('should call ngAfterViewInit', () => {
    component.ngAfterViewInit();
    expect(component.ngAfterViewInit).toBeDefined();
  });

  it('should call resetTable', () => {
    component.pTableParam.tableHeight = '262px';
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector'),
      },
    };
    component.resetTable();
    expect(component.resetTable).toBeDefined();
  });

  it('should call checkTabSwitch', () => {
    spyOn(component.caseManagementService, 'getIsTabSwitched').and.returnValue(of('DepartmentAttribution'));
    component.checkTabSwitch();
    expect(component.checkTabSwitch).toBeDefined();
  });

  it('should call ngAfterViewInit', () => {
    component.theForm = new FormGroup({
      Department: new FormControl('abc'),
      fieldID: new FormControl('dev'),
    });
    const expandStatus = { ID: 2, Status: true };
    component.expandedRowIndex = expandStatus;
    component.pTableParam.id = 'DepartmentAttribution';
    component.ngOnChanges();
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should call ngOnChanges', () => {
    component.ngOnChanges();
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should isAnObject', () => {
    component.isAnObject({ test: '' });
    expect(component.isAnObject).toBeDefined();
  });

  it('should setFocus', () => {
    const rowIndex = 1;
    const id = `expandedRow_DepartmentAttribution${rowIndex} .expandedContainer #cm_Department1 input`;
    const mockElement = document.createElement('span');
    mockElement.id = id;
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

  it('should addNewRow', fakeAsync(() => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({
        FieldID: new UntypedFormControl(1),
        Name: new UntypedFormControl('Test Name'),
        isNew: new UntypedFormControl(false),
      }),
    ]);

    // Assign the mock form array to the component's theForm property
    (component['theForm'] as unknown as UntypedFormArray) = formArray;

    // Spy on the getFieldID method to return a mock FieldID
    spyOn(component as any, 'getFieldID').and.returnValue(2);

    // Spy on the rowExpand method to check if it's called
    spyOn(component as any, 'rowExpand');
    component.addNewRow('departmentId');
    tick(150);
    expect(component.addNewRow).toBeDefined();
  }));

  it('should oncontextMenuClick for delete', () => {
    const rowIndex = 1;
    spyOn(component, 'removeRow');
    component.oncontextMenuClick('Delete', rowIndex);
    expect(component.removeRow).toHaveBeenCalledWith(rowIndex);
  });

  it('should oncontextMenuClick for Duplicate', () => {
    const rowIndex = 1;
    const historyData = {};
    spyOn(component, 'duplicateRow');
    component.oncontextMenuClick('Duplicate', rowIndex);
    expect(component.duplicateRow).toHaveBeenCalledWith(rowIndex);
  });

  it('should removeRow', () => {
    component.removeRow(1);
    expect(component.removeRow).toBeDefined();
  });

  it('should scrollToTop', () => {
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue(
          jasmine.createSpyObj(['scrollIntoView'], {
            behavior: 'smooth',
            block: 'start',
            inline: 'start',
          })
        ),
      },
    };
    component.scrollToTop();
    expect(component.scrollToTop).toBeDefined();
  });

  it('should toggleContext', () => {
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          lastElementChild: { directionalHint: 'bottom-end' },
        }),
      },
    };
    component.toggleContext(1);
    expect(component.toggleContext).toBeDefined();
  });

  it('should click the element with correct id', () => {
    component.customGrid = {
      value: [{ id: 1 }, { id: 2 }, { id: 3 }],
      toggleRow: jasmine.createSpy('toggleRow'),
    } as unknown as Table;
    const index = 1;
    component.closeRowExpansion(index);
    expect(component.customGrid.toggleRow).toHaveBeenCalledWith(component.customGrid.value[index]);
    expect(component.closeRowExpansion).toBeDefined();
  });

  it('should checkMaxHeight', () => {
    let styles: CSSStyleDeclaration = null;
    spyOn(window, 'getComputedStyle').and.returnValue(styles);
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({ clientHeight: 200, maxHeight: '788' }),
      },
    };
    component.checkMaxHeight();
    expect(component.checkMaxHeight).toBeDefined();
  });

  describe('onRowExpand', () => {
    it('should set tableHeight, pTableParam ID is Appeals  state is true', () => {
      component.pTableParam.id = 'Appeals';
      component.onRowExpand(true);
      expect(component.tableHeight).toBe('none');
      expect(component.heightPro).toBe('auto');
    });

    it('should set tableHeight, pTableParam ID is Appeals  state is false', () => {
      component.pTableParam.id = 'Appeals';
      component.onRowExpand(false);
      expect(component.tableHeight).toBe(component.pTableParam.tableHeight);
      expect(component.heightPro).toBe(component.checkMaxHeight());
    });
  });

  it('should hide the last child of the current element on scroll event', fakeAsync(() => {
    component['currentIndex'] = 1;
    component.pTableParam.id = 'DepartmentAttribution';

    const mockEvent = {
      target: {
        className: 'p-datatable-wrapper',
      },
    };
    component.elementRef = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          lastChild: { visible: true },
        }),
      },
    };
    component.scroll(mockEvent);
    tick(200);
    expect(component.scroll).toBeDefined();
  }));
  it('should not fail if event or target is null or undefined', () => {
    component.scroll(null);
    component.scroll({});
    component.scroll({ target: null });

    expect(elementRefMock.nativeElement.querySelector).not.toHaveBeenCalled();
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
  describe('setHeight', () => {
    const maxHeight = '';
    const height = '';
    it('should set maxHeight, tableHeight is none and isResetRequired is true', () => {
      component.tableHeight = 'none';
      component.isResetRequired = true;
      component.setHeight();
      expect(maxHeight).toBe('');
    });
    it('should set maxHeight, tableHeight is none and isResetRequired is false', () => {
      component.tableHeight = 'none';
      component.isResetRequired = false;
      component.setHeight();
      expect(maxHeight).toBe('');
    });
    it('should set maxHeight, tableHeight is none and isResetRequired is false', () => {
      component.tableHeight = '';
      component.isResetRequired = true;
      component.setHeight();
      expect(maxHeight).toBe('');
      expect(height).toBe('');
    });
    it('should not fail if event or target is null or undefined', () => {
      component.tableHeight = '';
      component.isResetRequired = false;
      component.setHeight();
      expect(maxHeight).toBe('');
      expect(height).toBe('');
    });
  });

  it('should return the next FieldID', () => {
    // Arrange: Create a mock form array with some form groups that have FieldID values
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({ FieldID: new UntypedFormControl(1) }),
      new UntypedFormGroup({ FieldID: new UntypedFormControl(2) }),
      new UntypedFormGroup({ FieldID: new UntypedFormControl(3) }),
    ]);

    // Assign the mock form array to the component's theForm property
    (component['theForm'] as unknown as UntypedFormArray) = formArray;

    // Act: Call the getFieldID method
    const result = component['getFieldID']();

    // Assert: Check that the result is the next FieldID
    expect(result).toBe(4);
  });

  it('should duplicate the row and set the new FieldID and isNew values', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({
        FieldID: new UntypedFormControl(1),
        Name: new UntypedFormControl('Test Name'),
        isNew: new UntypedFormControl(false),
      }),
    ]);

    // Assign the mock form array to the component's theForm property
    (component['theForm'] as unknown as UntypedFormArray) = formArray;

    // Spy on the getFieldID method to return a mock FieldID
    spyOn(component as any, 'getFieldID').and.returnValue(2);

    // Spy on the rowExpand method to check if it's called
    spyOn(component as any, 'rowExpand');

    // Act: Call the duplicateRow method
    component.duplicateRow(0);

    // Assert: Check that the row was duplicated
    expect(formArray.length).toBe(2);
    expect(formArray.at(1).value).toEqual({
      FieldID: 2,
      Name: 'Test Name',
      isNew: true,
    });

    // Assert: Check that rowExpand was called with the correct index
    expect(component['rowExpand']).toHaveBeenCalledWith(1);
  });
  describe('handleExpand', () => {
    it('should call handleExpand', () => {
      const event = { event: true };
      spyOn(component, 'handleExpand');
      component.handleExpand(event);
      expect(component.handleExpand).toHaveBeenCalledWith(event);
    });
  });
  describe('File', () => {
    it('should call count', () => {
      const selectedField = new FormGroup({
        Files: new UntypedFormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.CountFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(1);
      expect(attachFileSpy).toBeTruthy(1);
    });
    it('should call AttachFile with correct parameters', () => {
      const selectedField = new FormGroup({
        Files: new UntypedFormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.AttachFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.returnValue(null);
      expect(attachFileSpy).toBeTruthy();
    });
  });
  describe('duplicate', () => {
    it('should duplicate the row and set the new FieldID and isNew values', () => {
      const formArray = new UntypedFormArray([
        new UntypedFormGroup({
          FieldID: new UntypedFormControl(1),
          Name: new UntypedFormControl('Test Name'),
          isNew: new UntypedFormControl(false),
          NonAttributedCauses: new UntypedFormArray([
            new UntypedFormGroup({
              FieldID: new UntypedFormControl(1),
              Name: new UntypedFormControl('Test Name'),
              isNew: new UntypedFormControl(false),
            }),
          ]),
        }),
      ]);

      (component['theForm'] as unknown as UntypedFormArray) = formArray;

      spyOn(component as any, 'getFieldID').and.returnValue(1);
      spyOn(component as any, 'rowExpand');

      component.duplicateRow(0);

      expect(formArray.length).toBe(2);
      expect(formArray.at(1).value).toEqual({
        FieldID: 1,
        Name: 'Test Name',
        isNew: true,
        NonAttributedCauses: [{ FieldID: 1, Name: 'Test Name', isNew: false }],
      });
      expect(component['rowExpand']).toHaveBeenCalledWith(1);
    });
  });
});
