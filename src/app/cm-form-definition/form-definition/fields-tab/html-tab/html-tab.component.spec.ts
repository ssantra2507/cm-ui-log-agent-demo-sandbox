import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ChangeDetectorRef } from '@angular/core';
import { HtmlTabComponent } from './html-tab.component';
import { Utilities } from 'src/app/cm-core/classes/utilities';

import { CMValidators } from 'src/app/cm-core/classes/validators';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
describe('HtmlTabComponent', () => {
  let component: HtmlTabComponent;
  let fixture: ComponentFixture<HtmlTabComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  let RdeService: RDEService;
  let fieldTabService: FieldTabService;
  class MockExpiry extends IdleExpiry {
    public lastDate: Date;
    public mockNow: Date;

    last(value?: Date): Date {
      if (value !== null) {
        this.lastDate = value;
      }

      return this.lastDate;
    }

    now(): Date {
      return this.mockNow || new Date();
    }
  }
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [HtmlTabComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        FieldTabService,
        RDEService,

        CoreService,
        FocusService,
        AuthService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HtmlTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);

    fieldTabService = TestBed.inject(FieldTabService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe(`ngOnInit`, () => {
    it(`should Initialize Page Tracking`, () => {
      component.ngOnInit();
    });
    it('should update charCounter correctly', () => {
      const eventValue = '10';
      component.updateCharCount(eventValue);
      expect(component.charCounter).toBe(eventValue);
    });
    it('should call checkSpelling', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      //component.spellCheckerInit = true;
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });
});
