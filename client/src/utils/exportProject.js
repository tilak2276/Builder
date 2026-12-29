import { detectDependencies } from "./sandpackUtils.js";

export function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => {
        switch (ch) {
            case "&":
                return "&amp;";
            case "<":
                return "&lt;";
            case ">":
                return "&gt;";
            case '"':
                return "&quot;";
            case "'":
                return "&#39;";
            default:
                return ch;
        }
    });
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportProjectZip(project) {
    if (!project) return;
    try {
        const JSZip = (await import("jszip")).default;

        const zip = new JSZip();

        // Normalize files and detect dependencies from import statements
        const fileMap = {};
        for (const [path, content] of Object.entries(project.files)) {
            const fileCode = typeof content === "string" ? content : content?.content || "";
            fileMap[path] = fileCode;
        }
        const detectedDeps = detectDependencies(fileMap);

        // Add package.json
        zip.file(
            "package.json",
            JSON.stringify(
                {
                    name: (project.name || "my-website").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                    private: true,
                    version: "0.1.0",
                    type: "module",
                    scripts: {
                        dev: "vite",
                        build: "vite build",
                        preview: "vite preview",
                    },
                    dependencies: {
                        react: "^18.2.0",
                        "react-dom": "^18.2.0",
                        ...detectedDeps,
                    },
                    devDependencies: {
                        "@vitejs/plugin-react": "^4.2.0",
                        vite: "^5.0.0",
                        tailwindcss: "^3.4.0",
                        autoprefixer: "^10.4.0",
                        postcss: "^8.4.0",
                    },
                },
                null,
                2,
            ),
        );

        // Add vite.config.js configured for JSX parsing in both .js and .jsx files
        zip.file(
            "vite.config.js",
            `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  esbuild: {
    loader: 'jsx',
    include: /src\\/.*\\.jsx?$/,
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
});
`,
        );

        // Add index.html
        zip.file(
            "index.html",
            `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.name || "My Website")}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/index.jsx"></script>
</body>
</html>
`,
        );

        // Add index.jsx entry
        zip.file(
            "src/index.jsx",
            `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

createRoot(document.getElementById('root')).render(<App />);
`,
        );

        // Add README.md explaining how to run the exported Vite + React project
        zip.file(
            "README.md",
            `# ${project.name || "My Website"}

This is a **React + Vite** project exported from BuilderAI.

## How to run locally

> Do **not** open \`index.html\` directly or with VS Code Live Server — browsers cannot run JSX modules without Vite.

\`\`\`bash
npm install
npm run dev
\`\`\`

Then open the local URL printed by Vite (typically \`http://localhost:5173\`).

## Build for production

\`\`\`bash
npm run build
npm run preview
\`\`\`
`,
        );

        // Add project files (skip unsafe traversal paths as defense in depth)
        for (const [path, content] of Object.entries(fileMap)) {
            if (path.includes("..") || path.includes("\\")) continue;
            const cleanPath = path.startsWith("/") ? path.slice(1) : path;
            zip.file(`src/${cleanPath}`, content);
        }

        const blob = await zip.generateAsync({ type: "blob" });
        const fileName = `${(project.name || "website").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.zip`;
        downloadBlob(blob, fileName);
    } catch (error) {
        console.error("Export project error:", error);
        throw error;
    }
}
