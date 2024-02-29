import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NumericTabComponent } from './numeric-tab.component';

describe('NumericTabComponent', () => {
  let component: NumericTabComponent;
  let fixture: ComponentFixture<NumericTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [NumericTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(NumericTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
