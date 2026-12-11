import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { User } from '@models/users/user';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { UserService } from '@services/user.service';
import { Controller } from '@models/controller';
import { ToasterService } from '@services/toaster.service';
import { HttpController } from '@services/http-controller.service';
import { ConnectionManagerService } from '@services/connection-manager.service';
import { ConfirmationDialogComponent } from '@components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { matchingPassword } from '@components/user-management/ConfirmPasswordValidator';

@Component({
  selector: 'app-change-user-password',
  templateUrl: './change-user-password.component.html',
  styleUrl: './change-user-password.component.scss',
  imports: [CommonModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeUserPasswordComponent {
  private dialogRef = inject(MatDialogRef<ChangeUserPasswordComponent>);
  private userService = inject(UserService);
  private toasterService = inject(ToasterService);
  private httpController = inject(HttpController);
  private connectionManager = inject(ConnectionManagerService);
  private dialog = inject(MatDialog);
  private cd = inject(ChangeDetectorRef);
  data = inject<{ user: User; controller: Controller; self_update: boolean }>(MAT_DIALOG_DATA);

  user = signal<User | undefined>(this.data.user);
  editPasswordForm = new UntypedFormGroup(
    {
      password: new UntypedFormControl(null, [
        Validators.minLength(6),
        Validators.maxLength(100),
        Validators.pattern(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/),
        Validators.required,
      ]),
      confirmPassword: new UntypedFormControl(null, [
        Validators.minLength(6),
        Validators.maxLength(100),
        Validators.pattern(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/),
        Validators.required,
      ]),
    },
    {
      validators: [matchingPassword],
    }
  );

  constructor() {}

  get passwordForm() {
    return this.editPasswordForm.controls;
  }

  onCancel() {
    this.dialogRef.close();
  }

  private showSignedOut() {
    this.connectionManager.disconnect();
    this.dialog
      .open(ConfirmationDialogComponent, {
        panelClass: ['base-confirmation-dialog-panel', 'dialog-small-panel'],
        disableClose: true,
        data: {
          title: 'Password changed',
          message: 'Your password has been changed and you have been signed out of all sessions.',
          note: 'Log in again with your new password.',
          tone: 'neutral',
          icon: 'lock_reset',
          hideConfirm: true,
          cancelButtonText: 'Log in again',
        },
      })
      .afterClosed()
      .subscribe(() => this.httpController.redirectToLogin(this.data.controller));
  }

  onPasswordSave() {
    if (!this.editPasswordForm.valid) {
      return;
    }

    const updatedUser = {};
    updatedUser['password'] = this.editPasswordForm.get('password').value;
    updatedUser['user_id'] = this.user().user_id;

    this.userService.update(this.data.controller, updatedUser, this.data.self_update).subscribe({
      next: (user: User) => {
        this.editPasswordForm.reset();
        this.dialogRef.close(true);
        this.cd.markForCheck();
        if (this.data.self_update) {
          this.showSignedOut();
        } else {
          this.toasterService.success(`User ${user.username} password updated`);
        }
      },
      error: (err) => {
        const message = err.error?.message || err.message || 'Failed to update password';
        this.toasterService.error(message);
        this.cd.markForCheck();
      },
    });
  }
}
