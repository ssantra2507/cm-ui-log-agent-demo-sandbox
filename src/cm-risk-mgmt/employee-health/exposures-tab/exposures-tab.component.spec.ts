import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService as ApiCoreService, HomeService } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService } from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ExposuresTabComponent } from './exposures-tab.component';

describe('ExposuresTabComponent', () => {
  let component: ExposuresTabComponent;
  let fixture: ComponentFixture<ExposuresTabComponent>;
  let fb: FormBuilder;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        ExposuresTabComponent,
        ReactiveFormsModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [FormBuilder, HomeService, CoreService, ApiCoreService, AuthService, AuthenticationService, CMValidators],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(ExposuresTabComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fb = new FormBuilder();
    component.theForm = fb.group({
      CommunicableExposures: fb.array([]),
      EnvironmentalExposures: fb.array([]),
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

  describe('getArray', () => {
    it('should return the FormArray for a given grid name', () => {
      expect(component.getArray('EnvironmentalExposures')).toBe(
        component.theForm.get('EnvironmentalExposures') as any
      );
    });
  });

  describe('addRow', () => {
    // Environmental Exposures is the plain grid rendered last on the tab (independent of the communicable expandable grid)
    it('should append an EnvironmentalExposures row with Exposure/Location/DateFrom/DateTo fields', () => {
      component.addRow('EnvironmentalExposures');

      const row = component.getArray('EnvironmentalExposures').at(0);
      expect(row.get('Exposure')).toBeTruthy();
      expect(row.get('Location')).toBeTruthy();
      expect(row.get('DateFrom')).toBeTruthy();
      expect(row.get('DateTo')).toBeTruthy();
    });

    it('should mark the target array dirty', () => {
      component.addRow('EnvironmentalExposures');

      expect(component.getArray('EnvironmentalExposures').dirty).toBeTrue();
    });
  });

  describe('removeRow', () => {
    it('should remove the row at the given index', () => {
      component.addRow('EnvironmentalExposures');
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 1);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(1);
    });

    it('should remove index 0 correctly (falsy-index guard)', () => {
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').length).toEqual(0);
    });

    it('should mark the target array dirty', () => {
      component.addRow('EnvironmentalExposures');

      component.removeRow('EnvironmentalExposures', 0);

      expect(component.getArray('EnvironmentalExposures').dirty).toBeTrue();
    });
  });

  // verifies communicableExposureRowBuilder (bound row-factory passed into the expandable grid) produces
  // a fresh CommunicableExposures row with the full 8-field detail shape
  describe('communicableExposureRowBuilder', () => {
    it('should build a fresh CommunicableExposures row group with the full detail-field shape', () => {
      const row = component.communicableExposureRowBuilder();

      expect(row.get('Type')).toBeTruthy();
      expect(row.get('Patient')).toBeTruthy();
      expect(row.get('TransmissionMode')).toBeTruthy();
      expect(row.get('Comments')).toBeTruthy();
    });

    it('should build a new, independent group instance on each call', () => {
      const first = component.communicableExposureRowBuilder();
      const second = component.communicableExposureRowBuilder();

      expect(first).not.toBe(second);
    });
  });
});
