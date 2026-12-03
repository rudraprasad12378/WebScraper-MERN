const mongoose = require("mongoose");

const scrapedDataSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        url: {
            type: String,
            required: [true, "URL is required"],
            trim: true
        },
        title: {
            type: String,
            default: ""
        },
        description: {
            type: String,
            default: ""
        },
        headings: {
            h1: { type: [String], default: [] },
            h2: { type: [String], default: [] },
            h3: { type: [String], default: [] }
        },
        links: {
            type: [
                {
                    text: { type: String, default: "" },
                    href: { type: String, required: true },
                    _id: false
                }
            ],
            default: []
        },
        images: {
            type: [
                {
                    src: { type: String, required: true },
                    alt: { type: String, default: "" },
                    _id: false
                }
            ],
            default: []
        },
        scrapedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        collection: "scraped_data"
    }
);

scrapedDataSchema.set("toJSON", {
    transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
    }
});

module.exports = mongoose.model("ScrapedData", scrapedDataSchema);
