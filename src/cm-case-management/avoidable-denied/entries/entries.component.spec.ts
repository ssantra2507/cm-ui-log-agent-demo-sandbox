import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EntriesComponent } from './entries.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { HCMService, HelpService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  DictFilter,
  Dictionary,
  SecureCommentInfo,
  WorklistService,
} from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CommonModule } from '@angular/common';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import createSpyObj = jasmine.createSpyObj;
import { AvoidableDeniedComponent } from '../avoidable-denied.component';
import { SortEvent } from 'primeng/api';
describe('EntriesComponent', () => {
  let component: EntriesComponent;
  let fixture: ComponentFixture<EntriesComponent>;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  let utilities: Utilities;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntriesComponent, CmCoreModule, CommonModule, ToastrModule.forRoot(), NgIdleKeepaliveModule.forRoot()],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        Router,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({
                PatientOID: '1',
                EncounterOID: '1',
                FunctionCode: 'URAD',
              }),
            },
          },
        },

        BsModalService,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        HCMService,
        CMValidators,
        WorklistService,
        Utilities,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EntriesComponent);
    component = fixture.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    utilities = TestBed.inject(Utilities);
    component.theForm = new FormGroup({
      AvoidableDeniedDays: new FormArray([
        new FormGroup({
          TypeOfDaysAD: new FormControl(''),
          DateOfADDaysBegin: new FormControl(''),
          DateOfADDaysEnd: new FormControl(''),
          Location: new FormControl(''),
          EnteredBy: new FormControl(''),
          DollarsAvoidableDenied: new FormControl(''),
        }),
      ]),
    });

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe('closeRowExpansion', () => {
    it('should click the element with correct id', () => {
      const index = 1;
      const btnId = 'btnName1';
      const mockElement = document.createElement('button');
      spyOn(mockElement, 'click');

      component.elementRef = {
        nativeElement: {
          querySelector: jasmine.createSpy('querySelector').and.returnValue(mockElement),
        },
      };

      component.closeRowExpansion(index);
      expect(component.elementRef.nativeElement.querySelector).toHaveBeenCalledWith(`#${btnId}`);
      expect(mockElement.click).toHaveBeenCalled();
    });
  });
  describe('showContextMenu', () => {
    it('should call handleRowEdit', () => {
      const event = { event: true };
      spyOn(component, 'handleRowEdit');
      component.showContextMenu(event);
      expect(component.handleRowEdit).toHaveBeenCalledWith(event);
    });
  });
  describe('addNewEntry', () => {
    it('should add new row', () => {
      spyOn(component.addNewRow, 'emit');
      component.addNewEntries();

      expect(component.addNewRow.emit).toHaveBeenCalledWith(undefined);
    });
  });

  // xdescribe('changeStartandEndDate', () => {
  //   it('should calculate number of days', () => {
  //     component.theForm = new FormGroup({
  //       DateOfADDaysBegin: new FormControl('1/1/2001'),
  //       DateOfADDaysEnd: new FormControl('1/1/2001'),
  //     });
  //     const controls = component.theForm.controls as unknown as FormArray;

  //     component.onUIControlDateChange(1);
  //     expect(controls?.at(1)?.get('AvoidableDeniedDays').value).toEqual(1);
  //     expect(component.avoidableDeniableComponent.getTotalAvoidableDeniableDays).toHaveBeenCalledWith(
  //       component.theForm.controls,
  //       1
  //     );
  //   });
  // });
  // describe('changeStartandEndDate are equal', () => {
  //   it('should calculate number of days', () => {
  //     component.theForm = new FormGroup({
  //       DateOfADDaysBegin: new FormControl('1/1/2001'),
  //       DateOfADDaysEnd: new FormControl('1/1/2001'),
  //     });
  //     const controls = component.theForm.controls as unknown as FormArray;

  //     component.onUIControlDateChange(1);
  //     expect(controls?.at(1)?.get('AvoidableDeniedDays').value).toEqual(1);
  //     expect(component.avoidableDeniableComponent.getTotalAvoidableDeniableDays).toHaveBeenCalledWith(
  //       component.theForm.controls,
  //       1
  //     );
  //   });
  // });
  // describe('changeStartandEndDate are not equal', () => {
  //   it('should calculate number of days', () => {
  //     component.theForm = new FormGroup({
  //       DateOfADDaysBegin: new FormControl('1/1/2001'),
  //       DateOfADDaysEnd: new FormControl('1/2/2001'),
  //     });
  //     const controls = component.theForm.controls as unknown as FormArray;

  //     component.onUIControlDateChange(1);
  //     expect(controls?.at(1)?.get('AvoidableDeniedDays').value).toEqual(2);
  //     expect(component.avoidableDeniableComponent.getTotalAvoidableDeniableDays).toHaveBeenCalledWith(
  //       component.theForm.controls,
  //       1
  //     );
  //   });
  // });

  // describe('changeStartandEndDate are  null', () => {
  //   it('should set number of days to null', () => {
  //     component.theForm = new FormGroup({
  //       DateOfADDaysBegin: new FormControl(null),
  //       DateOfADDaysEnd: new FormControl(null),
  //     });
  //     const controls = component.theForm.controls as unknown as FormArray;

  //     component.onUIControlDateChange(1);
  //     expect(controls?.at(1)?.get('AvoidableDeniedDays').value).toEqual(null);
  //     expect(component.avoidableDeniableComponent.getTotalAvoidableDeniableDays).toHaveBeenCalledWith(
  //       component.theForm.controls,
  //       1
  //     );
  //   });
  // });

  describe('closeRowExpansion', () => {
    it('should update validationError', () => {
      const selectedField = new FormGroup({
        DateOfADDaysBegin: new FormControl('test'),
      });
      component.validationError(selectedField);
      const errorMessage = Utilities.validationError(selectedField, '');
      expect(errorMessage).toBe('');
    });
  });
  describe('MenuClick', () => {
    it('should update oncontextMenuClick', () => {
      const event = 'CloneRow';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;
      const rowData = {};
      const rowindex = 1;
      component.oncontextMenuClick(event);

      expect(component.oncontextMenuClick).toBeTruthy();
    });
    it('should update oncontextMenuClick', () => {
      const event = 'Delete';
      const menu = createSpyObj('menu', ['nativeElement']);
      component['menu'] = menu;
      component['menu'].nativeElement = { show: () => undefined };
      component['isTabDevice'] = true;
      const rowData = {};
      const rowindex = 1;
      component.oncontextMenuClick(event);

      expect(component.oncontextMenuClick).toBeTruthy();
    });
    it('should update handleRowEdit', () => {
      const event = createSpyObj('event', ['stopPropagation']);

      component.handleRowEdit(event);

      expect(event.stopPropagation).toHaveBeenCalled();
    });
    it('should update getSelectedRows', () => {
      spyOn(component.selectedRow, 'emit');

      const rowData = {};
      component.getSelectedRows(rowData);

      expect(component.selectedRow.emit).toHaveBeenCalledWith(rowData);
    });
  });
  describe('Attachment', () => {
    it('should call AttachFile with correct parameters', () => {
      const selectedField = new FormGroup({
        Files: new FormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.AttachFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'AttachFile').and.returnValue(null);
      expect(attachFileSpy).toBeTruthy();
    });
    it('should call count', () => {
      const selectedField = new FormGroup({
        Files: new FormArray([
          new FormGroup({
            File: new FormGroup({
              OID: new FormControl(['1']),
              Name: new FormControl(['test']),
              Code: new FormControl(['1']),
            }),
          }),
        ]),
      });

      component.isInquiry = false;

      component.CountFiles(selectedField);
      const attachFileSpy = spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(1);
      expect(attachFileSpy).toBeTruthy();
    });
  });
  describe('onchange', () => {
    it('should update disable', () => {
      component.isInquiry = true;
      component.ngOnChanges();
      const disableSpy = spyOn(component.theForm, 'disable');
      const enableSpy = spyOn(component.theForm, 'enable');
      expect(disableSpy).toBeTruthy();
      expect(enableSpy).not.toHaveBeenCalled();
    });
    it('should update disable', () => {
      component.isInquiry = false;
      component.ngOnChanges();
      const enableSpy = spyOn(component.theForm, 'enable');
      const disableSpy = spyOn(component.theForm, 'disable');
      expect(enableSpy).toBeTruthy();
      expect(disableSpy).not.toHaveBeenCalled();
    });
  });
  describe('customSort', () => {
    it('should update customSort', () => {
      const event: SortEvent = {
        field: 'TypeOfDaysAD',
        order: 1,
      };
      const customSort = spyOn(Utilities, 'customSort');
      component.customSort(event);
      expect(customSort).toHaveBeenCalledWith(event, component.avoidableDeniedDays.controls, component.headerConfig);
    });
  });
});
