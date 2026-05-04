

export interface ContentAttributes {
  sku?: string | null;
  upc?: string | null;
  manufacturer?: string | null;
  source?: string | null;
  name?: string | null;
  bullet_points?: string | null;
  images?: any; // JSON
  others?: any; // JSON
}

export interface ContentDocument
  extends ContentAttributes,
    Document {}


import mongoose, { Schema } from "mongoose";

const ContentSchema = new Schema<ContentDocument>(
  {
    sku: { type: String, default: null },
    upc: { type: String, default: null },
    manufacturer: { type: String, default: null },
    source: { type: String, default: null },
    name: { type: String, default: null },
    bullet_points: { type: String, default: null },

    images: { type: Schema.Types.Mixed, default: null },
    others: { type: Schema.Types.Mixed, default: null },
  },
  {
    collection: "content",
    timestamps: true, // createdAt & updatedAt
  }
);

const Content =
  mongoose.models.Content ||
  mongoose.model<ContentDocument>("Content", ContentSchema);

export default Content;
