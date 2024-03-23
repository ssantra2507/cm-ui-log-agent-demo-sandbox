import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExplorerTabComponent } from './explorer-tab.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ChangeDetectorRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('ExplorerTabComponent', () => {
  let component: ExplorerTabComponent;
  let fixture: ComponentFixture<ExplorerTabComponent>;
  let modalService: BsModalService;
  let formDefinitionService: FormDefinitionService;
  let fieldTabService: FieldTabService;
  let customValidators: CMValidators;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ExplorerTabComponent],
      providers: [BsModalService, ChangeDetectorRef, FormDefinitionService, FieldTabService, CMValidators],
    }).compileComponents();

    //  fixture.detectChanges();
  });
  beforeEach(() => {
    fixture = TestBed.createComponent(ExplorerTabComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    formDefinitionService = TestBed.inject(FormDefinitionService);
    fieldTabService = TestBed.inject(FieldTabService);
    customValidators = TestBed.inject(CMValidators);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call ngOnInit', () => {
    let PatientExplorerColHeader = {};

    component.ngOnInit();
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PatientExplorerDisplayField: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });

  it('should update checkFieldsToShow', () => {
    (component.definitionGridData = new FormGroup({
      PatientExplorerColHeader: new FormGroup({}),
    })),
      component.checkFieldsToShow();

    expect(component.checkFieldsToShow).toBeTruthy();
  });
});
