//importing modules
import express from "express";
import ShopifyCtrl from './shopify.controller.ts'

//initiating the router
export const ShopifyRouter = express.Router()

ShopifyRouter.post("/query", ShopifyCtrl.query);

ShopifyRouter.get("/rest/get-products", ShopifyCtrl.downloadProducts);
ShopifyRouter.get("/rest/track-inventory", ShopifyCtrl.trackInventory);
ShopifyRouter.get("/rest/sync-new-product", ShopifyCtrl.syncNewProducts);

ShopifyRouter.get("/graphql/update-price", ShopifyCtrl.updatePriceGraphQL);
ShopifyRouter.get("/graphql/update-inventory", ShopifyCtrl.updateInventoryGraphQL);
ShopifyRouter.get("/graphql/update-category", ShopifyCtrl.updateCategoryGraphQL);
ShopifyRouter.get("/graphql/download-products", ShopifyCtrl.downloadProductsGraphQL);
ShopifyRouter.get("/graphql/download-product-taxonomy", ShopifyCtrl.downloadProductTaxonomy);
ShopifyRouter.get("/graphql/archivedGraphQL", ShopifyCtrl.archivedGraphQL);
ShopifyRouter.get("/graphql/archivedZero", ShopifyCtrl.archivedZero);
ShopifyRouter.get("/graphql/activateNotZero", ShopifyCtrl.activateNotZero);

ShopifyRouter.get("/graphql/updateVendorGraphQL", ShopifyCtrl.updateVendorGraphQL);

ShopifyRouter.get("/function/match-taxonomy", ShopifyCtrl.matchTaxonomy);
ShopifyRouter.get("/scanContent", ShopifyCtrl.scanContent);
ShopifyRouter.get("/downloadRealtimeDist", ShopifyCtrl.downloadRealtimeDist);

ShopifyRouter.get("/clearLogger", ShopifyCtrl.clearLogger);
