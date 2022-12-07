import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { EpisodeselectComponent } from './episodeselect.component';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { RouterTestingModule } from '@angular/router/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  CoreService as ApiCoreService,
  PatientService as ApiPatientService,
  AuthService as ApiAuthService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
} from 'projects/cm-midas-api';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { TableModule } from 'primeng/table';

xdescribe('EpisodeselectComponent', () => {
  let component: EpisodeselectComponent;
  let modalRef: BsModalRef;
  let fixture: ComponentFixture<EpisodeselectComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [EpisodeselectComponent],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
        TableModule,
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        ApiCoreService,
        ApiPatientService,
        ApiAuthService,
        ApiEncounterService,
        ApiHelpService,
        ComponentLoaderFactory,
        PositioningService,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(EpisodeselectComponent);
    component = fixture.componentInstance;
    modalRef = TestBed.get(BsModalRef);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`close`, () => {
    it(`should close the form without saving`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`openEpisode`, () => {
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

  describe(`newEpisode`, () => {
    it(`should return information that a new episode has been selected`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callThrough();

      // Act
      component.newEpisode();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`updateColumnWidthsToPercentage`, () => {
    it(`should set the column widths to a % instead of a base value`, () => {
      // Arrange
      component.episoderesult = { ColumnWidths: [1] };

      // Act
      // component.updateColumnWidthsToPercentage();

      // Assert
      expect((component.episoderesult.ColumnWidths[0] as any) === '100.0%').toBeTruthy();
    });
  });

  describe(`returnPrivacyStyle`, () => {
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

  describe(`returnEpisodeStyle`, () => {
    it(`should set proper styling`, () => {
      // Assert
      expect(component.returnEpisodeStyle(false, 10)).toContain('episode-table-data');
      expect(component.returnEpisodeStyle(true, 10)).toContain('secured-episode');
      expect(component.returnEpisodeStyle(true, 1)).toContain('one-episode');
    });
  });

  describe(`returnPlacement`, () => {
    it(`should set proper tooltip styling`, () => {
      // Assert
      expect(component.returnPlacement(0)).toEqual('right');
      expect(component.returnPlacement(1)).toEqual('right');
      expect(component.returnPlacement(10)).toEqual('top');
      expect(component.returnPlacement(100)).toEqual('top');
    });
  });
});
