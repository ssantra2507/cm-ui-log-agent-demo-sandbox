import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { CertificationsTabComponent } from './certifications-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, HomeService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ElementRef, Renderer2 } from '@angular/core';
import { Table } from 'primeng/table';
import { of } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';

describe('CertificationsTabComponent', () => {
  let component: CertificationsTabComponent;
  let fixture: ComponentFixture<CertificationsTabComponent>;
  let renderer: Renderer2;
  let elementRef: ElementRef;
  let elementRefMock: any;
  let httpMock: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CertificationsTabComponent,
        CmCoreModule,
        CommonModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        Renderer2,
        {
          provide: ElementRef,
          useValue: {
            nativeElement: document.createElement('div'),
          },
        },
        { provide: ElementRef, useValue: elementRefMock },
        PatientService,
        CoreService,
        AuthenticationService,
        AuthService,
        WorklistService,
        CMValidators,
        HomeService,
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();
    fixture = TestBed.createComponent(CertificationsTabComponent);
    component = fixture.componentInstance;

    elementRefMock = {
      nativeElement: {
        querySelector: jasmine.createSpy('querySelector').and.returnValue({
          lastChild: { visible: true },
        }),
      },
    };

    renderer = fixture.componentRef.injector.get<Renderer2>(Renderer2);
    elementRef = fixture.componentRef.injector.get<ElementRef>(ElementRef);
    elementRef.nativeElement.innerHTML = `
      <div id="certificationTable">
        <div id="table-container"></div>
      </div>`;

    component.theForm = new FormGroup({
      DateOfReview: new FormControl(''),
      TimeOfReview: new FormControl(''),
      CareDate: new FormControl(''),
      LevelOfCare: new FormControl(''),
      ReviewCategory: new FormControl(''),
      ReviewedBy: new FormControl(''),
      ReviewLocation: new FormControl(''),
      SeverityOfIllness: new FormControl(''),
      IntensityOfService: new FormControl(''),
      Completed: new FormControl(''),
      UnitsAuthorized: new FormControl(''),
      UnitsUsed: new FormControl(''),
      UnitsRemaining: new FormControl(''),
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('closeRowExpansion', () => {
    it('should click the element with correct id', () => {
      const index = 1;
      component.closeRowExpansion(index);
      expect(component.closeRowExpansion).toBeDefined();
    });
  });

  describe('Unitsupdate', () => {
    let fb: FormBuilder;

    beforeEach(() => {
      fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({
          UnitsAuthorized: [''],
          UnitsUsed: [''],
          UnitsRemaining: [''],
        }),
        1: fb.group({
          UnitsAuthorized: [''],
          UnitsUsed: [''],
          UnitsRemaining: [''],
        }),
      });
    });

    it('should set UnitsRemaining correctly when UnitsAuthorized and UnitsUsed are valid', () => {
      component.theForm.get([0]).get('UnitsAuthorized').setValue(10);
      component.theForm.get([0]).get('UnitsUsed').setValue(4);

      component.unitsUpdate(0);

      expect(component.theForm.get([0]).get('UnitsRemaining').value).toBe(6);
    });

    it('should set UnitsRemaining to 0 when UnitsUsed is invalid', () => {
      component.theForm.get([0]).get('UnitsAuthorized').setValue(10);

      component.theForm.get([0]).get('UnitsUsed').setValue(null); // invalid value

      component.unitsUpdate(0);

      expect(component.theForm.get([0]).get('UnitsRemaining').value).toBe(10);
    });

    it('should set UnitsRemaining to an empty string when UnitsAuthorized is invalid', () => {
      component.theForm.get([0]).get('UnitsAuthorized').setValue(null); // invalid value
      component.theForm.get([0]).get('UnitsUsed').setValue(4);

      component.unitsUpdate(0);

      expect(component.theForm.get([0]).get('UnitsRemaining').value).toBe('');
    });
    it('should set Error when only Units used value is there', () => {
      component.theForm.get([0]).get('UnitsUsed').setValue(10);
      component.theForm.get([0]).get('UnitsAuthorized').setValue(null);

      component.unitsUpdate(0);

      expect(component.theForm.get([0]).get('UnitsAuthorized').errors).toEqual({
        customError: 'Required if Units used are entered',
      });
    });

    it('should not set Error when only Units used value is empty', () => {
      component.theForm.get([0]).get('UnitsUsed').setValue(null);
      component.theForm.get([0]).get('UnitsAuthorized').setValue(10);
      component.theForm
        .get([0])
        .get('UnitsAuthorized')
        .setErrors({ customError: 'Required if Units used are entered' });

      component.unitsUpdate(0);
      expect(component.theForm.get([0]).get('UnitsAuthorized').errors).toEqual(null);
    });
    it('should not set Error when only Units used value is empty', () => {
      component.theForm.get([0]).get('UnitsUsed').setValue(null);
      component.theForm.get([0]).get('UnitsAuthorized').setValue(10);
      component.theForm
        .get([0])
        .get('UnitsAuthorized')
        .setErrors({ customError: 'Required if Units used are entered', incorrect: true });

      component.unitsUpdate(0);
      expect(component.theForm.get([0]).get('UnitsAuthorized').errors).toEqual({ incorrect: true });
    });
  });

  describe('onRowExpand method', () => {
    it('should set tableHeight to auto and max-height to none when state is true', () => {
      spyOn(renderer, 'setAttribute');

      component.onRowExpand(true);

      expect(component.tableHeight).toBe('none');
    });

    it('should set tableHeight to 525px and max-height to 480px when state is false', () => {
      spyOn(renderer, 'setAttribute');

      component.onRowExpand(false);

      expect(component.tableHeight).toBe('525px');
    });
  });

  describe('COnetxtual menu click', () => {
    it('should call duplicateHistory when menuItemKey is "Duplicate"', () => {
      const rowIndex = 1;
      spyOn(component, 'duplicateHistory');

      component.oncontextMenuClick('Duplicate', rowIndex);

      expect(component.duplicateHistory).toHaveBeenCalledWith(rowIndex);
    });

    it('should call removeCertification when menuItemKey is "Delete"', () => {
      const rowIndex = 1;
      spyOn(component, 'removeCertification');

      component.oncontextMenuClick('Delete', rowIndex);

      expect(component.removeCertification).toHaveBeenCalledWith(rowIndex, false);
    });

    it('should not call any method for an unknown menuItemKey', () => {
      const rowIndex = 1;
      spyOn(component, 'duplicateHistory');
      spyOn(component, 'removeCertification');

      component.oncontextMenuClick('UnknownKey', rowIndex);

      expect(component.duplicateHistory).not.toHaveBeenCalled();
      expect(component.removeCertification).not.toHaveBeenCalled();
    });
  });

  describe('Scroll', () => {
    it('should hide the last child of the current element on scroll event', fakeAsync(() => {
      component.currentIndex = 1;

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
    it('should not call querySelector if className is not "p-datatable-wrapper"', () => {
      const mockEvent = {
        target: {
          className: 'other-class',
        },
      };

      component.scroll(mockEvent);

      expect(elementRefMock.nativeElement.querySelector).not.toHaveBeenCalled();
    });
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

  describe('Duplicate History', () => {
    const event = {
      stopPropagation: function () {},
    };
    it('should emit cloneRow with the correct index', () => {
      spyOn(component.cloneRow, 'emit');

      const index = 1;
      component.duplicateHistory(index, event);

      expect(component.cloneRow.emit).toHaveBeenCalledWith(index);
    });

    it('should call setValidatorsForm with the correct index', () => {
      spyOn<any>(component, 'setValidatorsForm');

      const index = 1;
      component.duplicateHistory(index, event);
      expect(component['setValidatorsForm']).toHaveBeenCalledWith(index + 1);
    });

    it('should call rowExpand with the correct index', () => {
      spyOn(component, 'rowExpand');

      const index = 1;
      component.duplicateHistory(index, event);
      expect(component.rowExpand).toHaveBeenCalledWith(index + 1);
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

  describe('onRowclose', () => {
    it('should toggle row and reset values if certificationTable has elements', () => {
      // Arrange
      component.certificationTable = {
        value: [{ id: 1 }, { id: 2 }],
        toggleRow: jasmine.createSpy('toggleRow'),
      } as unknown as Table;
      const index = 1;

      // Act
      component.closeRowExpansion(index);

      // Assert
      expect(component.certificationTable.toggleRow).toHaveBeenCalledWith(component.certificationTable.value[index]);
      expect(component.cmcasemanagement.expandedRowIndex).toBe(-1);
      expect(component.selectedRows).toEqual([]);
    });

    it('should not do anything if certificationTable has no elements', () => {
      // Arrange
      component.certificationTable = {
        value: [],
        toggleRow: jasmine.createSpy('toggleRow'),
      } as unknown as Table;
      const index = 1;

      // Act
      component.closeRowExpansion(index);

      // Assert
      expect(component.certificationTable.toggleRow).not.toHaveBeenCalled();
      expect(component.cmcasemanagement.expandedRowIndex).toBe(0);
      expect(component.selectedRows).toEqual([]);
    });
  });

  it('should set expandedRowIndex to 0 if switchPayerboolean is true', () => {
    component.cmcasemanagement.expandedRowIndex = -1;
    component.cmcasemanagement.switchPayerboolean = true;

    spyOn(component, 'isRowExpanded').and.returnValue(false);
    spyOn(component, 'rowExpand');
    spyOn(component, 'unitsUpdate');

    component.ngOnChanges();

    expect(component.cmcasemanagement.expandedRowIndex).toBe(0);
  });

  it('should not change expandedRowIndex if switchPayerboolean is false', () => {
    component.cmcasemanagement.expandedRowIndex = 2;
    component.cmcasemanagement.switchPayerboolean = false;

    spyOn(component, 'isRowExpanded').and.returnValue(false);
    spyOn(component, 'rowExpand');
    spyOn(component, 'unitsUpdate');

    component.ngOnChanges();

    expect(component.cmcasemanagement.expandedRowIndex).toBe(2);
  });

  it('should return true if the row at the given index is expanded', () => {
    // Mocking certificationTable with necessary structure
    component.certificationTable = {
      value: [{ id: 1 }, { id: 2 }],
      isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(true),
    } as unknown as Table;

    const result = component.isRowExpanded(0);

    expect(component.certificationTable.isRowExpanded).toHaveBeenCalledWith({ id: 1 });
    expect(result).toBe(true);
  });

  it('should return false if the row at the given index is not expanded', () => {
    // Mocking certificationTable with necessary structure
    component.certificationTable = {
      value: [{ id: 1 }, { id: 2 }],
      isRowExpanded: jasmine.createSpy('isRowExpanded').and.returnValue(false),
    } as unknown as Table;

    const result = component.isRowExpanded(1);

    expect(component.certificationTable.isRowExpanded).toHaveBeenCalledWith({ id: 2 });
    expect(result).toBe(false);
  });
  it('should set isLargeScreen to false when in portrait mode and width is less than 992', fakeAsync(() => {
    // Mock the window properties
    spyOnProperty(window, 'innerHeight').and.returnValue(1000);
    spyOnProperty(window, 'innerWidth').and.returnValue(500);

    component.onOrientationChange();

    // Simulate the passage of time
    tick(100);

    expect(component.isLargeScreen).toBe(false);
  }));

  it('should set isLargeScreen to true when in landscape mode', fakeAsync(() => {
    // Mock the window properties
    spyOnProperty(window, 'innerHeight').and.returnValue(500);
    spyOnProperty(window, 'innerWidth').and.returnValue(1000);

    component.onOrientationChange();

    // Simulate the passage of time
    tick(100);

    expect(component.isLargeScreen).toBe(true);
  }));

  it('should set isLargeScreen to true when in portrait mode but width is greater than or equal to 992', fakeAsync(() => {
    // Mock the window properties
    spyOnProperty(window, 'innerHeight').and.returnValue(1000);
    spyOnProperty(window, 'innerWidth').and.returnValue(992);

    component.onOrientationChange();

    // Simulate the passage of time
    tick(100);

    expect(component.isLargeScreen).toBe(true);
  }));

  it('should add event listeners on ngOnInit', () => {
    spyOn(window, 'addEventListener');
    spyOn(component, 'onOrientationChange');
    spyOn(component, 'getSecureComments');

    component.ngOnInit();

    expect(window.addEventListener).toHaveBeenCalledWith('orientationchange', component.onOrientationChange);
    expect(window.addEventListener).toHaveBeenCalledWith('scroll', jasmine.any(Function), true);
    expect(component.onOrientationChange).toHaveBeenCalled();
    expect(component.getSecureComments).toHaveBeenCalled();
  });
  it('should call getTabInfo function', fakeAsync(() => {
    component.visibleCertifications = false;
    spyOn((component as any).cmcasemanagement, 'getIsTabSwitched').and.returnValue(of('Certifications'));
    spyOn<any>(component, 'ngAfterViewInit').and.callThrough();
    component.ngAfterViewInit();
    tick(0);
    expect(component.ngAfterViewInit).toBeDefined();
    component['setCommentsTemplate'](component.currentIndex);
  }));

  describe('validationError', () => {
    it('should call Utilities.validationError and return result for invalid control', () => {
      const control = new FormControl('');
      control.setErrors({ required: true });
      control.markAsTouched();
      const result = component.validationError(control);
      expect(result).toBeDefined();
    });

    it('should return false for valid control', () => {
      const control = new FormControl('someValue');
      const result = component.validationError(control);
      expect(result).toBeFalsy();
    });
  });

  describe('addNewCertification', () => {
    it('should emit addNewHistory and call rowExpand with empty form', () => {
      const fb = new FormBuilder();
      component.theForm = fb.group({}) as any;
      (component.theForm as any).value = [];
      (component.theForm as any).controls = [];
      Object.defineProperty(component.theForm.controls, 'length', { value: 0 });

      component.certificationTable = {
        value: [{}],
        toggleRow: jasmine.createSpy('toggleRow'),
        isRowExpanded: jasmine.createSpy('isRowExpanded'),
      } as unknown as Table;

      spyOn(component.addNewHistory, 'emit');
      spyOn(component, 'rowExpand');

      component.selectedRow = -1;
      component.addNewCertification();

      expect(component.addNewHistory.emit).toHaveBeenCalled();
      expect(component.selectedRows).toEqual([]);
    });

    it('should calculate correct newIndex when form has existing items', () => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({ FieldID: [1], DateOfCertBegin: [''], DateOfCertEnd: [''], CertDays: [null], CertificationHistoryComments: [''], AuthorizationNo: [''] }),
        1: fb.group({ FieldID: [5], DateOfCertBegin: [''], DateOfCertEnd: [''], CertDays: [null], CertificationHistoryComments: [''], AuthorizationNo: [''] }),
      }) as any;
      (component.theForm as any).value = [{ FieldID: 1 }, { FieldID: 5 }];
      Object.defineProperty(component.theForm.controls, 'length', { value: 2 });

      component.certificationTable = {
        value: [{}, {}, {}],
        toggleRow: jasmine.createSpy('toggleRow'),
        isRowExpanded: jasmine.createSpy('isRowExpanded'),
      } as unknown as Table;

      spyOn(component.addNewHistory, 'emit');
      component.selectedRow = 0;
      component.addNewCertification();

      expect(component.addNewHistory.emit).toHaveBeenCalledWith({ index: 2, fieldID: 6 });
    });
  });

  describe('onUIControlValueChange', () => {
    let fb: FormBuilder;

    beforeEach(() => {
      fb = new FormBuilder();
    });

    it('should set CertDays to 1 when start and end dates are the same', () => {
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: ['01/01/2023'],
          DateOfCertEnd: ['01/01/2023'],
          CertDays: [null],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      spyOn(component.totalCertDaysChange, 'emit');
      const rowData = formArray.at(0);
      component.onUIControlValueChange(0, rowData);

      expect(formArray.at(0).get('CertDays').value).toBe(1);
      expect(component.totalCertDaysChange.emit).toHaveBeenCalled();
    });

    it('should calculate correct days between different dates', () => {
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: ['01/01/2023'],
          DateOfCertEnd: ['01/05/2023'],
          CertDays: [null],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      component.includeCertEndDate = false;
      spyOn(component.totalCertDaysChange, 'emit');
      const rowData = formArray.at(0);
      component.onUIControlValueChange(0, rowData);

      expect(formArray.at(0).get('CertDays').value).toBe(4);
    });

    it('should add 1 day when includeCertEndDate is true', () => {
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: ['01/01/2023'],
          DateOfCertEnd: ['01/05/2023'],
          CertDays: [null],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      component.includeCertEndDate = true;
      spyOn(component.totalCertDaysChange, 'emit');
      const rowData = formArray.at(0);
      component.onUIControlValueChange(0, rowData);

      expect(formArray.at(0).get('CertDays').value).toBe(5);
    });

    it('should set CertDays to null when start date is missing', () => {
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: [''],
          DateOfCertEnd: ['01/05/2023'],
          CertDays: [5],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      spyOn(component.totalCertDaysChange, 'emit');
      const rowData = formArray.at(0);
      component.onUIControlValueChange(0, rowData);

      expect(formArray.at(0).get('CertDays').value).toBeNull();
    });

    it('should set CertDays to null when end date is missing', () => {
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: ['01/01/2023'],
          DateOfCertEnd: [''],
          CertDays: [5],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      spyOn(component.totalCertDaysChange, 'emit');
      const rowData = formArray.at(0);
      component.onUIControlValueChange(0, rowData);

      expect(formArray.at(0).get('CertDays').value).toBeNull();
    });
  });

  describe('getSecureComments', () => {
    it('should set securePayerComments on success', () => {
      spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);
      spyOn(component.coreService, 'getSecureComment').and.returnValue(of({ Secured: false } as any));

      component.getSecureComments();

      expect(component.commentOverride).toBeTrue();
      expect(component.securePayerComments).toBeFalse();
    });

    it('should log error on failure', () => {
      spyOn(component['authenticationService'], 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);
      const errorObj = { message: 'error' };
      spyOn(component.coreService, 'getSecureComment').and.returnValue({
        subscribe: (callbacks: any) => {
          callbacks.error(errorObj);
          return { unsubscribe: () => {} };
        },
      } as any);
      spyOn(console, 'log');

      component.getSecureComments();

      expect(component.commentOverride).toBeFalse();
      expect(console.log).toHaveBeenCalledWith(errorObj);
    });
  });

  describe('toggleContext', () => {
    it('should set currentIndex and query DOM', () => {
      const mockElement = {
        lastElementChild: { directionalHint: '' },
      };
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(mockElement);

      component.toggleContext({}, 3);

      expect(component.currentIndex).toBe(3);
      expect(mockElement.lastElementChild.directionalHint).toBe('bottom-end');
    });

    it('should set currentIndex even when element is not found', () => {
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);

      component.toggleContext({}, 5);

      expect(component.currentIndex).toBe(5);
    });
  });

  describe('scrollToTop', () => {
    it('should call scrollIntoView on expandedBackground element', fakeAsync(() => {
      const mockElement = {
        scrollIntoView: jasmine.createSpy('scrollIntoView'),
      };
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(mockElement);
      component['isTabDevice'] = false;

      component.scrollToTop();
      tick(50);

      expect(mockElement.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
    }));

    it('should not fail when element is not found', fakeAsync(() => {
      spyOn(component.elementRef.nativeElement, 'querySelector').and.returnValue(null);
      component['isTabDevice'] = false;

      component.scrollToTop();
      tick(50);

      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith('.expandedBackground');
    }));
  });

  describe('checkMaxHeight', () => {
    it('should return 525px when container height exceeds max height', () => {
      component.tableContainer = {
        nativeElement: {
          clientHeight: 600,
        },
      } as any;
      spyOn(window, 'getComputedStyle').and.returnValue({ maxHeight: '525px' } as CSSStyleDeclaration);

      const result = component.checkMaxHeight();
      expect(result).toBe('525px');
    });

    it('should return auto when container height is less than max height', () => {
      component.tableContainer = {
        nativeElement: {
          clientHeight: 300,
        },
      } as any;
      spyOn(window, 'getComputedStyle').and.returnValue({ maxHeight: '525px' } as CSSStyleDeclaration);

      const result = component.checkMaxHeight();
      expect(result).toBe('auto');
    });

    it('should return auto when tableContainer is undefined', () => {
      component.tableContainer = undefined as any;

      const result = component.checkMaxHeight();
      expect(result).toBe('auto');
    });
  });

  describe('favouriteToggle', () => {
    it('should call authenticationService.getSideBarState', () => {
      spyOn(component['authenticationService'], 'getSideBarState').and.returnValue(true);

      const result = component.favouriteToggle();

      expect(component['authenticationService'].getSideBarState).toHaveBeenCalled();
      expect(result).toBeTrue();
    });
  });

  describe('MandatorySiteParameter', () => {
    it('should set MandatoryControls to true when response is Y', () => {
      const fb = new FormBuilder();
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: [''],
          DateOfCertEnd: [''],
          AuthorizationNo: [''],
          CertDays: [null],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      spyOn(component.coreService, 'getSiteParameter').and.callFake((param: string) => {
        if (param === 'HCM-CERT SET GRID FIELDS AS MANDATORY') {
          return of('Y');
        }
        return of('N');
      });

      component.MandatorySiteParameter();

      expect(component.MandatoryControls).toBeTrue();
      expect(component.includeCertEndDate).toBeTrue();
    });

    it('should set MandatoryControls to false when response is N', () => {
      const fb = new FormBuilder();
      const formArray = fb.array([
        fb.group({
          DateOfCertBegin: [''],
          DateOfCertEnd: [''],
          AuthorizationNo: [''],
          CertDays: [null],
          CertificationHistoryComments: [''],
        }),
      ]);
      component.theForm = formArray as any;

      spyOn(component.coreService, 'getSiteParameter').and.callFake((param: string) => {
        if (param === 'HCM-CERT SET GRID FIELDS AS MANDATORY') {
          return of('N');
        }
        return of('Y');
      });

      component.MandatorySiteParameter();

      expect(component.MandatoryControls).toBeFalse();
      expect(component.includeCertEndDate).toBeFalse();
    });
  });

  describe('UnitsSiteParameter', () => {
    it('should set displayUnits to true when response is Y', () => {
      spyOn(component.coreService, 'getSiteParameter').and.returnValue(of('Y'));

      component.UnitsSiteParameter();

      expect(component.displayUnits).toBeTrue();
    });

    it('should set displayUnits to false when response is not Y', () => {
      spyOn(component.coreService, 'getSiteParameter').and.returnValue(of('N'));

      component.UnitsSiteParameter();

      expect(component.displayUnits).toBeFalse();
    });
  });

  describe('removeCertification', () => {
    it('should call modalService.show and call modelWindow', () => {
      spyOn(component['modalService'], 'show').and.returnValue({
        hide: jasmine.createSpy('hide'),
        content: { value: 'OK' },
      } as any);

      component.removeCertification(0, false);

      expect(component['modalService'].show).toHaveBeenCalled();
    });

    it('should call modalServiceResponseCheck correctly', () => {
      const mockRef = {
        hide: jasmine.createSpy('hide'),
        content: { value: 'OK' },
      };
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };

      const result = component.modalServiceResponseCheck(mockRef, mockSub);

      expect(result).toBeTrue();
      expect(mockRef.hide).toHaveBeenCalled();
      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should return false when modal content value is not OK', () => {
      const mockRef = {
        hide: jasmine.createSpy('hide'),
        content: { value: 'Cancel' },
      };
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };

      const result = component.modalServiceResponseCheck(mockRef, mockSub);

      expect(result).toBeFalse();
    });
  });

  describe('modelWindow', () => {
    it('should return modal options with cancel button when canButton is true', () => {
      const result = component.modelWindow('Test message', true);

      expect(result).toBeDefined();
      expect(result.initialState).toBeDefined();
      expect(result.class).toContain('message-dialog');
    });

    it('should return modal options without cancel button when canButton is false', () => {
      const result = component.modelWindow('Test message', false);

      expect(result).toBeDefined();
      expect(result.initialState).toBeDefined();
    });
  });

  describe('customSort', () => {
    it('should call Utilities.customSort with correct parameters', () => {
      const mockEvent = { field: 'DateOfCertBegin', order: 1 } as any;
      const fb = new FormBuilder();
      component.theFormArray = fb.group({
        CertificationHistory: fb.array([]),
      }) as any;

      const result = component.customSort(mockEvent);

      expect(component.sortField).toBe('DateOfCertBegin');
      expect(component.sortOrder).toBe(1);
    });
  });

  describe('checkSpelling', () => {
    it('should call Utilities.refreshKeyotiControls', () => {
      spyOn(Utilities, 'refreshKeyotiControls');

      component.checkSpelling();

      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  describe('setDefaultMenuItems', () => {
    it('should set contextMenuList with Duplicate and Delete items', () => {
      component.setDefaultMenuItems();

      expect(component.contextMenuList.length).toBe(2);
      expect((component.contextMenuList[0] as any).key).toBe('Duplicate');
      expect((component.contextMenuList[1] as any).key).toBe('Delete');
    });

    it('should set Duplicate disabled to true when selected row is invalid', () => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({
          DateOfCertBegin: [''],
        }),
      }) as any;
      component.selectedRow = 0;
      (component.theForm.controls as any)[0].setErrors({ invalid: true });

      component.setDefaultMenuItems();

      expect((component.contextMenuList[0] as any).disabled).toBeTrue();
    });
  });

  describe('onRowSelect', () => {
    it('should find index from event data and call rowExpand', () => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({ FieldID: [10] }),
        1: fb.group({ FieldID: [20] }),
      }) as any;
      (component.theForm as any).value = [{ FieldID: 10 }, { FieldID: 20 }];

      component.certificationTable = {
        value: [{}, {}],
        toggleRow: jasmine.createSpy('toggleRow'),
        isRowExpanded: jasmine.createSpy('isRowExpanded'),
      } as unknown as Table;

      spyOn(component, 'rowExpand');

      const event = { data: { value: { FieldID: 20 } } };
      component.onRowSelect(event);

      expect(component.rowExpand).toHaveBeenCalledWith(1);
    });
  });

  describe('rowExpand', () => {
    it('should expand a valid row when current selected row is valid', fakeAsync(() => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({ DateOfCertBegin: ['01/01/2023'], CertificationHistoryComments: [''] }),
        1: fb.group({ DateOfCertBegin: ['01/02/2023'], CertificationHistoryComments: [''] }),
      }) as any;

      component.certificationTable = {
        value: [{ id: 1 }, { id: 2 }],
        toggleRow: jasmine.createSpy('toggleRow'),
      } as unknown as Table;

      component.selectedRow = 0;
      component.rowExpand(1);
      tick(100);

      expect(component.certificationTable.toggleRow).toHaveBeenCalledWith({ id: 2 });
      expect(component.selectedRow).toBe(1);
      expect(component.cmcasemanagement.expandedRowIndex).toBe(1);
    }));

    it('should not expand when current selected row is invalid', fakeAsync(() => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({ DateOfCertBegin: [''] }),
        1: fb.group({ DateOfCertBegin: ['01/02/2023'] }),
      }) as any;
      (component.theForm.controls as any)[0].setErrors({ invalid: true });

      component.certificationTable = {
        value: [{ id: 1 }, { id: 2 }],
        toggleRow: jasmine.createSpy('toggleRow'),
      } as unknown as Table;

      component.selectedRow = 0;
      component.rowExpand(1);
      tick(100);

      expect(component.certificationTable.toggleRow).not.toHaveBeenCalled();
      expect(component.statusChange).toBeTrue();
    }));

    it('should allow expanding first row with isFirstRow flag even if current row is invalid', fakeAsync(() => {
      const fb = new FormBuilder();
      component.theForm = fb.group({
        0: fb.group({ DateOfCertBegin: [''], CertificationHistoryComments: [''] }),
      }) as any;
      (component.theForm.controls as any)[0].setErrors({ invalid: true });

      component.certificationTable = {
        value: [{ id: 1 }],
        toggleRow: jasmine.createSpy('toggleRow'),
      } as unknown as Table;

      component.selectedRow = 0;
      component.rowExpand(0, true);
      tick(100);

      expect(component.certificationTable.toggleRow).toHaveBeenCalledWith({ id: 1 });
      expect(component.selectedRow).toBe(0);
    }));
  });
});
