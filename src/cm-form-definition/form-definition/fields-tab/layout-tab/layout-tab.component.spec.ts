import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { SimpleChange } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { LayoutTabComponent } from './layout-tab.component';
import { constantSubTabs } from 'src/cm-core/classes/constant';
import { SimpleChanges } from '@angular/core';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, FocusService, NeonatalService, QMService, RDEService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';

describe('LayoutTabComponent', () => {
  let component: LayoutTabComponent;
  let fixture: ComponentFixture<LayoutTabComponent>;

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
      declarations: [LayoutTabComponent],
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot(), RouterTestingModule],
      providers: [
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        FieldTabService,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        // LockingService (via FormDefinitionService -> AuthenticationService) injects QMService + NeonatalService.
        QMService,
        NeonatalService,
        CoreService,
        FocusService,
        AuthService,
        RDEService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('validationError', () => {
    it('should return validation error message', () => {
      const control = new FormControl('test');
      const result = component.validationError(control);
      expect(result).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('ngOnChanges', () => {
    it('should call checkFieldsToShow when definitionGridData changes', () => {
      const mockFormGroup = new FormGroup({
        ResponseValidation: new FormControl({ Name: constantSubTabs.text }),
      });

      spyOn(component, 'checkFieldsToShow');

      const changes: SimpleChanges = {
        definitionGridData: new SimpleChange(null, mockFormGroup, true),
      };

      component.ngOnChanges(changes);

      expect(component.checkFieldsToShow).toHaveBeenCalled();
    });

    it('should not call checkFieldsToShow when other properties change', () => {
      spyOn(component, 'checkFieldsToShow');

      const changes: SimpleChanges = {
        otherProperty: new SimpleChange(null, 'value', true),
      };

      component.ngOnChanges(changes);

      expect(component.checkFieldsToShow).not.toHaveBeenCalled();
    });
  });

  describe('checkFieldsToShow', () => {
    const createMockFormGroup = (responseName: string) => {
      const formGroup = new FormGroup({
        ResponseValidation: new FormControl({ Name: responseName }),
      });
      // Set the value directly to simulate actual form data
      formGroup.setValue({
        ResponseValidation: { Name: responseName },
      });
      return formGroup;
    };

    it('should set fields for text type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.text);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(true);
      expect(component.fieldsToShow.fieldWidth).toBe(true);
      expect(component.fieldsToShow.fieldHeight).toBe(false);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
    });

    it('should set fields for space type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.space);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(false);
      expect(component.fieldsToShow.fieldWidth).toBe(true);
      expect(component.fieldsToShow.fieldHeight).toBe(true);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
      expect(component.layoutColRow1).toBe('FieldWidth');
      expect(component.layoutColRow2).toBe('FieldHeight');
    });

    it('should set fields for comments type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.comments);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(true);
      expect(component.fieldsToShow.fieldWidth).toBe(true);
      expect(component.fieldsToShow.fieldHeight).toBe(true);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
    });

    it('should set fields for htmlCode type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.htmlCode);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(false);
      expect(component.fieldsToShow.fieldWidth).toBe(false);
      expect(component.fieldsToShow.fieldHeight).toBe(false);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
      expect(component.layoutColRow2).toBe('LayoutColumn');
    });

    it('should set fields for label type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.label);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(true);
      expect(component.fieldsToShow.fieldWidth).toBe(false);
      expect(component.fieldsToShow.fieldHeight).toBe(false);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
    });

    it('should set fields for set type', () => {
      component.definitionGridData = createMockFormGroup(constantSubTabs.set);

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(true);
      expect(component.fieldsToShow.fieldWidth).toBe(true);
      expect(component.fieldsToShow.fieldHeight).toBe(false);
      expect(component.fieldsToShow.layoutRow).toBe(true);
      expect(component.fieldsToShow.layoutColumn).toBe(true);
    });

    it('should set default fields for unknown type', () => {
      component.definitionGridData = createMockFormGroup('UnknownType');

      component.checkFieldsToShow();

      expect(component.fieldsToShow.promptWidth).toBe(false);
      expect(component.fieldsToShow.fieldWidth).toBe(false);
      expect(component.fieldsToShow.fieldHeight).toBe(true);
      expect(component.fieldsToShow.layoutRow).toBe(false);
      expect(component.fieldsToShow.layoutColumn).toBe(false);
    });

    it('should handle when definitionGridData is undefined', () => {
      component.definitionGridData = undefined;

      expect(() => component.checkFieldsToShow()).not.toThrow();
    });
  });
});
