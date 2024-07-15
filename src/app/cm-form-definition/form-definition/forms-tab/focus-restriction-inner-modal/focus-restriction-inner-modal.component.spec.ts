import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';

import { FocusRestrictionInnerModalComponent } from './focus-restriction-inner-modal.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictionaryService } from 'src/app/cm-services/public-api';
import { of } from 'rxjs';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { AuthService, CoreService, Dictionary, HelpService } from 'projects/cm-midas-api';
import { UntypedFormBuilder } from '@angular/forms';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { Injectable } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { HelpService as Helper } from 'src/app/cm-help/service/help.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Utilities } from 'src/app/cm-core/classes/utilities';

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

describe('FocusRestrictionInnerModalComponent', () => {
  let component: FocusRestrictionInnerModalComponent;
  let fixture: ComponentFixture<FocusRestrictionInnerModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToastrModule.forRoot(), HttpClientTestingModule],
      declarations: [FocusRestrictionInnerModalComponent],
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

    fixture = TestBed.createComponent(FocusRestrictionInnerModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('should trigger save on click if enabled', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '40',
    });
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'saveDictionaryEntry').and.callFake(() => of(1));
    fixture.detectChanges();
    expect(button).not.toBeNull();
    button.click();
    expect(spyOnDictionary).toHaveBeenCalled();
  });

  xit('should not trigger save on click if invalid data', () => {
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'saveDictionaryEntry').and.callFake(() => of(1));
    fixture.detectChanges();
    expect(button).not.toBeNull();
    button.click();
    expect(spyOnDictionary).not.toHaveBeenCalled();
  });

  xit('should not auto assign if not in addMode', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
    });
    component.inEditMode = false;
    const autoAssignSpy = spyOn(component, 'getAutoAssignedCode').and.callFake(() => of(1));
    const description = fixture?.debugElement?.nativeElement?.querySelector('#description');
    description.blur();
    fixture.detectChanges();
    expect(autoAssignSpy).not.toHaveBeenCalled();
  });

  xit('should not auto assign if already assigned once', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
    });
    component.autoAssignedCode = '40';
    const autoAssignSpy = spyOn(component, 'getAutoAssignedCode').and.callFake(() => of(1));
    const description = fixture?.debugElement?.nativeElement?.querySelector('#description');
    description.blur();
    fixture.detectChanges();
    expect(autoAssignSpy).not.toHaveBeenCalled();
  });

  xit('should cancel auto assigned code if cancel clicked', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '420',
    });
    component.autoAssignedCode = '40';
    const cancelAssignSpy = spyOn(component, 'cancelAutoAssignedCode').and.callFake(() => of(1));
    const button = fixture?.debugElement?.nativeElement?.querySelector('#secondary-btn');
    button.click();
    fixture.detectChanges();
    expect(cancelAssignSpy).toHaveBeenCalled();
  });

  xit('save button should be enabled if form is valid', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '420',
    });
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    fixture.detectChanges();
    expect(button.disabled).not.toBeTrue();
  });

  xit('save button should be disabled if form is invalid', () => {
    component.restricionInnerForm.patchValue({
      description: '',
      code: '',
    });
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
  });

  xit('should fetch auto assigned code', fakeAsync(() => {
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'getAutoAssignCode').and.returnValue(of('100'));
    component.dictionaryType = Dictionary.FocusRestriction105;
    component.getAutoAssignedCode();
    expect(spyOnDictionary).toHaveBeenCalled();
    tick();
    expect(component.restricionInnerForm.get('code')?.value).toBe('100');
    expect(component.autoAssignedCode).toBe('100');
  }));

  xit('should call load documents', () => {
    const loadDocService = fixture.debugElement.injector.get(Helper);
    const loadDocSpy = spyOn(loadDocService, 'loadHelpDocument');

    component.loadHelpDocument();

    expect(loadDocSpy).toHaveBeenCalled();
  });

  xit('should cancel auto assigned code', fakeAsync(() => {
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'cancelAutoAssignCode').and.returnValue(of(''));
    component.dictionaryType = Dictionary.FocusRestriction105;
    component.autoAssignedCode = 'abcdef24574';
    component.cancelAutoAssignedCode();
    tick();
    expect(spyOnDictionary).toHaveBeenCalled();
    expect(component.autoAssignedCode).toBe('');
  }));

  xit('should throw validation error', () => {
    const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(true);

    component.validationError(component.restricionInnerForm.get('code'), 'Code');
    expect(validationSpy).toHaveBeenCalled();

    component.validationError(component.restricionInnerForm.get('code'), '');
    expect(validationSpy).toHaveBeenCalled();
  });

  xit('should throw validation error without label', () => {
    const validationSpy = spyOn(Utilities, 'validationError').and.returnValue(true);

    component.validationError(component.restricionInnerForm.get('code'));
    expect(validationSpy).toHaveBeenCalled();
  });

  xit('should verify if the details exist for code', fakeAsync(() => {
    const response = { NumResults: 1 };
    component.restricionInnerForm.get('code').setValue('123');
    component.inEditMode = false;
    component.dictionaryType = Dictionary.FocusRestriction105;
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'getDictionary').and.returnValue(of(response));
    const assignCodeSpy = spyOn(component, 'getAutoAssignedCode').and.callThrough();

    component.verifyDetailsExists(true);
    expect(spyOnDictionary).toHaveBeenCalled();
    expect(assignCodeSpy).toHaveBeenCalled();
    tick();
    expect(component.uniqueCode).toBe(false);
  }));

  xit('should verify if the details exist for code', fakeAsync(() => {
    const response = { NumResults: 0 };
    component.restricionInnerForm.get('code').setValue('123');
    component.inEditMode = false;
    component.dictionaryType = Dictionary.FocusRestriction105;
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'getDictionary').and.returnValue(of(response));
    const assignCodeSpy = spyOn(component, 'getAutoAssignedCode').and.callThrough();

    component.verifyDetailsExists(true);
    expect(spyOnDictionary).toHaveBeenCalled();
    expect(assignCodeSpy).toHaveBeenCalled();
    tick();
    expect(component.uniqueCode).toBe(true);
  }));

  xit('should verify if the details exist for description', fakeAsync(() => {
    const response = { NumResults: 1 };
    component.restricionInnerForm.get('description').setValue('123');
    component.inEditMode = false;
    component.dictionaryType = Dictionary.FocusRestriction105;
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'getDictionary').and.returnValue(of(response));
    const assignCodeSpy = spyOn(component, 'getAutoAssignedCode').and.callThrough();

    component.verifyDetailsExists();
    expect(spyOnDictionary).toHaveBeenCalled();
    expect(assignCodeSpy).toHaveBeenCalled();
    tick();
    expect(component.uniqueDescription).toBe(false);
  }));

  xit('should verify if the details exist for description', fakeAsync(() => {
    const response = { NumResults: 0 };
    component.restricionInnerForm.get('description').setValue('123');
    component.inEditMode = false;
    component.dictionaryType = Dictionary.FocusRestriction105;
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, 'getDictionary').and.returnValue(of(response));
    const assignCodeSpy = spyOn(component, 'getAutoAssignedCode').and.callThrough();

    component.verifyDetailsExists(false);
    expect(spyOnDictionary).toHaveBeenCalled();
    expect(assignCodeSpy).toHaveBeenCalled();
    tick();
    expect(component.uniqueDescription).toBe(true);
  }));

  xit('should set description and code as empty', () => {
    component.restrictionData = {
      desc: null,
      code: null,
      OID: 0,
    };

    component?.ngOnInit();
    expect(component.restricionInnerForm.value).toEqual({
      description: '',
      code: '',
    });
  });

  xit('should trigger save if form is valid', fakeAsync(() => {
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const dictionarySaveSpy = spyOn(dictionaryService, 'saveDictionaryEntry').and.callThrough();

    component.inEditMode = true;
    component.restricionInnerForm.setValue({
      description: 'abc',
      code: '123',
    });
    component.restrictionData = {
      desc: 'abc',
      code: '123',
      OID: 4,
    };

    component.saveDictData();
    expect(dictionarySaveSpy).toHaveBeenCalled();
  }));

  xit('should cancel auto assigned code if not used', fakeAsync(() => {
    component.autoAssignedCode = '12';
    component.restricionInnerForm.setValue({
      description: 'abc',
      code: '123',
    });
    component.dictionaryType = Dictionary.FocusRestriction105;

    const cancelSpy = spyOn(component, 'cancelAutoAssignedCode').and.callThrough();
    component.closeModal(true);
    tick(500);
    expect(cancelSpy).toHaveBeenCalled();
  }));

  it('should set description to true if cm_TooltipElement has overflow and type is "description"', () => {
    // Mocking the elementRef and cm_TooltipElement
    const elementRefMock = {
      nativeElement: document.createElement('div'),
    };
    const cm_TooltipElement = document.createElement('div');
    cm_TooltipElement.classList.add('your-selector-class'); // Replace 'your-selector-class' with appropriate selector
    cm_TooltipElement.style.width = '100px'; // Example width for testing
    cm_TooltipElement.style.overflow = 'scroll'; // Mocking overflow
    elementRefMock.nativeElement.appendChild(cm_TooltipElement);

    component.elementRef = elementRefMock;
    component.disableTooltip('description', 'your-selector-class');
    expect(component.description).toBe(true);
  });
});
