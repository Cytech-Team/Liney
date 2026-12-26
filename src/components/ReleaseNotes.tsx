import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { releaseNotesMarkdown } from "../lib/release-notes";

/** GitHub-flavoured Markdown. Raw HTML and remote images are not rendered. */
export function ReleaseNotes({ value }: { value: string }) {
  return (
    <div className="release-notes-body">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={["img"]}
        components={{ a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer" /> }}
      >
        {releaseNotesMarkdown(value)}
      </Markdown>
    </div>
  );
}
