import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Project } from '@models/project';

export interface DiscardProjectDialogData {
  project: Project;
}

export interface DiscardProjectDialogResult {
  reason?: string;
}

/**
 * Confirmation + optional reason prompt for discarding a project. The
 * dialog only collects the reason — the caller performs the discard and
 * owns loading state, toasts and the list refresh. Closing without a
 * result means cancelled.
 */
@Component({
  selector: 'app-discard-project-dialog',
  templateUrl: './discard-project-dialog.component.html',
  styleUrl: './discard-project-dialog.component.scss',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscardProjectDialogComponent {
  readonly dialogRef = inject(MatDialogRef<DiscardProjectDialogComponent, DiscardProjectDialogResult | undefined>);
  readonly data = inject(MAT_DIALOG_DATA) as DiscardProjectDialogData;

  readonly reason = model('');

  /** Only owners and superadmins receive share_count from the server. */
  readonly shareCount = this.data.project.share_count ?? 0;

  confirm(): void {
    const trimmed = this.reason().trim();
    this.dialogRef.close(trimmed.length > 0 ? { reason: trimmed } : {});
  }
}
