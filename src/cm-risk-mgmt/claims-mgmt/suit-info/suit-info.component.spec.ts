import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ClaimsSuitInfoComponent } from './suit-info.component';

describe('ClaimsSuitInfoComponent', () => {
  let component: ClaimsSuitInfoComponent;
  let fixture: ComponentFixture<ClaimsSuitInfoComponent>;
  let fb: UntypedFormBuilder;

  const modalServiceMock = jasmine.createSpyObj('BsModalService', ['show']);
  const uiControlComponentServiceMock = jasmine.createSpyObj('UIControlComponentService', [
    'addUIControlNameToList',
    'clearUIControlList',
  ]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ClaimsSuitInfoComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsSuitInfoComponent);
    component = fixture.componentInstance;
    component.theForm = fb.group({
      DateSuitFiled: [''],
      DateSuitServed: [''],
      PlaintiffAttorneys: fb.array([]),
      HospitalAttorneys: fb.array([]),
      Trial: fb.array([]),
      Allegations: fb.array([]),
      Deposition: fb.array([]),
    });
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getArray', () => {
    // used by the template to cast each named grid control (PlaintiffAttorneys, HospitalAttorneys, Trial, Allegations, Deposition) to a FormArray
    it('should return the named form array control', () => {
      expect(component.getArray('Trial')).toBe(component.theForm.get('Trial') as UntypedFormArray);
    });

    it('should return a different form array for a different name', () => {
      expect(component.getArray('Allegations')).toBe(component.theForm.get('Allegations') as UntypedFormArray);
    });
  });

  describe('@Output addRow / removeRow (re-emitted to parent, which owns the row-builder switch)', () => {
    it('should emit the array name via addRow', () => {
      let received: string | null = null;
      component.addRow.subscribe((name: string) => (received = name));
      component.addRow.emit('Trial');
      expect(received).toBe('Trial');
    });

    it('should emit { arrayName, index } via removeRow, including index 0', () => {
      let received: { arrayName: string; index: number } | null = null;
      component.removeRow.subscribe((e) => (received = e));
      component.removeRow.emit({ arrayName: 'Deposition', index: 0 });
      expect(received).toEqual({ arrayName: 'Deposition', index: 0 });
    });
  });
});
