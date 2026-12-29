import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateAndFixCode, validateRevisionContent, validateSyntax } from "../services/codeValidator.js";
import { normalizeContent } from "../services/contentNormalizer.js";
import { applyOperations, hashContent } from "../services/diff.js";
import { computeFilesDiff } from "../services/versionDiff.js";
import { forgotPasswordSchema, resetPasswordSchema, updateFilesSchema, validateObjectId } from "../middleware/validate.js";
import { selectRelevantFiles } from "../controllers/chatController.js";
import { sendPasswordResetEmail } from "../services/email.js";
import { isTokenIssuedBeforePasswordChange } from "../middleware/authMiddleware.js";

describe("codeValidator: self-closing void elements & AST checks", () => {
    it("preserves arrow functions inside JSX void tags", () => {
        const input = `import React from 'react';
export default function Footer() {
  return <input type='email' onChange={(e) => setEmail(e.target.value)} required />;
}`;
        const result = validateAndFixCode(input, "/components/Footer.js");
        assert.equal(result.syntaxValid, true);
        assert.ok(result.code.includes("onChange={(e) => setEmail(e.target.value)}"));
        assert.equal(result.warnings.length, 0);
    });

    it("self-closes unclosed <input> at the real tag end, not at =>", () => {
        const input = `import React from 'react';
export default function Form() {
  return <input type='text' onChange={(e) => setVal(e.target.value)}>;
}`;
        const result = validateAndFixCode(input, "/Form.js");
        assert.equal(result.syntaxValid, true);
        assert.ok(result.code.includes("onChange={(e) => setVal(e.target.value)} />"));
    });

    it("handles > inside expressions, quoted strings, and template literals", () => {
        const input = `import React from 'react';
export default function Comp() {
  return <input title="x > y" placeholder={\`\${a > b}\`} disabled={count > 0} />;
}`;
        const result = validateAndFixCode(input, "/Comp.js");
        assert.equal(result.syntaxValid, true);
        assert.equal(result.warnings.length, 0);
    });

    it("does not touch uppercase React components like <Link> or prefix tags like <inputGroup>", () => {
        const input = `import React from 'react';
export default function Nav() {
  return <inputGroup><Link to='/'>Home</Link></inputGroup>;
}`;
        const result = validateAndFixCode(input, "/Nav.js");
        assert.equal(result.syntaxValid, true);
        assert.ok(result.code.includes("<Link to='/'>Home</Link>"));
        assert.ok(result.code.includes("<inputGroup>"));
        assert.equal(result.warnings.length, 0);
    });

    it("self-closes lowercase void tags and leaves string literals untouched", () => {
        const input = `import React from 'react';
const msg = '<br>';
export default function Card() {
  return <div>{msg}<br><img src='a.png' alt='A'></div>;
}`;
        const result = validateAndFixCode(input, "/Card.js");
        assert.equal(result.syntaxValid, true);
        assert.ok(result.code.includes("const msg = '<br>';"));
        assert.ok(result.code.includes("<br />"));
        assert.ok(result.code.includes("<img src='a.png' alt='A' />"));
    });

    it("fixes class=, for=, strips markdown fences, and adds missing React import & default export", () => {
        const input = "```jsx\nfunction Hero() {\n  return <label for='x' class='font-bold'>Hi</label>;\n}\n```";
        const result = validateAndFixCode(input, "/Hero.js");
        assert.equal(result.syntaxValid, true);
        assert.ok(result.code.includes("import React from 'react';"));
        assert.ok(result.code.includes("htmlFor='x'"));
        assert.ok(result.code.includes("className='font-bold'"));
        assert.ok(result.code.includes("export default Hero;"));
    });

    it("corrects mismatched relative import paths using planned file list", () => {
        const input = `import React from 'react';
import Header from './Header';
export default function App() { return <Header />; }`;
        const result = validateAndFixCode(input, "/App.js", {
            allPlannedFiles: [{ path: "/App.js" }, { path: "/components/Header.js" }],
        });
        assert.ok(result.code.includes("from './components/Header'"));
    });

    it("detects syntax errors accurately via Babel AST parser", () => {
        const broken = `import React from 'react';\nexport default function F() {\n  return <input onChange={(e) = /> set(e.target.value)} />;\n}`;
        const res = validateSyntax(broken, "/F.js");
        assert.equal(res.valid, false);
        assert.equal(res.error.line, 3);
        assert.ok(res.error.snippet.includes("> 3 |"));
    });

    it("skips JS AST parsing for CSS files", () => {
        const res = validateSyntax("body { color: red; }", "/styles.css");
        assert.equal(res.valid, true);
        assert.equal(res.error, null);
    });

    it("keeps arrow functions intact in revision update snippets", () => {
        const snippet = `<input type='email' onChange={(e) => setEmail(e.target.value)} />`;
        const res = validateRevisionContent(snippet, "/Footer.js", "update");
        assert.equal(res.content, snippet);
    });

    it("adds default export for `export const` components without emitting invalid `export default const`", () => {
        const input = `import React from 'react';\nexport const Hero = () => <div>Hi</div>;\n`;
        const res = validateAndFixCode(input, "/components/Hero.js");
        assert.equal(res.syntaxValid, true);
        assert.ok(!res.code.includes("export default const"));
        assert.ok(res.code.includes("export default Hero;"));
    });

    it("does not corrupt JS object literals or class= inside string literals", () => {
        const input = `import React from 'react';
const html = "<div class='raw'>x</div>";
const format = (cfg) => cfg;
export default function App() {
  const number = 1, string = "a";
  format({ value: number, label: string });
  return <div class='real'>{html}</div>;
}`;
        const res = validateAndFixCode(input, "/App.js");
        assert.equal(res.syntaxValid, true);
        assert.ok(res.code.includes("format({ value: number, label: string });"));
        assert.ok(res.code.includes(`const html = "<div class='raw'>x</div>";`));
        assert.ok(res.code.includes("<div className='real'>"));
    });

    it("returns syntaxValid: true for non-JS/non-CSS files", () => {
        const res = validateAndFixCode('{"ok": true}', "/data.json");
        assert.equal(res.syntaxValid, true);
        assert.equal(res.syntaxError, null);
    });
});

