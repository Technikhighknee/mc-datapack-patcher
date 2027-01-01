import { useState } from 'preact/hooks';
import { createIssue, issueUrl, type Problem } from '../issue.ts';

/** Set by Vite. */
declare const __REVISION__: string;

/** Prepares an issue on GitHub. Nothing leaves the browser before the user opens the link. */
export function ProblemReport({ problem }: { problem: Problem }) {
  const [description, setDescription] = useState('');
  const [includesContent, setIncludesContent] = useState(false);
  const issue = createIssue(problem, { revision: __REVISION__, description, includesContent });

  return (
    <details class="problem-report">
      <summary>Report a problem with this upgrade</summary>
      <p>
        Also tell us if the upgrade was reported as successful, but the datapack does not work as
        before.
      </p>
      <label>
        What went wrong?
        <textarea
          rows={3}
          value={description}
          onInput={(event) => setDescription(event.currentTarget.value)}
        />
      </label>
      <label class="checkbox">
        <input
          type="checkbox"
          checked={includesContent}
          onChange={(event) => setIncludesContent(event.currentTarget.checked)}
        />
        Include the messages of the patcher. They contain file names and parts of your datapack,
        which everyone can read then.
      </label>
      <p>This text is sent to GitHub when you continue:</p>
      <pre>{issue.body}</pre>
      <p>
        <a class="button" href={issueUrl(issue)} target="_blank" rel="noopener noreferrer">
          Continue on GitHub
        </a>
      </p>
      <p class="note">
        You need a GitHub account and can change the text there. The issue is not published before
        you submit it. Your datapack is not attached.
      </p>
    </details>
  );
}
