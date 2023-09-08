import { TestBed } from '@angular/core/testing';

import { FieldTabService } from './field-tab.service';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  RDEPatientRelationDataMandatoryDBFields,
  RDERemoteDataEntryMandatoryDBFields,
} from 'src/cm-model/form-definition';
fdescribe('FieldTabService', () => {
  let service: FieldTabService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FormBuilder, CMValidators],
    });
    service = TestBed.inject(FieldTabService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
