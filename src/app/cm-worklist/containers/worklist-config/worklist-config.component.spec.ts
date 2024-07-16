import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { WorklistConfigComponent } from './worklist-config.component';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/app/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TableModule } from 'primeng/table';
import { getSampleColumnSettings, TestHarness } from 'src/app/cm-core/classes/testharness';
import { HelpService } from 'src/app/cm-help/service/help.service';
import { ToastrModule } from 'ngx-toastr';
import { SmarTrackWorklistColumnType } from 'projects/cm-midas-api';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
} from 'projects/cm-midas-api';

describe('WorklistConfigComponent', () => {
  let component: WorklistConfigComponent;
  let fixture: ComponentFixture<WorklistConfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [WorklistConfigComponent],
      imports: [
        HttpClientTestingModule,
        CmCoreModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TableModule,
        CommonModule,
        FormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    const th = new TestHarness();
    fixture = TestBed.createComponent(WorklistConfigComponent);
    component = fixture.componentInstance;
    component.updateColumnSettings(getSampleColumnSettings());
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xit('trackRowReorder', () => {
    const tCol = component.selectedColumns.splice(2, 1);
    component.selectedColumns = tCol.concat(component.selectedColumns);
    component.trackRowReOrder();
    expect(component.selectedColumns[0].ColumnType).toEqual(SmarTrackWorklistColumnType.AdmitDate);
  });

  xit('trackColReorder', () => {
    const tCol = component.selectedColumns.splice(2, 1);
    component.selectedColumns = tCol.concat(component.selectedColumns);
    component.trackColReOrder();
    expect(component.selectedColumns[0].ColumnType).toEqual(SmarTrackWorklistColumnType.AdmitDate);
  });

  xit('trackColResize', () => {
    component.trackColResize();
    expect(component.touched).toBeTruthy();
  });

  xit('close', () => {
    component.close();
    expect(component).toBeTruthy();
  });

  xit('save', () => {
    component.save();
    expect(component).toBeTruthy();
  });

  xit('validateSorts', () => {
    component.validateSorts();
    expect(component.touched).toBeTruthy();
  });

  xit('restoreDefaults', () => {
    component.restoreDefaults();
    expect(component).toBeTruthy();
  });

  it('addColumn', () => {
    component.updateColumnSettings(getSampleColumnSettings());
    const colToAdd = getSampleColumnSettings().Columns.find((obj) => obj.ColumnType === 'AdmitDate');
    const colType = colToAdd.ColumnType;
    const colcount = component.selectedColumns.length;
    component.columnToAdd = { OID: colToAdd.Position, Code: colToAdd.ColumnType, Name: colToAdd.Title };
    component.addColumn();
    expect(component.selectedColumns.length).toBeGreaterThan(0);
  });
  // ... (existing test cases)

  it('.worklist-col-header should have specified styles', () => {
    const nativeElement = document.createElement('div');
    nativeElement.innerHTML = `
    <span class="worklist-col-header">{{
      rowData.Title
    }}</span>
    `;
    const worklistColHeaderStyles = getComputedStyle(
      fixture?.debugElement?.nativeElement?.querySelector('.worklist-col-header')
    );

    expect(worklistColHeaderStyles.color).toBe('rgb(45, 68, 96)');
  });
});
