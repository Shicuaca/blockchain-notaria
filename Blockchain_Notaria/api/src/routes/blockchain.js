const express = require("express");
const { requireAuth, requireRoles } = require("../middleware/auth");
const blockchain = require("../services/blockchainService");

const router = express.Router();

router.use(requireAuth, requireRoles("ADMIN", "NOTARY", "AUDITOR"));

router.get("/credits", async (_req, res, next) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json(await blockchain.getCredits());
  } catch (error) {
    next(error);
  }
});

module.exports = router;
