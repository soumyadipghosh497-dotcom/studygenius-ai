import { jsPDF } from 'jspdf';
import type { ChatMessage, CollegeSubject, EducationLevel, StudyResult } from '../types/study';
import { STUDY_TOOLS } from '../types/study';

const PAGE_MARGIN_X = 18;
const PAGE_TOP = 20;
const PAGE_BOTTOM_SAFE = 276; // A4 height is 297mm; leave room for footer

const COLOR_INK: [number, number, number] = [15, 23, 42]; // slate-900
const COLOR_BODY: [number, number, number] = [51, 65, 85]; // slate-700
const COLOR_MUTED: [number, number, number] = [100, 116, 139]; // slate-500
const COLOR_BLUE: [number, number, number] = [29, 78, 216]; // blue-700
const COLOR_VIOLET: [number, number, number] = [109, 40, 217]; // violet-700
const COLOR_BORDER: [number, number, number] = [226, 232, 240]; // slate-200
const COLOR_SURFACE: [number, number, number] = [248, 250, 252]; // slate-50

function sanitizeForPdf(input: string): string {
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' -- ')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u2248/g, '~=')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u00B1/g, '+/-')
    .replace(/\u221E/g, 'infinity')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u0394/g, 'Delta ')
    .replace(/\u03B1/g, 'alpha')
    .replace(/\u03B2/g, 'beta')
    .replace(/\u03B8/g, 'theta')
    .replace(/\u03BB/g, 'lambda')
    .replace(/\u03BC/g, 'mu')
    .replace(/\u03C3/g, 'sigma')
    .replace(/\u03A3/g, 'Sum')
    .replace(/\u221A/g, 'sqrt')
    .replace(/[^\x09\x0A\x20-\x7E\xA0-\xFF]/g, '');
}

function stripInlineMarkdown(text: string): string {
  return sanitizeForPdf(
    text
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .trim()
  );
}

function buildFilename(prefix: string, topic: string): string {
  const slug = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `AI-Study-Buddy-${prefix}-${slug || 'study-sheet'}.pdf`;
}

class PdfLayoutWriter {
  doc: jsPDF;
  y: number;
  contentWidth: number;

  constructor() {
    this.doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    this.contentWidth = this.doc.internal.pageSize.getWidth() - PAGE_MARGIN_X * 2;
    this.y = PAGE_TOP;
  }

  ensureSpace(requiredMm: number) {
    if (this.y + requiredMm > PAGE_BOTTOM_SAFE) {
      this.doc.addPage();
      this.y = PAGE_TOP;
    }
  }

  newPage() {
    this.doc.addPage();
    this.y = PAGE_TOP;
  }

  addDocumentHeader(params: {
    title: string;
    toolName: string;
    subject: string;
    level: string;
    dateLabel: string;
  }) {
    const pageWidth = this.doc.internal.pageSize.getWidth();

    // Dual blue + violet header accent rule
    this.doc.setFillColor(...COLOR_BLUE);
    this.doc.rect(PAGE_MARGIN_X, 13, this.contentWidth * 0.65, 1.4, 'F');
    this.doc.setFillColor(...COLOR_VIOLET);
    this.doc.rect(
      PAGE_MARGIN_X + this.contentWidth * 0.65,
      13,
      this.contentWidth * 0.35,
      1.4,
      'F'
    );

    this.y = 21;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...COLOR_VIOLET);
    this.doc.text('AI STUDENT STUDY BUDDY', PAGE_MARGIN_X, this.y);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor(...COLOR_MUTED);
    this.doc.text(sanitizeForPdf(params.dateLabel), pageWidth - PAGE_MARGIN_X, this.y, {
      align: 'right',
    });

