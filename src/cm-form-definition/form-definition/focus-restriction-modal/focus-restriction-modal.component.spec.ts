import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocusRestrictionModalComponent } from './focus-restriction-modal.component';
import { DictionaryService } from 'src/cm-services/public-api';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, HelpService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { Keepalive } from '@ng-idle/keepalive';
import { UntypedFormBuilder } from '@angular/forms';
import { Injectable } from '@angular/core';
import { ToastrModule, ToastrService } from 'ngx-toastr';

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
      declarations: [ FocusRestrictionModalComponent ],
      imports: [ToastrModule.forRoot()],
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

    fixture = TestBed.createComponent(FocusRestrictionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show add to dictionary if user has permissions', () => {
    component.securityCheck = true;
    fixture.detectChanges();
    const addBtn = fixture?.debugElement?.nativeElement?.querySelector('#addToDictionary');
    expect(addBtn).toBeTruthy();
  })

  it('should not show add to dictionary if user has permissions', () => {
    component.securityCheck = false;
    fixture.detectChanges();
    const addBtn = fixture?.debugElement?.nativeElement?.querySelector('#addToDictionary');
    expect(addBtn).not.toBeTruthy();
  })

  it('should not show edit if user has permissions', () => {
    component.securityCheck = false;
    component.tableData = [{
      "OID": 1,
      "DisplayValue": "One",
      "Description": "One"
    }, {
    "OID": 2,
    "DisplayValue": "Two",
    "Description": "Two"
    }]
    fixture.detectChanges();
    const editBtn = fixture?.debugElement?.nativeElement?.querySelectorAll('.row-Edit');
    expect(editBtn.length).toBe(0);
  })

});
