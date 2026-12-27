import { NodeConfiguration } from '@models/configuration-platform';
import { QemuCdromInterface } from '@models/qemu/qemu-cdrom';
import { Port } from '@models/port';
import { Label } from './label';
import { ExtraConfig } from '@models/templates/extra-config';

export class PortsMapping {
  name: string;
  interface?: string;
  port_number: number;
  type?: string;
}

export interface HostInterfaceIPAddress {
  family: string; // 'ipv4' | 'ipv6'
  address: string;
  netmask: string;
}

export interface NetworkInterface {
  name: string;
  special: boolean;
  is_bridge?: boolean;
  type: string;
  ip_addresses?: HostInterfaceIPAddress[];
  status?: string; // 'up' | 'down' — link carrier state (psutil isup)
  speed?: number; // Mbit/s, 0 = unknown
  mtu?: number;
  flags?: string[]; // normalized Linux interface flags
}

export class Properties {
  adapter_type: string;
  adapters: number;
  ethernet_adapters: number;
  serial_adapters: number;
  headless: boolean;
  linked_clone: boolean;
  on_close: string;
  aux: number;
  aux_type?: string;
  ram: number;
  system_id: string;
  dynamips_id?: number;
  npe?: string;
  midplane?: string;
  nvram: number;
  image: string;
  usage: string;
  use_any_adapter: boolean;
  vmname: string;
  ports_mapping: PortsMapping[];
  stp?: boolean;
  interfaces?: NetworkInterface[];
  mappings: any;
  bios_image: string;
  bios_image_md5sum?: any;
  boot_priority: string;
  cdrom_image: string;
  cdrom2_image?: string;
  cdrom_interface?: QemuCdromInterface;
  cdrom2_interface?: QemuCdromInterface;
  startup_media_profile?: string | null;
  cdrom_image_md5sum?: string | null;
  cdrom2_image_md5sum?: string | null;
  cpu_throttling: number;
  cpus: number;
  hda_disk_image: string;
  hda_disk_image_backing_file?: string;
  hda_disk_image_md5sum: string;
  hda_disk_interface: string;
  hdb_disk_image: string;
  hdb_disk_image_backing_file?: string;
  hdb_disk_image_md5sum?: any;
  hdb_disk_interface: string;
  hdc_disk_image: string;
  hdc_disk_image_backing_file?: string;
  hdc_disk_image_md5sum?: any;
  hdc_disk_interface: string;
  hdd_disk_image: string;
  hdd_disk_image_backing_file?: string;
  hdd_disk_image_md5sum?: any;
  hdd_disk_interface: string;
  initrd: string;
  initrd_md5sum?: any;
  kernel_command_line: string;
  kernel_image: string;
  kernel_image_md5sum?: any;
  mac_address: string;
  mac_addr: string;
  options: string;
  platform: string;
  chassis?: string;
  iomem?: number;
  disk0: number;
  disk1: number;
  idlepc: string;
  idlemax: number;
  idlesleep: number;
  exec_area: number;
  mmap: boolean;
  sparsemem: boolean;
  auto_delete_disks: boolean;
  process_priority: string;
  qemu_path: string;
  environment: string;
  extra_hosts: string;
  start_command: string;
  privileged?: boolean | null;
  replicate_network_connection_state: boolean;
  memory: number;
  maxcpus?: number;
  create_config_disk?: boolean;
  tpm: boolean;
  uefi: boolean;
  slot0?: string;
  slot1?: string;
  slot2?: string;
  slot3?: string;
  slot4?: string;
  slot5?: string;
  slot6?: string;
  slot7?: string;
  wic0?: string;
  wic1?: string;
  wic2?: string;
  remote_console_type?: string;
  remote_console_host?: string;
  remote_console_port?: number;
  remote_console_http_path?: string;
  use_default_iou_values?: boolean;
  l1_keepalives?: boolean;
  console_resolution?: string;
  console_http_port?: number;
  console_http_path?: string;
  extra_volumes?: string;
  extra_configs?: ExtraConfig[];
}

export class MissingImage {
  property?: string;
  image: string;
  image_type?: string;
}

export class Node {
  aux?: number;
  command_line: string;
  compute_id: string;
  console: number;
  console_auto_start: boolean;
  console_host: string;
  console_type: string;
  custom_adapters?: any[];
  ethernet_adapters?: any;
  serial_adapters?: any;
  first_port_name: string;
  height: number;
  label: Label;
  locked: boolean;
  name: string;
  node_directory: string;
  node_id: string;
  node_type: string;
  port_name_format: string;
  port_segment_size: number;
  ports: Port[];
  project_id: string;
  properties: Properties;
  status: string;
  symbol: string;
  symbol_url: string; // @TODO: full URL to symbol, move to MapNode once converters are moved to app module
  tags?: string[];
  usage?: string;
  width: number;
  x: number;
  y: number;
  z: number;
  aux_type?: string;
  netmiko_device_type?: string | null;
  /** What configuration management treats the node as; empty lets the server decide (Docker) or means none (QEMU). */
  config_platform?: string | null;
  /** Read only: the platform and delivery the server resolved, null when the node type is not supported. */
  configuration?: NodeConfiguration | null;
  template_id?: string;
  // controller-only credentials (seeded from the template appliance metadata
  // on creation, editable per node, not sent to the compute)
  default_username?: string | null;
  default_password?: string | null;
  // Set when the node could not be created on its compute because a required
  // image is missing. The node is shown in a degraded state and cannot start
  // until a compatible image is provided.
  missing_image?: boolean;
  missing_images?: MissingImage[];
}
