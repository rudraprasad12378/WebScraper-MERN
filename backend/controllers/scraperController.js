const mongoose = require("mongoose");
const ScrapedData = require("../models/ScrapedData");
const { scrapeWebsite } = require("../utils/scraper");

const scrapeAndSave = async (req, res, next) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({
                success: false,
                message: "Website URL is required"
            });
        }

        const extractedData = await scrapeWebsite(url);

        const savedRecord = await ScrapedData.create({
            userId: req.user._id,
            url: extractedData.url,
            title: extractedData.title,
            description: extractedData.description,
            headings: extractedData.headings,
            links: extractedData.links,
            images: extractedData.images
        });

        res.status(201).json({
            success: true,
            data: savedRecord
        });
    } catch (error) {
        next(error);
    }
};

const getHistory = async (req, res, next) => {
    try {
        const history = await ScrapedData.find({ userId: req.user._id }).sort({ scrapedAt: -1 });

        res.status(200).json({
            success: true,
            count: history.length,
            data: history
        });
    } catch (error) {
        next(error);
    }
};

const getScrapedById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid record ID"
            });
        }

        const record = await ScrapedData.findOne({ _id: id, userId: req.user._id });

        if (!record) {
            return res.status(404).json({
                success: false,
                message: "Scraped record not found"
            });
        }

        res.status(200).json({
            success: true,
            data: record
        });
    } catch (error) {
        next(error);
    }
};

const deleteScrapedById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid record ID"
            });
        }

        const deleted = await ScrapedData.findOneAndDelete({ _id: id, userId: req.user._id });

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Scraped record not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Scraped record deleted successfully"
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    scrapeAndSave,
    getHistory,
    getScrapedById,
    deleteScrapedById
};