describe("contentNormalizer", () => {
    it("removes BOM and unescapes double-escaped newlines and quotes", () => {
        const raw = '\uFEFFconst a = 1;\\nconst b = <div className=\\"hi\\" />;\\nexport default a;';
        const normalized = normalizeContent(raw);
        assert.ok(!normalized.startsWith("\uFEFF"));
        assert.ok(normalized.includes("\n"));
        assert.ok(normalized.includes('className="hi"'));
    });
});

describe("diff & versionDiff", () => {
    it("applies create, update (exact + whitespace-normalized), and delete operations", () => {
        const initial = {
            "/App.js": {
                content: "export default function App() {\n  return <div>Hello</div>;\n}\n",
                hash: hashContent("export default function App() {\n  return <div>Hello</div>;\n}\n"),
            },
            "/Old.js": { content: "old", hash: hashContent("old") },
        };

        const { files, applied, errors } = applyOperations(initial, [
            { op: "create", path: "/New.js", content: "export default 1;" },
            { op: "update", path: "/App.js", search: "return <div>Hello</div>;", replace: "return <div>World</div>;" },
            { op: "delete", path: "/Old.js" },
        ]);

        assert.equal(errors.length, 0);
        assert.equal(applied.length, 3);
        assert.ok(files["/New.js"]);
        assert.ok(files["/App.js"].content.includes("World"));
        assert.equal(files["/Old.js"], undefined);
    });

    it("computes structured line diffs for added, modified, and removed files", () => {
        const base = {
            "/Keep.js": { content: "same\n" },
            "/Mod.js": { content: "line1\nold\n" },
            "/Del.js": { content: "bye\n" },
        };
        const target = {
            "/Keep.js": { content: "same\n" },
            "/Mod.js": { content: "line1\nnew\n" },
            "/Add.js": { content: "hello\n" },
        };

        const diff = computeFilesDiff(base, target);
        assert.equal(diff.length, 3);
        const byPath = Object.fromEntries(diff.map((d) => [d.path, d]));
        assert.equal(byPath["/Add.js"].status, "added");
        assert.equal(byPath["/Add.js"].additions, 1);
        assert.equal(byPath["/Del.js"].status, "removed");
        assert.equal(byPath["/Del.js"].deletions, 1);
        assert.equal(byPath["/Mod.js"].status, "modified");
        assert.equal(byPath["/Mod.js"].additions, 1);
        assert.equal(byPath["/Mod.js"].deletions, 1);
        assert.equal(byPath["/Keep.js"], undefined);
    });
});

