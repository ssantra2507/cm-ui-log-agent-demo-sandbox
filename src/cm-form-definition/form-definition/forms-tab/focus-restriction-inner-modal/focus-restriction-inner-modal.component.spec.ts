import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusRestrictionInnerModalComponent } from './focus-restriction-inner-modal.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { DictionaryService } from 'src/cm-services/public-api';
import { of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, DictMaint, Dictionary, HelpService } from 'projects/cm-midas-api';
import { UntypedFormBuilder } from '@angular/forms';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { Injectable } from '@angular/core';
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

describe('FocusRestrictionInnerModalComponent', () => {
  let component: FocusRestrictionInnerModalComponent;
  let fixture: ComponentFixture<FocusRestrictionInnerModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ToastrModule.forRoot(),
      ],
      declarations: [ FocusRestrictionInnerModalComponent ],
      providers: [
        AuthService,
        BsModalRef,
        BsModalService,
        DictionaryService,
        CMValidators,
        CoreService,
        HelpService,
        HttpClient,
        HttpHandler,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        Keepalive,
        UntypedFormBuilder
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FocusRestrictionInnerModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should trigger save on click if enabled', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '40'
    })
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, "saveDictionaryEntry").and.callFake(() => of(1));
    fixture.detectChanges();
    expect(button).not.toBeNull();
    button.click();
    expect(spyOnDictionary).toHaveBeenCalled();
  })

  it('should not trigger save on click if invalid data', () => {
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, "saveDictionaryEntry").and.callFake(() => of(1));
    fixture.detectChanges();
    expect(button).not.toBeNull();
    button.click();
    expect(spyOnDictionary).not.toHaveBeenCalled();
  })

  it('should not auto assign if not in addMode', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc'
    })
    component.inEditMode = false;
    const autoAssignSpy = spyOn(component, "getAutoAssignedCode").and.callFake(() => of(1));
    const description = fixture?.debugElement?.nativeElement?.querySelector('#description');
    description.blur();
    fixture.detectChanges();
    expect(autoAssignSpy).not.toHaveBeenCalled();   
  })

  it('should not auto assign if already assigned once', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc'
    })
    component.autoAssignedCode = '40';
    const autoAssignSpy = spyOn(component, "getAutoAssignedCode").and.callFake(() => of(1));
    const description = fixture?.debugElement?.nativeElement?.querySelector('#description');
    description.blur();
    fixture.detectChanges();
    expect(autoAssignSpy).not.toHaveBeenCalled();   
  })

  it('should cancel auto assigned code if cancel clicked', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '420'
    })
    component.autoAssignedCode = '40';
    const cancelAssignSpy = spyOn(component, "cancelAutoAssignedCode").and.callFake(() => of(1));
    const button = fixture?.debugElement?.nativeElement?.querySelector('#secondary-btn');
    button.click();
    fixture.detectChanges();
    expect(cancelAssignSpy).toHaveBeenCalled();
  })

  it('save button should be enabled if form is valid', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '420'
    })
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    fixture.detectChanges();
    expect(button.disabled).not.toBeTrue();
  })

  it('save button should be disabled if form is invalid', () => {
    component.restricionInnerForm.patchValue({
      description: '',
      code: ''
    })
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
  })

});
