import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TextTabComponent } from './text-tab.component';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';

describe('TextTabComponent', () => {
  let component: TextTabComponent;
  let fixture: ComponentFixture<TextTabComponent>;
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
      declarations: [TextTabComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        { provide: FieldTabService, useValue: {} },
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        RDEService,
        CoreService,
        FocusService,
        AuthService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TextTabComponent);
    component = fixture.componentInstance;
    fieldTabService = TestBed.inject(FieldTabService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('validationError', () => {
    it('should return empty string when control is valid', () => {
      const control = new FormControl('test');
      const result = component.validationError(control);
      expect(result).toBe('');
    });

    it('should return error message when control has required error', () => {
      const control = new FormControl('', Validators.required);
      control.markAsTouched();
      const result = component.validationError(control);
      expect(result).toBe('Required');
    });

    it('should return validation error message for control', () => {
      const control = new FormControl('', Validators.minLength(5));
      control.setValue('abc');
      control.markAsTouched();
      const result = component.validationError(control);
      expect(result).toBeDefined();
    });
  });

  describe('definitionGridData input', () => {
    it('should accept definitionGridData input', () => {
      const mockFormGroup = new FormGroup({
        TextValue: new FormControl('test'),
      });
      component.definitionGridData = mockFormGroup;
      expect(component.definitionGridData).toBe(mockFormGroup);
    });
  });

  describe('disable input', () => {
    it('should default to editable', () => {
      expect(component.disable).toBeFalse();
    });
  });
});
