import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeriesGeneralComponent } from './series-general.component';

describe('SeriesGeneralComponent', () => {
  let component: SeriesGeneralComponent;
  let fixture: ComponentFixture<SeriesGeneralComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeriesGeneralComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(SeriesGeneralComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
