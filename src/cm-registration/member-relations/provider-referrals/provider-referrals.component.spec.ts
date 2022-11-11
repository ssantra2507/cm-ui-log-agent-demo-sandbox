import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MemberRelationsProviderReferralsComponent } from './provider-referrals.component';
import { BsModalService, BsModalRef, ModalModule } from 'ngx-bootstrap/modal';

xdescribe(' MemberRelationsProviderReferralsComponent', () => {
  let component: MemberRelationsProviderReferralsComponent;
  let fixture: ComponentFixture<MemberRelationsProviderReferralsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [MemberRelationsProviderReferralsComponent],
      imports: [ModalModule.forRoot()],
      providers: [BsModalService, BsModalRef],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MemberRelationsProviderReferralsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
