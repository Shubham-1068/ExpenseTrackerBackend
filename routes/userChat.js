import { Router } from "express";
import userChat from "../controllers/userChat.js";

const router = Router();

router.post("/", userChat);

export default router;
