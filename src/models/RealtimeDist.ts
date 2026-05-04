import mongoose, { Schema, Document } from "mongoose";

// 1️⃣ Define the TypeScript interface for the document
export interface RealtimeDistAttributes {
  sku?: string | null;
  upc?: string | null;
  manufacturer?: string | null;
  condition?: string | null;

  total_inventory?: string | null;
  lowest_price?: string | null;
  msrp?: string | null;

  synnex_qty?: string | null;
  synnex_price?: string | null;
  
  ingram_qty?: string | null;
  ingram_price?: string | null;
  
  dandh_qty?: string | null;
  dandh_price?: string | null;
  
  supplies_qty?: string | null;
  supplies_price?: string | null;

  category1?: string | null;
  category2?: string | null;
  category3?: string | null;

  shopify_category?: string | null;
  shopify_category_id?: string | null;

  content?: string | null;
  amazon?: string | null;
  amazon_fulfillment?: string | null;
  priority?: string | null;
}

// 2️⃣ Extend Mongoose Document
export interface RealtimeDistDocument extends RealtimeDistAttributes, Document {}

// 3️⃣ Create the Mongoose schema
const RealtimeDistSchema = new Schema<RealtimeDistDocument>(
  {
    sku: { type: String, default: null },
    upc: { type: String, default: null },
    manufacturer: { type: String, default: null },
    condition: { type: String, default: null },

    total_inventory: { type: String, default: null },
    lowest_price: { type: String, default: null },
    msrp: { type: String, default: null },

    synnex_qty: { type: String, default: null },
    synnex_price: { type: String, default: null },

    ingram_qty: { type: String, default: null },
    ingram_price: { type: String, default: null },

    dandh_qty: { type: String, default: null },
    dandh_price: { type: String, default: null },

    supplies_qty: { type: String, default: null },
    supplies_price: { type: String, default: null },

    category1: { type: String, default: null },
    category2: { type: String, default: null },
    category3: { type: String, default: null },

    shopify_category: { type: String, default: null },
    shopify_category_id: { type: String, default: null },

    content: { type: String, default: null },
    amazon: { type: String, default: null },
    amazon_fulfillment: { type: String, default: null },
    priority: { type: String, default: null },
  },
  {
    collection: "realtime_dist",
    timestamps: false, // Sequelize had timestamps: false
  }
);

// 4️⃣ Create the Mongoose model
const RealtimeDist =
  mongoose.models.RealtimeDist ||
  mongoose.model<RealtimeDistDocument>("RealtimeDist", RealtimeDistSchema);

export default RealtimeDist;
