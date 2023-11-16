import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { AttachfileComponent } from './attachfile.component';
import { FileService } from 'src/cm-services/core/file.service';
import { of } from 'rxjs';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { BrowserDynamicTestingModule } from '@angular/platform-browser-dynamic/testing';
import { ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { NgxSpinnerModule } from 'ngx-spinner';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';

xdescribe('AttachfileComponent', () => {
  let component: AttachfileComponent;
  let fileService: FileService;
  let fixture: ComponentFixture<AttachfileComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [AttachfileComponent, MessageComponent],
      providers: [BsModalService, BsModalRef, HelpService, ApiCoreService, ApiAuthService, ApiHelpService],
      imports: [
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ModalModule.forRoot(),
        ToastrModule.forRoot(),
        BrowserAnimationsModule,
        NgxSpinnerModule,
      ],
    })
      .overrideModule(BrowserDynamicTestingModule, { set: { entryComponents: [MessageComponent] } })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(AttachfileComponent);
    component = fixture.componentInstance;
    fileService = TestBed.get(FileService);
    fixture.detectChanges();
    component.Files = [
      { Name: 'Linked-0', OID: 12345, Linked: true },
      { Name: 'NotLinked-1', OID: 34567, Linked: false },
      { Name: 'Dummy.some.thing.abc', OID: 99999, Linked: false },
    ];
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe(`fileChange`, () => {
    it(`should upload files`, () => {
      // Arrange
      const event = { target: { files: [{ name: 'test', size: 1 }] } };
      const fileChangeSpy = spyOn(fileService, 'fileChange').and.returnValue(of(1));

      // Act
      component.fileChange(event);

      // Assert
      expect(fileChangeSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`CanDeleteFile`, () => {
    it(`should determine whether this user has permission to delete this file`, () => {
      // Arrange
      component.CanDeleteFiles = false;
      component.Files = [
        { Name: 'test.pdf', OID: 1, Linked: false },
        { Name: 'test.jpg', OID: 1, Linked: true },
      ];

      // Act

      // Assert
      expect(component.canDeleteFile(0)).toEqual(true);
      expect(component.canDeleteFile(1)).toEqual(false);
    });
  });

  xdescribe(`SelectRow`, () => {
    it(`should select row for preview`, () => {
      // Arrange
      component.Files = [
        { Name: 'test.png', OID: 1, Linked: false },
        { Name: 'test.jpg', OID: 1, Linked: true },
      ];

      // Act
      component.selectRow(0);

      // Assert
      expect(component.PreviewURL).toBeTruthy();
    });
  });

  xdescribe(`DeleteFile`, () => {
    it(`should delete file`, () => {
      // Act
      component.deleteFile(0);
    });
  });

  xdescribe(`AddFile`, () => {
    it(`should add file`, () => {
      // Arrange
      const clickSpy = spyOn(component.fileSelector.nativeElement, 'click').and.callThrough();

      // Act
      component.addFile();

      // Assert
      expect(clickSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`Cancel`, () => {
    xit(`should cancel`, () => {
      // Act
      component.cancel();
    });

    xit(`should cancel`, () => {
      // Arrange
      component.Files = [];
      // Act
      component.cancel();
    });
  });

  xdescribe(`save`, () => {
    xit(`should save`, () => {
      // Act
      component.save();
    });
  });
});
