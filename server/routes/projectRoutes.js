import { Router } from "express";
import {
    cancelProjectGeneration,
    createProject,
    deleteProject,
    getProject,
    getPublicProject,
    listProjects,
    publishProject,
    streamProject,
    updateProjectFiles,
} from "../controllers/projectController.js";
import { getVersionDiff, listVersions, rollbackVersion } from "../controllers/versionController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { aiLimiter } from "../middleware/rateLimiter.js";
import { promptSchema, updateFilesSchema, validateBody, validateObjectId } from "../middleware/validate.js";
import { chat } from "../controllers/chatController.js";

const projectRouter = Router();

// Public Route
projectRouter.get("/public/:id", validateObjectId("id"), getPublicProject);

// Protect all following routes
projectRouter.use(authMiddleware);

projectRouter.post("/", aiLimiter, validateBody(promptSchema), createProject);
projectRouter.get("/", listProjects);
projectRouter.get("/:id", validateObjectId("id"), getProject);
projectRouter.get("/:id/stream", validateObjectId("id"), streamProject);
projectRouter.post("/:id/cancel", validateObjectId("id"), cancelProjectGeneration);
projectRouter.delete("/:id", validateObjectId("id"), deleteProject);
projectRouter.put("/:id/files", validateObjectId("id"), validateBody(updateFilesSchema), updateProjectFiles);
projectRouter.post("/:id/publish", validateObjectId("id"), publishProject);

// Version history & rollback
projectRouter.get("/:id/versions", validateObjectId("id"), listVersions);
projectRouter.get("/:id/versions/:version/diff", validateObjectId("id"), getVersionDiff);
projectRouter.post("/:id/versions/:version/rollback", validateObjectId("id"), rollbackVersion);

// Chat revision
projectRouter.post("/:id/chat", validateObjectId("id"), aiLimiter, validateBody(promptSchema), chat);

export default projectRouter;
