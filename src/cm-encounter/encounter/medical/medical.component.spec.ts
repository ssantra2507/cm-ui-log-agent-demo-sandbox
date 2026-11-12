import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MedicalComponent } from './medical.component';
import { Component, forwardRef } from '@angular/core';
import { ControlValueAccessor } from '@angular/forms';

// Stub for cm-dictionary to satisfy formControlName value accessor
@Component({
  standalone: false,
  selector: 'cm-dictionary',
  template: '',
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DictionaryStubComponent),
      multi: true,
    },
  ],
})
class DictionaryStubComponent implements ControlValueAccessor {
  writeValue() {}
  registerOnChange() {}
  registerOnTouched() {}
}

describe('MedicalComponent', () => {
  let component: MedicalComponent;
  let fixture: ComponentFixture<MedicalComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();

  const emptyDictEntry = { OID: 0, Code: '', Name: '' };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MedicalComponent, DictionaryStubComponent],
      imports: [ReactiveFormsModule, FormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MedicalComponent);
    component = fixture.componentInstance;

    component.theForm = formBuilder.group({
      AdmittingSource: emptyDictEntry,
      ReferralSource: emptyDictEntry,
      MedicalGroup: emptyDictEntry,
      AdmittingSpecialty: emptyDictEntry,
    });

    fixture.detectChanges();
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should implement OnInit', () => {
      expect(component.ngOnInit).toBeDefined();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    it('should accept theForm as an Input', () => {
      expect(component.theForm).toBeDefined();
      expect(component.theForm instanceof UntypedFormGroup).toBeTrue();
    });

    it('should have AdmittingSource form control', () => {
      expect(component.theForm.get('AdmittingSource')).toBeTruthy();
    });

    it('should have ReferralSource form control', () => {
      expect(component.theForm.get('ReferralSource')).toBeTruthy();
    });

    it('should have MedicalGroup form control', () => {
      expect(component.theForm.get('MedicalGroup')).toBeTruthy();
    });

    it('should have AdmittingSpecialty form control', () => {
      expect(component.theForm.get('AdmittingSpecialty')).toBeTruthy();
    });
  });

  describe('LIFECYCLE HOOKS', () => {
    it('ngOnInit should execute without errors', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    it('should render the form element', () => {
      const formEl = fixture.nativeElement.querySelector('form');
      expect(formEl).toBeTruthy();
    });

    it('should have autocomplete turned off on the form', () => {
      const formEl = fixture.nativeElement.querySelector('form');
      expect(formEl.getAttribute('autocomplete')).toBe('off');
    });

    it('should render Specialty label', () => {
      const labels = fixture.nativeElement.querySelectorAll('label');
      const specialtyLabel = Array.from(labels).find((l: any) => l.textContent.includes('Specialty'));
      expect(specialtyLabel).toBeTruthy();
    });

    it('should render Admit Source label', () => {
      const labels = fixture.nativeElement.querySelectorAll('label');
      const label = Array.from(labels).find((l: any) => l.textContent.includes('Admit Source'));
      expect(label).toBeTruthy();
    });

    it('should render Medical Group label', () => {
      const labels = fixture.nativeElement.querySelectorAll('label');
      const label = Array.from(labels).find((l: any) => l.textContent.includes('Medical Group'));
      expect(label).toBeTruthy();
    });

    it('should render Referral Source label', () => {
      const labels = fixture.nativeElement.querySelectorAll('label');
      const label = Array.from(labels).find((l: any) => l.textContent.includes('Referral Source'));
      expect(label).toBeTruthy();
    });

    it('should render four cm-dictionary elements', () => {
      const dictionaries = fixture.nativeElement.querySelectorAll('cm-dictionary');
      expect(dictionaries.length).toBe(4);
    });
  });
});
