export type WorkspaceTab =
  | 'chat'
  | 'notes'
  | 'mcq'
  | 'exam_guide'
  | 'roadmap'
  | 'explain'
  | 'revision';

export type GeneratorMode = Exclude<WorkspaceTab, 'chat'>;

export type CollegeSubject =
  | 'Mathematics'
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'Computer Science'
  | 'Engineering';

export type EducationLevel =
  | 'Undergraduate'
  | 'Postgraduate'
  | 'Freshman / Intro'
  | 'Senior / Honors'
  | 'Exam Prep';

export type QuizDifficulty = 'Easy' | 'Mixed' | 'Medium' | 'Hard';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface McqQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
}

export interface McqData {
  title: string;
  summary: string;
  questions: McqQuestion[];
}

export interface ExamGuideData {
  title: string;
  overview: string;
  examStrategy: string;
  studyRoadmap: Array<{
    phase: string;
    duration: string;
    focus: string;
    deliverable: string;
  }>;
  highYieldConcepts: Array<{
    concept: string;
    summary: string;
    formulaOrRule: string;
  }>;
  commonMistakes: Array<{
    mistake: string;
    fix: string;
  }>;
  practicePrompts: Array<{
    question: string;
    modelOutline: string;
  }>;
}

export interface RevisionPoint {
  heading: string;
  detail: string;
}

export interface RevisionTerm {
  term: string;
  definition: string;
}

export interface RecallCard {
  question: string;
  answer: string;
}

export interface RevisionData {
  title: string;
  overview: string;
  keyPoints: RevisionPoint[];
  keyTerms: RevisionTerm[];
  recallCards: RecallCard[];
}

export interface RoadmapWeek {
  week: number;
  theme: string;
  objective: string;
  topics: string[];
  practiceTask: string;
  milestone: string;
  estimatedHours: number;
}

export interface RoadmapData {
  title: string;
  goalSummary: string;
  prerequisites: string[];
  weeks: RoadmapWeek[];
  capstone: string;
}

export interface StudyResult {
  mode: GeneratorMode;
  subject: string;
  level: EducationLevel;
  topic: string;
  text: string;
  mcqData?: McqData;
  examGuideData?: ExamGuideData;
  roadmapData?: RoadmapData;
  revisionData?: RevisionData;
  createdAt: string;
}

export interface HistoryEntry extends StudyResult {
  id: string;
}

export interface StudyToolConfig {
  id: WorkspaceTab;
  index: string;
  name: string;
  shortDesc: string;
  workspaceTitle: string;
  workspaceDescription: string;
  topicLabel: string;
  topicPlaceholder: string;
  buttonLabel: string;
  samplePrompts: Array<{
    subject: CollegeSubject;
    level: EducationLevel;
    topic: string;
  }>;
}

export const COLLEGE_SUBJECTS: CollegeSubject[] = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'Engineering',
];

export const EDUCATION_LEVELS: EducationLevel[] = [
  'Undergraduate',
  'Freshman / Intro',
  'Senior / Honors',
  'Postgraduate',
  'Exam Prep',
];

export const MCQ_COUNTS = [10, 20, 50] as const;

export const ROADMAP_WEEKS = [4, 6, 8, 12] as const;

export const WEEKLY_HOURS_OPTIONS = [5, 8, 12, 15] as const;

export const QUIZ_DIFFICULTIES: QuizDifficulty[] = [
  'Easy',
  'Mixed',
  'Medium',
  'Hard',
];

export const CHAT_STARTERS: Record<CollegeSubject, string[]> = {
  Mathematics: [
    'Explain why eigenvalues of a symmetric real matrix are always real, with a 2x2 example.',
    'How do I decide whether to use integration by parts vs. u-substitution?',
  ],
  Physics: [
    'Walk through the difference between conservative and non-conservative forces using work-energy theorem.',
    'Explain Maxwell’s displacement current and why Ampere’s law needed it.',
  ],
  Chemistry: [
    'Compare SN1 and SN2 reaction mechanisms, stereochemistry, and solvent preferences.',
    'How does Le Chatelier’s principle predict shifts when pressure and temperature change?',
  ],
  Biology: [
    'Compare DNA replication in prokaryotes vs. eukaryotes, including key enzymes.',
    'How does the Bohr effect improve oxygen delivery to active muscle tissue?',
  ],
  'Computer Science': [
    'Explain the trade-offs between B-Trees and Hash Indexes in relational databases.',
    'Why does Dijkstra’s algorithm fail with negative edge weights while Bellman-Ford succeeds?',
  ],
  Engineering: [
    'Explain the first and second laws of thermodynamics in the context of a Carnot heat engine.',
    'How do Bode plots help evaluate gain margin and phase margin in control systems?',
  ],
};

