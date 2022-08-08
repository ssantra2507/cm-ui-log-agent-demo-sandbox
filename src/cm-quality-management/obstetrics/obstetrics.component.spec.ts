import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ObstetricsComponent } from './obstetrics.component';

describe('SurgeryComponent', () => {
  let component: ObstetricsComponent;
  let fixture: ComponentFixture<ObstetricsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ObstetricsComponent],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ObstetricsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
