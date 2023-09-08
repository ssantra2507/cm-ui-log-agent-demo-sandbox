import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MidasFunctions } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  RDEPatientRelationDataMandatoryDBFields,
  RDERemoteDataEntryMandatoryDBFields,
} from 'src/cm-model/form-definition';

@Injectable({
  providedIn: 'root',
})
export class FieldTabService {
  constructor(private customValidators: CMValidators) {}

  public populateFieldTable(): FormGroup {
    return new FormGroup({
      Criteria: new FormControl('', {
        validators: [Validators.required, this.customValidators.noInvalidCacheCharacters()],
      }),
      ResponseValidation: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Active: new FormControl(''),
      MemberOf: new FormGroup({
        Name: new FormControl(''),
        OID: new FormControl(''),
        Code: new FormControl(''),
      }),
      Saved: new FormControl(''),
      Draft: new FormControl(''),
      FieldID: new FormControl(''),
      Readonly: new FormControl(''),
      LocationToStore: new FormControl(''),
      isCustomize: new FormControl(false),
      Mandatory: new FormControl(false),
      SystemField: new FormControl(false),
    });
  }

  public isItContainerField(selectedField, memberOfData): boolean {
    let isNoMemberOfAvailable = false;
    isNoMemberOfAvailable =
      memberOfData?.some(
        (data) =>
          data?.get('MemberOf')?.get('Name')?.value !== '' &&
          selectedField?.get('Criteria')?.value !== '' &&
          data?.get('MemberOf')?.get('Name')?.value === selectedField?.get('Criteria')?.value
      ) ?? false;
    return isNoMemberOfAvailable;
  }

  public checkRDEDBFormFields(rowData, functionCode, isRDE): boolean {
    const dbConfigData =
      functionCode === MidasFunctions.RDEDR
        ? RDERemoteDataEntryMandatoryDBFields
        : RDEPatientRelationDataMandatoryDBFields;
    const checkRDEMatch = dbConfigData.filter(
      (item) =>
        item.criteria === rowData?.value?.Criteria && item.responseType === rowData?.value?.ResponseValidation?.Name
    );

    return isRDE && checkRDEMatch.length > 0;
  }

  public isParentDeactivated(selectedField, fieldsTab): boolean {
    let isParentDeactivated: boolean = false;
    fieldsTab?.controls?.forEach((rowData) => {
      if (
        rowData?.get('Criteria')?.value === selectedField?.value?.MemberOf?.Name &&
        rowData?.get('Active')?.value === false
      ) {
        isParentDeactivated = true;
      }
    });
    return isParentDeactivated;
  }

  public fieldFacilityCheckForRDE(fieldRowData) {
    return (
      fieldRowData?.value?.Criteria === 'Facility' &&
      fieldRowData?.value?.ResponseValidation?.Name === 'DROP DOWN SINGLE SELECT' &&
      fieldRowData?.value?.Mandatory === true
    );
  }
}
