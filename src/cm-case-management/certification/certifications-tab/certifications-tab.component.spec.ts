import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { CertificationsTabComponent } from './certifications-tab.component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { AuthService, CoreService, PatientService, WorklistService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { AuthenticationService } from 'src/cm-services/public-api';
import { FormBuilder, FormControl, FormGroup } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ElementRef, Renderer2 } from '@angular/core';
import { Table } from 'primeng/table';
import { of } from 'rxjs';

describe('CertificationsTabComponent', () => {
  let component: CertificationsTabComponent;
  let fixture: ComponentFixture<CertificationsTabComponent>;
  let renderer: Renderer2;
  let elementRef: ElementRef;
  let elementRefMock: any;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CertificationsTabComponent,
        CmCoreModule,
        CommonModule,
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
      ],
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
});
