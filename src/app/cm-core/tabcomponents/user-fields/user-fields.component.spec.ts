import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UserFieldsComponent } from './user-fields.component';
import { CMValidators } from '../../classes/validators';
import { AuthenticationService } from 'src/app/cm-services/core/authentication.service';
import { UntypedFormBuilder } from '@angular/forms';
import { CoreService } from 'src/app/cm-services/public-api';
import { RulesService } from 'src/app/cm-services/core/rules.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { Idle, IdleExpiry } from '@ng-idle/core';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  FocusNumOrTextValidation,
  BaseFieldTypes,
} from 'projects/cm-midas-api';

xdescribe('UserFieldsComponent', () => {
  let component: UserFieldsComponent;
  let fixture: ComponentFixture<UserFieldsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [UserFieldsComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        CMValidators,
        AuthenticationService,
        UntypedFormBuilder,
        CoreService,
        RulesService,
        BsModalService,
        ComponentLoaderFactory,
        PositioningService,
        Keepalive,
        Idle,
        IdleExpiry,
        ApiCoreService,
        ApiAuthService,
        { userClass: UserFieldsComponent },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(UserFieldsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe('getCustomValidators Tests', () => {
    it('getCustomValidators to have currency validators', () => {
      // Arrange
      const field = {
        FieldID: 'F8',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'Numeric-CurrencyField',
        NumericValidation: FocusNumOrTextValidation.Currency,
        ProcessFocusColumnHeader: 'Numeric-CurrencyField',
        Prompt: 'Numeric-CurrencyField:',
        PromptWidth: 120,
        RuleDisplayName: 'Numeric-CurrencyField',
        Type: BaseFieldTypes.Numeric,
      };
      // Act
      const cmValidators = component.getCustomValidators(field);

      // Assert
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toEqual(2);
    });

    it('getCustomValidators to have noInvalidCacheCharacters validators', () => {
      // Arrange
      const field = {
        FieldID: 'F1',
        FieldWidth: 210,
        FieldHeight: 20,
        Mandatory: false,
        Name: 'textfield1',
        ProcessFocusColumnHeader: 'textfield1',
        Prompt: 'textfield1:',
        PromptWidth: 120,
        RuleDisplayName: 'textfield1',
        Type: BaseFieldTypes.TextSingle,
      };
      // Act
      const cmValidators = component.getCustomValidators(field);

      // Assert
      expect(cmValidators).toBeDefined();
      expect(cmValidators.length).toEqual(1);
    });
  });

  xdescribe('objectHasAnyValue Tests', () => {
    it('objectHasAnyValue - null test', () => {
      // Arrange
      // Act
      const hasValue = component.objectHasAnyValue(null);

      // Assert
      expect(hasValue).toBeFalsy();
    });
  });
});
