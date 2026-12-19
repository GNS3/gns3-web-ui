import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { UsageMarkdownEditorComponent } from '../usage-markdown-editor/usage-markdown-editor.component';

@Component({
  selector: 'app-template-info-fields',
  templateUrl: './template-info-fields.component.html',
  styleUrl: './template-info-fields.component.scss',
  imports: [UsageMarkdownEditorComponent, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateInfoFieldsComponent {
  readonly usage = model('');
  readonly symbol = model(':/symbols/client.svg');

  readonly symbolOptions = [
    { value: ':/symbols/client.svg', icon: 'computer', label: 'Computer' },
    { value: ':/symbols/client_vm.svg', icon: 'desktop_windows', label: 'Virtual machine' },
    { value: ':/symbols/docker.svg', icon: 'deployed_code', label: 'Container' },
    { value: ':/symbols/router.svg', icon: 'router', label: 'Router' },
    { value: ':/symbols/multilayer_switch.svg', icon: 'hub', label: 'Multilayer switch' },
    { value: ':/symbols/switch.svg', icon: 'settings_ethernet', label: 'Switch' },
    { value: ':/symbols/hub.svg', icon: 'device_hub', label: 'Hub' },
    { value: ':/symbols/cloud.svg', icon: 'cloud', label: 'Cloud' },
  ];
}
