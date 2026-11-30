# Dinesh R - Portfolio & AI Playground

Welcome to the open-source repository of my personal portfolio! This project is more than just a static resume; it's a dynamic, interactive web application built to showcase my skills in Frontend Engineering, Full-Stack Development, and AI integration.

## 🚀 Features

- **Modern Tech Stack:** Built with [Nuxt 3](https://nuxt.com/) and Vue 3, ensuring a blazing fast, server-side rendered experience.
- **AI Integration ("Ask Chitti"):** A custom Retrieval-Augmented Generation (RAG) assistant integrated directly into the UI to answer questions about my background and projects, utilizing OpenAI and local Transformers.
- **Immersive 3D & Animations:** Leverages Three.js (via TresJS), GSAP, and Vanilla Tilt for premium, dynamic micro-interactions and 3D web graphics.
- **Robust Backend:** Powered by Nuxt Nitro server routes and a Supabase PostgreSQL database for data management and real-time updates.
- **Rich Media Delivery:** Includes custom "Story Player" and "Social Carousel" components to display achievements and updates in an engaging, social-media-style format.
- **Automated Communication:** Integrated with EmailJS for professional, automated contact form handling.

## 🛠️ Architecture

- **`/app`**: Contains the core Nuxt frontend application (pages, components, layouts).
- **`/server/api`**: Nitro API routes that handle secure, server-side logic (e.g., AI inference, direct database interactions).
- **`/supabase`**: Contains database migrations and Supabase configuration.
- **`/scripts`**: Automation scripts for indexing data and managing the development environment.

## 💻 Tech Stack

| Category | Technology |
| --- | --- |
| **Framework** | Nuxt 3, Vue 3 |
| **Styling** | Tailwind CSS |
| **Backend & DB** | Nuxt Nitro, Supabase |
| **AI & ML** | OpenAI API, Xenova Transformers |
| **Animations/3D** | GSAP, Three.js, TresJS |

## ⚙️ Setup & Development

Make sure you have Node.js installed, then follow these steps:

1. **Clone the repository**
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Environment Variables:**
   Create a `.env` file in the root directory based on the expected variables in `nuxt.config.ts`:
   ```env
   SUPABASE_URL=your_supabase_url
   SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SECRET_KEY=your_supabase_secret_key
   OPENROUTER_API_KEY=your_openrouter_api_key
   EMAILJS_PRIVATE_KEY=your_emailjs_private_key
   # ... add other required EmailJS variables
   ```
4. **Start the development server:**
   ```bash
   npm run dev
   ```
   The site will be available at `http://localhost:3000`.

## 📦 Building for Production

Build the application for production:

```bash
npm run build
```

Locally preview the production build:

```bash
npm run preview
```

## 📄 License

This project is open-sourced under the MIT License. Feel free to explore the code, but please do not copy the design directly or use my personal information.
