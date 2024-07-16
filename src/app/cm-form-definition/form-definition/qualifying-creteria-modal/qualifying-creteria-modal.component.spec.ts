import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { QualifyingCreteriaModalComponent } from './qualifying-creteria-modal.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ReactiveFormsModule } from '@angular/forms';
import { of } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FocusService as FS } from 'src/app/cm-services/core/focus.service';
import { CoreService, FocusService } from 'projects/cm-midas-api';

describe('QualifyingCreteriaModalComponent', () => {
  let component: QualifyingCreteriaModalComponent;
  let fixture: ComponentFixture<QualifyingCreteriaModalComponent>;

  const mockQCService = jasmine.createSpyObj('QCService', ['fetchQCData']);
  const mockModalService = jasmine.createSpyObj('ModalService', ['hide']);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [QualifyingCreteriaModalComponent],
      imports: [HttpClientTestingModule],
      providers: [FocusService, BsModalService, CoreService, FS],
    }).compileComponents();

    fixture = TestBed.createComponent(QualifyingCreteriaModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close the modal', () => {
    const modalservice = fixture.debugElement.injector.get(BsModalService);
    const modalSpy = spyOn(modalservice, 'hide').and.callThrough();
    component.closeModal();
    // tick();
    expect(modalSpy).toHaveBeenCalled();
  });

  it('should call the Qualify Criteria', fakeAsync(() => {
    const modalservice = fixture.debugElement.injector.get(FS);
    const modalSpy = spyOn(modalservice, 'fetchQCData').and.returnValue(of('testdata'));
    component.FocusID = 123;
    component.payerStatus = true;
    component.message = 'testdata';
    component.ngOnInit();
    expect(modalSpy).toHaveBeenCalled();
    tick();
    expect(component.QCText).toBe('testdata');
  }));
});
