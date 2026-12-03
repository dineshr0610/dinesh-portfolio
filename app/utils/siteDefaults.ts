/**
 * Original hard-coded site text. Shared by the server (fallbacks) and the app (render before/without data).
 * Admin edits are stored in the site_content table and merged over these values.
 */
export const SITE_DEFAULTS = {
  profile: {
    name: 'Dinesh R',
    tagline: 'Frontend engineer & M.Tech CSE student building web products with an AI core.',
    location: 'India',
    studying: 'M.Tech CSE · SSN ’28',
    focus: 'Vue · Nuxt · RAG systems',
    availability: 'Open to internships',
    email: 'dinesh2370049@ssn.edu.in',
    github_url: 'https://github.com/dineshr0610',
    linkedin_url: 'https://www.linkedin.com/in/dineshr0610',
    resume_url: '/Dinesh_Resume.pdf',
  },
  home: {
    // null = keep the original hard-coded markup in the page
    lede: null as string | null,
    intro: 'I work where engineering meets craft: interfaces that load fast, move with intent, and get smarter with every question. This portfolio is the proof. Designed, built, and wired to its own AI by me.',
    capabilities: [
      { title: 'Interface engineering', line: 'Component systems, motion and rendering performance, built to feel effortless.', items: ['Vue 3', 'Nuxt', 'TypeScript', 'Tailwind CSS', 'GSAP', 'Three.js / WebGL'] },
      { title: 'Systems & data', line: 'APIs, schemas and the plumbing that keeps interfaces honest and fast.', items: ['Node.js', 'Express', 'Supabase · Postgres', 'MongoDB', 'REST design', 'Vercel'] },
      { title: 'Applied AI', line: 'Retrieval systems and recommendations that are useful, grounded, and explainable.', items: ['RAG pipelines', 'Embeddings · pgvector', 'OpenRouter LLMs', 'Hybrid search', 'Collaborative filtering', 'Python'] },
    ],
  },
  about: {
    // null = keep the original hard-coded paragraphs (which include a link to Chitti)
    intro: null as string[] | null,
    principles: [
      { title: 'Speed is a feature.', body: 'A fast first paint and a responsive tap say more about care than any animation can.' },
      { title: 'Motion should explain.', body: 'Every transition earns its place by showing where something came from, or where it went.' },
      { title: 'AI should show its work.', body: 'Useful assistants cite their sources, admit what they don’t know, and hand off to a human.' },
    ],
    toolkit: [
      { area: 'Frontend', items: 'HTML, CSS, JavaScript, TypeScript, Vue 3, Nuxt, Tailwind CSS, Bootstrap, GSAP, Three.js' },
      { area: 'Backend', items: 'Node.js, Express, Nitro server routes, Flask (ML services), Spring Boot basics' },
      { area: 'Data', items: 'Supabase / Postgres, pgvector, MongoDB, SQL' },
      { area: 'Applied AI', items: 'RAG pipelines, embeddings, hybrid search, OpenRouter LLMs, collaborative filtering, pandas, NumPy' },
      { area: 'Tooling', items: 'Git & GitHub, Vercel, Render, Cloudinary, Docker (learning), VS Code' },
    ],
    education: [
      { years: '2023 — 2028', school: 'SSN College of Engineering', detail: 'M.Tech (Integrated) · Computer Science & Engineering' },
      { years: '2023 — 2026', school: 'NxtWave · CCBP 4.0 Academy', detail: 'Fellow · Full-stack development' },
    ],
  },
}
