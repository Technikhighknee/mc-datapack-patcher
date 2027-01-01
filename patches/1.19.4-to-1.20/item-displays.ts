import {
  asNumber,
  type Change,
  cloneData,
  type DataObject,
  type DataValue,
  entity,
  isObject,
  Literal,
} from '#patch-api';

const ADVICE =
  'The game now rotates items in `item_display` entities by 180° around the Y axis. To keep the appearance, combine `transformation.right_rotation` with the rotation `[0f,1f,0f,0f]`.';

const DEFAULT_TRANSFORMATION: DataObject = {
  translation: floats([0, 0, 0]),
  left_rotation: floats([0, 0, 0, 1]),
  scale: floats([1, 1, 1]),
  right_rotation: floats([0, 1, 0, 0]),
};

export const itemDisplayChange: Change = {
  title: 'Items in `item_display` entities are rotated by 180°, so they are rotated back',
  at: entity('item_display'),
  update: (display, { isPattern, isPartial, isA, report }) => {
    const { transformation } = display;
    if (transformation === undefined) {
      const isComplete = !isPattern && !isPartial && isA?.('ItemDisplay');
      if (isComplete) display.transformation = cloneData(DEFAULT_TRANSFORMATION);
      return;
    }
    if (!changesLastRotation(transformation)) return;
    const rotated = rotateTransformation(transformation);
    if (rotated) display.transformation = rotated;
    else report.unsupported(ADVICE);
  },
  paths: { transformation: { advice: ADVICE } },
};

/** Only the last rotation matters. Other parts of the transformation stay the same. */
function changesLastRotation(transformation: DataValue): boolean {
  return !isObject(transformation) || transformation.right_rotation !== undefined;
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
