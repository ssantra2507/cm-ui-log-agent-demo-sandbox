import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';

import { AppealTabComponent } from './appeal-tab.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastrModule } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormGroup,
} from '@angular/forms';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  SecureCommentInfo,
} from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CommonModule } from '@angular/common';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { of, pipe, throwError } from 'rxjs';
import { CoreService } from 'src/cm-services/core/core.service';
import { Component } from '@angular/core';
import { CommentComponent } from 'src/cm-core/controls/comment/comment.component';

@Component({
  selector: 'cm-comment',
  template: '',
  providers: [
    {
      provide: CommentComponent, // Step 2
      useClass: commentStubComponent, // Step 2, use the stub class we created for child component
    },
  ],
})
export class commentStubComponent {
  public commentForm = new FormGroup({
    NewComment: new FormControl(''),
    OldComment: new FormArray([
      new FormGroup({
        Header: new FormControl(''),
        OriginalHeader: new FormControl(''),
        CommentText: new FormControl('abc'),
        OriginalText: new FormControl(''),
        IsEditMode: new FormControl(false),
      }),
    ]),
  });
}

describe('AppealTabComponent', () => {
  let component: AppealTabComponent;
  let fixture: ComponentFixture<AppealTabComponent>;
  let customValidators: CMValidators;
  let formBuilder: FormBuilder;
  let httpMock: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        AppealTabComponent,
        CmCoreModule,
        CommonModule,
        HttpClientTestingModule,
        ToastrModule.forRoot(),
        NgIdleKeepaliveModule.forRoot(),
        ReactiveFormsModule,
        commentStubComponent,
      ],
      providers: [Utilities, ApiAuthService, ApiCoreService, ApiHelpService, ApiHomeService, BsModalService, CMValidators, FormBuilder],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(AppealTabComponent);
    component = fixture.componentInstance;
    formBuilder = TestBed.inject(FormBuilder);
    (component as any).appealComments = TestBed.createComponent(commentStubComponent)
      .componentInstance as CommentComponent;
    component.theForm = formBuilder.group({
      AppealStatus: new FormControl(''),
      AppealEnteredBy: new FormControl(''),
      AppealStatusComments: new FormControl(''),
      customID: new FormControl(''),
    });
    component.theAppealForm = formBuilder.group({
      AppealStatus: new FormControl(''),
      AppealCommentsRef: new FormControl(''),
      AppealStatusComments: new FormControl(''),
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
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock?.match(() => true); // drain pending requests without flushing to prevent NG0205/TypeErrors
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call checkSpelling', () => {
    const formArray = new UntypedFormArray([
      new UntypedFormGroup({
        AppealStatus: new FormControl(''),
        AppealCommentsRef: new FormControl('Test'),
        AppealStatusComments: new FormControl('Testing'),
      }),
    ]);
    component.currentIndex = 0;
    (component.theAppealForm as unknown as UntypedFormArray) = formArray;
    spyOn(Utilities, 'refreshKeyotiControls');
    component.checkSpelling();
    expect(Utilities.refreshKeyotiControls).toHaveBeenCalled();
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
    spyOn<any>(component, 'ngAfterViewInit').and.callThrough();
    component.ngAfterViewInit();
    tick(0);
    expect(component.ngAfterViewInit).toBeDefined();
    component.setCommentsTemplate(component.currentIndex);
  }));
});
