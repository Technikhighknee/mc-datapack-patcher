export const REPOSITORY_URL = 'https://github.com/Technikhighknee/mc-datapack-patcher';
export const CONTRIBUTING_URL = `${REPOSITORY_URL}/blob/main/CONTRIBUTING.md`;

export function patchSourceUrl(patchId: string): string {
  return `${REPOSITORY_URL}/tree/main/patches/${patchId}`;
}
