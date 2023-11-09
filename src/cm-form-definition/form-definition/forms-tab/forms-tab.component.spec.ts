import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { DictionaryService } from 'src/cm-services/public-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, HelpService } from 'projects/cm-midas-api';
import { FormsTabComponent } from './forms-tab.component';
import { Injectable, SimpleChange } from '@angular/core';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Keepalive } from '@ng-idle/keepalive';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';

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

describe('FormsTabComponent', () => {
  let component: FormsTabComponent;
  let fixture: ComponentFixture<FormsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ReactiveFormsModule,
        RouterTestingModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
      ],
      declarations: [FormsTabComponent],
      providers: [
        AuthService,
        BsModalRef,
        BsModalService,
        DictionaryService,
        CMValidators,
        CoreService,
        HelpService,
        Idle,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ FunctionCode: 'FD' }),
            },
          },
        },
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormsTabComponent);
    component = fixture.componentInstance;
    let customValidators = fixture.debugElement.injector?.get(CMValidators);
    component.theForm = new FormGroup({
      PromptColumnWidth: new FormControl(120, [
        customValidators.noInvalidCacheCharacters(),
        customValidators.positiveNumeric(1, 999),
        Validators.required,
        Validators.min(1), // Only positive numbers allowed
        Validators.max(999), // Max length of 3 digits
      ]),
      AllowLoadFromLastEntry: new FormControl(false),
      FocusRestriction: new FormGroup({
        Code: new FormControl(''),
        Name: new FormControl(''),
        OID: new FormControl(''),
      }),
    });
    component.PromptColumnWidth = 10;
      component.FocusRestriction = {
        'Name': 'Some Description',
        'Code': '123',
        'OID': 12
      };
      component.AllowLoadFromLastEntry = false;
    fixture.detectChanges();
  });
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should open focus restriction modal on click', fakeAsync(() => {

    const refData = {
      DisplayValue: 'Something',
      Code: '123',
      OID: 12
    }
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalServiceSpy = spyOn(modalService, 'show').and.callThrough();
    component.onClickFocusRestriction();
    tick(1000);
    expect(modalServiceSpy).toHaveBeenCalled();
  }))

  describe('ngOnChanges', () => {
    it('should update prompt width', fakeAsync(() => {
      const changes = {
        PromptColumnWidth: new SimpleChange(120,10, false),
        AllowLoadFromLastEntry: new SimpleChange(false, true, false),
        FocusRestriction: new SimpleChange(null, {
          'Name': 'Some Description',
          'Code': '123',
          'OID': 12
        }, true)
      }
      component.ngOnChanges(changes);
      tick(200);
      expect(component.theForm?.get('PromptColumnWidth').value).toBe(10);
      expect(component.theForm.pristine).toBe(true);
      expect(component.theForm?.get('AllowLoadFromLastEntry').value).toBe(false);
      expect(component.theForm.pristine).toBe(true);
      expect(component.theForm?.get('FocusRestriction').value).toEqual({
        'Name': 'Some Description',
        'Code': '123',
        'OID': 12
      });
      expect(component.theForm.pristine).toBe(true);
    }))
  })

  it('should mark focus definition flag if form is FD type', fakeAsync(() => {
    component.ngOnInit();
    tick();
    expect(component.isFocusDefinition).toBe(true);
    expect(component.isRDE).toBe(false);
  }))
});