describe("validate & revision context selection", () => {
    it("accepts optional non-negative expectedVersion and rejects negative values", () => {
        assert.equal(updateFilesSchema.safeParse({ files: { "/App.js": "x" }, expectedVersion: 2 }).success, true);
        assert.equal(updateFilesSchema.safeParse({ files: { "/App.js": "x" } }).success, true);
        assert.equal(updateFilesSchema.safeParse({ files: { "/App.js": "x" }, expectedVersion: -1 }).success, false);
    });

    it("validates Mongo ObjectId params", () => {
        let statusCode = 200;
        let calledNext = false;
        const mw = validateObjectId("id");
        const res = { status: (c) => { statusCode = c; return { json: () => {} }; } };

        mw({ params: { id: "not-an-id" } }, res, () => { calledNext = true; });
        assert.equal(statusCode, 400);
        assert.equal(calledNext, false);

        mw({ params: { id: "507f1f77bcf86cd799439011" } }, res, () => { calledNext = true; });
        assert.equal(calledNext, true);
    });

    it("selects entry and mentioned files first and caps unrelated files past budget", () => {
        const huge = "x".repeat(40000);
        const files = {
            "/App.js": { content: "app" },
            "/styles.css": { content: "css" },
            "/components/Footer.js": { content: "footer" },
            "/components/HugeUnused.js": { content: huge },
        };
        const selected = selectRelevantFiles(files, "Update the footer copyright");
        assert.ok(selected["/App.js"]);
        assert.ok(selected["/styles.css"]);
        assert.ok(selected["/components/Footer.js"]);
        assert.equal(selected["/components/HugeUnused.js"], undefined);
    });

    it("validates forgot-password and reset-password request bodies", () => {
        assert.equal(forgotPasswordSchema.safeParse({ email: "ada@studio.com" }).success, true);
        assert.equal(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success, false);
        assert.equal(resetPasswordSchema.safeParse({ token: "abc123", password: "newpassword" }).success, true);
        assert.equal(resetPasswordSchema.safeParse({ token: "abc123", password: "short" }).success, false);
        assert.equal(resetPasswordSchema.safeParse({ token: "", password: "newpassword" }).success, false);
    });

    it("skips Resend request cleanly when RESEND_API_KEY is not set", async () => {
        const prev = process.env.RESEND_API_KEY;
        delete process.env.RESEND_API_KEY;
        try {
            const result = await sendPasswordResetEmail({
                to: "ada@studio.com",
                resetUrl: "http://localhost:5173/reset-password?token=abc",
            });
            assert.deepEqual(result, { sent: false, reason: "not_configured" });
        } finally {
            if (prev !== undefined) process.env.RESEND_API_KEY = prev;
        }
    });

    it("rejects JWTs issued before passwordChangedAt", () => {
        const changedAt = new Date("2026-12-29T12:00:10.000Z");
        const changedSec = Math.floor(changedAt.getTime() / 1000);
        assert.equal(isTokenIssuedBeforePasswordChange(changedSec - 1, changedAt), true);
        assert.equal(isTokenIssuedBeforePasswordChange(changedSec, changedAt), false);
        assert.equal(isTokenIssuedBeforePasswordChange(changedSec + 1, changedAt), false);
        assert.equal(isTokenIssuedBeforePasswordChange(changedSec - 1, null), false);
    });
});
