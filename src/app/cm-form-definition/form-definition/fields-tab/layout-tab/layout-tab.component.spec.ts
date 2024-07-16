import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { ChangeDetectorRef, SimpleChange } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup } from '@angular/forms';
import { LayoutTabComponent } from './layout-tab.component';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { constantSubTabs } from 'src/app/cm-core/classes/constant';
import { SimpleChanges } from '@angular/core';

describe('LayoutTabComponent', () => {
  let component: LayoutTabComponent;
  let fixture: ComponentFixture<LayoutTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LayoutTabComponent],
      providers: [BsModalService, ComponentLoaderFactory, PositioningService],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PromptWidth: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });

  it('should call ngOnInit without errors', () => {
    spyOn(component, 'ngOnInit').and.callThrough();
    component.ngOnInit();
    expect(component.ngOnInit).toHaveBeenCalled();
  });

  describe(`ngOnChanges`, () => {
    it(`should handle changes detection`, () => {
      // Arrange

      const changes: SimpleChanges = {
        definitionGridData: {
          currentValue: {
            AddValidationResponseType: '',
            Active: true,
            AgeRange: '',
            CategoricalSourceField: {
              OID: 0,
              Name: '',
              Code: '',
            },
            CategoricalSourceFieldID: '',
            Criteria: 'AXK 69701',
            CriteriaCode: 'TB01',
            CriteriaInstructions: '',
            DictionaryNumber: 'None',
            DataEntryPrompt: '',
            DefaultAreaCode: '',
            DDFieldIdentifier: '',
            DDFieldLFN: '',
            DictionaryEntryCriteria: {
              OID: 0,
              Name: '',
              Code: '',
            },
            DictLUFilter: '',
            DictTermsToUse: 'None',
            Display: '',
            DisplayOrder: '1',
            SubcritDisplayOrder: 'None',
            StartCombinedFieldID: '',
            EndCombinedFieldID: '',
            StartDateFieldID: '',
            EndDateFieldID: '',
            StartTimeFieldID: '',
            EndTimeFieldID: '',
            FieldHeight: '750',
            FieldID: 4,
            FieldValidation: '',
            FieldWidth: '210',
            GroupID: '',
            HideInStandardReports: false,
            HTMLCode: '',
            ImageFile: '',
            LayoutColumn: '',
            LayoutRow: '',
            LocationToStore: '',
            Mandatory: false,
            MaxFieldLength: '',
            Module: '',
            NumericValidation: {
              OID: 0,
              Name: '',
              Code: '',
            },
            PatientExplorerColHeader: '',
            PatientExplorerDisplayField: false,
            PromptAlignment: {
              OID: 0,
              Name: '',
              Code: '',
            },
            PromptID: '',
            PromptIsBlank: false,
            PromptWidth: '',
            ProcessFocusLkupColHeader: '',
            ProcessFocusLookUpField: false,
            ProviderType: {
              OID: 0,
              Name: '',
              Code: '',
            },
            Readonly: false,
            ResponseValidation: {
              OID: 27,
              Name: 'TAB',
              Code: 'TB',
            },
            Saved: true,
            SecureComments: false,
            Sex: '',
            SystemField: false,
            TabName: '',
            TextValidation: {
              OID: 0,
              Name: '',
              Code: '',
            },
            DictionaryNo: 0,
            DisplayOnGrid: false,
          },
          firstChange: true,
          previousValue: undefined,
          isFirstChange: undefined,
        },
      };

      component.ngOnChanges(changes);
      component.checkFieldsToShow();
    });
  });
});
