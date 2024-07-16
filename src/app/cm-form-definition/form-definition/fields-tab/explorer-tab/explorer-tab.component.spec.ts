import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExplorerTabComponent } from './explorer-tab.component';
import { FieldTabService } from 'src/app/cm-services/core/field-tab.service';
import { FormDefinitionService } from 'src/app/cm-services/core/form-definition.service';
import { FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/app/cm-core/classes/utilities';
import { ChangeDetectorRef } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/app/cm-core/classes/validators';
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
        FormDefinitionService,
        FieldTabService,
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

  it('should call ngOnInit', () => {
    let PatientExplorerColHeader = {};

    component.ngOnInit();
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
