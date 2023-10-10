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

  it('on successful save, modal should close', () => {
    component.restricionInnerForm.patchValue({
      description: 'abc',
      code: '40'
    })
    const button = fixture?.debugElement?.nativeElement?.querySelector('#primary-btn');
    const modalInjector = fixture.debugElement.injector.get(BsModalRef);
    const dictionaryService = fixture.debugElement.injector.get(DictionaryService);
    const spyOnDictionary = spyOn(dictionaryService, "saveDictionaryEntry").and.callFake(() => of(1));
    const spyHideModal = spyOn(modalInjector,"hide").and.callThrough();
    fixture.detectChanges();
    expect(button).not.toBeNull();
    button.click();
    expect(spyOnDictionary).toHaveBeenCalled();
    fixture.detectChanges();
    expect(spyHideModal).toHaveBeenCalled();
  })

  // it('on unsuccessful save, modal should not close', () => {

  //   // spyOn(authService, 'saveChangedPassword').and.returnValue(throwError('error'));
  // })

  // it('if form is invalid, save button should be disabled')

  // it('if form is valid, save button should be enabled')

  // it('on cancel, modal should close')

  // it('if auto assigned code not used, cancel auto assigned code should be triggered')

  // it('if auto assigned code is used, cancel auto assigned code should not be triggered')

  // describe('if description is entered, and', () => {
  //   it('if in add mode, code should be auto assigned on blur for first attempt')

  //   it('if in add mode, code should not be auto assigned on blur after first attempt')

  //   it('if in edit mode, code should not be auto assigned on blur')
  // })

});
