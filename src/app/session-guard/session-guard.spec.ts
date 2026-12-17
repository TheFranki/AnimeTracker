import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionGuard } from './session-guard';

describe('SessionGuard', () => {
  let component: SessionGuard;
  let fixture: ComponentFixture<SessionGuard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionGuard],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionGuard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
