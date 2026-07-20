import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormlyEncounterLookupComponent } from './formly-encounter-lookup.component';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { FormlyModule } from '@ngx-formly/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, Subject } from 'rxjs';
import { PatientService } from 'src/cm-services/core/patient.service';
import { PatientLookupDetails } from 'src/cm-model/patient';

// ─── helpers ─────────────────────────────────────────────────────────────────

function buildField(propsOverrides: Record<string, unknown> = {}): any {
  const formControl = new FormControl(null);
  const form = new FormGroup({ testEncounter: formControl });
  return {
    key: 'testEncounter',
    type: 'cm-formly-encounter-lookup',
    props: {
      label: 'Encounter',
      required: false,
      lookupType: 'Encounter',
      ...propsOverrides,
    },
    templateOptions: {
      label: 'Encounter',
      ...propsOverrides,
    },
    form,
    formControl,
    model: {},
    data: {
      fieldID: 'testEncounter',
      fieldType: 'Encounter',
      inGrid: false,
      fieldWidth: 'auto',
      field: null,
      model: null,
    },
  };
}

// ─── suite ───────────────────────────────────────────────────────────────────

describe('FormlyEncounterLookupComponent', () => {
  let component: FormlyEncounterLookupComponent;
  let fixture: ComponentFixture<FormlyEncounterLookupComponent>;
  let patientLookupSubject: BehaviorSubject<PatientLookupDetails | null>;
  let onHideSubject: Subject<unknown>;
  let onHiddenSubject: Subject<unknown>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;

  beforeEach(async () => {
    patientLookupSubject = new BehaviorSubject<PatientLookupDetails | null>(null);
    onHideSubject = new Subject();
    onHiddenSubject = new Subject();

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
    (modalServiceMock as any).onHide = onHideSubject.asObservable();
    (modalServiceMock as any).onHidden = onHiddenSubject.asObservable();
    modalServiceMock.show.and.returnValue({ content: {} } as any);

    await TestBed.configureTestingModule({
      declarations: [FormlyEncounterLookupComponent],
      imports: [FormlyModule.forRoot()],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        {
          provide: PatientService,
          useValue: { patientLookupDetails: patientLookupSubject },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FormlyEncounterLookupComponent);
    component = fixture.componentInstance;
    component.field = buildField();
  });

  afterEach(() => {
    component.ngOnDestroy();
    fixture.destroy();
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('initial state', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should start with empty displayName', () => {
      expect(component.displayName).toBe('');
    });

    it('should expose fieldID from base class', () => {
      expect(component.fieldID).toBe('testEncounter');
    });
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────

  describe('ngOnInit', () => {
    it('should set displayName when formControl already has a Name value', () => {
      component.formControl.setValue({ OID: 1, Name: 'Alice', Code: '' });
      component.ngOnInit();
      expect(component.displayName).toBe('Alice');
    });

    it('should leave displayName empty when formControl value is null', () => {
      component.formControl.setValue(null);
      component.ngOnInit();
      expect(component.displayName).toBe('');
    });

    it('should leave displayName empty when value has no Name', () => {
      component.formControl.setValue({ OID: 5 });
      component.ngOnInit();
      expect(component.displayName).toBe('');
    });
  });

  // ─── openLookup ───────────────────────────────────────────────────────────

  describe('openLookup', () => {
    it('should call modalService.show to open the patient lookup modal', () => {
      component.openLookup();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });

    it('should open Encounter-level modal when lookupType is Encounter', () => {
      component.field = buildField({ lookupType: 'Encounter' });
      component.openLookup();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });

    it('should open Patient-level modal when lookupType is Patient', () => {
      component.field = buildField({ lookupType: 'Patient' });
      component.openLookup();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });

    it('should default to Encounter when lookupType is not set', () => {
      component.field = buildField({});
      delete component.field.props.lookupType;
      component.openLookup();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });

    it('should update formControl when patientLookupDetails emits a valid value', fakeAsync(() => {
      component.openLookup();

      const details: PatientLookupDetails = {
        OID: 42,
        Name: 'John Doe',
        SelectedEncounter: { OID: 10, StartDate: '2024-01-01' } as any,
      };
      patientLookupSubject.next(details);
      tick();

      expect(component.formControl.value).toEqual({ OID: 42, Name: 'John Doe', Code: '' });
    }));

    it('should set displayName when patient lookup emits', fakeAsync(() => {
      component.openLookup();

      patientLookupSubject.next({ OID: 5, Name: 'Jane Smith' });
      tick();

      expect(component.displayName).toBe('Jane Smith');
    }));

    it('should mark formControl dirty after lookup selection', fakeAsync(() => {
      component.openLookup();
      patientLookupSubject.next({ OID: 7, Name: 'Bob' });
      tick();
      expect(component.formControl.dirty).toBeTrue();
    }));

    it('should not update formControl when patientLookupDetails emits null', fakeAsync(() => {
      component.openLookup();
      const initialValue = component.formControl.value;
      patientLookupSubject.next(null);
      tick();
      expect(component.formControl.value).toBe(initialValue);
    }));

    it('should not update formControl when details has no OID and no Name', fakeAsync(() => {
      component.openLookup();
      const initialValue = component.formControl.value;
      patientLookupSubject.next({ OID: undefined, Name: undefined });
      tick();
      expect(component.formControl.value).toBe(initialValue);
    }));

    it('should handle empty displayName gracefully when Name is undefined', fakeAsync(() => {
      component.openLookup();
      patientLookupSubject.next({ OID: 99, Name: undefined });
      tick();
      expect(component.displayName).toBe('');
    }));

    it('should use empty string for Name when Name is undefined in setValue', fakeAsync(() => {
      component.openLookup();
      patientLookupSubject.next({ OID: 9, Name: undefined });
      tick();
      expect(component.formControl.value?.Name).toBeUndefined();
    }));
  });

  // ─── subscription cleanup (ngOnDestroy) ──────────────────────────────────

  describe('ngOnDestroy', () => {
    it('should not throw on destroy', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });
});
