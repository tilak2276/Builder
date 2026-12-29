import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { isSafeFilePath, updateFilesSchema } from "../middleware/validate.js";
import { extractContent, normalizeFileMap } from "../services/diff.js";
import { cancelJob, cleanupJob, getJobStartedAt, registerJob } from "../services/eventBus.js";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
const { githubCallback, resetPassword } = await import("../controllers/authController.js");
import { getPublicProject, updateProjectFiles } from "../controllers/projectController.js";
import { getVersionDiff, rollbackVersion } from "../controllers/versionController.js";
import { User } from "../models/User.js";
import { Project } from "../models/Project.js";

function createMockRes() {
    return {
        statusCode: 200,
        body: null,
        redirectUrl: null,
        clearedCookies: [],
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(payload) {
            this.body = payload;
            return this;
        },
        redirect(url) {
            this.redirectUrl = url;
            return this;
        },
        cookie(name, value) {
            this.clearedCookies.push({ name, value });
            return this;
        },
    };
}

describe("audit fixes: path validation, file helpers, and eventBus", () => {
    it("rejects traversal, backslash, and prototype keys in updateFilesSchema", () => {
        assert.equal(isSafeFilePath("/App.js"), true);
        assert.equal(isSafeFilePath("components/Nav.jsx"), true);
        assert.equal(isSafeFilePath("/../../package.json"), false);
        assert.equal(isSafeFilePath("src\\evil.js"), false);
        assert.equal(isSafeFilePath("__proto__"), false);
        assert.equal(isSafeFilePath("/constructor/a.js"), false);
        assert.equal(isSafeFilePath(""), false);

        assert.equal(updateFilesSchema.safeParse({ files: { "/App.js": "ok" } }).success, true);
        assert.equal(updateFilesSchema.safeParse({ files: { "/../secret.js": "bad" } }).success, false);
    });

    it("extracts and normalizes file entries with shared helpers", () => {
        assert.equal(extractContent("abc"), "abc");
        assert.equal(extractContent({ content: "xyz", hash: "1" }), "xyz");
        assert.equal(extractContent(null), "");

        const map = normalizeFileMap({
            "/A.js": "hello",
            "/B.js": { content: "world", hash: "preset" },
        });
        assert.equal(map["/A.js"].content, "hello");
        assert.equal(map["/A.js"].hash.length, 12);
        assert.equal(map["/B.js"].content, "world");
        assert.equal(map["/B.js"].hash, "preset");
    });

    it("tracks job startedAt and clears it on cleanup/cancel", () => {
        const before = Date.now();
        const ctrl = registerJob("job-timing-test");
        const startedAt = getJobStartedAt("job-timing-test");
        assert.ok(startedAt >= before && startedAt <= Date.now());

        cleanupJob("job-timing-test", ctrl);
        assert.equal(getJobStartedAt("job-timing-test"), null);

        registerJob("job-cancel-test");
        assert.equal(cancelJob("job-cancel-test"), true);
        assert.equal(getJobStartedAt("job-cancel-test"), null);
    });
});

describe("controller guards: auth, project, and version", () => {
    it("githubCallback rejects mismatched CSRF state", async () => {
        const res = createMockRes();
        await githubCallback(
            { query: { code: "abc", state: "wrong" }, cookies: { oauth_state: "expected" } },
            res,
        );
        assert.match(res.redirectUrl, /\/login\?error=github_auth_failed$/);
    });

    it("githubCallback rejects GitHub accounts with no verified email", async () => {
        const origFetch = global.fetch;
        const origId = process.env.GITHUB_CLIENT_ID;
        const origSecret = process.env.GITHUB_CLIENT_SECRET;
        process.env.GITHUB_CLIENT_ID = "test-id";
        process.env.GITHUB_CLIENT_SECRET = "test-secret";

        global.fetch = async (url) => {
            if (String(url).includes("access_token")) {
                return { ok: true, json: async () => ({ access_token: "tok" }) };
            }
            if (String(url).endsWith("/user")) {
                return { ok: true, json: async () => ({ id: 42, login: "octo" }) };
            }
            return {
                ok: true,
                json: async () => [{ email: "unverified@example.com", primary: true, verified: false }],
            };
        };

        try {
            const res = createMockRes();
            await githubCallback(
                { query: { code: "ok", state: "match" }, cookies: { oauth_state: "match" } },
                res,
            );
            assert.match(res.redirectUrl, /\/login\?error=github_email_required$/);
        } finally {
            global.fetch = origFetch;
            if (origId === undefined) delete process.env.GITHUB_CLIENT_ID;
            else process.env.GITHUB_CLIENT_ID = origId;
            if (origSecret === undefined) delete process.env.GITHUB_CLIENT_SECRET;
            else process.env.GITHUB_CLIENT_SECRET = origSecret;
        }
    });

    it("resetPassword rejects invalid or expired token", async () => {
        const origFindOne = User.findOne;
        User.findOne = async (query) => {
            const expectedHash = crypto.createHash("sha256").update("bad-token").digest("hex");
            assert.equal(query.resetPasswordTokenHash, expectedHash);
            return null;
        };

        try {
            const res = createMockRes();
            await resetPassword({ body: { token: "bad-token", password: "newpassword" } }, res);
            assert.equal(res.statusCode, 400);
            assert.match(res.body.error, /invalid or has expired/i);
        } finally {
            User.findOne = origFindOne;
        }
    });

    it("getPublicProject returns 403 for unpublished projects", async () => {
        const origFindById = Project.findById;
        Project.findById = async () => ({ _id: "1", published: false });

        try {
            const res = createMockRes();
            await getPublicProject({ params: { id: "507f1f77bcf86cd799439011" } }, res);
            assert.equal(res.statusCode, 403);
        } finally {
            Project.findById = origFindById;
        }
    });

    it("updateProjectFiles returns 409 when project is busy or version changed", async () => {
        const origFindOneAndUpdate = Project.findOneAndUpdate;
        const origExists = Project.exists;
        Project.findOneAndUpdate = async (filter) => {
            assert.deepEqual(filter.status, { $nin: ["pending", "generating", "revising"] });
            assert.equal(filter.version, 2);
            return null;
        };
        Project.exists = async () => ({ _id: "1" });

        try {
            const res = createMockRes();
            await updateProjectFiles(
                {
                    params: { id: "507f1f77bcf86cd799439011" },
                    user: { userId: "u1" },
                    body: { files: { "/App.js": "code" }, expectedVersion: 2 },
                },
                res,
            );
            assert.equal(res.statusCode, 409);
        } finally {
            Project.findOneAndUpdate = origFindOneAndUpdate;
            Project.exists = origExists;
        }
    });

    it("version endpoints reject malformed version params like '2xyz'", async () => {
        const diffRes = createMockRes();
        await getVersionDiff({ params: { id: "507f1f77bcf86cd799439011", version: "2xyz" } }, diffRes);
        assert.equal(diffRes.statusCode, 400);

        const rbRes = createMockRes();
        await rollbackVersion({ params: { id: "507f1f77bcf86cd799439011", version: "2xyz" } }, rbRes);
        assert.equal(rbRes.statusCode, 400);
    });
});
