import mongoose, { Schema, Document } from "mongoose";

// 1️⃣ Define the TypeScript interface for your document
export interface RebateAttributes {
  sku?: string | null;
  manufacturer?: string | null;
  current_map?: string | null;
  rebate_amount?: string | null;
  date_start?: string | null;
  date_end?: string | null;
  status?: string | null;
}

// 2️⃣ Extend Mongoose Document
export interface RebateDocument extends RebateAttributes, Document {}

// 3️⃣ Define the Mongoose schema
const RebateSchema = new Schema<RebateDocument>(
  {
    sku: { type: String, default: null },
    manufacturer: { type: String, default: null },
    current_map: { type: String, default: null },
    rebate_amount: { type: String, default: null },
    date_start: { type: String, default: null },
    date_end: { type: String, default: null },
    status: { type: String, default: null },
  },
  {
    collection: "rebates",
    timestamps: false, // Sequelize had timestamps: false
  }
);

// 4️⃣ Create the model
const Rebate =
  mongoose.models.Rebate || mongoose.model<RebateDocument>("Rebate", RebateSchema);

export default Rebate;
