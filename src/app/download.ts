export function download(content: Uint8Array | string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** `pack.zip` upgraded to 1.21.4 becomes `pack-1.21.4.zip`. */
export function outputName(inputName: string, version: string, extension: string): string {
  return `${inputName.replace(/\.zip$/i, '')}-${version}${extension}`;
}
