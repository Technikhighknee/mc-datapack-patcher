/** Renders text from patch metadata, where `code` is marked with backticks. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, index) =>
        // The parts of a constant text never change their order.
        index % 2 === 1 ? <code key={index}>{part}</code> : part,
      )}
    </>
  );
}
