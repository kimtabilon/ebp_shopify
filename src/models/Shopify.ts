import Joi from "joi";

import mongoose from "mongoose";
const { Schema, model, models } = mongoose;

export interface ApiShopifyProductInterface {
  id: number;
  title: string;
  vendor: string;
  status: string;
  product_type: string;
  tags: string;
  created_at: string;
  updated_at: string;
  published_at: string;
  variants: Array<{
    id: number;
    sku: string;
    barcode: string;
    price: string;
    compareAtPrice: string;
    inventory_quantity: number;
    inventory_item_id: number;
    inventory_management: string;
  }>;
  images: any[];
}

export interface GraphQLProductResponse {
  data: {
    products: {
      nodes: Array<{
        id: string;
        vendor: string;
        status: string;
        category: {
          id: string;
          name: string;
          fullName: string; 
        };
        variants: {
          nodes: Array<{
            id: string;
            sku?: string;
            barcode?: string;
            inventoryQuantity?: number;
            price?: string;
            compareAtPrice?: string;
            inventoryItem: {
              id: string;
              tracked: boolean;
            };
          }>;
        };
        createdAt: string;
        publishedAt: string;
        updatedAt: string;
        media?: {
          nodes: Array<{
            preview?: {
              image?: {
                url: string;
              };
            };
          }>;
        };
      }>;
      pageInfo: {
        hasNextPage: boolean;
        endCursor: string | null;
      };
    };
  };
  extensions?: {
    cost?: {
      requestedQueryCost?: number;
      actualQueryCost?: number;
      throttleStatus?: {
        maximumAvailable: number;
        currentlyAvailable: number;
        restoreRate: number;
      };
    };
  };
}


export interface ShopifyAttributes {
  sku?: string | null;
  gtin?: string | null;
  manufacturer?: string | null;

  category_name?: string | null;
  category_fullName?: string | null;
  category_id?: string | null;
  category_last_update?: string | null;

  title?: string | null;
  price?: string | null;
  compareAtPrice?: string | null;
  inventory?: string | null;
  inventory_management?: string | null;
  status?: string | null;
  product_type?: string | null;
  tags?: string | null;
  product_id?: string | null;
  inventory_item_id?: string | null;
  variant_id?: string | null;

  api_logs?: string | null;
  api_latest_response?: string | null;
  images?: string | null;

  price_last_update?: Date | null;
  inventory_last_update?: Date | null;

  published_at?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

// Mongoose document type
export interface ShopifyDocument extends ShopifyAttributes, Document {}

const ShopifySchema = new Schema<ShopifyDocument>(
  {
    sku: { type: String, default: null },
    gtin: { type: String, default: null },
    manufacturer: { type: String, default: null },

    category_name: { type: String, default: null },
    category_fullName: { type: String, default: null },
    category_id: { type: String, default: null },
    category_last_update: { type: String, default: null },

    title: { type: String, default: null },
    price: { type: String, default: null },
    compareAtPrice: { type: String, default: null },
    inventory: { type: String, default: null },
    inventory_management: { type: String, default: null },
    status: { type: String, default: null },
    product_type: { type: String, default: null },
    tags: { type: String, default: null },

    product_id: { type: String, default: null },
    inventory_item_id: { type: String, default: null },
    variant_id: { type: String, default: null },

    api_logs: { type: String, default: null },
    api_latest_response: { type: String, default: null },
    images: { type: String, default: null },

    price_last_update: { type: Date, default: null },
    inventory_last_update: { type: Date, default: null },

    published_at: { type: String, default: null },
  },
  {
    collection: "shopify",
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

export const Shopify =
  mongoose.models.Shopify ||
  mongoose.model<ShopifyDocument>("Shopify", ShopifySchema);