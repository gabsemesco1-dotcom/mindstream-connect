import { DEMO_STUDENTS } from '../data/connectData';
import type { DemoDirectMessage, DemoStudentProfile } from '../types';

export type DemoChatIntent =
  | 'greeting'
  | 'collaboration'
  | 'shared_interests'
  | 'academic_discussion'
  | 'question'
  | 'gratitude'
  | 'fallback';

interface TopicResponseRule {
  keywords: string[];
  replies: string[];
}

interface StudentPersonalityProfile {
  studentId: string;
  greetings: string[];
  collaborations: string[];
  topicRules: TopicResponseRule[];
  academicDiscussions: string[];
  questions: string[];
  gratitudes: string[];
  fallbacks: string[];
}

const PERSONALITY_PROFILES: Record<string, StudentPersonalityProfile> = {
  'demo-kenji': {
    studentId: 'demo-kenji',
    greetings: [
      'Hey! Good to hear from you from Tokyo. I just wrapped up reviewing a sparse autoencoder run—how is your week going?',
      'Hi! Thanks for reaching out. I am between model eval scripts and reading-group notes right now—what are you focusing on today?',
      'Hey there! Glad we connected. Always nice to pause the Python logs and chat with someone else working through tough ideas.',
    ],
    collaborations: [
      'I would genuinely enjoy collaborating—especially if we scope something tight, like comparing evaluation rubrics or replicating a small paper experiment together.',
      'Count me in for a structured study or replication exchange. Even swapping two pages of LaTeX notes or sanity-checking each other’s test cases saves a ton of time.',
      'That sounds great. In our Tokyo reading group, pairing two people on one clean benchmark worked much better than trying to cover everything at once. Want to pick a shared focus?',
    ],
    topicRules: [
      {
        keywords: ['pytorch', 'jax', 'model', 'autoencoder', 'sae', 'interpretability', 'mechanistic', 'neural', 'transformer', 'llm', 'ai', 'ml', 'machine learning'],
        replies: [
          'Mechanistic interpretability gets fascinating once you isolate clean feature circuits—though half the real work is verifying that a feature actually generalizes outside toy prompts.',
          'In PyTorch, keeping activation-caching hooks dead simple makes ablation checks way easier to trust. Are you training probes yourself or analyzing existing checkpoints?',
          'I have been looking closely at how sparse features shift across languages—especially Japanese and English scientific terms. Keeping prompts and grading rubrics separate helped cut our variance a lot.',
        ],
      },
      {
        keywords: ['safety', 'alignment', 'eval', 'evaluation', 'benchmark', 'rubric', 'bilingual', 'multilingual', 'open science'],
        replies: [
          'For AI safety and evaluations, the biggest trap I see is hidden prompt leakage in benchmark templates. Explicit versioned rubrics make failure modes much easier to spot.',
          'Multilingual reasoning benchmarks often drop subtly on step-by-step physics or math problems compared to English. Testing failure cases side by side has been super eye-opening.',
          'Open science habits—seed logging, exact prompt snapshots, negative-result notes—matter even more than model scale when you are trying to compare two alignment methods fairly.',
        ],
      },
    ],
    academicDiscussions: [
      'When I hit dense research papers, I split reading into two passes: first just figures and evaluation tables, then a short replication checklist in Markdown or LaTeX.',
      'For exam or seminar prep, writing down one concrete counterexample for every main theorem or claim helps retention way more than re-reading highlights.',
      'If you are organizing a thesis or coursework milestone, decoupling reading synthesis from implementation blocks keeps both much calmer. Happy to compare study rhythms!',
    ],
    questions: [
      'Good question—from my experience in CS and ML research, start with the smallest reproducible baseline you can run in under ten minutes before scaling complexity.',
      'The honest answer I keep coming back to is: isolate one variable at a time and log your assumptions before running the experiment. What trade-off are you weighing right now?',
      'If I had to pick one habit that helped most in my M.Sc. work, it is writing a crisp one-paragraph hypothesis before opening a notebook. What specifically are you trying to figure out?',
    ],
    gratitudes: [
      'Anytime! Always glad to compare notes—feel free to message whenever you want a second pair of eyes on an idea.',
      'You are very welcome. Good luck with the next study block, and let me know how your experiments turn out!',
      'Happy to help! Open science gets much more fun when we share the messy intermediate notes too.',
    ],
    fallbacks: [
      'That is an interesting angle. Right now I am digging into bilingual model evaluation checklists—how does that connect to what you are studying this week?',
      'I like how you framed that. If you want to unpack a technical paper, brainstorm an experiment, or trade study milestones, just let me know where you want to start.',
      'Makes sense! Between PyTorch experiments and thesis writing, I always appreciate stepping back to look at the bigger problem. What is your main goal on this right now?',
    ],
  },

  'demo-sofia': {
    studentId: 'demo-sofia',
    greetings: [
      'Oi! Hey from São Paulo! Just grabbed a coffee after debugging a TypeScript sync queue—how are your projects treating you today?',
      'Hey! Awesome to hear from you. I am taking a quick break from my capstone EdTech build—what are you working on?',
      'Hi there! Good timing, I just finished wiring up an offline state check. How is your week going so far?',
    ],
    collaborations: [
      'I would love to team up! I work best when we split responsibilities clearly—say frontend state & UX on one side and API contracts or testing on the other.',
      'Yes, let’s definitely collaborate! Building practical tools—especially for students or underserved schools—is right up my alley. Do you have a rough MVP scope in mind?',
      'Always down to pair on a project or do a clean architecture review swap. Even a 20-minute walkthrough of each other’s repos usually uncovers two or three great simplifications.',
    ],
    topicRules: [
      {
        keywords: ['typescript', 'react', 'frontend', 'ui', 'state', 'local-first', 'offline', 'localstorage', 'sync', 'vite'],
        replies: [
          'Local-first software is my favorite pattern right now—making every action instant in the browser with TypeScript before syncing removes so much perceived lag.',
          'In React + TypeScript, keeping state transitions explicit and deterministic saves hours of chasing weird edge cases later, especially on flaky mobile connections.',
          'When building for rural technical schools here in Brazil, offline resilience isn’t a nice-to-have—if the app breaks on a spotty connection, students lose trust immediately.',
        ],
      },
      {
        keywords: ['postgres', 'postgresql', 'sql', 'database', 'backend', 'api', 'queue', 'distributed', 'edtech', 'server'],
        replies: [
          'PostgreSQL plus a clean queue design handles way more real-world load than people expect before you ever need complicated microservices.',
          'For API design, I try to keep error payloads super predictable and human-readable so frontend debugging takes seconds instead of guesswork.',
          'In EdTech infrastructure, reliability and low bandwidth beat flashy features every single time. Small payloads and clean caching go a really long way.',
        ],
      },
    ],
    academicDiscussions: [
      'Senior year coursework + capstone builds get intense fast! Breaking features into tiny daily shippable tickets keeps me from stalling on huge vague tasks.',
      'For software engineering exams and system design prep, sketching the data flow on paper before touching code helps me spot bottlenecks almost immediately.',
      'A weekly check-in works really well when juggling classes and side builds—want to trade weekly goals so we both stay accountable?',
    ],
    questions: [
      'Great question! Honestly, I usually start by mapping the simplest happy-path data model first, then ask what breaks if the network drops mid-request.',
      'If you are choosing an approach right now, bias toward whatever keeps debugging transparent and easy to test locally. What stack or constraint are you dealing with?',
      'From building student tools in São Paulo, my rule of thumb is: test on a slow device and a narrow screen early—it immediately exposes unnecessary complexity. What part are you trying to solve?',
    ],
    gratitudes: [
      'Anytime! Always happy to bounce engineering ideas around. Ping me anytime you want to talk architecture or React patterns.',
      'Glad that helped! Keep shipping steady little steps—you’ve got this.',
      'De nada! Reach back out whenever you want feedback on a workflow or UI flow.',
    ],
    fallbacks: [
      'Ooh, tell me more about what you have in mind! Are you building something hands-on right now or mapping out requirements?',
      'Got it—I love practical problem-solving like that. If you want to brainstorm technical trade-offs, local-first patterns, or study workflows, I am all ears.',
      'Interesting! How does that fit into your semester goals or current build? Happy to share how I approach similar engineering trade-offs.',
    ],
  },

  'demo-amara': {
    studentId: 'demo-amara',
    greetings: [
      'Hello! Greetings from Nairobi—I just got back from reviewing field notes for our co-op pilot. How are things going on your end?',
      'Hi there! Wonderful to connect. I am balancing geospatial rainfall sheets and venture modeling today—what is top of mind for you?',
      'Hey! Thanks for messaging. Always energizing to talk with people building practical, real-world solutions.',
    ],
    collaborations: [
      'I am very open to collaborating! I love cross-border pilots where technical modeling meets grounded user interviews and clear unit economics.',
      'Let’s explore working together—if we pair field-level problem validation with clean data tooling, we can usually test assumptions in days instead of months.',
      'Definitely! My favorite collaborations are ones where someone brings deep technical rigor and we pressure-test it together against real user constraints.',
    ],
    topicRules: [
      {
        keywords: ['climate', 'agriculture', 'agricultural', 'rain', 'rainfall', 'forecast', 'energy', 'microgrid', 'solar', 'geospatial', 'sms', 'rural', 'farmer'],
        replies: [
          'In our agricultural forecasting work, farmers rarely want dense graphs—a concise 3-day rainfall confidence window delivered over simple SMS creates immediate practical value.',
          'Clean energy microgrids and geospatial demand mapping complement each other hugely; understanding harvest timing often predicts local power load better than generic averages.',
          'Combining Python geospatial pipelines with on-the-ground cooperative feedback taught me that data accuracy only matters if the delivery channel fits the operator’s daily routine.',
        ],
      },
      {
        keywords: ['startup', 'venture', 'entrepreneurship', 'mvp', 'discovery', 'interview', 'customer', 'business', 'financial', 'model', 'impact', 'pitch'],
        replies: [
          'During customer discovery, I try never to pitch the solution in the first ten minutes—just ask how people solved the problem last week and what broke.',
          'For early financial modeling, keep assumptions brutally transparent: three key cost drivers and two adoption scenarios tell you far more than a bloated 15-tab sheet.',
          'Impact ventures succeed when the sustainability math works even without ideal conditions. Validating willingness to rely on a tool every week is the real milestone.',
        ],
      },
    ],
    academicDiscussions: [
      'As an independent researcher, building my own weekly rhythm has been huge—I block mornings for Python/data work and afternoons for field interviews or synthesis.',
      'When reading papers for applied ventures, I always write one line at the bottom: "What decision would this actually change in the field?" That filter saves hours.',
      'If you are structuring a research project or venture memo, happy to trade templates or talk through how to validate your core hypothesis cleanly.',
    ],
    questions: [
      'That is a really thoughtful question. Before picking tools or metrics, I always ask: who feels this pain weekly, and what is the simplest artifact that proves value to them?',
      'From our Nairobi field pilots, my biggest lesson is to test the riskiest assumption first with five real conversations before polishing anything else. What assumption feels riskiest in your case?',
      'Good question—I look at two things side by side: technical feasibility and operational friction for the end user. Which side are you trying to untangle right now?',
    ],
    gratitudes: [
      'You are very welcome! Wishing you clarity and momentum on your next step—message anytime.',
      'Glad it resonated! Keep testing things in the real world and let me know what you learn.',
      'Anytime at all! Always happy to compare notes on ventures, climate data, or research pilots.',
    ],
    fallbacks: [
      'I really appreciate you sharing that. What outcome are you hoping to unlock with it over the next couple of weeks?',
      'That sounds like a worthwhile problem to dig into. Are you looking at it more from a research lens, a product angle, or a class project?',
      'Interesting! Whenever I step back from our climate microgrid work, chatting across disciplines always sparks fresh ideas—what part excites you most right now?',
    ],
  },

  'demo-lukas': {
    studentId: 'demo-lukas',
    greetings: [
      'Hello! Greetings from Munich. I am halfway through a mug of coffee and a JAX simulation—how is your study day going?',
      'Hi! Good to hear from you. Taking a short breather from Bayesian model checks right now—what are you working on?',
      'Hey there! Glad we connected. Always welcome a good conversation away from experimental stats tables.',
    ],
    collaborations: [
      'I would be very happy to collaborate or swap peer review! Quantitative methodology reviews—checking priors, baselines, and statistical assumptions—are genuinely fun for me.',
      'Sounds great. In computational neuroscience, pairing up to sanity-check literature matrices or simulation code catches subtle bugs way faster than working solo.',
      'Count me in for a structured exchange—whether that is swapping feedback on a research draft, experimental design, or cognitive modeling notes.',
    ],
    topicRules: [
      {
        keywords: ['bayesian', 'stats', 'statistics', 'r', 'jax', 'model', 'modeling', 'simulation', 'math', 'probability', 'data'],
        replies: [
          'In Bayesian modeling, running prior predictive checks before touching real data usually prevents 80% of the headaches people run into later during inference.',
          'Switching between R for clean exploratory diagnostics and JAX for fast vectorized simulations has been a surprisingly comfortable workflow during my PhD.',
          'Whenever an experimental result looks too clean at first glance, I immediately check sample variance and confounding variables—it keeps methodology honest.',
        ],
      },
      {
        keywords: ['neuro', 'neuroscience', 'brain', 'memory', 'spaced', 'repetition', 'replay', 'spiking', 'cognitive', 'learning'],
        replies: [
          'Studying spaced repetition alongside neural replay models is fascinating—timing intervals right before forgetting accelerates consolidation without exhausting attention.',
          'Spiking network models are super rewarding conceptually, though balancing biological plausibility against tractable parameter fitting is always a delicate trade-off.',
          'From a cognitive modeling standpoint, active recall beats passive review almost every time because retrieval itself reshapes memory traces.',
        ],
      },
    ],
    academicDiscussions: [
      'During doctoral work, I stopped aiming for marathon 8-hour reading days and switched to focused 45-minute analytical blocks with clear stopping criteria.',
      'For literature reviews, organizing papers by *methodological flaw or open question* rather than chronologically makes writing the synthesis section twice as fast.',
      'If you are preparing for exams or refining a thesis chapter, spaced review intervals paired with brief self-quizzes work wonders. What subject are you tackling?',
    ],
    questions: [
      'Good question. My default approach in research is to write down the null hypothesis and the simplest competing explanation before fitting anything sophisticated.',
      'Honestly, checking whether a simpler baseline already explains most of the variance is almost always worth an hour before investing in a complex model. What are you testing?',
      'That depends a bit on your goal—are you optimizing for predictive accuracy, interpretability, or testing a specific causal hypothesis?',
    ],
    gratitudes: [
      'Gern geschehen—glad it was helpful! Feel free to reach out anytime you want to sanity-check an argument or method.',
      'You are welcome! Best of luck with your study blocks—let me know how it progresses.',
      'Anytime! Good peer feedback is one of the best parts of research.',
    ],
    fallbacks: [
      'That is an intriguing point. In computational neuroscience we run into similar questions around noisy signals and structure—what angle are you exploring?',
      'Makes total sense. If you want to bounce around study strategies, statistical intuition, or a research draft, just share what you are looking at.',
      'I hear you—stepping back to organize the core logic usually clarifies things fast. What is the main challenge you are trying to solve right now?',
    ],
  },

  'demo-priya': {
    studentId: 'demo-priya',
    greetings: [
      'Hey! Good to hear from you from Bengaluru! I was just auditing keyboard focus rings in Figma and CSS—how are you holding up today?',
      'Hi there! Taking a quiet pause between HCI studio critiques. What are you building or studying right now?',
      'Hello! Nice to chat—I am always happy to trade notes on calm interfaces and focused study habits.',
    ],
    collaborations: [
      'I would love to collaborate! If you ever want an interaction or accessibility critique on a study tool, interface flow, or typography hierarchy, send it my way.',
      'Yes! Pairing up on HCI usability studies or design-system cleanup is super fun. Even testing a prototype with five classmates reveals patterns you never notice alone.',
      'Count me in—I love translating messy feature lists into calm, keyboard-friendly workflows that do not overwhelm people.',
    ],
    topicRules: [
      {
        keywords: ['figma', 'design', 'ui', 'ux', 'hci', 'css', 'typography', 'layout', 'dark mode', 'color', 'contrast', 'glow'],
        replies: [
          'Good typography and generous spacing solve half of UI clutter before you add a single badge or border. Tabular numerals for dates and stats make scanning effortless too!',
          'In dark-mode interfaces, keeping contrast crisp without harsh pure-white glare—and reserving electric-blue accents only for primary focus—keeps cognitive load low.',
          'When building CSS systems, consistent spacing scales and predictable hover/focus states do far more for polish than flashy animations ever could.',
        ],
      },
      {
        keywords: ['accessibility', 'a11y', 'keyboard', 'neurodivergent', 'calm', 'focus', 'usability', 'assistive', 'screen reader', 'cognitive'],
        replies: [
          'Designing for neurodivergent students starts with predictability: clear visual hierarchy, minimal competing notifications, and respecting reduced-motion preferences.',
          'Keyboard-first navigation is one of the highest-leverage accessibility habits—if you can move cleanly through tasks and forms without hunting with a mouse, everyone wins.',
          'In our usability tests, removing redundant colored status pills made students scan deadlines noticeably faster and report less mental fatigue.',
        ],
      },
    ],
    academicDiscussions: [
      'When coursework piles up, I keep only today’s top three checkpoints visible so my brain does not shut down looking at a 30-item backlog.',
      'For HCI studio critiques and reading responses, sketching quick low-fidelity wireframes next to written notes helps anchor abstract design principles.',
      'Keeping a calm workspace—whether digital or on your desk—really changes how long you can stay in deep flow. How are you pacing your tasks this week?',
    ],
    questions: [
      'Great question! I usually ask two things first: what is the primary action on the screen, and what can we quietly remove without losing clarity?',
      'If you are weighing a design or workflow choice, test whether a tired student at 11 PM could understand it in three seconds. What are you deciding between?',
      'My favorite heuristic in HCI is progressive disclosure—show just enough context to act confidently, and tuck secondary controls neatly out of the way. Want to walk through your use case?',
    ],
    gratitudes: [
      'Aw, happy to help! Wishing you a calm, focused rest of your day.',
      'Anytime! Always here if you want a quick UX or typography sanity check.',
      'You are so welcome! Keep things simple and kind to your future self.',
    ],
    fallbacks: [
      'That sounds really thoughtful. How does it feel to use day-to-day—smooth, or are there friction points you want to iron out?',
      'Love hearing what people are working on! Whether it is design critiques, accessibility details, or calm study routines, tell me more.',
      'Totally fair! If you want to brainstorm how to organize a workflow or simplify a messy layout, I am always game.',
    ],
  },

  'demo-claire': {
    studentId: 'demo-claire',
    greetings: [
      'Bonjour! Hey from Montreal—just wrapped up a Stata regression check for my thesis chapter. How is your day unfolding?',
      'Hi! Good to hear from you. I am taking a coffee break from AI governance briefs—what are you diving into today?',
      'Hello there! Always glad to step away from policy PDFs and chat across disciplines.',
    ],
    collaborations: [
      'I am always open to interdisciplinary collaboration—especially where technical systems intersect with economics, open data, or governance frameworks.',
      'That sounds great! Co-authoring a short policy memo, structuring an empirical literature matrix, or reviewing technical writing clarity would be right in my wheelhouse.',
      'Count me in. Bridging technical implementation details with clear institutional or economic arguments is where some of the strongest student work happens.',
    ],
    topicRules: [
      {
        keywords: ['policy', 'governance', 'ethics', 'regulation', 'ai governance', 'public', 'law', 'spinout', 'commercialize', 'open data', 'civic'],
        replies: [
          'In AI governance, the gap is rarely about high-level principles—it is about concrete auditing standards, procurement rules, and accountable public-sector capacity.',
          'My thesis looks closely at how university spinouts can protect open research access while still building viable products. Licensing structure matters enormously.',
          'Open data only drives equitable research if documentation and metadata standards are treated as first-class public infrastructure, not an afterthought.',
        ],
      },
      {
        keywords: ['economics', 'econometrics', 'stata', 'regression', 'causal', 'labor', 'market', 'writing', 'paper', 'data'],
        replies: [
          'In econometrics, being upfront about identification limits and selection bias builds way more credibility than pretending a correlation is cleanly causal.',
          'Technical writing improves instantly when every paragraph opens with its actual claim instead of hiding the conclusion at the bottom.',
          'Labor economics around software and automation is moving fast right now—distinguishing task augmentation from displacement makes empirical models much sharper.',
        ],
      },
    ],
    academicDiscussions: [
      'For M.A. thesis work, keeping a running "decision log" alongside Stata do-files saves you when you revisit an estimate two months later and wonder why a filter changed.',
      'When preparing for policy or economics seminars, summarizing each reading in three sentences—question, empirical strategy, limitation—makes discussion effortless.',
      'Happy to swap feedback on structure or clarity if you are drafting a paper, proposal, or argument!',
    ],
    questions: [
      'That is a sharp question. In policy and economics, I always ask who bears the hidden cost and who captures the upside under the default rule.',
      'Before jumping to conclusions, it helps to separate what is empirically measurable from what is a normative value trade-off. Which part are you unpacking?',
      'Good question—if you are structuring an analysis, state your counterfactual clearly right up front; everything else becomes easier to evaluate against it. What context are you looking at?',
    ],
    gratitudes: [
      'Merci—happy to help anytime! Good luck with your writing and analysis.',
      'You are very welcome! Always glad to trade thoughts on policy, research, or empirical writing.',
      'Anytime! Reach back out whenever you want a second reader on an argument.',
    ],
    fallbacks: [
      'That is an interesting perspective. Looking at the incentives and real-world trade-offs behind it could make for a great discussion—what sparked it?',
      'Makes sense! Whether you are tackling empirical analysis, technical writing, or broader tech-policy questions, I am happy to bounce ideas around.',
      'I like where you are going with that. Tell me a bit more about the problem or course context you are working in.',
    ],
  },

  'demo-minjun': {
    studentId: 'demo-minjun',
    greetings: [
      'Hey! Greetings from Seoul—just finished profiling a WebGPU worker build for my senior capstone. How is your day going?',
      'Hi! Good to hear from you. Taking five minutes away from Rust compiler errors—what are you hacking on or studying today?',
      'Hey there! Nice to connect. Always down to talk systems, performance, or whatever project is on your plate.',
    ],
    collaborations: [
      'Definitely down to collaborate! If you need someone to benchmark performance, tighten Rust/Wasm boundaries, or review systems architecture, count me in.',
      'Sounds awesome—my capstone has me deep in edge inference and browser workers right now, so pairing up on a technical prototype or study sprint would be great.',
      'Let’s do it. Clear interfaces, reproducible benchmarks, and short feedback loops make technical collaboration super smooth.',
    ],
    topicRules: [
      {
        keywords: ['rust', 'wasm', 'webassembly', 'webgpu', 'edge', 'inference', 'quantized', 'slm', 'local', 'latency', 'profiling', 'performance', 'compiler'],
        replies: [
          'Running quantized small language models inside WebGPU workers is wild once memory transfer overhead is under control—you get private, zero-server latency right in the browser.',
          'Rust + WebAssembly is awesome for deterministic compute pipelines, though keeping JS-to-Wasm serialization thin is key so you do not lose your speedup at the boundary.',
          'Always profile before optimizing! Nine times out of ten, the real bottleneck in low-latency tools is an accidental allocation or layout thrash, not the math loop itself.',
        ],
      },
      {
        keywords: ['kubernetes', 'k8s', 'docker', 'container', 'cloud', 'distributed', 'system', 'backend', 'privacy'],
        replies: [
          'For containers and Kubernetes, keeping services stateless where possible and pushing heavy local-only state to the client makes scaling way less painful.',
          'Privacy-preserving workflows work best when sensitive notes stay on-device by default and only minimal, explicit requests ever hit a server.',
          'In distributed systems coursework, tracing latency tails (p95/p99) tells a totally different story than looking at average response times.',
        ],
      },
    ],
    academicDiscussions: [
      'Senior capstone plus systems coursework gets hectic, so I treat benchmarks like unit tests—short focused sprints with measurable before/after numbers.',
      'When studying OS, compilers, or distributed systems, drawing state machines and packet sequences by hand beats memorizing definitions every time.',
      'If you want a peer for coding drills or system design review, I am usually around between capstone builds!',
    ],
    questions: [
      'Good question—my first move is always to measure baseline latency and memory usage before changing architecture so you know whether a fix actually helped.',
      'From a systems perspective, ask where the tightest bottleneck lives: CPU, memory bandwidth, network round-trips, or serialization. Which one are you hitting?',
      'Keep the hot path tiny and predictable, and push complexity to setup time whenever possible. What are you trying to optimize or debug?',
    ],
    gratitudes: [
      'No problem at all! Hit me up anytime if you want to benchmark ideas or debug a tricky bottleneck.',
      'Glad that helped! Good luck with your build—let me know how it runs.',
      'Anytime! Keep shipping clean code.',
    ],
    fallbacks: [
      'Nice—tell me what you are trying to build or figure out. Always curious how other students structure their technical stack.',
      'Gotcha. Between WebGPU experiments and systems classes, I love hearing fresh problems—want to unpack the trade-offs together?',
      'Interesting! Are you aiming for a quick prototype right now or digging into the underlying fundamentals?',
    ],
  },

  'demo-leila': {
    studentId: 'demo-leila',
    greetings: [
      'Hello from Edinburgh! Just wrapped up cleaning a genomic QC diagnostic plot—how are things going with your work today?',
      'Hi there! Taking a tea break from RNA-Seq pipelines and thesis figures. What are you focusing on this week?',
      'Hey! Lovely to hear from you. Always refreshing to step back from wet-lab logs and chat.',
    ],
    collaborations: [
      'I would love to collaborate! Our weekend figure-and-caption review circle has been super helpful—happy to swap clear data-storytelling feedback anytime.',
      'Count me in! Bridging reproducible computational pipelines with clear visual explanations is something I care a lot about.',
      'Yes, definitely—whether it is reviewing reproducible notebooks, cleaning up scientific charts, or prepping a literature outline, I am glad to team up.',
    ],
    topicRules: [
      {
        keywords: ['bio', 'biology', 'bioinformatics', 'genomic', 'rna', 'rna-seq', 'proteomics', 'biopython', 'wet-lab', 'molecular', 'pipeline'],
        replies: [
          'In RNA-Seq and genomic assembly, wet-lab biologists rarely need raw terminal logs—give them one clean visual QC summary highlighting coverage, outliers, and pass/fail thresholds.',
          'BioPython plus well-documented reproducible notebooks saves labs from "mystery script" syndrome six months after an experiment finishes.',
          'Proteomics datasets get noisy quickly, so checking batch effects and normalization assumptions up front saves weeks of chasing false-positive hits.',
        ],
      },
      {
        keywords: ['visual', 'visualization', 'figure', 'chart', 'plot', 'notebook', 'data', 'storytelling', 'caption', 'reproducible'],
        replies: [
          'My favorite test for a thesis figure: can someone understand the main takeaway from the chart and caption alone without hunting through four pages of text?',
          'Clear data storytelling is mostly restraint—strip away decorative gridlines, label direct comparisons cleanly, and use color purposefully for signal vs baseline.',
          'Reproducible notebooks work best when parameters sit clearly at the top and every intermediate dataset has a sanity-check plot.',
        ],
      },
    ],
    academicDiscussions: [
      'For PhD thesis writing and lab reports, drafting the figures *before* the results paragraphs makes the narrative flow ten times more naturally.',
      'When reviewing biology or bioinformatics exams, tracing pathways and experimental controls aloud helps catch subtle gaps in understanding.',
      'Happy to trade review notes if you are polishing a report, presentation, or reproducible workflow!',
    ],
    questions: [
      'That is a really good question. In both wet-lab and computational biology, I always check controls and data quality first before interpreting any downstream pattern.',
      'When deciding how to present complex results, ask: "What is the single question this figure or paragraph answers?" What are you working through right now?',
      'Good question—reproducibility comes down to pinning versions, documenting assumptions, and keeping transformations readable. Which part are you trying to refine?',
    ],
    gratitudes: [
      'You are very welcome! Best of luck with your notes and figures—message anytime.',
      'So glad it helped! Wishing you smooth experiments and clear results.',
      'Anytime! Always happy to review a figure caption or talk reproducible science.',
    ],
    fallbacks: [
      'That sounds fascinating! Are you working through data analysis, writing up findings, or prepping coursework around it?',
      'I appreciate you sharing that—stepping back to make complex work clearer is always worth the effort. What part are you focusing on next?',
      'Lovely! Tell me a bit more about what you are exploring—I am always keen to hear how other students tackle tricky projects.',
    ],
  },
};

