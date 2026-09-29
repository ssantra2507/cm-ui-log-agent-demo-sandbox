import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';

import { GeneralComponent } from './general.component';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('GeneralComponent (Obstetrics)', () => {
  let component: GeneralComponent;
  let fixture: ComponentFixture<GeneralComponent>;
  let fb: UntypedFormBuilder;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockUIControlComponentService: any;

  function buildTheForm(): UntypedFormGroup {
    return fb.group({
      DateOfDelivery: [''],
      DeliveryType: [{ OID: 0, Code: '', Name: '' }],
      PregWeeks: [''],
      LaborLength: [''],
      Gravida: [''],
      Para: [''],
      BloodType: [{ OID: 0, Code: '', Name: '' }],
      Physician: [{ OID: 0, Code: '', Name: '' }],
      Anesthesiologist: [{ OID: 0, Code: '', Name: '' }],
      MaternalRiskFactors: fb.array([]),
      LaborRiskFactors: fb.array([]),
      AnesthesiaTypes: fb.array([]),
      DeliveryParameters: fb.array([]),
      Children: fb.array([]),
    });
  }

  beforeEach(async () => {
    fb = new UntypedFormBuilder();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show'], {
      onHidden: new Subject<void>(),
      onHide: new Subject<void>(),
    });

    mockUIControlComponentService = {
      onUIControlValueChange: jasmine.createSpy('onUIControlValueChange'),
      // MidasTabComponent.ngAfterViewInit / ngOnDestroy call these on the service;
      // without them the component throws during fixture cleanup.
      addUIControlNameToList: jasmine.createSpy('addUIControlNameToList'),
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
    };

    await TestBed.configureTestingModule({
      declarations: [GeneralComponent],
      imports: [FormsModule, ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideTemplate(GeneralComponent, '<div></div>')
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(GeneralComponent);
    component = fixture.componentInstance;
    component.theForm = buildTheForm();
    component.theModel = {} as any;
    component.isInquiry = false;
    component.submittedInvalid = false;
  });

  // ======== Creation ========
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== Default / static bindings ========
  describe('dictionary + template bindings', () => {
    it('should expose the correct dictionary enum key names', () => {
      expect(component.deliveryTypeDictionary).toBe('OBDeliveryTypes');
      expect(component.bloodTypeDictionary).toBe('OBBloodTypes');
      expect(component.providersDictionary).toBe('Providers');
      expect(component.maternalRiskDictionary).toBe('OBMaternalRiskFactors');
      expect(component.laborRiskDictionary).toBe('OBLaborRiskFactors');
      expect(component.anesthesiaTypeDictionary).toBe('AnesthesiaTypes');
      expect(component.deliveryParameterDictionary).toBe('OBDeliveryParameters');
    });

    it('should expose templateItem objects whose first key is the child member name', () => {
      expect(Object.keys(component.maternalRiskTemplate)[0]).toBe('MaternalRiskFactor');
      expect(Object.keys(component.laborRiskTemplate)[0]).toBe('LaborRiskFactor');
      expect(Object.keys(component.anesthesiaTypeTemplate)[0]).toBe('Type');
      expect(Object.keys(component.deliveryParameterTemplate)[0]).toBe('Parameter');
    });

    it('should have an asterisks message', () => {
      expect(component.asterisksMessage).toBeDefined();
    });
  });

  // ======== Outputs ========
  describe('onAddNewborn', () => {
    it('should emit addNewborn', () => {
      const spy = spyOn(component.addNewborn, 'emit');
      component.onAddNewborn();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('onBabySelected', () => {
    it('should emit babySelected with the child payload', () => {
      const spy = spyOn(component.babySelected, 'emit');
      const child = { OID: 5, Name: 'Baby A' } as any;
      component.onBabySelected(child);
      expect(spy).toHaveBeenCalledWith(child);
    });
  });

  // ======== Inherited base class ========
  describe('inherited MidasTabComponent properties', () => {
    it('should have customValidators of type CMValidators', () => {
      expect(component.customValidators instanceof CMValidators).toBe(true);
    });
  });
});
