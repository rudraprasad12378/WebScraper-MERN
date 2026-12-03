const express = require("express");
const {
    scrapeAndSave,
    getHistory,
    getScrapedById,
    deleteScrapedById
} = require("../controllers/scraperController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.post("/scrape", scrapeAndSave);
router.get("/history", getHistory);
router.get("/:id", getScrapedById);
router.delete("/:id", deleteScrapedById);

module.exports = router;
