import {
  asNumber,
  type Command,
  type DataObject,
  type DataValue,
  isObject,
  isSameId,
  Literal,
  mapEmbeddedData,
  type Reporter,
  visitObjects,
} from '#patch-api';

const ADVICE =
  'The game now rotates items in `item_display` entities by 180° around the Y axis. To keep the appearance, combine `transformation.right_rotation` with the rotation `[0f,1f,0f,0f]`.';

/** Rotates the displayed item back, because the game now adds a rotation of 180°. */
export function convertItemDisplays(command: Command, report: Reporter): void {
  if (command.name === 'execute') reportExecuteSummon(command, report);
  else if (command.name === 'data') convertDataCommand(command, report);
  else convertEntityDefinitions(command, report);
}

/** Converts the entity of `/summon`, its passengers, and the entities of spawners. */
function convertEntityDefinitions(command: Command, report: Reporter): void {
  const isItemDisplay = command.name === 'summon' && isSameId(command.args[0], 'item_display');
  if (isItemDisplay) {
    while (command.args.length < 4) command.args.push('~');
    command.args[4] ??= '{}';
  }
  command.args = command.args.map((argument, index) =>
    mapEmbeddedData(argument, (value) => {
      const summoned = isItemDisplay && index === 4 ? value : undefined;
      return visitObjects(value, (object) => {
        if (object === summoned || isSameId(object.id, 'item_display')) {
          rotateEntity(object, report);
        }
      });
    }),
  );
}

function reportExecuteSummon(command: Command, report: Reporter): void {
  const type = command.args[command.args.indexOf('summon') + 1];
  if (command.args.includes('summon') && isSameId(type, 'item_display')) report.unsupported(ADVICE);
}

/** Only changes of the last rotation matter. Other parts of the transformation stay the same. */
function convertDataCommand(command: Command, report: Reporter): void {
  const [action, target, selector = '', path = ''] = command.args;
  if (target !== 'entity' || !/^(?:merge|modify)$/.test(action ?? '')) return;
  const type = /[[,]\s*type\s*=\s*(?:minecraft:)?([a-z_]+)/.exec(selector)?.[1];
  if (type !== undefined && type !== 'item_display') return;
  if (action === 'modify') {
    if (/^transformation(?:\.right_rotation\b.*)?$/.test(path)) reportUnknownType(type, report);
    return;
  }
  command.args[3] = mapEmbeddedData(path, (value) => {
    if (!isObject(value) || !changesLastRotation(value.transformation)) return value;
    if (type === undefined) reportUnknownType(type, report);
    else rotateEntity(value, report);
    return value;
  });
}

function reportUnknownType(type: string | undefined, report: Reporter): void {
  report.unsupported(type ? ADVICE : `If this entity is an \`item_display\`: ${ADVICE}`);
}

function changesLastRotation(transformation: DataValue | undefined): boolean {
  return (
    Array.isArray(transformation) ||
    (isObject(transformation) && transformation.right_rotation !== undefined)
  );
}

function rotateEntity(entity: DataObject, report: Reporter): void {
  const { transformation } = entity;
  if (transformation === undefined) {
    entity.transformation = {
      translation: floats([0, 0, 0]),
      left_rotation: floats([0, 0, 0, 1]),
      scale: floats([1, 1, 1]),
      right_rotation: floats([0, 1, 0, 0]),
    };
    return;
  }
  const rotated = rotateTransformation(transformation);
  if (rotated) entity.transformation = rotated;
  else report.unsupported(ADVICE);
}

function rotateTransformation(transformation: DataValue): DataValue | undefined {
  if (Array.isArray(transformation)) {
    if (transformation.length !== 16) return undefined;
    // Rotating by 180° around Y negates the first and the third column of the matrix.
    return transformation.map((value, index) => (index % 2 === 0 ? negate(value) : value));
  }
  if (!isObject(transformation)) return undefined;
  const rotation = rotateQuaternion(transformation.right_rotation);
  return rotation && { ...transformation, right_rotation: rotation };
}

/** Multiplies the quaternion `[x,y,z,w]` with `[0,1,0,0]`, which is the rotation by 180°. */
function rotateQuaternion(rotation: DataValue | undefined): DataValue[] | undefined {
  const quaternion = isObject(rotation) ? toQuaternion(rotation) : rotation;
  if (!Array.isArray(quaternion) || quaternion.length !== 4) return undefined;
  const [x, y, z, w] = quaternion as [DataValue, DataValue, DataValue, DataValue];
  return [negate(z), w, x, negate(y)];
}

function toQuaternion({ axis, angle }: DataObject): DataValue[] | undefined {
  const radians = asNumber(angle);
  const direction = Array.isArray(axis) ? axis.map(asNumber) : [];
  if (radians === undefined || direction.length !== 3 || direction.includes(undefined)) {
    return undefined;
  }
  const sine = Math.sin(radians / 2);
  return floats([...direction.map((value) => value! * sine), Math.cos(radians / 2)]);
}

function floats(values: number[]): Literal[] {
  // The game stores 32-bit floats, which have about seven significant digits.
  return values.map((value) => new Literal(`${Number(value.toFixed(7))}f`));
}

/** Changes the sign in the source text, so that the type and precision of the number are kept. */
function negate(value: DataValue): DataValue {
  if (asNumber(value) === 0) return value;
  if (typeof value === 'number') return -value;
  if (!(value instanceof Literal)) return value;
  return new Literal(value.text.startsWith('-') ? value.text.slice(1) : `-${value.text}`);
}