    this.y += 8;
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(18);
    this.doc.setTextColor(...COLOR_INK);
    const titleLines = this.doc.splitTextToSize(sanitizeForPdf(params.title), this.contentWidth);
    this.doc.text(titleLines, PAGE_MARGIN_X, this.y);
    this.y += titleLines.length * 7.2 + 1.5;

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...COLOR_MUTED);
    const meta = sanitizeForPdf(`${params.toolName}   |   ${params.subject}   |   ${params.level}`);
    this.doc.text(meta, PAGE_MARGIN_X, this.y);
    this.y += 4.5;

    this.doc.setDrawColor(...COLOR_BORDER);
    this.doc.setLineWidth(0.35);
    this.doc.line(PAGE_MARGIN_X, this.y, pageWidth - PAGE_MARGIN_X, this.y);
    this.y += 7;
  }

  addSectionHeading(text: string) {
    this.ensureSpace(16);
    this.y += 2;
    this.doc.setFont('times', 'bold');
    this.doc.setFontSize(13.5);
    this.doc.setTextColor(...COLOR_INK);
    const lines = this.doc.splitTextToSize(sanitizeForPdf(text), this.contentWidth);
    this.doc.text(lines, PAGE_MARGIN_X, this.y);
    this.y += lines.length * 5.6 + 1;

    this.doc.setDrawColor(...COLOR_BORDER);
    this.doc.setLineWidth(0.25);
    this.doc.line(PAGE_MARGIN_X, this.y, PAGE_MARGIN_X + this.contentWidth, this.y);
    this.y += 5;
  }

  addSubHeading(text: string) {
    this.ensureSpace(12);
    this.y += 1.5;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10.5);
    this.doc.setTextColor(...COLOR_BLUE);
    const lines = this.doc.splitTextToSize(sanitizeForPdf(text), this.contentWidth);
    this.doc.text(lines, PAGE_MARGIN_X, this.y);
    this.y += lines.length * 5 + 1.5;
  }

  addParagraph(text: string, options?: { indent?: number; muted?: boolean; bold?: boolean }) {
    const indent = options?.indent ?? 0;
    const width = this.contentWidth - indent;
    this.doc.setFont('helvetica', options?.bold ? 'bold' : 'normal');
    this.doc.setFontSize(10);
    this.doc.setTextColor(...(options?.muted ? COLOR_MUTED : COLOR_BODY));

    const lines = this.doc.splitTextToSize(sanitizeForPdf(text), width);
    const lineHeight = 4.9;
    for (const line of lines) {
      this.ensureSpace(lineHeight + 1);
      this.doc.text(line, PAGE_MARGIN_X + indent, this.y);
      this.y += lineHeight;
    }
    this.y += 2.2;
  }

  addBullet(text: string, marker = '-') {
    const markerOffset = 5;
    const width = this.contentWidth - markerOffset;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(10);
    this.doc.setTextColor(...COLOR_BODY);

    const lines = this.doc.splitTextToSize(sanitizeForPdf(text), width);
    const lineHeight = 4.9;
    lines.forEach((line: string, idx: number) => {
      this.ensureSpace(lineHeight + 1);
      if (idx === 0) {
        this.doc.setFont('helvetica', 'bold');
        this.doc.setTextColor(...COLOR_BLUE);
        this.doc.text(marker, PAGE_MARGIN_X, this.y);
        this.doc.setFont('helvetica', 'normal');
        this.doc.setTextColor(...COLOR_BODY);
      }
      this.doc.text(line, PAGE_MARGIN_X + markerOffset, this.y);
      this.y += lineHeight;
    });
    this.y += 1.5;
  }

  addCalloutBox(label: string, body: string) {
    const innerPad = 4;
    const width = this.contentWidth - innerPad * 2;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    const bodyLines = this.doc.splitTextToSize(sanitizeForPdf(body), width);
    const boxHeight = 9 + bodyLines.length * 4.7 + innerPad;

    this.ensureSpace(boxHeight + 4);

    this.doc.setFillColor(...COLOR_SURFACE);
    this.doc.setDrawColor(...COLOR_BORDER);
    this.doc.setLineWidth(0.3);
    this.doc.roundedRect(PAGE_MARGIN_X, this.y, this.contentWidth, boxHeight, 2, 2, 'FD');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...COLOR_VIOLET);
    this.doc.text(sanitizeForPdf(label), PAGE_MARGIN_X + innerPad, this.y + 5.5);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...COLOR_BODY);
    this.doc.text(bodyLines, PAGE_MARGIN_X + innerPad, this.y + 10.5);

    this.y += boxHeight + 4.5;
  }

  addCodeBlock(codeLines: string[]) {
    const innerPad = 3.5;
    const width = this.contentWidth - innerPad * 2;
    this.doc.setFont('courier', 'normal');
    this.doc.setFontSize(8.5);

    const wrapped: string[] = [];
    for (const raw of codeLines) {
      const split = this.doc.splitTextToSize(sanitizeForPdf(raw || ' '), width);
      wrapped.push(...split);
    }

    const lineHeight = 4.2;
    const blockHeight = wrapped.length * lineHeight + innerPad * 2;

    if (blockHeight < 180) {
      this.ensureSpace(blockHeight + 4);
      this.doc.setFillColor(241, 245, 249);
      this.doc.setDrawColor(...COLOR_BORDER);
      this.doc.roundedRect(PAGE_MARGIN_X, this.y, this.contentWidth, blockHeight, 1.5, 1.5, 'FD');
      this.doc.setTextColor(...COLOR_INK);
      let cursor = this.y + innerPad + 3;
      for (const line of wrapped) {
        this.doc.text(line, PAGE_MARGIN_X + innerPad, cursor);
        cursor += lineHeight;
      }
      this.y += blockHeight + 4;
    } else {
      for (const line of wrapped) {
        this.ensureSpace(lineHeight + 1);
        this.doc.setTextColor(...COLOR_INK);
        this.doc.text(line, PAGE_MARGIN_X + innerPad, this.y);
        this.y += lineHeight;
      }
      this.y += 3;
    }
  }

  addKeyValueRow(col1: string, col2: string, col3?: string) {
    const pad = 2.5;
    const hasThree = Boolean(col3);
    const w1 = hasThree ? this.contentWidth * 0.26 : this.contentWidth * 0.32;
    const w2 = hasThree ? this.contentWidth * 0.44 : this.contentWidth * 0.68;
    const w3 = hasThree ? this.contentWidth * 0.3 : 0;

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    const l1 = this.doc.splitTextToSize(sanitizeForPdf(col1), w1 - pad * 2);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    const l2 = this.doc.splitTextToSize(sanitizeForPdf(col2), w2 - pad * 2);

    this.doc.setFont('courier', 'normal');
    this.doc.setFontSize(8.5);
    const l3 = hasThree ? this.doc.splitTextToSize(sanitizeForPdf(col3 || '-'), w3 - pad * 2) : [];

    const maxLines = Math.max(l1.length, l2.length, l3.length, 1);
    const rowHeight = maxLines * 4.5 + pad * 2;
    this.ensureSpace(rowHeight + 2);

    const startY = this.y;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...COLOR_INK);
    this.doc.text(l1, PAGE_MARGIN_X + pad, startY + 4);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    this.doc.setTextColor(...COLOR_BODY);
    this.doc.text(l2, PAGE_MARGIN_X + w1 + pad, startY + 4);

    if (hasThree) {
      this.doc.setFont('courier', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...COLOR_BLUE);
      this.doc.text(l3, PAGE_MARGIN_X + w1 + w2 + pad, startY + 4);
    }

    this.y = startY + rowHeight;
    this.doc.setDrawColor(...COLOR_BORDER);
    this.doc.setLineWidth(0.2);
    this.doc.line(PAGE_MARGIN_X, this.y, PAGE_MARGIN_X + this.contentWidth, this.y);
    this.y += 1.5;
  }

  addMarkdownContent(markdown: string) {
    const rawLines = markdown.replace(/\r\n/g, '\n').split('\n');
    let inCodeFence = false;
    let codeBuffer: string[] = [];

    for (let i = 0; i < rawLines.length; i++) {
      const rawLine = rawLines[i];
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        if (inCodeFence) {
          this.addCodeBlock(codeBuffer);
          codeBuffer = [];
          inCodeFence = false;
        } else {
          inCodeFence = true;
          codeBuffer = [];
        }
        continue;
      }

      if (inCodeFence) {
        codeBuffer.push(rawLine);
        continue;
      }

      if (!trimmed) {
        this.y += 1.8;
        continue;
      }

      if (/^---+$|^\*\*\*+$/.test(trimmed)) {
        this.ensureSpace(6);
        this.doc.setDrawColor(...COLOR_BORDER);
        this.doc.setLineWidth(0.25);
        this.doc.line(PAGE_MARGIN_X, this.y, PAGE_MARGIN_X + this.contentWidth, this.y);
        this.y += 5;
        continue;
      }

      // Markdown table row
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const cells = trimmed
          .slice(1, -1)
          .split('|')
          .map((c) => stripInlineMarkdown(c));
        // Skip separator row |---|---|
        if (cells.every((c) => /^:?-+:?$/.test(c.replace(/\s+/g, '')))) {
          continue;
        }
        if (cells.length >= 3) {
          this.addKeyValueRow(cells[0], cells[1], cells.slice(2).join(' | '));
        } else if (cells.length === 2) {
          this.addKeyValueRow(cells[0], cells[1]);
        } else {
          this.addParagraph(cells.join(' | '));
        }
        continue;
      }

      if (trimmed.startsWith('### ')) {
        this.addSubHeading(stripInlineMarkdown(trimmed.slice(4)));
        continue;
      }
      if (trimmed.startsWith('## ')) {
        this.addSectionHeading(stripInlineMarkdown(trimmed.slice(3)));
        continue;
      }
      if (trimmed.startsWith('# ')) {
        this.addSectionHeading(stripInlineMarkdown(trimmed.slice(2)));
        continue;
      }

      if (trimmed.startsWith('> ')) {
        this.addCalloutBox('Note', stripInlineMarkdown(trimmed.slice(2)));
        continue;
      }

      const orderedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (orderedMatch) {
        this.addBullet(stripInlineMarkdown(orderedMatch[2]), orderedMatch[1]);
        continue;
      }

      const bulletMatch = trimmed.match(/^[-*+]\s+(.*)$/);
      if (bulletMatch) {
        this.addBullet(stripInlineMarkdown(bulletMatch[1]), '-');
        continue;
      }

      this.addParagraph(stripInlineMarkdown(trimmed));
    }

    if (inCodeFence && codeBuffer.length > 0) {
      this.addCodeBlock(codeBuffer);
    }
  }

  finalizeFooters(footerLeft: string) {
    const totalPages = this.doc.getNumberOfPages();
    const pageWidth = this.doc.internal.pageSize.getWidth();
    const pageHeight = this.doc.internal.pageSize.getHeight();

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      this.doc.setPage(pageNum);
      this.doc.setDrawColor(...COLOR_BORDER);
      this.doc.setLineWidth(0.25);
      this.doc.line(PAGE_MARGIN_X, pageHeight - 15, pageWidth - PAGE_MARGIN_X, pageHeight - 15);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...COLOR_MUTED);
      this.doc.text(sanitizeForPdf(footerLeft), PAGE_MARGIN_X, pageHeight - 10);
      this.doc.text(
        `Page ${pageNum} of ${totalPages}`,
        pageWidth - PAGE_MARGIN_X,
        pageHeight - 10,
        { align: 'right' }
      );
    }
  }
}

