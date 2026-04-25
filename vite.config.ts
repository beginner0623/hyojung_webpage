import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1];
const isUserPagesRepository = repositoryName?.toLowerCase().endsWith('.github.io');
const base =
  process.env.GITHUB_ACTIONS && repositoryName && !isUserPagesRepository
    ? `/${repositoryName}/`
    : '/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
});
