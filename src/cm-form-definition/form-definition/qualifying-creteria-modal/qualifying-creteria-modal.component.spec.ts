import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QualifyingCreteriaModalComponent } from './qualifying-creteria-modal.component';

describe('QualifyingCreteriaModalComponent', () => {
  let component: QualifyingCreteriaModalComponent;
  let fixture: ComponentFixture<QualifyingCreteriaModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ QualifyingCreteriaModalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(QualifyingCreteriaModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
