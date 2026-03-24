import { HttpClientTestingModule } from '@angular/common/http/testing';
import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Table, TableModule } from 'primeng/table';
import { AuthenticationService, DictionaryService } from 'src/cm-services/public-api';
import { of } from 'rxjs';
import * as testData from 'src/cm-app/app/test-data/variables';
import { DictLookupComponent } from './dictlookup.component';
import { ElementRef, Directive } from '@angular/core';
import { HelpService } from 'src/cm-help/service/help.service';
@Directive()
class MockAuthenticationService extends AuthenticationService {
  getUser() {
    return testData.midasUser;
  }
}

xdescribe('DictLookupComponent', () => {
  let component: DictLookupComponent;
  let dictionaryService: DictionaryService;
  let fixture: ComponentFixture<DictLookupComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DictLookupComponent],
      imports: [
        FormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TableModule,
      ],
      providers: [
        BsModalService,
        DictionaryService,
        BsModalRef,
        HelpService,
        Table,
        {
          provide: AuthenticationService,
          useClass: MockAuthenticationService,
        },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DictLookupComponent);
    component = fixture.componentInstance;
    dictionaryService = TestBed.inject(DictionaryService);
    fixture.detectChanges();
  });

  xit('should create', () => {
    expect(component).toBeTruthy();
  });

  xdescribe(`onRowSelect`, () => {
    xit(`should select row`, () => {
      // Arrange
      const event = { originalEvent: { ctrlKey: true, shiftKey: true } };
      component.selectionMode = 'single';
      const saveSpy = spyOn(component, 'save').and.callThrough();

      // Act
      component.onRowSelect(event);

      // Assert
      expect(saveSpy).toHaveBeenCalled();
    });

    xit(`should select row`, () => {
      // Arrange
      const event = { originalEvent: { ctrlKey: false, shiftKey: false } };
      component.selectionMode = 'multiple';
      const deselectAllSpy = spyOn(component, 'deselectAll').and.callThrough();

      // Act
      component.onRowSelect(event);

      // Assert
      expect(deselectAllSpy).toHaveBeenCalled();
    });
  });

  xdescribe(`updateGridHeight`, () => {
    xit(`should update Grid Height`, () => {
      // Arrange
      component.selectionMode = 'multiple';
      component.paging = {
        TotalCases: 1,
        TotalBatches: 2,
        BatchNumber: 2,
        WorkID: 2,
        SelectedBatch: 0,
      };

      // Act
      component.updateGridHeight();

      // Assert
      expect(component.gridHeight).toBeTruthy();
    });
  });
});
