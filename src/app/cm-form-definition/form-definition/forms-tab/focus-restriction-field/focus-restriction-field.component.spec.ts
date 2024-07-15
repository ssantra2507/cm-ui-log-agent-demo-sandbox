import { ComponentFixture, TestBed, fakeAsync } from '@angular/core/testing';

import { FocusRestrictionFieldComponent } from './focus-restriction-field.component';
import { HttpClient, HttpClientModule, HttpHandler } from '@angular/common/http';
import { DictionaryService } from 'src/app/cm-services/public-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { EMPTY, of } from 'rxjs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';

class DictionaryServiceStub {
  getfocusOutObs() {
    return EMPTY.pipe();
  }
  getDictionary() {
    return EMPTY.pipe();
  }
}

describe('FocusRestrictionFieldComponent', () => {
  let component: FocusRestrictionFieldComponent;
  let fixture: ComponentFixture<FocusRestrictionFieldComponent>;
  let dictService: DictionaryService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FocusRestrictionFieldComponent],
      imports: [ReactiveFormsModule, HttpClientTestingModule, TooltipModule],
      providers: [
        DictionaryService,
        {
          provide: DictionaryService,
          useClass: DictionaryServiceStub,
        },
      ],
    }).compileComponents();
    dictService = TestBed.inject(DictionaryService);
    fixture = TestBed.createComponent(FocusRestrictionFieldComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should create ngOnint', () => {
    expect(component.ngOnInit()).toBeUndefined();
  });

  it('calling ngOnInit formModal', () => {
    component['focusModal'].setValue({
      focusRestricationField: '',
    });
    expect(component['focusModal'].valid).toBe(true);
  });
  it('checking FormModal Values', () => {
    const formValues = {
      focusRestricationField: 'value one',
    };
    component['focusModal'].setValue({
      focusRestricationField: 'value one',
    });
    component.ngOnInit();

    fixture.detectChanges();
    expect(component['focusModal'].get('focusRestricationField').value).toEqual('');
  });

  it('should call getfocusOutObs ', () => {
    let response: boolean = false;
    const dictService = fixture.debugElement.injector.get(DictionaryService);
    spyOn(dictService, 'getfocusOutObs').and.returnValue(of(response));

    component.ngOnInit();

    fixture.detectChanges();

    expect(component['listDisable']).toEqual(response);
  });

  it('should call focusInput true cond', fakeAsync(() => {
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
      ColumnWidths: [1],
      Title: 'title one',
    };

    const dictService: DictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const dictResultSpy = spyOn(dictService, 'getDictionary').and.returnValue(of(data));

    fixture.detectChanges();
    component['focusModal'].setValue({
      focusRestricationField: 'value one',
    });
  }));

  it('should call focusOut ', () => {
    component.focusOut();
    fixture.detectChanges();
    expect(component['listDisable']).toBeFalse();
  });

  it('should call onClickFocusRestriction', () => {
    component.onClickFocusRestriction();
    spyOn(component.ClickFocusRestrictionText, 'emit');
    fixture.detectChanges();
  });

  it('should call selectRow', () => {
    const data = {
      DisplayValue: 'value one',
      OID: 12,
    };
    component.selectRow(data);
    fixture.detectChanges();
    expect(component['listDisable ']).toBeUndefined();
    component['focusRestrictionValue'] = data.DisplayValue;
    component['focusModal'].setValue({
      focusRestricationField: data.DisplayValue,
    });
  });

  it('should call disableTooltip for focus-restriction-input', () => {
    const elementRef = document.createElement('div');
    const cm_TooltipElement = document.createElement('div');
    cm_TooltipElement.classList.add('focus-restriction-input');
    cm_TooltipElement.style.width = '100px'; // Example width for testing
    cm_TooltipElement.style.overflow = 'scroll'; // Mocking overflow
    const cm_TooltipElement_Code = document.createElement('div');
    cm_TooltipElement_Code.classList.add('drop-down-list');
    const oidWrapper = document.createElement('div');
    oidWrapper.classList.add('oid-wrapper');
    cm_TooltipElement_Code.appendChild(oidWrapper);
    elementRef.appendChild(cm_TooltipElement);
    elementRef.appendChild(cm_TooltipElement_Code);

    component.disableTooltip('.focus-restriction-input', elementRef, false);

    expect(component.tooltipVar).toBe(true);
  });
});
