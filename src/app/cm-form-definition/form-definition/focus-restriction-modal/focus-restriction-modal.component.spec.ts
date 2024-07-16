import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FocusRestrictionModalComponent } from './focus-restriction-modal.component';
import { DictionaryService } from 'src/app/cm-services/public-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, HelpService } from 'projects/cm-midas-api';
import { HelpService as Helper } from 'src/app/cm-help/service/help.service';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { UntypedFormBuilder } from '@angular/forms';
import { Injectable } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { of } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('FocusRestrictionModalComponent', () => {
  let component: FocusRestrictionModalComponent;
  let fixture: ComponentFixture<FocusRestrictionModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FocusRestrictionModalComponent],
      imports: [ToastrModule.forRoot(), HttpClientTestingModule],
      providers: [
        AuthService,
        BsModalRef,
        BsModalService,
        DictionaryService,
        CMValidators,
        CoreService,
        HelpService,
        Helper,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('should show add to dictionary if user has permissions', () => {
    component.securityCheck = true;
    fixture.detectChanges();
    const addBtn = fixture?.debugElement?.nativeElement?.querySelector('#addToDictionary');
    expect(addBtn).toBeTruthy();
  });

  xit('should not show add to dictionary if user has permissions', () => {
    component.securityCheck = false;
    fixture.detectChanges();
    const addBtn = fixture?.debugElement?.nativeElement?.querySelector('#addToDictionary');
    expect(addBtn).not.toBeTruthy();
  });

  xit('should not show edit if user has permissions', () => {
    component.securityCheck = false;
    component.tableData = [
      {
        OID: 1,
        DisplayValue: 'One',
        Description: 'One',
      },
      {
        OID: 2,
        DisplayValue: 'Two',
        Description: 'Two',
      },
    ];
    fixture.detectChanges();
    const editBtn = fixture?.debugElement?.nativeElement?.querySelectorAll('.row-Edit');
    expect(editBtn.length).toBe(0);
  });

  xit('should mark security check', () => {
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const addEditFunction = spyOn(dictService, 'hasAddOrEditPermission').and.returnValue(of(false));

    component.disableEditMode();

    expect(addEditFunction).toHaveBeenCalled();
    expect(component.securityCheck).toBe(false);
  });

  xit('should open add focus restriction modal', () => {
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalShowSpy = spyOn(modalService, 'show').and.callThrough();
    const closeModalSpy = spyOn(component, 'close').and.callThrough();
    component.triggerModal();
    expect(closeModalSpy).toHaveBeenCalled();
    expect(modalShowSpy).toHaveBeenCalled();
  });

  xit('should open edit focus restriction modal', () => {
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalShowSpy = spyOn(modalService, 'show').and.callThrough();
    const closeModalSpy = spyOn(component, 'close').and.callThrough();
    component.editDictionaryEntry({});
    expect(closeModalSpy).toHaveBeenCalled();
    expect(modalShowSpy).toHaveBeenCalled();
  });

  xit('should close modal on click select', () => {
    const closeModalSpy = spyOn(component, 'close').and.callThrough();
    component.onClickSelect();
    expect(closeModalSpy).toHaveBeenCalled();
  });

  xit('should add row value on row select', () => {
    const event = {
      data: {
        Description: 'Test',
        Code: '12',
      },
    };
    component.onSelectRow(event);
    fixture.detectChanges();
    expect(component.selectedRowValue).toBe(event.data);
  });

  xit('should trim white space in search value', () => {
    component.beginValue = '   abc ';
    expect(component.buildSearchValue()).toBe('abc');
  });

  xit('should append containsWith identifier if not exists', () => {
    component.beginValue = '   abc ';
    component.containsValue = '  def ';
    expect(component.buildSearchValue()).toBe('abc[def');
  });

  xit('should not append containsWith value to begin with if exists', () => {
    component.beginValue = '   abc ';
    component.containsValue = '[def ';
    expect(component.buildSearchValue()).toBe('abc[def');
  });

  xit('should search by code', () => {
    const event = {
      value: {
        name: 'Code',
      },
    };
    component.beginValue = '   abc ';
    component.containsValue = '[def ';

    const dictionaryLookupSpy = spyOn(component, 'dictonaryLookServiceCall').and.callFake(() => null);
    component.onChangeDropDownValue(event);
    expect(dictionaryLookupSpy).toHaveBeenCalled();
    expect(dictionaryLookupSpy).toHaveBeenCalledWith('abc[def', 'Code');
  });

  xit('should search by default value', () => {
    const event = {
      value: {
        name: 'Description',
      },
    };
    component.beginValue = '   abc ';
    component.containsValue = '[def ';

    const dictionaryLookupSpy = spyOn(component, 'dictonaryLookServiceCall').and.callFake(() => null);
    component.onChangeDropDownValue(event);
    expect(dictionaryLookupSpy).toHaveBeenCalled();
    expect(dictionaryLookupSpy).toHaveBeenCalledWith('abc[def', 'DefaultValue');
  });

  xit('should call dictionary service and return empty results if no data recieved from API', fakeAsync(() => {
    const data = {
      Results: {
        Dict: [],
      },
    };
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));
    component.dictonaryLookServiceCall('abc[def', 'Code');
    tick();
    expect(dictResultSpy).toHaveBeenCalled();

    expect(component.tableData).toEqual([]);
    expect(component.noRecord).toBe('');
  }));

  xit('should call dictionary service and return results', fakeAsync(() => {
    const data = {
      Results: {
        Dict: [
          {
            Code: '1',
            Description: 'Some description',
          },
        ],
      },
    };
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));
    component.dictonaryLookServiceCall('abc[def', 'Code');
    tick();
    expect(dictResultSpy).toHaveBeenCalled();
    expect(component.tableData).toEqual(data?.Results?.Dict);
  }));

  xit('ngOnInit should trigger initial dictionary', fakeAsync(() => {
    const data = {
      Results: {
        Dict: [
          {
            Code: '1',
            Description: 'Some description',
          },
        ],
      },
      ColumnHeaders: ['Some Header'],
    };
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));
    component.ngOnInit();
    expect(dictResultSpy).toHaveBeenCalled();
    tick();
    expect(component.tableData).toEqual(data?.Results?.Dict);
    expect(component.tableHeader).toEqual(data?.ColumnHeaders);
  }));

  xit('ngOnInit should trigger initial dictionary and set noresults if empty response from service', fakeAsync(() => {
    const data = {
      Results: {
        Dict: [],
      },
    };
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));
    component.ngOnInit();
    expect(dictResultSpy).toHaveBeenCalled();
    tick();
    expect(component.noRecord).toEqual('');
  }));

  xit('should trigger service if begin with field changes', fakeAsync(() => {
    const buildQuerySpy = spyOn(component, 'buildSearchValue').and.callThrough();
    const dictLookupSpy = spyOn(component, 'dictonaryLookServiceCall').and.callThrough();
    component.modalForm.get('Begin').setValue('abc');

    tick(300);
    expect(buildQuerySpy).toHaveBeenCalled();
    expect(dictLookupSpy).toHaveBeenCalled();
  }));

  xit('should trigger service if contains field changes', fakeAsync(() => {
    const buildQuerySpy = spyOn(component, 'buildSearchValue').and.callThrough();
    const dictLookupSpy = spyOn(component, 'dictonaryLookServiceCall').and.callThrough();
    component.modalForm.get('contains').setValue('abc');

    tick(300);
    expect(buildQuerySpy).toHaveBeenCalled();
    expect(dictLookupSpy).toHaveBeenCalled();
  }));

  it('should call load documents', () => {
    const loadDocService = fixture.debugElement.injector.get(Helper);
    const loadDocSpy = spyOn(loadDocService, 'loadHelpDocument');

    component.helpIconClick();

    expect(loadDocSpy).toHaveBeenCalled();
  });

  it('should set tooltipVar to true if cm_TooltipElement has overflow', () => {
    // Mocking the elementRef and cm_TooltipElement
    const elementRef = document.createElement('div');
    const cm_TooltipElement = document.createElement('div');
    cm_TooltipElement.classList.add('focus-restriction');
    cm_TooltipElement.style.width = '100px'; // Example width for testing
    cm_TooltipElement.style.overflow = 'scroll'; // Mocking overflow
    elementRef.appendChild(cm_TooltipElement);

    component.disableTooltip(elementRef);
    expect(component.tooltipVar).toBe(true);
  });
});
