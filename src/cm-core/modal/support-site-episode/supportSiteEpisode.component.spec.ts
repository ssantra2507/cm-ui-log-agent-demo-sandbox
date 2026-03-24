import { HttpClient, HttpHandler } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { TableModule } from 'primeng/table';
import { SupportSiteEpisodeselectComponent } from './supportSiteEpisode.component';

describe('EpisodeselectComponent', () => {
  let component: SupportSiteEpisodeselectComponent;
  let modalRef: BsModalRef;
  let fixture: ComponentFixture<SupportSiteEpisodeselectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [SupportSiteEpisodeselectComponent],
      imports: [
        NgIdleKeepaliveModule.forRoot(),
        HttpClientTestingModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        ReactiveFormsModule,
        TableModule,
      ],
      providers: [
        HelpService,
        AuthenticationService,
        AuthService,
        OpenitemsService,
        LockingService,
        CoreService,
        BsModalService,
        RDEService,
        FocusService,
        CMValidators,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SupportSiteEpisodeselectComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.inject(BsModalRef);
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe(`close`, () => {
    it(`should close the form without saving`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`openEpisode`, () => {
    it(`should close the form after saving`, () => {
      // Arrange
      component.selectedepisode = { IsSecured: false };
      component.allowLookup = false;
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.openEpisode();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`newEpisode`, () => {
    it(`should return information that a new episode has been selected`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.newEpisode();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });
});
