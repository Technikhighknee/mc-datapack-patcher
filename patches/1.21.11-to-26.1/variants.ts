import {
  type DataObject,
  isObject,
  type Operation,
  type Reporter,
  updateJson,
  withoutDefaultNamespace,
} from '#patch-api';

const CAT_TEXTURES = [
  'all_black',
  'black',
  'british_shorthair',
  'calico',
  'jellie',
  'persian',
  'ragdoll',
  'red',
  'siamese',
  'tabby',
  'white',
];

/** Vanilla textures were renamed, for example `cow/cold_cow` to `cow/cow_cold`. */
const RENAMED_TEXTURES: Record<string, string> = Object.fromEntries([
  ...CAT_TEXTURES.map((name) => [`entity/cat/${name}`, `entity/cat/cat_${name}`]),
  ...['chicken', 'cow', 'frog', 'pig'].flatMap((animal) =>
    ['cold', 'temperate', 'warm'].map((climate) => [
      `entity/${animal}/${climate}_${animal}`,
      `entity/${animal}/${animal}_${climate}`,
    ]),
  ),
]);

const VANILLA_WOLF =
  /^entity\/wolf\/wolf(?:_(?:ashen|black|chestnut|rusty|snowy|spotted|striped|woods))?(?:_angry|_tame)?$/;

export const migrateVariants: Operation[] = [
  updateJson({
    title: 'Rename vanilla textures and add `baby_asset_id` to animal variants',
    in: ['cat_variant', 'chicken_variant', 'cow_variant', 'frog_variant', 'pig_variant'],
    update: (variant, { file, report }) => {
      if (!isObject(variant) || typeof variant.asset_id !== 'string') return variant;
      const renamed = RENAMED_TEXTURES[withoutDefaultNamespace(variant.asset_id)];
      if (renamed) variant.asset_id = `minecraft:${renamed}`;
      const hasBabyTexture = file.registry !== 'frog_variant';
      if (hasBabyTexture && variant.baby_asset_id === undefined) {
        variant.baby_asset_id = `${variant.asset_id}_baby`;
        if (!renamed) reportBabyTextures([variant.baby_asset_id], report);
      }
      return variant;
    },
  }),
  updateJson({
    title: 'Add `baby_assets` to wolf variants',
    in: 'wolf_variant',
    update: (variant, { report }) => {
      if (!isObject(variant) || !isObject(variant.assets) || variant.baby_assets) return variant;
      const babyAssets: DataObject = {};
      const ownTextures: string[] = [];
      for (const [mood, texture] of Object.entries(variant.assets)) {
        babyAssets[mood] = `${texture}_baby`;
        const isVanilla = VANILLA_WOLF.test(withoutDefaultNamespace(String(texture)));
        if (!isVanilla) ownTextures.push(`${texture}_baby`);
      }
      variant.baby_assets = babyAssets;
      if (ownTextures.length > 0) reportBabyTextures(ownTextures, report);
      return variant;
    },
  }),
  updateJson({
    title: 'Split wolf sound variants into `adult_sounds` and `baby_sounds`',
    in: 'wolf_sound_variant',
    update: (variant) => {
      if (!isObject(variant) || variant.adult_sounds !== undefined) return variant;
      const sounds = { ...variant, step_sound: 'minecraft:entity.wolf.step' };
      return { adult_sounds: sounds, baby_sounds: { ...sounds } };
    },
  }),
];

function reportBabyTextures(textures: string[], report: Reporter): void {
  report.warning(
    `Baby animals now have their own textures. Add these textures to your resource pack: ${textures.join(', ')}.`,
  );
}
