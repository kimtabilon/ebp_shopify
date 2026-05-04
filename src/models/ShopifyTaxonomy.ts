import mongoose from "mongoose";
const { Schema, model, models } = mongoose;

export interface ShopifyTaxonomyInterface {
  txId?: string | null;
  parentId?: string | null;
  name?: string | null;
  fullName?: string | null;
  scanChildren?: string | null;
  attributes?: any[] | null;
}

export interface ShopifyTaxonomyDocument
  extends ShopifyTaxonomyInterface,
    Document {}

const ShopifyTaxonomySchema = new Schema<ShopifyTaxonomyDocument>(
  {
    txId: { type: String, default: null, index: true },
    parentId: { type: String, default: null, index: true },
    name: { type: String, default: null },
    fullName: { type: String, default: null },
    scanChildren: { type: String, default: null },
    attributes: { type: [Schema.Types.Mixed], default: null },
  },
  {
    collection: "shopify_taxonomy",
    timestamps: false,
  }
);

export const ShopifyTaxonomy =
  mongoose.models.ShopifyTaxonomy ||
  mongoose.model<ShopifyTaxonomyDocument>(
    "ShopifyTaxonomy",
    ShopifyTaxonomySchema
  );