import { ApplianceMetadata } from './appliance-metadata';

export class Template {
  template_id: string;
  builtin: boolean;
  category: string;
  compute_id: string;
  default_name_format: string;
  name: string;
  node_type: string;
  symbol: string;
  template_type: string;
  tags?: string[];
  netmiko_device_type?: string | null;
  config_platform?: string | null;
  appliance_metadata?: ApplianceMetadata | null;
}
