import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { FieldRulesIconComponent } from './field-rules-icon.component';
import { BsModalRef, BsModalService, ModalModule } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/app/cm-services/core/field-rules.service';

xdescribe('FieldRulesIconComponent', () => {
  let component: FieldRulesIconComponent;
  let fixture: ComponentFixture<FieldRulesIconComponent>;
  let service: FieldRulesService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [FieldRulesIconComponent],
      imports: [ModalModule.forRoot()],
      providers: [BsModalService],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FieldRulesIconComponent);
    component = fixture.componentInstance;
    service = TestBed.inject(FieldRulesService);
    fixture.detectChanges();
  });

  afterEach(() => {
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('cmClass', () => {
    expect(component.cmClass).toEqual('m-1');
  });

  it('cmClass', () => {
    component.cmClass = 'abc';
    expect(component.cmClass).toEqual('abc');
  });

  it('cmclass', () => {
    expect(component.cmclass).toEqual('m-1');
  });

  it('cmclass', () => {
    component.cmclass = 'abc';
    expect(component.cmclass).toEqual('abc');
  });

  it('toggleRulesDisplay true', () => {
    let setShowRulesSpy = spyOn(service, 'setShowRules');
    component.toggleRulesDisplay(true);
    expect(setShowRulesSpy).toHaveBeenCalledWith(true);
  });

  it('toggleRulesDisplay false', () => {
    let setShowRulesSpy = spyOn(service, 'setShowRules');
    component.toggleRulesDisplay(false);
    expect(setShowRulesSpy).toHaveBeenCalledWith(false);
  });
});
