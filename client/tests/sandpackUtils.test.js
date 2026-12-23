import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectDependencies } from "../src/utils/sandpackUtils.js";

describe("sandpackUtils: detectDependencies", () => {
    it("detects external and scoped npm packages while ignoring react, react-dom, and local files", () => {
        const files = {
            "/App.js": `
                import React from 'react';
                import { createRoot } from 'react-dom/client';
                import { motion } from 'framer-motion';
                import { Icon } from '@iconify/react';
                import Header from './components/Header';
                import utils from '@/utils/helpers';
            `,
            "/components/Header.js": `
                import { Menu } from 'lucide-react';
                export default function Header() { return null; }
            `,
        };

        const deps = detectDependencies(files);
        assert.deepEqual(deps, {
            "framer-motion": "latest",
            "@iconify/react": "latest",
            "lucide-react": "latest",
        });
    });

    it("returns empty object for null/undefined input", () => {
        assert.deepEqual(detectDependencies(null), {});
        assert.deepEqual(detectDependencies(undefined), {});
    });
});
