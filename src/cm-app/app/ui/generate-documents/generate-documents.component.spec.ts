import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GenerateDocumentsComponent } from './generate-documents.component';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { AuthService, CoreService, DocumentViewerService, HomeService } from 'projects/cm-midas-api';
import { HttpClient, HttpHandler } from '@angular/common/http';
import { Idle, IdleExpiry } from '@ng-idle/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { Keepalive, NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

describe('GenerateDocumentsComponent', () => {
  let component: GenerateDocumentsComponent;
  let fixture: ComponentFixture<GenerateDocumentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        GenerateDocumentsComponent,
        CmCoreModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        NgIdleKeepaliveModule.forRoot(),
      ],
      providers: [
        BsModalService,
        BsModalRef,
        DocumentViewerService,
        HttpClient,
        HttpHandler,
        CoreService,
        Keepalive,
        AuthService,
        HomeService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocumentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('toolsMenuSelected', () => {
    let mockPanel: any;

    beforeEach(() => {
      mockPanel = {
        visible: false,
        show: jasmine.createSpy('show'),
        hide: jasmine.createSpy('hide'),
      };
      component.Overlay = { nativeElement: mockPanel } as any;
    });

    it('should call hide() when panel is visible', () => {
      mockPanel.visible = true;

      component.toolsMenuSelected();

      expect(mockPanel.hide).toHaveBeenCalled();
      expect(mockPanel.show).not.toHaveBeenCalled();
    });

    it('should call show() when panel is not visible', () => {
      mockPanel.visible = false;

      component.toolsMenuSelected();

      expect(mockPanel.show).toHaveBeenCalled();
      expect(mockPanel.hide).not.toHaveBeenCalled();
    });
  });
});
