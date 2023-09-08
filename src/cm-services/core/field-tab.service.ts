import { Injectable } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';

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
}
