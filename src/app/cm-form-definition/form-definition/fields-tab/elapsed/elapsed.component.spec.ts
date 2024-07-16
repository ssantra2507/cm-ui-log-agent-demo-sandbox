import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ElapsedComponent } from './elapsed.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { ChangeDetectorRef } from '@angular/core';
import { ToastrModule } from 'ngx-toastr';
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';

fdescribe('ElapsedComponent', () => {
  let component: ElapsedComponent;
  let fixture: ComponentFixture<ElapsedComponent>;
  let modalService: BsModalService;
  let customValidators: CMValidators;
  let RdeService: RDEService;
  let fieldTabService: FieldTabService;
  let formDefinitionService: FormDefinitionService;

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
      declarations: [ElapsedComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        FieldTabService,
        FormDefinitionService,
        RDEService,

        CoreService,
        FocusService,
        AuthService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ElapsedComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    customValidators = TestBed.inject(CMValidators);

    fieldTabService = TestBed.inject(FieldTabService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fixture.detectChanges();
  });

  xit('should check Elapsed Combo', () => {
    component.tabName = 'Elapsed Combo';
    expect(component.dictionaryValue).toEqual('FocusDefnComboDateTimeFields');
  });
  xit('should check Elapsed Days', () => {
    component.tabName = 'Elapsed Days';
    expect(component.dictionaryValue).toEqual('FocusDefnDateFields');
  });
});