export function exportStudyResultToPdf(result: StudyResult) {
  const writer = new PdfLayoutWriter();
  const toolName = STUDY_TOOLS.find((t) => t.id === result.mode)?.name ?? 'Study Material';
  const dateLabel = new Date(result.createdAt || Date.now()).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const resolvedTitle =
    result.mcqData?.title ||
    result.examGuideData?.title ||
    result.roadmapData?.title ||
    result.revisionData?.title ||
    result.topic;

  writer.addDocumentHeader({
    title: resolvedTitle,
    toolName,
    subject: result.subject,
    level: result.level,
    dateLabel,
  });

  if (result.mode === 'mcq' && result.mcqData) {
    const letters = ['A', 'B', 'C', 'D'];
    writer.addParagraph(result.mcqData.summary);
    writer.addSectionHeading(`Practice Questions (${result.mcqData.questions.length} MCQs)`);

    result.mcqData.questions.forEach((q, idx) => {
      // Keep question stem + 4 options grouped together when possible
      writer.ensureSpace(34);
      writer.doc.setFont('helvetica', 'bold');
      writer.doc.setFontSize(10);
      writer.doc.setTextColor(...COLOR_INK);
      const qTitle = sanitizeForPdf(`${idx + 1}. ${q.question} [${q.difficulty}]`);
      const qLines = writer.doc.splitTextToSize(qTitle, writer.contentWidth);
      writer.doc.text(qLines, PAGE_MARGIN_X, writer.y);
      writer.y += qLines.length * 4.9 + 1.5;

      q.options.forEach((opt, optIdx) => {
        writer.addParagraph(`${letters[optIdx] ?? optIdx + 1}) ${opt}`, { indent: 5 });
      });
      writer.y += 1.8;
    });

    // Dedicated Answer Key section starting cleanly on a new page
    writer.newPage();
    writer.addSectionHeading('Answer Key & Explanations');
    result.mcqData.questions.forEach((q, idx) => {
      const letter = letters[q.correctIndex] ?? String(q.correctIndex + 1);
      const correctOption = q.options[q.correctIndex] ?? '';
      writer.ensureSpace(18);
      writer.addParagraph(`${idx + 1}. Correct Answer: ${letter}) ${correctOption}`, {
        bold: true,
      });
      writer.addParagraph(`Explanation: ${q.explanation}`, { indent: 4 });
    });
  } else if (result.mode === 'exam_guide' && result.examGuideData) {
    const guide = result.examGuideData;
    writer.addParagraph(guide.overview);
    if (guide.examStrategy) {
      writer.addCalloutBox('Recommended Exam Strategy', guide.examStrategy);
    }

    if (guide.studyRoadmap.length > 0) {
      writer.addSectionHeading('Structured Study Roadmap');
      guide.studyRoadmap.forEach((step, idx) => {
        writer.ensureSpace(22);
        writer.addSubHeading(`${idx + 1}. ${step.phase} (${step.duration})`);
        writer.addParagraph(step.focus);
        writer.addParagraph(`Target Deliverable: ${step.deliverable}`, { muted: true });
      });
    }

    if (guide.highYieldConcepts.length > 0) {
      writer.addSectionHeading('High-Yield Concepts & Formulas');
      guide.highYieldConcepts.forEach((item) => {
        writer.addKeyValueRow(item.concept, item.summary, item.formulaOrRule || '-');
      });
    }

    if (guide.commonMistakes.length > 0) {
      writer.addSectionHeading('Common Exam Mistakes & How to Avoid Them');
      guide.commonMistakes.forEach((item, idx) => {
        writer.ensureSpace(16);
        writer.addParagraph(`${idx + 1}. Pitfall: ${item.mistake}`, { bold: true });
        writer.addParagraph(`Fix: ${item.fix}`, { indent: 4 });
      });
    }

    if (guide.practicePrompts.length > 0) {
      writer.addSectionHeading('Practice Short-Answer Prompts & Model Outlines');
      guide.practicePrompts.forEach((item, idx) => {
        writer.ensureSpace(18);
        writer.addParagraph(`Q${idx + 1}: ${item.question}`, { bold: true });
        writer.addParagraph(`Model Outline: ${item.modelOutline}`, { indent: 4 });
      });
    }
  } else if (result.mode === 'roadmap' && result.roadmapData) {
    const roadmap = result.roadmapData;
    writer.addParagraph(roadmap.goalSummary);

    if (roadmap.prerequisites.length > 0) {
      writer.addSectionHeading('Recommended Prerequisites');
      roadmap.prerequisites.forEach((p, idx) => {
        writer.addBullet(p, `${idx + 1}.`);
      });
    }

    writer.addSectionHeading(`Week-by-Week Learning Plan (${roadmap.weeks.length} Weeks)`);
    roadmap.weeks.forEach((w) => {
      writer.ensureSpace(34);
      writer.addSubHeading(`Week ${w.week}: ${w.theme} (~${w.estimatedHours} hrs)`);
      writer.addParagraph(w.objective);
      w.topics.forEach((t) => {
        writer.addBullet(t, '-');
      });
      writer.addParagraph(`Practice Task: ${w.practiceTask}`, { indent: 3 });
      writer.addParagraph(`Weekly Milestone: ${w.milestone}`, { indent: 3, bold: true });
    });

    if (roadmap.capstone) {
      writer.addCalloutBox('Final Mastery Capstone', roadmap.capstone);
    }
  } else if (result.mode === 'revision' && result.revisionData) {
    const rev = result.revisionData;
    writer.addParagraph(rev.overview);

    if (rev.keyPoints.length > 0) {
      writer.addSectionHeading('High-Yield Summary Points');
      rev.keyPoints.forEach((pt, idx) => {
        writer.addBullet(`${pt.heading}: ${pt.detail}`, `${idx + 1}.`);
      });
    }

    if (rev.keyTerms.length > 0) {
      writer.addSectionHeading('Key Terms & Formulas');
      rev.keyTerms.forEach((item) => {
        writer.addKeyValueRow(item.term, item.definition);
      });
    }

    if (rev.recallCards.length > 0) {
      writer.addSectionHeading('Self-Test Active Recall');
      rev.recallCards.forEach((card, idx) => {
        writer.ensureSpace(16);
        writer.addParagraph(`Q${idx + 1}: ${card.question}`, { bold: true });
        writer.addParagraph(`Answer: ${card.answer}`, { indent: 4 });
      });
    }
  } else {
    writer.addMarkdownContent(result.text);
  }

  writer.finalizeFooters(`AI Student Study Buddy  |  ${result.subject} (${result.level})`);
  writer.doc.save(buildFilename(result.mode, resolvedTitle));
}

export function exportChatTranscriptToPdf(params: {
  messages: ChatMessage[];
  subject: CollegeSubject;
  level: EducationLevel;
}) {
  if (params.messages.length === 0) return;

  const writer = new PdfLayoutWriter();
  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  writer.addDocumentHeader({
    title: `${params.subject} Study Session Transcript`,
    toolName: 'AI Academic Chat',
    subject: params.subject,
    level: params.level,
    dateLabel,
  });

  params.messages.forEach((msg) => {
    if (msg.role === 'user') {
      writer.addCalloutBox(`Student Question (${msg.timestamp})`, msg.content);
    } else {
      writer.addSubHeading(`Study Buddy Tutor (${msg.timestamp})`);
      writer.addMarkdownContent(msg.content);
      writer.y += 2;
    }
  });

  writer.finalizeFooters(`AI Student Study Buddy  |  ${params.subject} Chat Transcript`);
  writer.doc.save(buildFilename('chat', `${params.subject}-transcript`));
}
