import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { GridComponent } from './grid.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormControl,
  FormGroup,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { ElementRef } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of, Subject } from 'rxjs';
import { Table } from 'primeng/table';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
} from 'projects/cm-midas-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { NavigationEnd, Router } from '@angular/router';

describe('GridComponent', () => {
  let component: GridComponent;
  let fixture: ComponentFixture<GridComponent>;
  let elementRef: ElementRef;
  let modalService: BsModalService;
  let httpMock: HttpTestingController;
  let router: Router;
  let routerEventsSubject: Subject<any>;

  const buildFormArray = (count: number = 2): UntypedFormArray => {
    const groups = [];
    for (let i = 0; i < count; i++) {
      groups.push(
        new UntypedFormGroup({
          FieldID: new UntypedFormControl(i),
          Name: new UntypedFormControl('Name ' + i),
          isNew: new UntypedFormControl(false),
          Department: new UntypedFormControl('Dept ' + i),
        })
      );
    }
    return new UntypedFormArray(groups);
  };

  const buildCustomGrid = (formArray?: UntypedFormArray) => {
    const fa = formArray || buildFormArray();
    return {
      value: fa.controls,
      toggleRow: jasmine.createSpy('toggleRow'),
      isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(false),
    } as unknown as Table;
  };

  const defaultTableInfo = [
    {
      tableHeader: {
        headerName: 'Department',
        headerCssClass: 'col-5',
        isSortEnabled: true,
      },
      formControl: 'Department',
      isSearchable: true,
    },
  ];

  const defaultPTableParam = {
    dataKey: 'value.customID',
    lazy: true,
    id: 'DepartmentAttribution',
    tableHeight: '262px',
    deleteText: 'row',
    deleteTitle: 'Row',
    SelectionRequired: false,
    expandViewGrid: false,
    searchData: { searchLabel: 'Search', searchPlaceholder: 'Search...', searchValue: '' },
  };

  beforeEach(async () => {
    routerEventsSubject = new Subject();

    await TestBed.configureTestingModule({
      imports: [
        GridComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
      ],
      providers: [
        CmCaseManagementService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiPatientService,
        BsModalService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(GridComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    router = TestBed.inject(Router);
    httpMock = TestBed.inject(HttpTestingController);

    component.pTableParam = { ...defaultPTableParam } as any;
    component.tableInfo = [...defaultTableInfo] as any;
    component.theForm = buildFormArray() as unknown as FormGroup;

    elementRef = fixture.componentRef.injector.get<ElementRef>(ElementRef);
    elementRef.nativeElement.innerHTML = `<div id="DepartmentAttribution"><div id="table-container"></div></div>`;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should have default values', () => {
      expect(component.visible).toBeTrue();
      expect(component.isExpanded).toBeFalse();
      expect(component.selectedRow).toBe(-1);
      expect(component.sortOrder).toBe(1);
      expect(component.sortField).toBe('');
      expect(component.totalRows).toBe(0);
      expect(component.enableAddBtn).toBeFalse();
      expect(component.enableSearch).toBeFalse();
      expect(component.requiredExpandRowValidation).toBeFalse();
      expect(component.fromUtility).toBeFalse();
    });

    it('should set isTabDevice in constructor', () => {
      expect(component.isTabDevice).toBeDefined();
    });

    it('should initialize expandedRowTemplateRef as null', () => {
      expect(component.expandedRowTemplateRef).toBeNull();
    });

    it('should have empty contextMenuList initially', () => {
      expect(component['contextMenuList']).toBeDefined();
    });

    // @Input/@Output bindings
    it('should accept @Input expandedRowTemplateRef', () => {
      component.expandedRowTemplateRef = null;
      expect(component.expandedRowTemplateRef).toBeNull();
    });

    it('should accept @Input tableInfo', () => {
      component.tableInfo = [];
      expect(component.tableInfo).toEqual([]);
    });

    it('should accept @Input isInquiry', () => {
      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();
    });

    it('should accept @Input enableAddBtn', () => {
      component.enableAddBtn = true;
      expect(component.enableAddBtn).toBeTrue();
    });

    it('should accept @Input enableSearch', () => {
      component.enableSearch = true;
      expect(component.enableSearch).toBeTrue();
    });

    it('should have Output emitters defined', () => {
      expect(component.getExpandedRowIndexFromStore).toBeDefined();
      expect(component.selectedRowIndex).toBeDefined();
      expect(component.getDeletedRow).toBeDefined();
      expect(component.collapseAttempted).toBeDefined();
      expect(component.newRowAdded).toBeDefined();
      expect(component.trackingLinkData).toBeDefined();
      expect(component.pageChange).toBeDefined();
      expect(component.sortChange).toBeDefined();
    });
  });

  // ─── GETTERS / SETTERS ────────────────────────────────────────────
  describe('GETTERS / SETTERS', () => {
    describe('isStyleGrid (HostBinding)', () => {
      it('should return true when fromUtility is true', () => {
        component.fromUtility = true;
        expect(component.isStyleGrid).toBeTrue();
      });

      it('should return false when fromUtility is false', () => {
        component.fromUtility = false;
        expect(component.isStyleGrid).toBeFalse();
      });
    });

    describe('formArray', () => {
      it('should return controls of theForm as FormArray', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        expect(component.formArray.length).toBe(3);
      });

      it('should return undefined when theForm is null', () => {
        component.theForm = null;
        expect(component.formArray).toBeUndefined();
      });
    });
  });

  // ─── LIFECYCLE HOOKS ──────────────────────────────────────────────
  describe('LIFECYCLE HOOKS', () => {
    describe('ngOnInit', () => {
      it('should call updateRouteFlags and setDefaultMenuItems', () => {
        spyOn<any>(component, 'updateRouteFlags');
        spyOn(component, 'setDefaultMenuItems');
        component.ngOnInit();
        expect(component['updateRouteFlags']).toHaveBeenCalled();
        expect(component.setDefaultMenuItems).toHaveBeenCalled();
      });

      it('should subscribe to router events and call updateRouteFlags on NavigationEnd', () => {
        spyOn<any>(component, 'updateRouteFlags');
        // ngOnInit subscribes to router.events
        component.ngOnInit();
        // Simulate NavigationEnd
        const navEnd = new NavigationEnd(1, '/qualitymanagement', '/qualitymanagement');
        (router.events as Subject<any>).next(navEnd);
        // called once in ngOnInit + once from the event
        expect(component['updateRouteFlags']).toHaveBeenCalledTimes(2);
      });

      it('should refresh contextMenuList when theForm.statusChanges emits (AB#1730494)', fakeAsync(() => {
        component.ngOnInit();
        spyOn(component, 'setDefaultMenuItems');
        (component.theForm as unknown as FormArray).at(0).setErrors({ required: true });
        (component.theForm as unknown as FormArray).updateValueAndValidity();
        tick(0); // the subscription is piped through `debounceTime(0)` (grid.component.ts:167)
        expect(component.setDefaultMenuItems).toHaveBeenCalled();
      }));

      it('should disable Duplicate once theForm becomes invalid, and re-enable once resolved (AB#1730494)', fakeAsync(() => {
        component.ngOnInit();
        let dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeFalse();

        const firstControl = (component.theForm as unknown as FormArray).at(0);
        firstControl.setErrors({ required: true });
        (component.theForm as unknown as FormArray).updateValueAndValidity();
        tick(0); // the subscription is piped through `debounceTime(0)` (grid.component.ts:167)
        dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeTrue();

        firstControl.setErrors(null);
        (component.theForm as unknown as FormArray).updateValueAndValidity();
        tick(0);
        dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeFalse();
      }));
    });

    describe('updateRouteFlags', () => {
      it('should set isQualityManagementRoute true when url includes qualitymanagement', () => {
        spyOnProperty(router, 'url', 'get').and.returnValue('/qualitymanagement/review');
        component['updateRouteFlags']();
        expect(component.isQualityManagementRoute).toBeTrue();
      });

      it('should set isQualityReviewRoute true when url includes qualityreview', () => {
        spyOnProperty(router, 'url', 'get').and.returnValue('/qualityreview/details');
        component['updateRouteFlags']();
        expect(component.isQualityReviewRoute).toBeTrue();
      });

      it('should set both flags false when url does not match', () => {
        spyOnProperty(router, 'url', 'get').and.returnValue('/dashboard');
        component['updateRouteFlags']();
        expect(component.isQualityManagementRoute).toBeFalse();
        expect(component.isQualityReviewRoute).toBeFalse();
      });

      it('should set isQualityManagementRoute true when url includes drug-therapy', () => {
        spyOnProperty(router, 'url', 'get').and.returnValue('/clinicaldatamanagement/drug-therapy');
        component['updateRouteFlags']();
        expect(component.isQualityManagementRoute).toBeTrue();
      });
    });

    describe('ngAfterViewInit', () => {
      it('should set tableHeight from pTableParam', fakeAsync(() => {
        component.pTableParam.tableHeight = '300px';
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngAfterViewInit();
        tick(200);
        expect(component.tableHeight).toBe('300px');
      }));

      it('should call rowExpand with expandedRowIndex ID and set selectedRow', fakeAsync(() => {
        spyOn(component, 'rowExpand');
        component.expandedRowIndex = { ID: 2, Status: true };
        component.ngAfterViewInit();
        tick(200);
        expect(component.rowExpand).toHaveBeenCalledWith(2, true, true);
        expect(component.selectedRow).toBe(2);
      }));

      it('should subscribe to theForm valueChanges when enableSearch is true', fakeAsync(() => {
        component.enableSearch = true;
        component.pTableParam.searchData = { searchValue: 'test' };
        const fa = buildFormArray(2);
        component.theForm = fa as unknown as FormGroup;
        spyOn(component, 'triggerSearch');
        component.totalRows = 0;
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngAfterViewInit();
        tick(200);

        // Add a new control to trigger valueChanges
        fa.push(new UntypedFormGroup({
          FieldID: new UntypedFormControl(5),
          Name: new UntypedFormControl('New'),
          isNew: new UntypedFormControl(true),
          Department: new UntypedFormControl('Dept'),
        }));
        tick(200);
        expect(component.triggerSearch).toHaveBeenCalled();
      }));

      it('should not call triggerSearch when enableSearch is false', fakeAsync(() => {
        component.enableSearch = false;
        const fa = buildFormArray(2);
        component.theForm = fa as unknown as FormGroup;
        spyOn(component, 'triggerSearch');
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngAfterViewInit();
        tick(200);
        fa.push(new UntypedFormGroup({
          FieldID: new UntypedFormControl(5),
          Name: new UntypedFormControl('New'),
          isNew: new UntypedFormControl(true),
          Department: new UntypedFormControl('Dept'),
        }));
        tick(200);
        expect(component.triggerSearch).not.toHaveBeenCalled();
      }));
    });

    describe('ngOnChanges', () => {
      it('should disable Duplicate row / Delete when isInquiry arrives after ngOnInit', fakeAsync(() => {
        // Hosts with an async ngOnInit resolve isInquiry only after this grid is created, so the
        // ngOnInit snapshot of contextMenuList is taken with isInquiry still false.
        component.isInquiry = false;
        component.theForm = buildFormArray() as unknown as FormGroup;
        component.ngOnInit();
        expect(
          (component.contextMenuList.find((item: any) => item.key === 'Delete') as any).disabled
        ).toBeFalse();

        component.isInquiry = true;
        component.expandedRowIndex = { ID: -1, Status: false };

        component.ngOnChanges({
          isInquiry: { previousValue: false, currentValue: true, firstChange: false, isFirstChange: () => false },
        });

        tick(200);

        expect(
          (component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any).disabled
        ).toBeTrue();
        expect(
          (component.contextMenuList.find((item: any) => item.key === 'Delete') as any).disabled
        ).toBeTrue();
      }));

      it('should not rebuild the row-actions menu when only expandedRowIndex changes', fakeAsync(() => {
        // Rebuilding hands a fresh array to every row's sympl-quick-menu [items]; expand/collapse
        // must not churn it (a popover can be open at the time).
        component.theForm = buildFormArray() as unknown as FormGroup;
        component.ngOnInit();
        const menuBefore = component.contextMenuList;

        component.expandedRowIndex = { ID: 0, Status: true };
        component.ngOnChanges({
          expandedRowIndex: {
            previousValue: { ID: -1, Status: false },
            currentValue: { ID: 0, Status: true },
            firstChange: false,
            isFirstChange: () => false,
          },
        });
        tick(200);

        expect(component.contextMenuList).toBe(menuBefore);
      }));
      it('should set tableHeight when documentList and theForm valid', fakeAsync(() => {
        component.pTableParam.documentList = true;
        component.pTableParam.tableHeight = '400px';
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngOnChanges();
        tick(200);
        expect(component.tableHeight).toBe('400px');
      }));

      it('should not set tableHeight when theForm invalid', fakeAsync(() => {
        component.pTableParam.documentList = true;
        component.pTableParam.tableHeight = '400px';
        component.tableHeight = 'none';

        // make form invalid
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Name: new UntypedFormControl('', Validators.required),
            isNew: new UntypedFormControl(false),
            Department: new UntypedFormControl(''),
          }),
        ]);
        fa.at(0).get('Name').setValue('');
        fa.at(0).get('Name').setErrors({ required: true });
        component.theForm = fa as unknown as FormGroup;
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngOnChanges();
        tick(200);
        expect(component.tableHeight).toBe('none');
      }));

      it('should set formArray$ and totalRows after delay', fakeAsync(() => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.expandedRowIndex = { ID: -1, Status: false };
        component.ngOnChanges();
        tick(200);
        expect(component.formArray$).toBeDefined();
        expect(component.totalRows).toBe(3);
      }));

      it('should call triggerSearch when enableSearch and searchValue present', fakeAsync(() => {
        component.enableSearch = true;
        component.pTableParam.searchData = { searchValue: 'test' };
        component.expandedRowIndex = { ID: -1, Status: false };
        spyOn(component, 'triggerSearch');
        component.ngOnChanges();
        tick(200);
        expect(component.triggerSearch).toHaveBeenCalledWith('test');
      }));

      it('should not call triggerSearch when enableSearch is false', fakeAsync(() => {
        component.enableSearch = false;
        component.expandedRowIndex = { ID: -1, Status: false };
        spyOn(component, 'triggerSearch');
        component.ngOnChanges();
        tick(200);
        expect(component.triggerSearch).not.toHaveBeenCalled();
      }));

      it('should set initialLoadComplete when pagination, not loading, and documentTotalCount > 0', fakeAsync(() => {
        component.pTableParam.pagination = true;
        component.pTableParam.isLoading = false;
        component.pTableParam.documentTotalCount = 10;
        component.initialLoadComplete = false;
        component.expandedRowIndex = { ID: -1, Status: false };

        component.ngOnChanges();
        tick(200);

        expect(component.initialLoadComplete).toBeTrue();
      }));

      it('should not set initialLoadComplete when already complete', fakeAsync(() => {
        component.pTableParam.pagination = true;
        component.pTableParam.isLoading = false;
        component.pTableParam.documentTotalCount = 10;
        component.initialLoadComplete = true;
        component.expandedRowIndex = { ID: -1, Status: false };

        component.ngOnChanges();
        tick(200);

        // Still true, but the branch was skipped
        expect(component.initialLoadComplete).toBeTrue();
      }));

      it('should not set initialLoadComplete when isLoading is true', fakeAsync(() => {
        component.pTableParam.pagination = true;
        component.pTableParam.isLoading = true;
        component.pTableParam.documentTotalCount = 10;
        component.initialLoadComplete = false;
        component.expandedRowIndex = { ID: -1, Status: false };

        component.ngOnChanges();
        tick(200);

        expect(component.initialLoadComplete).toBeFalse();
      }));
    });

    describe('ngOnDestroy', () => {
      it('should unsubscribe from subSink', () => {
        spyOn(component['subSink'], 'unsubscribe');
        component.ngOnDestroy();
        expect(component['subSink'].unsubscribe).toHaveBeenCalled();
      });
    });
  });

  // ─── PUBLIC METHODS ───────────────────────────────────────────────
  describe('PUBLIC METHODS', () => {
    describe('isAnObject', () => {
      it('should return true for object', () => {
        expect(component.isAnObject({ test: '' })).toBeTrue();
      });

      it('should return false for string', () => {
        expect(component.isAnObject('test' as any)).toBeFalse();
      });

      it('should return false for number', () => {
        expect(component.isAnObject(42 as any)).toBeFalse();
      });

      it('should return true for null (typeof null === object)', () => {
        expect(component.isAnObject(null)).toBeTrue();
      });
    });

    describe('searchValue', () => {
      it('should return true when string formValue includes searchVal', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('Cardiology') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.searchValue(fg, 'card')).toBeTrue();
      });

      it('should return false when string formValue does not include searchVal', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('Cardiology') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.searchValue(fg, 'xyz')).toBeFalse();
      });

      it('should return true when object formValue Name includes searchVal', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl({ Name: 'Cardiology' }) });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.searchValue(fg, 'card')).toBeTrue();
      });

      it('should return false when isSearchable is false', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('Cardiology') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: false, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.searchValue(fg, 'card')).toBeFalse();
      });
    });

    describe('isEmptyRow', () => {
      it('should return true when string formValue is empty', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.isEmptyRow(fg)).toBeTrue();
      });

      it('should return true when object formValue Name is empty', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl({ Name: '' }) });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.isEmptyRow(fg)).toBeTrue();
      });

      it('should return false when string formValue is not empty', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('Cardiology') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.isEmptyRow(fg)).toBeFalse();
      });

      it('should return false when isSearchable is false', () => {
        const fg = new UntypedFormGroup({ Department: new UntypedFormControl('') });
        component.tableInfo = [{ formControl: 'Department', isSearchable: false, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        expect(component.isEmptyRow(fg)).toBeFalse();
      });
    });

    describe('triggerSearch', () => {
      it('should filter formArray$ to matching rows', fakeAsync(() => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Department: new UntypedFormControl('Cardiology'),
            isNew: new UntypedFormControl(false),
          }),
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(1),
            Department: new UntypedFormControl('Neurology'),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        component.pTableParam.searchData = { searchValue: '' };

        component.triggerSearch('Cardio');
        tick(200);

        expect(component.formArray$.length).toBe(1);
        expect(component.pTableParam.searchData.searchValue).toBe('Cardio');
      }));

      it('should include new empty rows in results', fakeAsync(() => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Department: new UntypedFormControl(''),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        component.tableInfo = [{ formControl: 'Department', isSearchable: true, tableHeader: { headerName: 'Dept', headerCssClass: '' } }] as any;
        component.pTableParam.searchData = { searchValue: '' };

        component.triggerSearch('anything');
        tick(200);

        // isNew is false and isEmptyRow returns true => included
        expect(component.formArray$.length).toBe(1);
      }));
    });

    describe('getSelectedGrid', () => {
      it('should return filtered grid when enableSearch and match found', () => {
        const fa = buildFormArray(3);
        component.customGrid = { value: fa.controls } as unknown as Table;
        component.enableSearch = true;
        const result = component.getSelectedGrid(1);
        expect(result).toBeDefined();
      });

      it('should return grid value at index when enableSearch is false', () => {
        const fa = buildFormArray(3);
        component.customGrid = { value: fa.controls } as unknown as Table;
        component.enableSearch = false;
        const result = component.getSelectedGrid(1);
        expect(result).toBe(fa.controls[1] as unknown);
      });

      it('should return grid value at index when enableSearch is true but no match', () => {
        const fa = buildFormArray(3);
        component.customGrid = { value: fa.controls } as unknown as Table;
        component.enableSearch = true;
        // FieldID 99 doesn't exist, filter returns empty, so falls to customGrid.value[index]
        const result = component.getSelectedGrid(99);
        expect(result).toBe(fa.controls[99] as unknown);
      });
    });

    describe('rowExpand', () => {
      beforeEach(() => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.tableInfo = [...defaultTableInfo] as any;
        spyOn(component, 'scrollToTop');
        spyOn(component.selectedRowIndex, 'emit');
      });

      it('should call scrollToTop and emit selectedRowIndex on every call', () => {
        component.rowExpand(1);
        expect(component.scrollToTop).toHaveBeenCalled();
        expect(component.selectedRowIndex.emit).toHaveBeenCalledWith(1);
      });

      it('should resolve expandRowIndex from customGrid when enableSearch is true and index != -1', () => {
        component.enableSearch = true;
        component.rowExpand(1);
        expect(component.scrollToTop).toHaveBeenCalled();
      });

      it('should not resolve from customGrid when index is -1', () => {
        component.enableSearch = true;
        component.rowExpand(-1);
        expect(component.scrollToTop).toHaveBeenCalled();
      });

      it('should validate and return early when requiredExpandRowValidation is true and row is invalid', () => {
        component.requiredExpandRowValidation = true;
        component.selectedRow = 1;
        const fa = component.theForm as unknown as UntypedFormArray;
        fa.at(1).get('Name').setValidators(Validators.required);
        fa.at(1).get('Name').setValue('');
        fa.at(1).get('Name').updateValueAndValidity();
        spyOn(component, 'triggerExpandRowValidation').and.returnValue(true);

        component.rowExpand(0, false);
        // Early return means scrollToTop and selectedRowIndex.emit are NOT called
        expect(component.triggerExpandRowValidation).toHaveBeenCalled();
      });

      it('should NOT return early when requiredExpandRowValidation is true but row is valid', () => {
        component.requiredExpandRowValidation = true;
        component.selectedRow = 1;
        spyOn(component, 'triggerExpandRowValidation').and.returnValue(false);
        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        component.rowExpand(1, false);
        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalled();
      });

      it('should skip the containment gate when no row is open yet (selectedRow = -1)', () => {
        // The first `Add entry` on a freshly loaded grid: `selectedRow` is still the initial -1 that
        // `expandedRowIndex.ID` seeds, so there is NO open row for the containment gate to validate.
        // `FormArray.at(-1)` resolves negative indices from the end, so the gate would otherwise validate
        // the LAST row — which, 150ms after `addNewRow` pushed it, is the brand-new empty row. It is
        // invalid by definition, so the gate stamps `required` on it and returns early, and the row the
        // user just asked for never opens.
        component.requiredExpandRowValidation = true;
        component.selectedRow = -1;
        spyOn(component, 'triggerExpandRowValidation').and.callThrough();

        expect(() => component.rowExpand(0, false)).not.toThrow();
        expect(component.triggerExpandRowValidation).not.toHaveBeenCalled();
        expect(component.scrollToTop).toHaveBeenCalled();
      });

      it('should toggle row and emit when isExpandInError, control invalid, index >= 0, not isRowExpanded', () => {
        component.pTableParam.isExpandInError = true;
        const fa = component.theForm as unknown as UntypedFormArray;
        fa.at(1).get('Name').setValidators(Validators.required);
        fa.at(1).get('Name').setValue('');
        fa.at(1).get('Name').setErrors({ required: true });

        component.rowExpand(1, false);
        expect(component.customGrid.toggleRow).toHaveBeenCalled();
      });

      it('should toggle row for valid form, tableInfo length > 0, index >= 0, not isRowExpanded', () => {
        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        component.rowExpand(1, false);
        expect(component.customGrid.toggleRow).toHaveBeenCalled();
        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalledWith({ ID: 1, Status: true });
        expect(component.selectedRow).toBe(1);
      });

      it('should set entrySelectedRow to [] when SelectionRequired is false', () => {
        component.pTableParam.SelectionRequired = false;
        component.rowExpand(1, false);
        expect(component.entrySelectedRow).toEqual([]);
      });

      it('should call getSelectedRow when SelectionRequired is true', () => {
        component.pTableParam.SelectionRequired = true;
        spyOn(component, 'getSelectedRow').and.returnValue({} as any);
        component.rowExpand(1, false);
        expect(component.getSelectedRow).toHaveBeenCalled();
      });

      it('should handle isRowExpanded=true branch: toggle when isExpanded != status', () => {
        (component.customGrid.isRowExpanded as jasmine.Spy).and.returnValue(false);
        component.rowExpand(1, true, true);
        expect(component.customGrid.toggleRow).toHaveBeenCalled();
      });

      it('should handle isRowExpanded=true branch: no toggle when isExpanded === status', () => {
        (component.customGrid.isRowExpanded as jasmine.Spy).and.returnValue(true);
        component.rowExpand(1, true, true);
        expect(component.customGrid.toggleRow).not.toHaveBeenCalled();
      });

      it('should call getSelectedRow in isRowExpanded branch when SelectionRequired is true', () => {
        component.pTableParam.SelectionRequired = true;
        (component.customGrid.isRowExpanded as jasmine.Spy).and.returnValue(true);
        spyOn(component, 'getSelectedRow').and.returnValue({} as any);
        component.rowExpand(1, true, true);
        expect(component.getSelectedRow).toHaveBeenCalled();
      });

      it('should enter else branch when form is invalid and index >= 0', fakeAsync(() => {
        const fa = component.theForm as unknown as UntypedFormArray;
        fa.at(0).get('Name').setValidators(Validators.required);
        fa.at(0).get('Name').setValue('');
        fa.at(0).get('Name').setErrors({ required: true });
        component.selectedRow = 0;
        component.tableInfo = [];

        spyOn(component.collapseAttempted, 'emit');
        component.rowExpand(1, false);
        tick(100);
        expect(component.collapseAttempted.emit).toHaveBeenCalled();
      }));

      it('should enter else branch for negative index', () => {
        component.rowExpand(-1, false);
        expect(component.scrollToTop).toHaveBeenCalled();
      });

      // Bug fix: rowExpand() is called automatically from ngAfterViewInit/ngOnChanges with an
      // undefined index whenever the consumer never binds [expandedRowIndex] (e.g. Blood Bank). That
      // is not a real collapse attempt, so it must not pop the "Unresolved errors" modal just because
      // the form happens to be invalid at that moment (e.g. on every pill re-activation).
      it('should NOT emit collapseAttempted for an undefined index even when the form is invalid', fakeAsync(() => {
        const fa = component.theForm as unknown as UntypedFormArray;
        fa.at(0).get('Name').setValidators(Validators.required);
        fa.at(0).get('Name').setValue('');
        fa.at(0).get('Name').setErrors({ required: true });
        component.selectedRow = 0;
        component.tableInfo = [];

        spyOn(component.collapseAttempted, 'emit');
        component.rowExpand(undefined, true);
        tick(100);
        expect(component.collapseAttempted.emit).not.toHaveBeenCalled();
      }));

      it('should NOT emit collapseAttempted for a negative index even when the form is invalid', fakeAsync(() => {
        const fa = component.theForm as unknown as UntypedFormArray;
        fa.at(0).get('Name').setValidators(Validators.required);
        fa.at(0).get('Name').setValue('');
        fa.at(0).get('Name').setErrors({ required: true });
        component.selectedRow = 0;
        component.tableInfo = [];

        spyOn(component.collapseAttempted, 'emit');
        component.rowExpand(-1, false);
        tick(100);
        expect(component.collapseAttempted.emit).not.toHaveBeenCalled();
      }));
    });

    describe('getSelectedRow', () => {
      it('should return matching row when enableSearch and match found', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = true;
        const result = component.getSelectedRow(1);
        expect(result).toBe(fa.controls[1]);
      });

      it('should return theForm.controls[fieldID] when enableSearch is false', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        const result = component.getSelectedRow(1);
        expect(result).toBe((component.theForm as unknown as UntypedFormArray).controls[1]);
      });

      it('should return theForm.controls[fieldID] when no match found with enableSearch', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = true;
        const result = component.getSelectedRow(99);
        expect(result).toBeUndefined();
      });
    });

    describe('scrollToTop', () => {
      it('should call scrollIntoView with block start when expandViewGrid is false', fakeAsync(() => {
        const mockElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector === '.expandedBackground') return mockElement;
              return null;
            }),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false } as any;
        component.selectedRow = 5;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
      }));

      it('should call scrollIntoView with block center when expandViewGrid is true', fakeAsync(() => {
        const mockElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector === '.expandedBackground') return mockElement;
              return null;
            }),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: true, lazy: false } as any;
        component.selectedRow = 5;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'center' });
      }));

      it('should use pTableParam id selector when selectedRow is 0', fakeAsync(() => {
        const mockElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false } as any;
        component.selectedRow = 0;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('#testTable');
      }));

      it('should do nothing when InputField is null', fakeAsync(() => {
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false } as any;
        component.selectedRow = 5;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        expect(() => component.scrollToTop()).not.toThrow();
      }));

      it('should use document-name-header when selectedRow is not 0 and not tab device portrait', fakeAsync(() => {
        const headerElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector === '.document-name-header') return headerElement;
              return null;
            }),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false } as any;
        component.selectedRow = 3;
        component.isTabDevice = false;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        expect(headerElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
      }));

      it('should use pTableParam id selector when isTabDevice with documentLength and isPortrait', fakeAsync(() => {
        const mockElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false, documentLength: 10, isPortrait: true } as any;
        component.selectedRow = 3;
        component.isTabDevice = true;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('#testTable');
        expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
      }));

      it('should not use pTableParam id when isTabDevice but documentLength is 0', fakeAsync(() => {
        const mockElement = jasmine.createSpyObj('HTMLElement', ['scrollIntoView']);
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector === '.expandedBackground') return mockElement;
              return null;
            }),
          },
        };
        component.pTableParam = { id: 'testTable', expandViewGrid: false, lazy: false, documentLength: 0, isPortrait: true } as any;
        component.selectedRow = 3;
        component.isTabDevice = true;

        spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
          cb(0);
          return 1;
        });

        component.scrollToTop();
        // documentLength is 0 (falsy), so it falls to the else branch
        expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
      }));
    });

    describe('closeRowExpansion', () => {
      it('should toggle row and emit when customGrid has values', () => {
        component.customGrid = buildCustomGrid();
        component.pTableParam.SelectionRequired = false;
        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        spyOn(component.collapseAttempted, 'emit');

        component.closeRowExpansion(1);
        expect(component.customGrid.toggleRow).toHaveBeenCalled();
        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalledWith({ ID: 1, Status: false });
        expect(component.collapseAttempted.emit).toHaveBeenCalled();
      });

      it('should set entrySelectedRow from theForm.controls when SelectionRequired is true', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.pTableParam.SelectionRequired = true;
        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        spyOn(component.collapseAttempted, 'emit');

        component.closeRowExpansion(1);
        expect(component.entrySelectedRow).toBe((component.theForm as unknown as UntypedFormArray).controls[1]);
      });

      it('should validate and return early when requiredExpandRowValidation and row is invalid', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.requiredExpandRowValidation = true;
        spyOn(component, 'triggerExpandRowValidation').and.returnValue(true);
        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        spyOn(component.collapseAttempted, 'emit');

        component.closeRowExpansion(1);
        // Early return inside the outer if block means toggleRow, getExpandedRowIndexFromStore, and collapseAttempted are NOT reached
        expect(component.customGrid.toggleRow).not.toHaveBeenCalled();
        expect(component.collapseAttempted.emit).not.toHaveBeenCalled();
      });

      it('should only emit collapseAttempted when customGrid has no values', () => {
        component.customGrid = { value: [] } as unknown as Table;
        spyOn(component.collapseAttempted, 'emit');

        component.closeRowExpansion(0);
        expect(component.collapseAttempted.emit).toHaveBeenCalled();
      });

      it('should only emit collapseAttempted when customGrid value is null', () => {
        component.customGrid = { value: null } as unknown as Table;
        spyOn(component.collapseAttempted, 'emit');

        component.closeRowExpansion(0);
        expect(component.collapseAttempted.emit).toHaveBeenCalled();
      });
    });

    describe('onRowExpand', () => {
      it('should set tableHeight to none when state is true and expandViewGrid is false', () => {
        component.pTableParam.expandViewGrid = false;
        component.pTableParam.tableHeight = '300px';
        component.onRowExpand(true);
        expect(component.tableHeight).toBe('none');
        expect(component.isExpanded).toBeTrue();
      });

      it('should set tableHeight to pTableParam.tableHeight when state is false', () => {
        component.pTableParam.tableHeight = '300px';
        component.onRowExpand(false);
        expect(component.tableHeight).toBe('300px');
        expect(component.isExpanded).toBeFalse();
      });

      it('should set tableHeight to pTableParam.tableHeight when state is true but expandViewGrid is true', () => {
        component.pTableParam.expandViewGrid = true;
        component.pTableParam.tableHeight = '300px';
        component.onRowExpand(true);
        expect(component.tableHeight).toBe('300px');
        expect(component.isExpanded).toBeTrue();
      });
    });

    describe('addNewRow', () => {
      it('should call caseManagementService.setNewRow and emit newRowAdded', fakeAsync(() => {
        const fa = buildFormArray(2);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        spyOn(component.caseManagementService, 'setNewRow');
        spyOn(component, 'rowExpand');
        spyOn(component.newRowAdded, 'emit');
        spyOn<any>(component, 'getFieldID').and.returnValue(5);

        component.addNewRow('testId');
        tick(200);

        expect(component.caseManagementService.setNewRow).toHaveBeenCalledWith({ length: 5, pTableId: 'testId' });
        expect(component.rowExpand).toHaveBeenCalledWith(2);
        expect(component.newRowAdded.emit).toHaveBeenCalled();
      }));

      it('should use customGrid.value.length when enableSearch is true', fakeAsync(() => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.enableSearch = true;
        spyOn(component.caseManagementService, 'setNewRow');
        spyOn(component, 'rowExpand');
        spyOn<any>(component, 'getFieldID').and.returnValue(5);

        component.addNewRow('testId');
        tick(200);

        expect(component.rowExpand).toHaveBeenCalledWith(3);
      }));

      it('should mark theForm as touched and dirty', fakeAsync(() => {
        const fa = buildFormArray(1);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        spyOn(component.caseManagementService, 'setNewRow');
        spyOn(component, 'rowExpand');
        spyOn<any>(component, 'getFieldID').and.returnValue(1);

        component.addNewRow('testId');
        tick(200);

        expect(component.theForm.touched).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
      }));
    });

    describe('handleExpand', () => {
      it('should call stopPropagation on the event', () => {
        const event = { stopPropagation: jasmine.createSpy('stopPropagation') };
        component.handleExpand(event);
        expect(event.stopPropagation).toHaveBeenCalled();
      });

      it('should not throw when event is null', () => {
        expect(() => component.handleExpand(null)).not.toThrow();
      });
    });

    describe('setDefaultMenuItems', () => {
      it('should set Duplicate disabled when isInquiry is true', () => {
        component.isInquiry = true;
        component.setDefaultMenuItems();
        const dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeTrue();
      });

      it('should set Duplicate disabled when theForm is invalid', () => {
        component.isInquiry = false;
        const fa = new UntypedFormArray([
          new UntypedFormGroup({ Name: new UntypedFormControl('', Validators.required) }),
        ]);
        fa.at(0).get('Name').setErrors({ required: true });
        component.theForm = fa as unknown as FormGroup;
        component.setDefaultMenuItems();
        const dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeTrue();
      });

      it('should set Duplicate not disabled when isInquiry false and form valid', () => {
        component.isInquiry = false;
        component.theForm = buildFormArray() as unknown as FormGroup;
        component.setDefaultMenuItems();
        const dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeFalse();
      });

      it('should set Delete disabled when isInquiry is true', () => {
        component.isInquiry = true;
        component.setDefaultMenuItems();
        const delItem = component.contextMenuList.find((item: any) => item.key === 'Delete') as any;
        expect(delItem.disabled).toBeTrue();
      });

      it('should set Delete not disabled when isInquiry is false', () => {
        component.isInquiry = false;
        component.setDefaultMenuItems();
        const delItem = component.contextMenuList.find((item: any) => item.key === 'Delete') as any;
        expect(delItem.disabled).toBeFalse();
      });

      it('should disable Duplicate when disableDuplicate is true on pTableParam', () => {
        component.isInquiry = false;
        component.theForm = buildFormArray() as unknown as FormGroup;
        component.pTableParam.disableDuplicate = true;
        component.setDefaultMenuItems();
        const dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeTrue();
      });

      it('should check specific row validity when rowIndex is provided', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({ Name: new UntypedFormControl('valid') }),
          new UntypedFormGroup({ Name: new UntypedFormControl('', Validators.required) }),
        ]);
        fa.at(1).get('Name').setErrors({ required: true });
        component.theForm = fa as unknown as FormGroup;
        component.isInquiry = false;

        // Row 0 is valid — Duplicate should be enabled
        component.setDefaultMenuItems(0);
        let dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeFalse();

        // Row 1 is invalid — Duplicate should be disabled
        component.setDefaultMenuItems(1);
        dupItem = component.contextMenuList.find((item: any) => item.key === 'Duplicate') as any;
        expect(dupItem.disabled).toBeTrue();
      });
    });

    describe('customSort', () => {
      it('should set sortField and sortOrder from event', () => {
        component.theForm = buildFormArray(2) as unknown as FormGroup;
        spyOn(Utilities, 'customSort');
        const event = { field: 'Department', order: -1 } as any;
        component.customSort(event);
        expect(component.sortField).toBe('Department');
        expect(component.sortOrder).toBe(-1);
      });

      it('should emit sortChange and return when pagination is true', () => {
        component.pTableParam.pagination = true;
        spyOn(component.sortChange, 'emit');
        const event = { field: 'Department', order: 1 } as any;
        component.customSort(event);
        expect(component.sortChange.emit).toHaveBeenCalledWith({ field: 'Department', order: 1 });
      });

      it('should sort locally when pagination is false', () => {
        component.pTableParam.pagination = false;
        component.theForm = buildFormArray(2) as unknown as FormGroup;
        component.enableSearch = false;
        spyOn(Utilities, 'customSort');
        spyOn(component.getExpandedRowIndexFromStore, 'emit');

        const event = { field: 'Department', order: 1 } as any;
        component.customSort(event);

        expect(Utilities.customSort).toHaveBeenCalled();
        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalled();
      });

      it('should use PaginateFieldSort when event is not passed', () => {
        component.pTableParam.pagination = false;
        component.theForm = buildFormArray(2) as unknown as FormGroup;
        component.PaginateFieldSort = 'Name';
        component.sortOrder = -1;
        spyOn(Utilities, 'customSort');
        spyOn(component.getExpandedRowIndexFromStore, 'emit');

        component.customSort();

        expect(Utilities.customSort).toHaveBeenCalled();
      });

      it('should use customGrid.value when enableSearch is true', () => {
        component.pTableParam.pagination = false;
        const fa = buildFormArray(2);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.enableSearch = true;
        spyOn(Utilities, 'customSort');
        spyOn(component.getExpandedRowIndexFromStore, 'emit');

        const event = { field: 'Department', order: 1 } as any;
        component.customSort(event);

        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalled();
      });
    });

    describe('oncontextMenuClick', () => {
      it('should call duplicateRow for Duplicate key', () => {
        spyOn(component, 'duplicateRow');
        component.oncontextMenuClick('Duplicate', 2);
        expect(component.duplicateRow).toHaveBeenCalledWith(2);
      });

      it('should call removeRow for Delete key', () => {
        spyOn(component, 'removeRow');
        component.oncontextMenuClick('Delete', 3);
        expect(component.removeRow).toHaveBeenCalledWith(3);
      });

      it('should do nothing for unknown key', () => {
        spyOn(component, 'duplicateRow');
        spyOn(component, 'removeRow');
        component.oncontextMenuClick('Unknown', 1);
        expect(component.duplicateRow).not.toHaveBeenCalled();
        expect(component.removeRow).not.toHaveBeenCalled();
      });
    });

    describe('toggleContext', () => {
      it('should set currentIndex', () => {
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy().and.returnValue(null) },
        };
        component.toggleContext(5);
        expect(component['currentIndex']).toBe(5);
      });

      it('should set z-index on thead when currentIndex is 0', () => {
        const theadElement = {};
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector.includes('.p-datatable-thead')) return theadElement;
              return { lastElementChild: { directionalHint: '' } };
            }),
          },
        };
        spyOn(component['renderer'], 'setAttribute');
        component.toggleContext(0);
        expect(component['renderer'].setAttribute).toHaveBeenCalledWith(theadElement, 'style', 'z-index:0 !important;');
      });

      it('should not set z-index on thead when currentIndex is not 0', () => {
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue({ lastElementChild: { directionalHint: '' } }),
          },
        };
        spyOn(component['renderer'], 'setAttribute');
        component.toggleContext(2);
        // setAttribute should not be called for thead z-index
        expect(component['renderer'].setAttribute).not.toHaveBeenCalled();
      });

      it('should set directionalHint on lastElementChild', () => {
        const lastChild = { directionalHint: '' };
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue({ lastElementChild: lastChild }),
          },
        };
        component.toggleContext(3);
        expect(lastChild.directionalHint).toBe('bottom-end');
      });

      it('should not throw when lastElementChild is null', () => {
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue({ lastElementChild: null }),
          },
        };
        expect(() => component.toggleContext(1)).not.toThrow();
      });
    });

    describe('tableScrollBar', () => {
      it('should hide context menu on p-datatable-wrapper scroll', fakeAsync(() => {
        // hide() (not the `visible` property) is what fires sympl-contextual-menu's menuClose event -
        // setting `visible` directly skips that emit, so sympl-quick-menu never learns the menu closed
        // and its ellipsis button stays stuck showing the "open"/selected state.
        const lastChild = { hide: jasmine.createSpy('hide') };
        const currentTable = {};
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.callFake((selector: string) => {
              if (selector.includes('contextMenuSelector')) return { lastChild };
              if (selector.includes('.p-datatable-thead')) return currentTable;
              return null;
            }),
          },
        };
        spyOn(component['renderer'], 'setAttribute');
        component['currentIndex'] = 1;

        component.tableScrollBar({ target: { className: 'p-datatable-wrapper' } });
        tick(300);

        expect(lastChild.hide).toHaveBeenCalled();
        expect(component['renderer'].setAttribute).toHaveBeenCalledWith(currentTable, 'style', 'z-index:566 !important;');
      }));

      it('should not do anything when className is not p-datatable-wrapper', () => {
        component.tableScrollBar({ target: { className: 'other-class' } });
        // No error thrown
      });

      it('should handle null event gracefully', () => {
        expect(() => component.tableScrollBar(null)).not.toThrow();
      });

      it('should handle event with no target gracefully', () => {
        expect(() => component.tableScrollBar({})).not.toThrow();
      });

      it('should handle missing lastChild gracefully', fakeAsync(() => {
        component.elementRef = {
          nativeElement: {
            querySelector: jasmine.createSpy('querySelector').and.returnValue({ lastChild: null }),
          },
        };
        component['currentIndex'] = 0;
        component.tableScrollBar({ target: { className: 'p-datatable-wrapper' } });
        tick(300);
        // Should not throw
      }));
    });

    describe('triggerExpandRowValidation', () => {
      it('should return true when form group has invalid controls', () => {
        const fg = new UntypedFormGroup({
          Name: new UntypedFormControl('', Validators.required),
          Code: new UntypedFormControl('valid'),
        });
        fg.get('Name').setValue('');
        fg.get('Name').updateValueAndValidity();

        const result = component.triggerExpandRowValidation(fg);
        expect(result).toBeTrue();
        expect(fg.get('Name').errors).toEqual({ required: true });
      });

      it('should return false when all controls are valid', () => {
        const fg = new UntypedFormGroup({
          Name: new UntypedFormControl('valid value'),
          Code: new UntypedFormControl('valid'),
        });

        const result = component.triggerExpandRowValidation(fg);
        expect(result).toBeFalse();
      });
    });

    describe('duplicateRow', () => {
      it('should clone row, insert at rowIndex+1, set FieldID and isNew', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(1),
            Name: new UntypedFormControl('Test'),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        spyOn<any>(component, 'getFieldID').and.returnValue(2);
        spyOn(component, 'rowExpand');

        component.duplicateRow(0);

        expect(fa.length).toBe(2);
        expect(fa.at(1).get('FieldID').value).toBe(2);
        expect(fa.at(1).get('isNew').value).toBeTrue();
        expect(component.rowExpand).toHaveBeenCalledWith(1);
      });

      it('should clone row with nested FormArray', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(1),
            Name: new UntypedFormControl('Test'),
            isNew: new UntypedFormControl(false),
            Nested: new UntypedFormArray([
              new UntypedFormGroup({
                SubField: new UntypedFormControl('sub'),
              }),
            ]),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        spyOn<any>(component, 'getFieldID').and.returnValue(2);
        spyOn(component, 'rowExpand');

        component.duplicateRow(0);

        expect(fa.length).toBe(2);
        expect(fa.at(1).get('Name').value).toBe('Test');
      });

      it('should return early when requiredExpandRowValidation is true and row is invalid', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(1),
            Name: new UntypedFormControl('', Validators.required),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        fa.at(0).get('Name').setErrors({ required: true });
        component.theForm = fa as unknown as FormGroup;
        component.requiredExpandRowValidation = true;
        spyOn(component, 'triggerExpandRowValidation').and.returnValue(true);
        spyOn(component, 'rowExpand');

        component.duplicateRow(0);

        expect(fa.length).toBe(1);
        expect(component.rowExpand).not.toHaveBeenCalled();
      });

      it('should mark form as touched, dirty, and update validity', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Name: new UntypedFormControl('Test'),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        spyOn<any>(component, 'getFieldID').and.returnValue(1);
        spyOn(component, 'rowExpand');

        component.duplicateRow(0);

        expect(component.theForm.touched).toBeTrue();
        expect(component.theForm.dirty).toBeTrue();
      });

      it('should call setDefaultMenuItems in delayed subscription', fakeAsync(() => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Name: new UntypedFormControl('Test'),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        component.pTableParam.SelectionRequired = true;
        spyOn<any>(component, 'getFieldID').and.returnValue(1);
        spyOn(component, 'rowExpand');
        spyOn(component, 'setDefaultMenuItems');

        component.duplicateRow(0);
        tick(200);

        expect(component.setDefaultMenuItems).toHaveBeenCalled();
        expect(component.entrySelectedRow).toBeDefined();
      }));

      it('should set entrySelectedRow to [] in delayed subscription when SelectionRequired is false', fakeAsync(() => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({
            FieldID: new UntypedFormControl(0),
            Name: new UntypedFormControl('Test'),
            isNew: new UntypedFormControl(false),
          }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        component.pTableParam.SelectionRequired = false;
        spyOn<any>(component, 'getFieldID').and.returnValue(1);
        spyOn(component, 'rowExpand');
        spyOn(component, 'setDefaultMenuItems');

        component.duplicateRow(0);
        tick(200);

        expect(component.entrySelectedRow).toEqual([]);
      }));
    });

    describe('duplicatedFormArray', () => {
      it('should clone a FormGroup recursively', () => {
        const fg = new UntypedFormGroup({
          Name: new UntypedFormControl('test'),
          Code: new UntypedFormControl(123),
        });
        const cloned = component.duplicatedFormArray(fg) as UntypedFormGroup;
        expect(cloned.get('Name').value).toBe('test');
        expect(cloned.get('Code').value).toBe(123);
      });

      it('should clone an UntypedFormArray recursively', () => {
        const arr = new UntypedFormArray([
          new UntypedFormControl('item1'),
          new UntypedFormControl('item2'),
        ]);
        const cloned = component.duplicatedFormArray(arr) as UntypedFormArray;
        expect(cloned.length).toBe(2);
        expect(cloned.at(0).value).toBe('item1');
      });

      it('should clone an UntypedFormControl', () => {
        const ctrl = new UntypedFormControl('value');
        const cloned = component.duplicatedFormArray(ctrl) as UntypedFormControl;
        expect(cloned.value).toBe('value');
      });
    });

    describe('isFormArray', () => {
      it('should return true for FormArray', () => {
        const arr = new UntypedFormArray([new UntypedFormControl('test')]);
        expect(component.isFormArray(arr)).toBeTrue();
      });

      it('should return false for FormControl', () => {
        const ctrl = new UntypedFormControl('test');
        expect(component.isFormArray(ctrl)).toBeFalse();
      });

      it('should return falsy for null', () => {
        expect(component.isFormArray(null)).toBeFalsy();
      });

      it('should return falsy for undefined', () => {
        expect(component.isFormArray(undefined)).toBeFalsy();
      });
    });

    describe('removeRow', () => {
      let mockModalRef;

      beforeEach(() => {
        mockModalRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') };
        spyOn(component, 'modelWindow').and.returnValue({ ignoreBackdropClick: false } as any);
        spyOn(component['modalService'], 'show').and.returnValue(mockModalRef);
      });

      it('should open modal and call modalService.show', () => {
        component.removeRow(1);
        expect(component['modalService'].show).toHaveBeenCalled();
      });

      it('should call stopPropagation on event if provided', () => {
        const event = { stopPropagation: jasmine.createSpy('stopPropagation') };
        component.removeRow(1, false, event);
        expect(event.stopPropagation).toHaveBeenCalled();
      });

      it('should toggle expanded row when rowExpandedID differs and isExpanded and SelectionRequired', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.selectedRow = 0;
        component.isExpanded = true;
        component.pTableParam.SelectionRequired = true;

        component.removeRow(2);
        expect(component.customGrid.toggleRow).toHaveBeenCalled();
      });

      it('should NOT toggle the other expanded row when SelectionRequired is false (AB#1742959)', () => {
        // Deleting row 2 while row 0 is expanded must leave row 0 alone when the consumer opts out of
        // SelectionRequired - the config Member Relations' referral tabs now use.
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.customGrid = buildCustomGrid(fa);
        component.selectedRow = 0;
        component.isExpanded = true;
        component.pTableParam.SelectionRequired = false;

        component.removeRow(2);
        expect(component.customGrid.toggleRow).not.toHaveBeenCalled();
      });

      it('should call modelWindow with delete message and true', () => {
        component.pTableParam.deleteText = 'entry';
        component.removeRow(1);
        expect(component.modelWindow).toHaveBeenCalledWith(
          'Are you sure you want to delete this entry?',
          true
        );
      });

      it('should remove row in onHide callback when OK and enableSearch false', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        component.pTableParam.SelectionRequired = false;
        mockModalRef.content.value = 'OK';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        // Re-spy show since we changed the service
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        spyOn(component.getDeletedRow, 'emit');
        component.removeRow(1);

        onHideSubject.next(null);

        expect(fa.length).toBe(2);
        expect(component.selectedRow).toBe(-1);
        expect(component.getDeletedRow.emit).toHaveBeenCalledWith(1);
      });

      it('should remove row by FieldID in onHide callback when enableSearch true', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        // Create a separate copy for customGrid.value so splice doesn't affect theForm.controls
        const gridControls = [...fa.controls];
        component.customGrid = {
          value: gridControls,
          toggleRow: jasmine.createSpy('toggleRow'),
          isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(false),
        } as unknown as Table;
        component.enableSearch = true;
        component.pTableParam.SelectionRequired = false;
        mockModalRef.content.value = 'OK';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        spyOn(component.getDeletedRow, 'emit');
        component.removeRow(1, true);

        onHideSubject.next(null);

        expect(fa.length).toBe(2);
        expect(component.getDeletedRow.emit).toHaveBeenCalledWith(1);
      });

      it('should not remove row in onHide callback when Cancel', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        component.pTableParam.SelectionRequired = false;
        mockModalRef.content.value = 'Cancel';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        component.removeRow(1);
        onHideSubject.next(null);

        expect(fa.length).toBe(3);
      });

      it('should set deletedRow to 0 when rowIndex is 0 in onHide callback', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        component.pTableParam.SelectionRequired = false;
        mockModalRef.content.value = 'OK';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        spyOn(component.getDeletedRow, 'emit');
        component.removeRow(0);
        onHideSubject.next(null);

        expect(component.getDeletedRow.emit).toHaveBeenCalledWith(0);
      });

      it('should set entrySelectedRow and emit when SelectionRequired after onHide', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        component.pTableParam.SelectionRequired = true;
        component.expandedRowIndex = { ID: 1, Status: true };
        mockModalRef.content.value = 'OK';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        spyOn(component.getDeletedRow, 'emit');
        component.removeRow(1);
        onHideSubject.next(null);

        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalledWith({ ID: 1, Status: false });
      });

      it('should emit expandedRowIndex.Status when Cancel and SelectionRequired after onHide', () => {
        const fa = buildFormArray(3);
        component.theForm = fa as unknown as FormGroup;
        component.enableSearch = false;
        component.pTableParam.SelectionRequired = true;
        component.expandedRowIndex = { ID: 1, Status: true };
        mockModalRef.content.value = 'Cancel';

        const onHideSubject = new Subject();
        (component['modalService'] as any).onHide = onHideSubject;
        (component['modalService'].show as jasmine.Spy).and.returnValue(mockModalRef);

        spyOn(component.getExpandedRowIndexFromStore, 'emit');
        component.removeRow(1);
        onHideSubject.next(null);

        expect(component.getExpandedRowIndexFromStore.emit).toHaveBeenCalledWith({ ID: 1, Status: true });
      });
    });

    describe('modelWindow', () => {
      it('should return modal options with cancel button when canButton is true', () => {
        component.pTableParam = { deleteText: 'item', deleteTitle: 'Item', lazy: false } as any;
        spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
        component.modelWindow('Test message', true);
        expect(Utilities.getModalOptions).toHaveBeenCalled();
        const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
        expect(callArgs.responseButtons.length).toBe(2);
      });

      it('should return modal options without cancel button when canButton is false', () => {
        component.pTableParam = { deleteText: 'item', deleteTitle: 'Item', lazy: false } as any;
        spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
        component.modelWindow('Test message', false);
        const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
        expect(callArgs.responseButtons.length).toBe(1);
      });

      it('should default canButton to false', () => {
        component.pTableParam = { deleteText: 'item', deleteTitle: 'Item', lazy: false } as any;
        spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
        component.modelWindow('Test message');
        const callArgs = (Utilities.getModalOptions as jasmine.Spy).calls.mostRecent().args[0];
        expect(callArgs.responseButtons.length).toBe(1);
      });
    });

    describe('modalServiceResponseCheck', () => {
      it('should return true when content value is OK', () => {
        const ref = { hide: jasmine.createSpy('hide'), content: { value: 'OK' } };
        const sub = { unsubscribe: jasmine.createSpy('unsubscribe') };
        expect(component.modalServiceResponseCheck(ref, sub)).toBeTrue();
        expect(ref.hide).toHaveBeenCalled();
        expect(sub.unsubscribe).toHaveBeenCalled();
      });

      it('should return false when content value is Cancel', () => {
        const ref = { hide: jasmine.createSpy('hide'), content: { value: 'Cancel' } };
        const sub = { unsubscribe: jasmine.createSpy('unsubscribe') };
        expect(component.modalServiceResponseCheck(ref, sub)).toBeFalse();
      });

      it('should return false when responseTypeSubscribe is null', () => {
        const sub = { unsubscribe: jasmine.createSpy('unsubscribe') };
        expect(component.modalServiceResponseCheck(null, sub)).toBeFalse();
        expect(sub.unsubscribe).toHaveBeenCalled();
      });

      it('should return false when content is undefined', () => {
        const ref = { hide: jasmine.createSpy('hide'), content: undefined };
        const sub = { unsubscribe: jasmine.createSpy('unsubscribe') };
        expect(component.modalServiceResponseCheck(ref, sub)).toBeFalse();
      });
    });

    describe('trackLink', () => {
      it('should emit trackingLinkData with correct params', () => {
        spyOn(component.trackingLinkData, 'emit');
        component.trackLink('TRK123', 5, 'ctrl', 2);
        expect(component.trackingLinkData.emit).toHaveBeenCalledWith({
          trackingNumber: 'TRK123',
          CarrierCode: 5,
          control: 'ctrl',
          index: 2,
        });
      });
    });

    describe('CountFiles', () => {
      it('should return count when rowData is provided', () => {
        spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(3);
        expect(component.CountFiles({})).toBe(3);
      });

      it('should return 0 when rowData is null', () => {
        expect(component.CountFiles(null)).toBe(0);
      });

      it('should return 0 when rowData is undefined', () => {
        expect(component.CountFiles(undefined)).toBe(0);
      });
    });

    describe('AttachFiles', () => {
      it('should call Filefunctions.AttachFile with correct params', () => {
        const attachSpy = spyOn(Filefunctions.prototype, 'AttachFile');
        spyOn(component.caseManagementService, 'getAttachmentHeader').and.returnValue('Header');
        component.isInquiry = false;
        component.AttachFiles({});
        expect(attachSpy).toHaveBeenCalled();
      });
    });

    describe('disableTooltip', () => {
      it('should set tooltipVar true when offsetWidth >= scrollWidth (string selector)', () => {
        const el = { offsetWidth: 100, scrollWidth: 80 };
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy().and.returnValue(el) },
        };
        component['disableTooltip']('.my-selector');
        expect(component.tooltipVar).toBeTrue();
      });

      it('should set tooltipVar false when offsetWidth < scrollWidth', () => {
        const el = { offsetWidth: 50, scrollWidth: 100 };
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy().and.returnValue(el) },
        };
        component['disableTooltip']('.my-selector');
        expect(component.tooltipVar).toBeFalse();
      });

      it('should accept HTMLElement directly', () => {
        const el = { offsetWidth: 100, scrollWidth: 100 } as any;
        component['disableTooltip'](el);
        expect(component.tooltipVar).toBeTrue();
      });
    });

    describe('onPageChange', () => {
      it('should set page properties and emit pageChange', () => {
        spyOn(component.pageChange, 'emit');
        const event = { detail: { page: 2, pageSize: 10 } } as CustomEvent<any>;
        component.onPageChange(event);

        expect(component.currentPage).toBe(2);
        expect(component.pageSize).toBe(10);
        expect(component.sortOrder).toBe(1);
        expect(component.pageChange.emit).toHaveBeenCalledWith({ page: 2, pageSize: 10 });
      });
    });
  });

  // ─── PRIVATE METHODS ──────────────────────────────────────────────
  describe('PRIVATE METHODS', () => {
    describe('setFocus', () => {
      it('should focus the element when found', fakeAsync(() => {
        const mockElement = document.createElement('input');
        spyOn(mockElement, 'focus');
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement) },
        };
        spyOn(component['renderer'], 'selectRootElement').and.returnValue(mockElement);

        component['setFocus']('#cm_Department1 input', 1);
        tick(200);

        expect(component['renderer'].selectRootElement).toHaveBeenCalled();
        expect(mockElement.focus).toHaveBeenCalled();
      }));

      it('should not throw when element is null', fakeAsync(() => {
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy('querySelector').and.returnValue(null) },
        };
        component['setFocus']('#cm_Department1 input', 1);
        tick(200);
        // No error
      }));
    });

    describe('getFieldID', () => {
      it('should return max FieldID + 1', () => {
        const fa = new UntypedFormArray([
          new UntypedFormGroup({ FieldID: new UntypedFormControl(3) }),
          new UntypedFormGroup({ FieldID: new UntypedFormControl(7) }),
          new UntypedFormGroup({ FieldID: new UntypedFormControl(1) }),
        ]);
        component.theForm = fa as unknown as FormGroup;
        expect(component['getFieldID']()).toBe(8);
      });

      it('should return 0 when form array is empty', () => {
        const fa = new UntypedFormArray([]);
        component.theForm = fa as unknown as FormGroup;
        expect(component['getFieldID']()).toBe(0);
      });
    });
  });

  // ─── HOST LISTENER ────────────────────────────────────────────────
  describe('HOST LISTENER', () => {
    describe('onMouseUp', () => {
      it('should add scroll event listener to current table', () => {
        const mockTable = { addEventListener: jasmine.createSpy('addEventListener') };
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy('querySelector').and.returnValue(mockTable) },
        };
        component.pTableParam = { id: 'testTable', lazy: false } as any;

        component.onMouseUp();

        expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('#testTable');
        expect(mockTable.addEventListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), true);
      });

      it('should not throw when querySelector returns null', () => {
        component.elementRef = {
          nativeElement: { querySelector: jasmine.createSpy('querySelector').and.returnValue(null) },
        };
        expect(() => component.onMouseUp()).not.toThrow();
      });
    });
  });
});