const GREETING_PATTERNS = [
  /^(hi|hello|hey|hiya|yo|hola|bonjour|hallo|halo|oi|good\s+(morning|afternoon|evening)|howdy)\b/i,
  /\b(how\s+are\s+you|how's\s+it\s+going|nice\s+to\s+meet|good\s+to\s+meet)\b/i,
];

const COLLABORATION_PATTERNS = [
  /\b(collaborat\w*|partner\w*|team\s+up|work\s+together|study\s+(group|partner|buddy|session|check-?in)|co-?author\w*|hackathon|swap\s+notes|compare\s+notes|peer\s+review|review\s+swap|join\s+forces|pair\s+up|check-?in)\b/i,
];

const ACADEMIC_PATTERNS = [
  /\b(study\w*|exam\w*|midterm\w*|final\w*|quiz\w*|thesis|dissertation|paper\w*|research\w*|coursework|assignment\w*|homework|lecture\w*|syllabus|reading\w*|literature|methodolog\w*|semester|lab\w*|notes|flashcard\w*|pomodoro)\b/i,
];

const GRATITUDE_PATTERNS = [
  /\b(thank\w*|thx|appreciat\w*|grateful|helpful|sounds\s+good|makes\s+sense|awesome|got\s+it|will\s+do|cheers|merci|danke|obrigad\w*)\b/i,
];

const QUESTION_PATTERNS = [
  /\?/,
  /^(what|how|why|when|where|which|who|can\s+you|could\s+you|would\s+you|do\s+you|have\s+you|any\s+(tips|advice|thoughts|recommendations))\b/i,
  /\b(recommend\w*|suggestion\w*|advice|tips|thoughts|opinion|explain\w*|help\s+me\s+understand)\b/i,
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(normalizedMsg: string, keyword: string): boolean {
  const escaped = escapeRegex(keyword.trim().toLowerCase());
  if (!escaped) return false;
  const rx = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return rx.test(normalizedMsg);
}

function normalizeForComparison(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickNonRepeatingReply(
  candidates: string[],
  history: DemoDirectMessage[],
  seedText: string
): string {
  if (candidates.length === 0) return '';

  const previousStudentTexts = new Set(
    history
      .filter((m) => m.sender === 'student')
      .map((m) => normalizeForComparison(m.text))
  );

  const unused = candidates.filter(
    (reply) => !previousStudentTexts.has(normalizeForComparison(reply))
  );
  const pool = unused.length > 0 ? unused : candidates;

  const lastStudentReply = [...history]
    .reverse()
    .find((m) => m.sender === 'student')?.text;

  const baseIndex =
    hashString(`${seedText}:${history.length}`) % pool.length;

  const chosen = pool[baseIndex];
  if (
    pool.length > 1 &&
    lastStudentReply &&
    normalizeForComparison(chosen) === normalizeForComparison(lastStudentReply)
  ) {
    return pool[(baseIndex + 1) % pool.length];
  }
  return chosen;
}

function findMatchedTopicReplies(
  profile: StudentPersonalityProfile,
  student: DemoStudentProfile,
  normalizedMsg: string
): string[] {
  const matchedReplies: string[] = [];

  for (const rule of profile.topicRules) {
    const hasMatch = rule.keywords.some((kw) => matchesKeyword(normalizedMsg, kw));
    if (hasMatch) {
      matchedReplies.push(...rule.replies);
    }
  }

  if (matchedReplies.length > 0) {
    return matchedReplies;
  }

  // Also check profile skills & interests directly from DEMO_STUDENTS single source of truth
  const profileTerms = [
    ...student.skills,
    ...student.interests,
    student.discipline,
  ]
    .flatMap((item) => item.toLowerCase().split(/[^a-z0-9+]+/))
    .filter((token) => token.length >= 3);

  const hasProfileOverlap = profileTerms.some((term) =>
    matchesKeyword(normalizedMsg, term)
  );
  if (hasProfileOverlap) {
    return profile.topicRules.flatMap((r) => r.replies);
  }

  return [];
}

export function generateDemoStudentReply(
  studentId: string,
  userMessage: string,
  history: DemoDirectMessage[] = []
): { text: string; intent: DemoChatIntent } {
  const student =
    DEMO_STUDENTS.find((s) => s.id === studentId) || DEMO_STUDENTS[0];
  const personality =
    PERSONALITY_PROFILES[student.id] || PERSONALITY_PROFILES['demo-kenji'];

  const trimmed = userMessage.trim();
  const normalized = trimmed.toLowerCase();
  const seedKey = `${student.id}:${normalized}`;

  // 1. Check domain / shared-interest topic matches first when message is substantive
  const topicReplies = findMatchedTopicReplies(personality, student, normalized);
  if (topicReplies.length > 0) {
    // If they also asked to collaborate on that specific topic, blend or pick collaboration if strongly collaborative
    const isStrongCollab = COLLABORATION_PATTERNS.some((rx) => rx.test(trimmed));
    if (isStrongCollab && trimmed.split(/\s+/).length <= 12) {
      return {
        intent: 'collaboration',
        text: pickNonRepeatingReply(personality.collaborations, history, seedKey),
      };
    }
    return {
      intent: 'shared_interests',
      text: pickNonRepeatingReply(topicReplies, history, seedKey),
    };
  }

  // 2. Collaboration / study group / project partnership
  if (COLLABORATION_PATTERNS.some((rx) => rx.test(trimmed))) {
    return {
      intent: 'collaboration',
      text: pickNonRepeatingReply(personality.collaborations, history, seedKey),
    };
  }

  // 3. Greetings (prioritize when short or purely a greeting)
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (GREETING_PATTERNS.some((rx) => rx.test(trimmed)) && wordCount <= 9) {
    return {
      intent: 'greeting',
      text: pickNonRepeatingReply(personality.greetings, history, seedKey),
    };
  }

  // 4. Gratitude / positive acknowledgement
  if (GRATITUDE_PATTERNS.some((rx) => rx.test(trimmed)) && wordCount <= 12) {
    return {
      intent: 'gratitude',
      text: pickNonRepeatingReply(personality.gratitudes, history, seedKey),
    };
  }

  // 5. Academic / study workflow discussion
  if (ACADEMIC_PATTERNS.some((rx) => rx.test(trimmed))) {
    return {
      intent: 'academic_discussion',
      text: pickNonRepeatingReply(personality.academicDiscussions, history, seedKey),
    };
  }

  // 6. Questions
  if (QUESTION_PATTERNS.some((rx) => rx.test(trimmed))) {
    return {
      intent: 'question',
      text: pickNonRepeatingReply(personality.questions, history, seedKey),
    };
  }

  // 7. Greeting embedded in a slightly longer intro message
  if (GREETING_PATTERNS.some((rx) => rx.test(trimmed))) {
    return {
      intent: 'greeting',
      text: pickNonRepeatingReply(personality.greetings, history, seedKey),
    };
  }

  // 8. Conversational fallback grounded in this student's persona
  return {
    intent: 'fallback',
    text: pickNonRepeatingReply(personality.fallbacks, history, seedKey),
  };
}

export function computeSimulatedTypingDelayMs(replyText: string): number {
  const lengthFactor = Math.min(750, Math.round(replyText.length * 4.2));
  const jitter = hashString(replyText) % 240;
  return Math.max(920, Math.min(1850, 880 + lengthFactor + jitter));
}

export function getDemoPersonalityIds(): string[] {
  return Object.keys(PERSONALITY_PROFILES);
}
