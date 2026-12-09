import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { TextFieldModule } from '@angular/cdk/text-field';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MarkdownViewerComponent } from '../../../../common/markdown-viewer/markdown-viewer.component';

/**
 * Usage notes editor with markdown support.
 *
 * "Write" edits the raw markdown source, "Preview" renders it through the
 * shared markdown viewer (same rendering pipeline as project READMEs).
 */
@Component({
  selector: 'app-usage-markdown-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './usage-markdown-editor.component.html',
  styleUrl: './usage-markdown-editor.component.scss',
  imports: [
    TextFieldModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MarkdownViewerComponent,
  ],
})
export class UsageMarkdownEditorComponent {
  /** Raw markdown source of the usage notes. */
  readonly usage = model<string>('');
  /**
   * Explicit mode choice; null while the user has not touched the toggle.
   * Until then the mode follows the content: existing notes open in preview
   * (they are usually read, not rewritten), empty notes open the editor.
   */
  readonly previewChoice = signal<boolean | null>(null);
  /** Whether the rendered preview is shown instead of the editor. */
  readonly showPreview = computed(() => this.previewChoice() ?? this.usage().length > 0);
}
