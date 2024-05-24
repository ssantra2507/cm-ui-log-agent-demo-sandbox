import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PayerInfomationModalComponent } from './payer-infomation-modal.component';
import { BsModalService } from 'ngx-bootstrap/modal';

describe('PayerInfomationModalComponent', () => {
  let component: PayerInfomationModalComponent;
  let fixture: ComponentFixture<PayerInfomationModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PayerInfomationModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PayerInfomationModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('should close the modal', () => {
    const modalService = fixture.debugElement.injector.get(BsModalService);
    spyOn(modalService, 'hide').and.callThrough();
    component.closeModal();
  });
});
