import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RiskCopyModalComponent } from './risk-copy-modal.component';
import { RiskEventService } from 'src/cm-services/risk-mgmt/risk-event.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RiskService } from 'projects/cm-midas-api/api/risk.service';
import { of } from 'rxjs';

describe('RiskCopyModalComponent', () => {
  let component: RiskCopyModalComponent;
  let fixture: ComponentFixture<RiskCopyModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RiskCopyModalComponent],
      providers: [BsModalService, RiskEventService, RiskService],
    }).compileComponents();

    fixture = TestBed.createComponent(RiskCopyModalComponent);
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
    expect(modalSpy).toHaveBeenCalled();
  });
  it('should close the modal', () => {
    spyOn((component as any).riskEventService, 'setCopyRiskToCompliance').and.returnValue(of(true));
    component.copyRiskToCompliance();
    component.closeModal();
  });
});
