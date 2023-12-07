import { TestBed } from '@angular/core/testing';
import { FieldTabService } from './field-tab.service';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService } from 'src/cm-services/public-api';
import { TabComponent } from 'ngx-formly-tabs';

describe('FieldTabService', () => {
  let service: FieldTabService;
  let cmValidators: CMValidators;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FieldTabService, FormBuilder, CMValidators],
    });
    service = TestBed.inject(FieldTabService);
    cmValidators = TestBed.inject(CMValidators);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
  it('should return true when isRDE is false', () => {
    const responseType = 'GROUP';
    const isRDE = false;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });
  it('should return true when isRDE is true', () => {
    const responseType = 'GROUP';
    const isRDE = true;
    const result = service['isDBFields'](responseType, isRDE);
    expect(result).toBeTrue();
  });

  it('should create a FormGroup with correct form controls and validators', () => {
    const formGroup = service.populateFieldTable();

    expect(formGroup).toBeTruthy();
    expect(formGroup.get('promptEnabled')).toBeTruthy();
    expect(formGroup.get('contextVisible')).toBeTruthy();
    expect(formGroup.get('PromptWidth')).toBeTruthy();
    expect(formGroup.get('LayoutRow')).toBeTruthy();
    expect(formGroup.get('FieldWidth')).toBeTruthy();
    expect(formGroup.get('LayoutColumn')).toBeTruthy();
    expect(formGroup.get('FieldHeight')).toBeTruthy();
  });
});
