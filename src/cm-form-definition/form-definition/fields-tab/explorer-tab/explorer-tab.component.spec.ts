import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExplorerTabComponent } from './explorer-tab.component';
import { FieldTabService } from 'src/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/cm-services/core/form-definition.service';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { ChangeDetectorRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthService, CoreService, FocusService, RDEService } from 'projects/cm-midas-api';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';

class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== null) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}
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
      imports: [HttpClientTestingModule, NgIdleKeepaliveModule.forRoot(), ToastrModule.forRoot()],
      providers: [
        BsModalService,
        ChangeDetectorRef,
        CMValidators,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        { provide: FormDefinitionService, useValue: {} },
        { provide: FieldTabService, useValue: jasmine.createSpyObj('FieldTabService', ['validateTabOnChange']) },
        RDEService,

        CoreService,
        FocusService,
        AuthService,
      ],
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

  it('should build columnHeader from the grid Criteria on ngOnInit', () => {
    component.definitionGridData = new FormGroup({ Criteria: new FormControl('Age') });
    component.ngOnInit();
    expect(component['columnHeader']).toBe('Subcriteria - Age');
  });

  it('should fall back to undefined Criteria when definitionGridData is not set', () => {
    component.definitionGridData = undefined;
    component.ngOnInit();
    expect(component['columnHeader']).toBe('Subcriteria - undefined');
  });

  it('should update validationError', () => {
    const selectedField = new FormGroup({
      PatientExplorerColHeader: new FormControl('test'),
    });
    component.validationError(selectedField);
    const errorMessage = Utilities.validationError(selectedField, '');
    expect(errorMessage).toBe('');
  });
});
