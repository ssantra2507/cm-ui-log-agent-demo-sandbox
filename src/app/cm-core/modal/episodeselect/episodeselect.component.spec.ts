import { HttpClient, HttpHandler } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrModule } from 'ngx-toastr';
import { AuthService, CoreService, FocusService, HelpService, RDEService } from 'projects/cm-midas-api';
import { CMValidators } from 'src/app/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService } from 'src/app/cm-services/public-api';
import { TableModule } from 'primeng/table';
import { EpisodeselectComponent } from './episodeselect.component';

describe('EpisodeselectComponent', () => {
  let component: EpisodeselectComponent;
  let modalRef: BsModalRef;
  let fixture: ComponentFixture<EpisodeselectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [EpisodeselectComponent],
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

    fixture = TestBed.createComponent(EpisodeselectComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.get(BsModalRef);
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

  xdescribe(`returnPrivacyStyle`, () => {
    it(`should set proper styling`, () => {
      // Arrange
      component.allowLookup = true;
      // Assert
      expect(component.returnPrivacyStyle(0, true)).toEqual('readonlyitem text-nowrap');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
      expect(component.returnPrivacyStyle(1, true)).toEqual('');
      expect(component.returnPrivacyStyle(1, false)).toEqual('');
    });

    it(`should set no styling`, () => {
      // Arrange
      component.allowLookup = false;
      // Assert
      expect(component.returnPrivacyStyle(0, true)).toEqual('');
      expect(component.returnPrivacyStyle(0, false)).toEqual('');
      expect(component.returnPrivacyStyle(1, true)).toEqual('');
      expect(component.returnPrivacyStyle(1, false)).toEqual('');
    });
  });

  xdescribe(`returnEpisodeStyle`, () => {
    it(`should set proper styling`, () => {
      // Assert
      expect(component.returnEpisodeStyle(false, 10)).toContain('episode-table-data');
      expect(component.returnEpisodeStyle(true, 10)).toContain('secured-episode');
      expect(component.returnEpisodeStyle(true, 1)).toContain('one-episode');
    });
  });

  xdescribe(`returnPlacement`, () => {
    it(`should set proper tooltip styling`, () => {
      // Assert
      expect(component.returnPlacement(0)).toEqual('right');
      expect(component.returnPlacement(1)).toEqual('right');
      expect(component.returnPlacement(10)).toEqual('top');
      expect(component.returnPlacement(100)).toEqual('top');
    });
  });
});
