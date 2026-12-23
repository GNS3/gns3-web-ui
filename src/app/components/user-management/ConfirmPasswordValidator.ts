import { AbstractControl, ValidationErrors } from '@angular/forms';

export const PASSWORD_PATTERN = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,100}$/;

export function matchingPassword(control: AbstractControl): ValidationErrors | null {
  const confirmPassword = control.get('confirmPassword');
  const matches = control.get('password').value === confirmPassword.value;
  confirmPassword.setErrors(matches ? null : { confirmPasswordMatch: true });
  return null;
}
