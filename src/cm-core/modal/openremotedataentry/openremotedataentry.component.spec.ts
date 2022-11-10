import { async, ComponentFixture, TestBed, fakeAsync, tick, flush } from '@angular/core/testing';
import { DictionaryComponent } from 'src/cm-core/controls/dictionary/dictionary.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';
import { ToastrService, ToastrModule } from 'ngx-toastr';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import * as testData from 'src/cm-app/app/test-data/variables';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from '../../classes/utilities';
import { remotedataentrylookupComponent } from './openremotedataentry.component';



describe('remotedataentrylookupComponent', () => {
  let component: remotedataentrylookupComponent;
  let modalRef: BsModalRef;
  let toastr: ToastrService;
  let modalService: BsModalService;
  let fixture: ComponentFixture<remotedataentrylookupComponent>;

  beforeEach(async(() => {
    TestBed.configureTestingModule({
      declarations: [DictionaryComponent, remotedataentrylookupComponent],
      imports: [
        BrowserAnimationsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
        TooltipModule.forRoot(),
        ModalModule.forRoot(),
        FormsModule,
      ],
      providers: [
        BsModalService,
        BsModalRef,
        HelpService,
        Utilities,
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(remotedataentrylookupComponent);
    component = fixture.componentInstance;
    component.authservice.setUser(testData.midasUser);
    component.remote = null;
    modalRef = TestBed.inject(BsModalRef);
    toastr = TestBed.inject(ToastrService);
    modalService = TestBed.inject(BsModalService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe(`close`, () => {
    it(`should close modal`, () => {
      // Arrange
      const hideSpy = spyOn(modalRef, 'hide').and.callFake(() => null);

      // Act
      component.close();

      // Assert
      expect(hideSpy).toHaveBeenCalled();
    });
  });

  describe(`dynamicValueChange`, () => {
    it(`dynamicValueChange`, () => {
      component.cmFunction.FunctionCode = 'RDEDR';
      component.dynamicValueChange();
      tick(2000);
      expect(component.title).toEqual('Risk Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnRisk');
    })

    it(`dynamicValueChange`, () => {
      component.cmFunction.FunctionCode = 'RDEEHE';
      component.dynamicValueChange();
      tick(2000);
      expect(component.title).toEqual('Employee Health Remote Data Entry DefinitionEHE');
      expect(component.filterparam).toEqual('FocusDefnEmpHealth');
    })

    it(`dynamicValueChange value`, () => {
      component.cmFunction.FunctionCode = 'RDEDP';
      component.dynamicValueChange();
      tick(2000);
      expect(component.title).toEqual('Pat Rel Remote Data Entry Definition');
      expect(component.filterparam).toEqual('FocusDefnPatRelations');
    })
  })

});
