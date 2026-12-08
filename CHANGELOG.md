# CHANGELOG.md

## 3.1.0a8 08/12/2026

<!-- Release notes generated using configuration in .github/release.yml at 3.1 -->
## What's Changed
### New Features
* feat: show default credentials and usage in template wizard summary by @yueguobin in [#1901](https://github.com/GNS3/gns3-web-ui/pull/1901)
* feat: manage Docker daemon images in the Image Manager by @yueguobin in [#1907](https://github.com/GNS3/gns3-web-ui/pull/1907)
* feat: update get default appliance symbol mappings to match controller by @grossmj in [#1921](https://github.com/GNS3/gns3-web-ui/pull/1921)
* feat: add option to control link target behavior in markdown viewer by @grossmj in [#1922](https://github.com/GNS3/gns3-web-ui/pull/1922)
* feat: add Appliance as a third template source category by @yueguobin in [#1923](https://github.com/GNS3/gns3-web-ui/pull/1923)
* feat: add snapshot description support by @yueguobin in [#1930](https://github.com/GNS3/gns3-web-ui/pull/1930)
* feat: add multi-user collaboration (RBAC, sharing, distribution, quotas), MCP gating, BPF rule library and window UX overhaul by @yueguobin in [#1936](https://github.com/GNS3/gns3-web-ui/pull/1936)
* feat(directory): add native LDAP and Active Directory management interface by @dennispapa77 in [#1937](https://github.com/GNS3/gns3-web-ui/pull/1937)
* feat(projects): drag-resizable details panel with synced width by @yueguobin in [#1944](https://github.com/GNS3/gns3-web-ui/pull/1944)
* feat(appliance): allow custom appliance version images to match by filename by @yueguobin in [#1943](https://github.com/GNS3/gns3-web-ui/pull/1943)
* feat(ai-profiles): render LLM config form from server provider schema by @yueguobin in [#1945](https://github.com/GNS3/gns3-web-ui/pull/1945)
* feat: add startup configurations and configuration export for multiple platforms by @cristian-ciobanu in [#1942](https://github.com/GNS3/gns3-web-ui/pull/1942)
* feat(projects): add target resource pool selection to project dialogs and multi-group directory persistence by @dennispapa77 in [#1957](https://github.com/GNS3/gns3-web-ui/pull/1957)
* feat(web-ui): discard-first project delete with a discarded projects view by @yueguobin in [#2002](https://github.com/GNS3/gns3-web-ui/pull/2002)
* feat(netmiko-select): offer configuration export device types by @cristian-ciobanu in [#2009](https://github.com/GNS3/gns3-web-ui/pull/2009)
### Bug Fixes
* fix: show server error details when image deletion is rejected by @yueguobin in [#1897](https://github.com/GNS3/gns3-web-ui/pull/1897)
* fix: send all appliance qemu properties when creating a template by @yueguobin in [#1899](https://github.com/GNS3/gns3-web-ui/pull/1899)
* fix: use dedicated yellow warning color instead of tertiary/error by @yueguobin in [#1900](https://github.com/GNS3/gns3-web-ui/pull/1900)
* fix: remove trailing slash from /access/users/me request by @yueguobin in [#1902](https://github.com/GNS3/gns3-web-ui/pull/1902)
* fix: clip template wizard step transition to the content area by @yueguobin in [#1908](https://github.com/GNS3/gns3-web-ui/pull/1908)
* fix: stop rewriting every node and drawing on lock-status refresh by @yueguobin in [#1909](https://github.com/GNS3/gns3-web-ui/pull/1909)
* fix(templates): import several appliance images at once without breaking the uploader by @yueguobin in [#1924](https://github.com/GNS3/gns3-web-ui/pull/1924)
* fix(ai-chat): render tool call cards promptly and show executing tool status by @yueguobin in [#1956](https://github.com/GNS3/gns3-web-ui/pull/1956)
* fix(qemu): save node settings before startup configuration by @cristian-ciobanu in [#1999](https://github.com/GNS3/gns3-web-ui/pull/1999)
* fix(web-ui): allow creating and copying startup sets over plain HTTP by @cristian-ciobanu in [#1998](https://github.com/GNS3/gns3-web-ui/pull/1998)
* fix(text-editor): keep and show text decoration for notes and labels by @cristian-ciobanu in [#2000](https://github.com/GNS3/gns3-web-ui/pull/2000)
* fix(project-map): release drawing tools after use and on tool switch by @cristian-ciobanu in [#2003](https://github.com/GNS3/gns3-web-ui/pull/2003)
* fix(image-manager): delete selected images by path by @cristian-ciobanu in [#2004](https://github.com/GNS3/gns3-web-ui/pull/2004)
* fix(projects): keep the existing project when an overwrite import fails by @cristian-ciobanu in [#2006](https://github.com/GNS3/gns3-web-ui/pull/2006)
* fix(project-map): discard instead of delete from the topology menu by @cristian-ciobanu in [#2005](https://github.com/GNS3/gns3-web-ui/pull/2005)
* fix(projects): bulk-delete only your own discarded projects by @cristian-ciobanu in [#2007](https://github.com/GNS3/gns3-web-ui/pull/2007)
* fix(project-map): apply drawing context menu to the whole selection by @cristian-ciobanu in [#2008](https://github.com/GNS3/gns3-web-ui/pull/2008)
## New Contributors
* @dennispapa77 made their first contribution in [#1937](https://github.com/GNS3/gns3-web-ui/pull/1937)
**Full Changelog**: https://github.com/GNS3/gns3-web-ui/compare/v3.1.0a7...v3.1.0a8

