import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  viewChild,
  ChangeDetectorRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { Node } from '../../../../../cartography/models/node';
import { Controller } from '@models/controller';
import { NodeService } from '@services/node.service';
import { ToasterService } from '@services/toaster.service';
import { ConfigDialogComponent } from '../../dialogs/config-dialog/config-dialog.component';

@Component({
  selector: 'app-import-config-action',
  templateUrl: './import-config-action.component.html',
  styleUrl: './import-config-action.component.scss',
  imports: [MatButtonModule, MatIconModule, MatMenuModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportConfigActionComponent {
  private nodeService = inject(NodeService);
  private toasterService = inject(ToasterService);
  private dialog = inject(MatDialog);
  private cdr = inject(ChangeDetectorRef);

  readonly controller = input<Controller>(undefined);
  readonly node = input<Node>(undefined);
  readonly fileInput = viewChild<ElementRef>('fileInput');
  configType: string;

  triggerClick() {
    // Reset fileInput to ensure the change event can be triggered again
    this.fileInput().nativeElement.value = '';
    if (this.node().node_type !== 'vpcs') {
      const dialogRef = this.dialog.open(ConfigDialogComponent, {
        panelClass: ['base-dialog-panel', 'import-config-action-dialog-panel', 'dialog-medium-panel'],
        autoFocus: false,
        disableClose: false,
      });
      let instance = dialogRef.componentInstance;
      dialogRef.afterClosed().subscribe({
        next: (configType: string) => {
          if (!configType) {
            return;
          }
          this.configType = configType;
          this.cdr.markForCheck();
          this.fileInput().nativeElement.click();
        },
        error: (err) => {
          const message = err.error?.message || err.message || 'Failed to get config type';
          this.toasterService.error(message);
          this.cdr.markForCheck();
        },
      });
    } else {
      this.configType = 'startup-config';
      this.fileInput().nativeElement.click();
    }
  }

  importConfig(event) {
    let file: File = event.target.files[0];
    let fileReader: FileReader = new FileReader();
    fileReader.onload = (e) => {
      let content: string | ArrayBuffer = fileReader.result;
      if (typeof content !== 'string') {
        content = content.toString();
      }

      if (this.configType === 'startup-config') {
        this.nodeService.saveConfiguration(this.controller(), this.node(), content).subscribe({
          next: () => {
            this.toasterService.success(`Configuration for node ${this.node().name} imported.`);
            this.cdr.markForCheck();
          },
          error: (error) => {
            this.toasterService.error(
              error.error?.message || error.message || 'Failed to import startup configuration'
            );
            this.cdr.markForCheck();
          },
        });
      } else if (this.configType === 'private-config') {
        this.nodeService.savePrivateConfiguration(this.controller(), this.node(), content).subscribe({
          next: () => {
            this.toasterService.success(`Configuration for node ${this.node().name} imported.`);
            this.cdr.markForCheck();
          },
          error: (error) => {
            this.toasterService.error(
              error.error?.message || error.message || 'Failed to import private configuration'
            );
            this.cdr.markForCheck();
          },
        });
      } else {
        this.toasterService.error('No configuration type selected');
      }
    };
    fileReader.readAsText(file);
  }
}
