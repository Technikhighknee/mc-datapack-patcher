import { useState } from 'preact/hooks';

export function FileInput(props: { fileName?: string; onSelect: (file: File) => void }) {
  const [isDragging, setIsDragging] = useState(false);

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer?.files[0];
    if (file) props.onSelect(file);
  };

  return (
    <label
      class={`file-input${isDragging ? ' is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
    >
      <input
        type="file"
        accept=".zip,application/zip"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Clearing the value lets the same file be selected again after editing it.
          event.currentTarget.value = '';
          if (file) props.onSelect(file);
        }}
      />
      <strong>{props.fileName ?? 'Choose a datapack ZIP'}</strong>
      <span>{props.fileName ? 'Choose or drop another file' : 'or drop it here'}</span>
    </label>
  );
}
