import { Router } from "express";
import {
    forgotPassword,
    githubCallback,
    githubStart,
    login,
    logout,
    me,
    register,
    resetPassword,
} from "../controllers/authController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import {
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
    validateBody,
} from "../middleware/validate.js";

const authRouter = Router();

authRouter.post("/register", authLimiter, validateBody(registerSchema), register);
authRouter.post("/login", authLimiter, validateBody(loginSchema), login);
authRouter.post("/forgot-password", authLimiter, validateBody(forgotPasswordSchema), forgotPassword);
authRouter.post("/reset-password", authLimiter, validateBody(resetPasswordSchema), resetPassword);
authRouter.get("/github", authLimiter, githubStart);
authRouter.get("/github/callback", authLimiter, githubCallback);
authRouter.post("/logout", logout);
authRouter.get("/me", authMiddleware, me);

export default authRouter;
