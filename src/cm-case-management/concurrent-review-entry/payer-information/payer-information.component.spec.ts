import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PayerInformationComponent } from './payer-information.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CoreService, FocusService } from 'projects/cm-midas-api';
import { Subscription, of } from 'rxjs';
import { QualifyingCreteriaModalComponent } from 'src/cm-form-definition/form-definition/qualifying-creteria-modal/qualifying-creteria-modal.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('PayerInformationComponent', () => {
  let component: PayerInformationComponent;
  let fixture: ComponentFixture<PayerInformationComponent>;
  let CoreServiceMock: CoreService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PayerInformationComponent],
      providers: [CoreService, FocusService],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerInformationComponent);
    component = fixture.componentInstance;
    CoreServiceMock = TestBed.inject(CoreService);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should call ngOnDestroy', () => {
    component['hcmSub'] = new Subscription();
    component.ngOnDestroy();
    expect(component.ngOnDestroy).toBeDefined();
  });
  it('should call displayPayerInfo', () => {
    component.payerOID = 123;
    const mockResponse = {
      Requirements: 'test',
    } as any;
    spyOn(CoreServiceMock, 'getPayerRequirements').and.returnValue(of(mockResponse));
    component['displayPayerInfo']();
    expect(component['message']).toEqual(mockResponse.Requirements);
    expect(component['showPayerModal']).toBeDefined();
  });
  it('should open payer information modal', () => {
    const modalService = fixture.debugElement.injector.get(BsModalService);
    const modalShowSpy = spyOn(modalService, 'show').and.callThrough();
    component['showPayerModal']();
    expect(modalShowSpy).toHaveBeenCalled();
  });
});
