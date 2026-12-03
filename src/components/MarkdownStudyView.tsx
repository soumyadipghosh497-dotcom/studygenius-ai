import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownStudyViewProps {
  content: string;
}

export function MarkdownStudyView({ content }: MarkdownStudyViewProps) {
  return (
    <article className="study-prose max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </article>
  );
}
