import * as migration_20250131_215554 from './20250131_215554';
import * as migration_20250205_122347 from './20250205_122347';
import * as migration_20250225_202102 from './20250225_202102';
import * as migration_20250319_114207 from './20250319_114207';
import * as migration_20250419_064140 from './20250419_064140';
import * as migration_20250625_104120 from './20250625_104120';
import * as migration_20250707_092106 from './20250707_092106';
import * as migration_20250727_152222 from './20250727_152222';
import * as migration_20251128_181851 from './20251128_181851';
import * as migration_20251203_182404 from './20251203_182404';
import * as migration_20251214_140446 from './20251214_140446';
import * as migration_20260515_203538 from './20260515_203538';
import * as migration_20261019_090552_guides_and_slug_aliases from './20261019_090552_guides_and_slug_aliases';
import * as migration_20261102_083959_location_slug_aliases from './20261102_083959_location_slug_aliases';
import * as migration_20261125_072522_building_types_expand from './20261125_072522_building_types_expand';
import * as migration_20261125_082708_fix_building_types_sync_trigger from './20261125_082708_fix_building_types_sync_trigger';
import * as migration_20261125_084649_remove_legacy_building_type from './20261125_084649_remove_legacy_building_type';
import * as migration_20261204_075902_guide_summaries_and_legal_pages from './20261204_075902_guide_summaries_and_legal_pages';

export const migrations = [
  {
    up: migration_20250131_215554.up,
    down: migration_20250131_215554.down,
    name: '20250131_215554',
  },
  {
    up: migration_20250205_122347.up,
    down: migration_20250205_122347.down,
    name: '20250205_122347',
  },
  {
    up: migration_20250225_202102.up,
    down: migration_20250225_202102.down,
    name: '20250225_202102',
  },
  {
    up: migration_20250319_114207.up,
    down: migration_20250319_114207.down,
    name: '20250319_114207',
  },
  {
    up: migration_20250419_064140.up,
    down: migration_20250419_064140.down,
    name: '20250419_064140',
  },
  {
    up: migration_20250625_104120.up,
    down: migration_20250625_104120.down,
    name: '20250625_104120',
  },
  {
    up: migration_20250707_092106.up,
    down: migration_20250707_092106.down,
    name: '20250707_092106',
  },
  {
    up: migration_20250727_152222.up,
    down: migration_20250727_152222.down,
    name: '20250727_152222',
  },
  {
    up: migration_20251128_181851.up,
    down: migration_20251128_181851.down,
    name: '20251128_181851',
  },
  {
    up: migration_20251203_182404.up,
    down: migration_20251203_182404.down,
    name: '20251203_182404',
  },
  {
    up: migration_20251214_140446.up,
    down: migration_20251214_140446.down,
    name: '20251214_140446',
  },
  {
    up: migration_20260515_203538.up,
    down: migration_20260515_203538.down,
    name: '20260515_203538',
  },
  {
    up: migration_20261019_090552_guides_and_slug_aliases.up,
    down: migration_20261019_090552_guides_and_slug_aliases.down,
    name: '20261019_090552_guides_and_slug_aliases',
  },
  {
    up: migration_20261102_083959_location_slug_aliases.up,
    down: migration_20261102_083959_location_slug_aliases.down,
    name: '20261102_083959_location_slug_aliases',
  },
  {
    up: migration_20261125_072522_building_types_expand.up,
    down: migration_20261125_072522_building_types_expand.down,
    name: '20261125_072522_building_types_expand'
  },
  {
    up: migration_20261125_082708_fix_building_types_sync_trigger.up,
    down: migration_20261125_082708_fix_building_types_sync_trigger.down,
    name: '20261125_082708_fix_building_types_sync_trigger'
  },
  {
    up: migration_20261125_084649_remove_legacy_building_type.up,
    down: migration_20261125_084649_remove_legacy_building_type.down,
    name: '20261125_084649_remove_legacy_building_type'
  },
  {
    up: migration_20261204_075902_guide_summaries_and_legal_pages.up,
    down: migration_20261204_075902_guide_summaries_and_legal_pages.down,
    name: '20261204_075902_guide_summaries_and_legal_pages'
  },
];
