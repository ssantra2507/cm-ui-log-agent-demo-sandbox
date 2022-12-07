import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommonComponent } from './common.component';

import { BsModalService,BsModalRef, ModalModule } from 'ngx-bootstrap/modal';

describe('CommonComponent', () => {
  let component: CommonComponent;
  let fixture: ComponentFixture<CommonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CommonComponent ],
      imports:[ModalModule.forRoot()],
      providers:[BsModalRef, BsModalService]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CommonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
