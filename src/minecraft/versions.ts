/** Compares release versions such as `1.21.4` and `26.1`. */
export function compareVersions(left: string, right: string): number {
  const [first, second] = [left, right].map((version) => version.split('.').map(Number));
  for (let index = 0; index < 3; index++) {
    const difference = (first![index] ?? 0) - (second![index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
