import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ModalModule } from 'ngx-bootstrap/modal';
import { GridCommentComponent } from './gridcomment.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { UntypedFormControl } from '@angular/forms';
import { ToastrModule } from 'ngx-toastr';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

xdescribe('GridCommentComponent', () => {
  let component: GridCommentComponent;
  let fixture: ComponentFixture<GridCommentComponent>;
  let modalRef: BsModalRef;
  let modalService: BsModalService;
  let spy: any;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [GridCommentComponent],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [BsModalService, BsModalRef, HelpService, ApiCoreService, ApiAuthService, ApiHelpService],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(GridCommentComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
    component.formControl = new UntypedFormControl();
    component.field = { id: 1 };
    component.fieldData = {};
    component.modalRef = new BsModalRef();
    component.savedComment = new EventEmitter<boolean>();
    fixture.detectChanges();
  });

  afterEach(() => {
    modalRef = null;
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`close`, () => {
    it(`should close the modal`, () => {
      // Arrange
      const savedCommentSpy = spyOn(component.savedComment, 'emit').and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(savedCommentSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`save`, () => {
    it(`should save`, () => {
      // Arrange
      const savedCommentSpy = spyOn(component.savedComment, 'emit').and.callFake(() => null);

      // Act
      component.save();

      // Assert;
      expect(savedCommentSpy).toHaveBeenCalled();
    });
  });
});
