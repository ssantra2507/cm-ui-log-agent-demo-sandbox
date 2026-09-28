import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MedicalTabComponent } from './medical-tab.component';

describe('MedicalTabComponent', () => {
  let component: MedicalTabComponent;
  let fixture: ComponentFixture<MedicalTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        MedicalTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      Medications: fb.array([]),
      Allergies: fb.array([]),
      Immunizations: fb.array([]),
    });
    component.isInquiry = false;
  });

  afterEach(() => {
    httpMock?.match(() => true);
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // verifies getArray resolves the named FormArray off the parent-owned theForm
  describe('getArray', () => {
    it('should return the FormArray for a given grid name', () => {
      expect(component.getArray('Medications')).toBe(component.theForm.get('Medications') as any);
    });
  });

  // verifies addRow appends a new row of the correct shape and marks the array dirty
  describe('addRow', () => {
    it('should append a Medication row to the Medications array', () => {
      component.addRow('Medications');

      expect(component.getArray('Medications').length).toEqual(1);
      expect(component.getArray('Medications').at(0).get('Medication')).toBeTruthy();
    });

    it('should append an Immunizations row with the full detail-field shape', () => {
      component.addRow('Immunizations');

      const row = component.getArray('Immunizations').at(0);
      expect(row.get('AdministeredBy')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('Allergies');

      expect(component.getArray('Allergies').dirty).toBeTrue();
    });
  });

  // verifies removeRow removes the row at the given index (including index 0) and marks the array dirty
  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('Medications');
      component.addRow('Medications');

      component.removeRow('Medications', 0);

      expect(component.getArray('Medications').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('Allergies');

      component.removeRow('Allergies', 0);

      expect(component.getArray('Allergies').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('Medications');

      component.removeRow('Medications', 0);

      expect(component.getArray('Medications').dirty).toBeTrue();
    });
  });

  // verifies immunizationRowBuilder (bound row-factory passed into the expandable grid) produces a fresh
  // Immunizations row using the shared buildEmployeeHealthRow factory
  describe('immunizationRowBuilder', () => {
    it('should build a fresh Immunizations row group', () => {
      const row = component.immunizationRowBuilder();

      expect(row.get('Immunization')).toBeTruthy();
      expect(row.get('Site')).toBeTruthy();
      expect(row.get('Files')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.immunizationRowBuilder();
      const second = component.immunizationRowBuilder();

      expect(first).not.toBe(second);
    });
  });
});
