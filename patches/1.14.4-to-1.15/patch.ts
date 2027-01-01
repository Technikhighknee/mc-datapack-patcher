import { applyChanges, definePatch, reference, type, updateCommands } from '#patch-api';
import { convertBookPredicate, matchEnchantedBooks } from './enchanted-books.ts';
import { MIMICKED_SOUNDS, playMimickedSound } from './parrots.ts';

export default definePatch({
  summary:
    'Separates the enchantments of enchanted books in item predicates and follows the renamed sugar recipe.',
  packFormat: { from: 4, to: 5 },
  compatibility: 'partial',
  sources: [
    {
      title: 'Minecraft: Java Edition 1.15 patch notes (Mojang)',
      url: 'https://launchercontent.mojang.com/v2/javaPatchNotes/4jOJMiXawj3dxTM8qAw4qT.json',
    },
  ],
  limitations: [
    'Enchantment conditions without an item no longer match enchanted books. This is only corrected for the trigger `inventory_changed`, the common case that involves books.',
  ],
  operations: [
    updateCommands({
      title: 'Play the sounds of parrots that imitate mobs which they no longer imitate',
      commands: 'playsound',
      update: playMimickedSound,
    }),
    applyChanges([
      {
        title: 'The content of enchanted books is matched with `stored_enchantments`',
        at: type('ItemPredicate'),
        update: convertBookPredicate,
        mentions: ['enchantments'],
      },
      {
        title: 'Enchantment conditions without an item no longer match enchanted books',
        at: type('Advancement'),
        update: matchEnchantedBooks,
        mentions: ['enchantments'],
      },
      {
        title: 'The recipe `sugar` is called `sugar_from_sugar_cane`',
        at: reference('recipe'),
        rename: { sugar: 'sugar_from_sugar_cane' },
      },
      {
        title: 'The block tag `dirt_like` was removed',
        at: reference('tags/block'),
        define: {
          dirt_like: ['dirt', 'grass_block', 'podzol', 'coarse_dirt', 'mycelium'],
        },
      },
      {
        title: 'Parrots no longer imitate mobs such as endermen and wolves',
        at: reference('sound_event'),
        rename: Object.fromEntries(
          Object.entries(MIMICKED_SOUNDS).map(([id, { sound }]) => [id, sound]),
        ),
        difference:
          'This sound of parrots was removed and replaced by the sound of the mob itself. The parrot was quieter and higher.',
      },
    ]),
  ],
});
