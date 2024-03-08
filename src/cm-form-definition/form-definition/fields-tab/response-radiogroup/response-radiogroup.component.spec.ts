import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResponseRadiogroupComponent } from './response-radiogroup.component';

describe('ResponseRadiogroupComponent', () => {
  let component: ResponseRadiogroupComponent;
  let fixture: ComponentFixture<ResponseRadiogroupComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ResponseRadiogroupComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ResponseRadiogroupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
