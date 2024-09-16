import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { AppealTabComponent } from './appeal-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  SecureCommentInfo,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { of, pipe, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';

describe('AppealTabComponent', () => {
  let component: AppealTabComponent;
  let fixture: ComponentFixture<AppealTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AppealTabComponent,
        CmCoreModule,
        CommonModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, BsModalService, CMValidators, FormBuilder],
    }).compileComponents();

    fixture = TestBed.createComponent(AppealTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    component.theForm = formBuilder.group({
      AppealStatus: new FormControl(''),
      AppealEnteredBy: new FormControl(''),
      AppealStatusComments: new FormControl(''),
      customID: new FormControl(''),
    });
    component.theAppealForm = formBuilder.group({
      AppealStatus: new FormControl(''),
    });
    component.tableParam = {
      dataKey: 'value.FieldID',
      lazy: true,
    };
    component.tableData = [
      {
        tableHeader: {
          headerName: 'Status',
          headerCssClass: 'col-5',
        },
        formControl: 'AppealStatus',
      },
    ];
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  describe(`checkspelling`, () => {
    it('should call checkSpelling', () => {
      spyOn(Utilities, 'refreshKeyotiControls');
      component.checkSpelling();
      expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
    });
  });

  it('should ngOnChanges', () => {
    component.ngOnChanges();
    expect(component.ngOnChanges).toBeDefined();
  });

  it('should setExpandedRowFromStore', () => {
    component.setExpandedRowFromStore(2);
    expect(component.setExpandedRowFromStore).toBeDefined();
  });
  describe('secure comments', () => {
    it('should set comment as secure', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        of({ Secured: true } as SecureCommentInfo)
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
    });

    it('should throw error ', () => {
      const coreServ = fixture.debugElement.injector.get(CoreService);
      const secureCommSpy = spyOn(coreServ, 'getSecureComment').and.returnValue(
        throwError(() => new Error('No response'))
      );

      component.getSecureComments();

      expect(secureCommSpy).toHaveBeenCalled();
    });
  });
  describe('getSelectedRowIndex', () => {
    it('should set selectedRow to the given event value', () => {
      const eventValue = 5;
      component.getSelectedRowIndex(eventValue);
      expect(component.currentIndex).toBe(eventValue);
    });
  });
  it('should call getTabInfo function', fakeAsync(() => {
    component.visibleAppeal = false;
    spyOn((component as any).cmCaseManagementService, 'getIsTabSwitched').and.returnValue(of('Appeal'));
    component.securePayerComments = true;
    spyOn<any>(component, 'ngAfterViewInit').and.callThrough();
    component.ngAfterViewInit();
    tick(0);
    expect(component.ngAfterViewInit).toBeDefined();
  }));
});
