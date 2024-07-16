import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResponseSelectMultipleComponent } from './response-select-multiple.component';

describe('ResponseSelectMultipleComponent', () => {
  let component: ResponseSelectMultipleComponent;
  let fixture: ComponentFixture<ResponseSelectMultipleComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ResponseSelectMultipleComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponseSelectMultipleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
