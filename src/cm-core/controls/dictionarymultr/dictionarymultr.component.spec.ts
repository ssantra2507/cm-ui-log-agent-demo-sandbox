import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import {
  ControlContainer,
  FormGroupDirective,
  ReactiveFormsModule,
  FormControlDirective,
  UntypedFormArray,
} from '@angular/forms';
import { DictionaryMultRComponent } from './dictionarymultr.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TestHarness } from 'src/cm-core/classes/testharness';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CustomTypeaheadDirective } from '../../directives/custom-typeahead.directive';
import { Observable } from 'rxjs';

xdescribe('DictionaryMultRComponent', () => {
  let component: DictionaryMultRComponent;
  let fixture: ComponentFixture<DictionaryMultRComponent>;
  const th = new TestHarness();
  const riskEventModel = th.getSampleRiskEvent();
  // eslint-disable-next-line prefer-const
  let formGroupDirective: FormControlDirective;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DictionaryMultRComponent, CustomTypeaheadDirective],
      imports: [ReactiveFormsModule, HttpClientTestingModule, TypeaheadModule.forRoot()],
      providers: [BsModalService, FormGroupDirective, { provide: ControlContainer, useValue: formGroupDirective }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DictionaryMultRComponent);
    component = fixture.componentInstance;

    // Originally coded for Risk Event Risk Parameters so using it for the unit test on creation.
    component.dictionary = 'Parameters';
    component.fgName = 'RiskParameters';
    // Actual Template Item: component.templateItem = { Parameter: [''], ParameterName: '' }; - formGroup collapses array to single value.
    component.templateItem = { Parameter: '', ParameterName: '' };
    component.parentArray = riskEventModel.RiskParameters;
    component.controlForm.form = th.getRiskEventFormStructure();
    component.controlForm.form.patchValue(riskEventModel);
    // Mock dictdata dictionary data
    component.dictData = new Observable((observer) => {
      observer.next([
        { OID: 40, Name: 'Accidental' },
        { OID: 53, Name: 'Activity Order Compliance' },
        { OID: 266, Name: 'Adequate Lighting' },
        { OID: 267, Name: 'Adequate Ventilation w/Chemical Use' },
      ]);
    });
    component.buildControl();

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  /* General Component Tests */

  it('blur - Typeahead value matches no dictionary entry', () => {
    /* Testing case where typeahead value matches no dictionary entry */
    const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
    const item = fa.controls[1];

    item.setValue({ Parameter: '', ParameterName: 'thisIsATestThatMatchesNothing' });
    // Expect item value and control value match before blur.
    expect(fa.value[1]).toEqual(item.value);
    // Execute blur
    component.onBlur(item);
    // Expect item value and control value match after blur.
    expect(fa.value[1]).toEqual(item.value);
    // Expect item to have been cleared since it matched no dictionary entries
    expect(JSON.stringify(fa.value[1])).toEqual(JSON.stringify({ Parameter: '', ParameterName: '' }));

    expect(component).toBeTruthy();
  });

  it('blur - Typeahead value matches one dictionary entry', () => {
    /* Testing case where typeahead value matches one dictionary entry */
    const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
    const item = fa.controls[1];

    item.setValue({ Parameter: '', ParameterName: 'accid' });
    // Expect item value and control value match before blur.
    expect(fa.value[1]).toEqual(item.value);
    // Execute blur
    component.onBlur(item);
    // Expect item value and control value match after blur.
    expect(fa.value[1]).toEqual(item.value);
    // Expect item to have been matched to dictionary entry and ParameterName calculated.
    expect(JSON.stringify(fa.value[1])).toEqual(
      JSON.stringify({ Parameter: { OID: 40, Name: 'Accidental' }, ParameterName: 'Accidental' })
    );

    expect(component).toBeTruthy();
  });

  it('blur - Typeahead value matches more than one dictionary entry', () => {
    /* Testing case where typeahead value matches more than one dictionary entry */
    const fa = component.controlForm.form.get(component.fgName) as UntypedFormArray;
    const item = fa.controls[1];

    item.setValue({ Parameter: '', ParameterName: 'ade' });
    // Expect item value and control value match before blur.
    expect(fa.value[1]).toEqual(item.value);
    // Execute blur
    component.onBlur(item);
    // Expect item value and control value match after blur.
    expect(fa.value[1]).toEqual(item.value);
    // Expect item to have been matched to dictionary entry and ParameterName calculated.
    expect(JSON.stringify(fa.value[1])).toEqual(JSON.stringify({ Parameter: '', ParameterName: '' }));

    expect(component).toBeTruthy();
  });

  it('disable', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
  });

  it('disabled', () => {
    component.disabled = true;
    expect(component.disabled).toBeTruthy();
    component.disabled = false;
    expect(component.disabled).toBeFalsy();
  });

  /* General Method Tests */
  it('buildControl', () => {
    /* Sample Risk Event has one entry in this form.
        RiskParameters: [{
                Parameter: {
                  OID: 65,
                  Name: 'Floor Wet',
                  Code: '60'
                },}],
    */
    component.buildControl();
    // Model parameter count plus a blank row.
    expect(component.fa.length).toEqual(2);
    // component array should now be populated with entry from model above.
    expect(component.fa.value[0]).toEqual({
      Parameter: { OID: 65, Name: 'Floor Wet', Code: '60' },
      ParameterName: 'Floor Wet',
    });
    // Last Row is blank.
    expect(component.fa.value[1]).toEqual(component.templateItem);
  });

  /** clearItem will clear a value from an item
   * @param item is the item in the array being cleared
   */
  it('clearItem', () => {});

  /** clear Item Fields clears all specific fields in an item
   * @param item is the item in the array being cleared
   * @param fields is the list of fields to clear on this item
   */
  it('clearItemFields', () => {});

  /** fillLastItem fills up the last item in the array with a new empty item. */
  it('fillLastItem', () => {});

  /** canDeleteItem takes an item and its index and returns back if it can be deleted.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   * @return boolean if the item can be deleted it returns true.
   */
  it('canDeleteItem', () => {});

  /** removeItem removes an item at an indexed value
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  xit('removeItem', () => {});

  /** cutItem removes an item at an indexed value and places it on the clipboard
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  xit('cutItem', () => {});

  /** insertItem inserts an item at an indexed value
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  xit('insertItem', () => {});

  /** getControls returns back the array of controls for this bigger set of controls
   * @return a control array
   */
  xit('getControls', () => {});

  /** copyItem copies an item at an indexed value to the clipboard
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   * @return returns true if the item has a value, otherwise false.
   */
  xit('copyItem', () => {});

  /** hasValue takes an item and returns a boolean if it has a value.
   * @param item is the control object.
   * @return boolean true if value exists otherwise false
   */
  xit('hasValue', () => {});

  /** isEmpty checks if an object is empty
   * @param obj the object being checked
   * @return boolean value true if the object is empty.
   */
  it('isEmpty', () => {});

  /** pasteItem takes an item and an index and pastes what is on the clipboard into that position.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  it('pasteItem', () => {});

  /** isClipboardEmpty checks if the clipboard is empty
   * @return boolean if the clipboard is empty then it returns true otherwise false.
   */
  it('isClipboardEmpty', () => {});

  /** getDictionary gets the values appropriate for the dictionary from the REST service */
  it('getDictionary', () => {});

  /** filteredDictData - Provides the dictionary with any currently entered values
   * @return array with current entries removed
   */
  it('filteredDictData', () => {});

  /** handleError writes the error to the console, long term we need more defined error management here
   * @param error is the error message
   */
  it('handleError', () => {});

  /** parse dictionary takes the dictionary response and parses it out into a valid dictionary object.
   * @param dictionaryResponse is the dictionary response being parsed
   * @return an array object which represents the array of dictionary entries from the response object
   */
  it('parseDictionary', () => {});

  /** openDictionarySearch opens the dictionary search modal and subscribes to the result of the modal popup.
   * @param index is the index value in the array for the item.
   * @param item is the control object.
   */
  it('openDictionarySearch', () => {});

  /** generateIgnoreList - Loops through existing array to generate list of items to suppress from dictionary lookup.
   * @return array of OIDS to ignore.
   */
  it('generateIgnoreList', () => {});

  /** sets disabled state when using reactive forms */
  it('setDisabledState', () => {});
});
