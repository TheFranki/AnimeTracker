import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SecretUnlock } from './secret-unlock';

describe('SecretUnlock', () => {
  let component: SecretUnlock;
  let fixture: ComponentFixture<SecretUnlock>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SecretUnlock],
    }).compileComponents();

    fixture = TestBed.createComponent(SecretUnlock);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