export const STUDY_TOOLS: StudyToolConfig[] = [
  {
    id: 'chat',
    index: '01',
    name: 'AI Chat',
    shortDesc: 'Ask multi-turn academic questions and get step-by-step tutoring.',
    workspaceTitle: 'AI Academic Chat',
    workspaceDescription:
      'Have a back-and-forth study conversation with clear explanations, formulas, and worked examples.',
    topicLabel: 'Ask a Question',
    topicPlaceholder: 'Ask any question about your coursework...',
    buttonLabel: 'Send Message',
    samplePrompts: [
      {
        subject: 'Computer Science',
        level: 'Undergraduate',
        topic:
          'Explain virtual memory page tables and why a TLB drastically reduces memory latency.',
      },
      {
        subject: 'Mathematics',
        level: 'Undergraduate',
        topic: 'Walk through solving a second-order linear homogeneous differential equation.',
      },
    ],
  },
  {
    id: 'notes',
    index: '02',
    name: 'Short Notes',
    shortDesc: 'Generate concise, structured, exam-ready college study notes.',
    workspaceTitle: 'Short Notes Generator',
    workspaceDescription:
      'Convert any lecture topic into scannable notes with definitions, formulas, tables, and exam pitfalls.',
    topicLabel: 'Topic for Short Notes',
    topicPlaceholder:
      'e.g. ACID properties and isolation levels in database management systems',
    buttonLabel: 'Generate Short Notes',
    samplePrompts: [
      {
        subject: 'Computer Science',
        level: 'Undergraduate',
        topic: 'ACID properties and transaction isolation levels in relational databases',
      },
      {
        subject: 'Chemistry',
        level: 'Undergraduate',
        topic: 'Chemical kinetics: rate laws, Arrhenius equation, and catalysis',
      },
    ],
  },
  {
    id: 'mcq',
    index: '03',
    name: 'MCQ Generator',
    shortDesc: 'Build 10, 20, or 50 multiple-choice practice questions with answers.',
    workspaceTitle: 'MCQ Exam Generator',
    workspaceDescription:
      'Create 10, 20, or 50 four-option MCQs with interactive grading, explanations, and answer keys.',
    topicLabel: 'Exam Topic or Unit',
    topicPlaceholder:
      'e.g. Operating Systems: process scheduling, deadlocks, and memory paging',
    buttonLabel: 'Generate MCQs',
    samplePrompts: [
      {
        subject: 'Computer Science',
        level: 'Undergraduate',
        topic: 'Operating Systems: CPU scheduling, synchronization, deadlocks, and paging',
      },
      {
        subject: 'Biology',
        level: 'Undergraduate',
        topic: 'Cell signaling, mitosis, meiosis, and Mendelian genetics',
      },
    ],
  },
  {
    id: 'exam_guide',
    index: '04',
    name: 'Exam Prep Guide',
    shortDesc: 'Create a phased study roadmap, formula sheet, and practice prompts.',
    workspaceTitle: 'Exam Preparation Guide',
    workspaceDescription:
      'Generate a structured midterm or final prep blueprint with study phases, high-yield rules, and model outlines.',
    topicLabel: 'Course Unit or Exam Syllabus',
    topicPlaceholder:
      'e.g. Calculus II Midterm: integration techniques, Taylor series, and polar coordinates',
    buttonLabel: 'Create Exam Guide',
    samplePrompts: [
      {
        subject: 'Mathematics',
        level: 'Undergraduate',
        topic: 'Calculus II Midterm: integration techniques, infinite series, and Taylor polynomials',
      },
      {
        subject: 'Engineering',
        level: 'Undergraduate',
        topic: 'Thermodynamics Final: First & Second Laws, entropy, and Rankine/Brayton cycles',
      },
    ],
  },
  {
    id: 'roadmap',
    index: '05',
    name: 'Roadmap',
    shortDesc: 'Generate a week-by-week learning plan tailored to your goal.',
    workspaceTitle: 'Week-by-Week Study Roadmap',
    workspaceDescription:
      'Turn a semester goal, exam target, or skill into a structured weekly plan with topics, practice tasks, and milestones.',
    topicLabel: 'Learning Goal',
    topicPlaceholder:
      'e.g. Master Data Structures & Algorithms from arrays to dynamic programming in time for internship interviews',
    buttonLabel: 'Generate Roadmap',
    samplePrompts: [
      {
        subject: 'Computer Science',
        level: 'Undergraduate',
        topic:
          'Master Data Structures & Algorithms from linked lists and trees to graph algorithms and dynamic programming',
      },
      {
        subject: 'Physics',
        level: 'Undergraduate',
        topic:
          'Build strong mastery of Electromagnetism from Gauss’s Law to Maxwell’s equations before finals',
      },
    ],
  },
  {
    id: 'explain',
    index: '06',
    name: 'Explain Topic',
    shortDesc: 'Simplify tough theories with analogies and worked examples.',
    workspaceTitle: 'Explain Difficult Topics',
    workspaceDescription:
      'Break down complex college topics from first principles with intuitive analogies and misconception checks.',
    topicLabel: 'Concept to Explain',
    topicPlaceholder: 'e.g. Fourier transforms — how signals move from time domain to frequency domain',
    buttonLabel: 'Explain Topic',
    samplePrompts: [
      {
        subject: 'Engineering',
        level: 'Undergraduate',
        topic: 'Fourier Transform intuition: decomposing time-domain signals into frequencies',
      },
      {
        subject: 'Physics',
        level: 'Undergraduate',
        topic: 'Time dilation and length contraction in special relativity',
      },
    ],
  },
  {
    id: 'revision',
    index: '07',
    name: 'Quick Revision',
    shortDesc: 'High-yield review sheets with flip-to-reveal self-test cards.',
    workspaceTitle: 'Quick Revision Sheet',
    workspaceDescription:
      'Condense an entire chapter into high-yield bullet points, essential terms, and active-recall cards.',
    topicLabel: 'Chapter or Topic to Revise',
    topicPlaceholder: 'e.g. Cellular respiration: glycolysis, Krebs cycle, oxidative phosphorylation',
    buttonLabel: 'Create Revision Sheet',
    samplePrompts: [
      {
        subject: 'Biology',
        level: 'Undergraduate',
        topic: 'Cellular respiration: glycolysis, citric acid cycle, and electron transport chain',
      },
      {
        subject: 'Chemistry',
        level: 'Undergraduate',
        topic: 'Electrochemistry: galvanic cells, Nernst equation, and electrolysis',
      },
    ],
  },
];
