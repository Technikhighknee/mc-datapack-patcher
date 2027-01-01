import { asNumber, type Change, type DataObject, reference, type, type Usage } from '#patch-api';

export const catChanges: Change[] = [
  {
    title: 'Cats are an entity type of their own, and ocelots cannot be tamed',
    at: reference('entity_type'),
    becomes: { ocelot: { ids: ['minecraft:ocelot', 'minecraft:cat'] } },
  },
  {
    title: 'The `CatType` tells whether an ocelot is a cat now',
    at: type('Ocelot'),
    update: convertOcelot,
    mentions: ['ocelot', 'CatType'],
  },
];

/** The game itself upgrades ocelots in existing worlds by the same rule. */
function convertOcelot(ocelot: DataObject, { isPattern, isPartial, report }: Usage): void {
  const catType = asNumber(ocelot.CatType);
  if (isPartial) {
    if (catType !== undefined) {
      report.warning(
        'This command still changes the look of cats, but it can no longer turn ocelots into cats or back. Replace the animal with a summoned one if the command does that.',
      );
    }
    return;
  }
  if (catType === undefined && isPattern) return;
  const { id } = ocelot;
  if (catType) {
    if (typeof id === 'string') ocelot.id = id.replace('ocelot', 'cat');
    return;
  }
  delete ocelot.CatType;
  if (isPattern) {
    // Writing the type differently tells that only ocelots are meant, and not both types.
    if (typeof id === 'string') ocelot.id = id === 'ocelot' ? 'minecraft:ocelot' : 'ocelot';
  } else if (ocelot.OwnerUUID) {
    delete ocelot.OwnerUUID;
    ocelot.Trusting = true;
  }
}
