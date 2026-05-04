
import express from "express";
const { Request, Response } = express; 

import axios from "axios";

import "dotenv/config";

import { Shopify, type ApiShopifyProductInterface, type GraphQLProductResponse } from "./models/Shopify.ts";
import { ShopifyTaxonomy } from "./models/ShopifyTaxonomy.ts";
import type { ShopifyTaxonomyResInterface, ShopifyNodeInterface } from "./models/ShopifyTaxonomy.ts";

import Rebate from "./models/Rebate.ts";
import Logger from "./models/Logger.ts";
import Content from "./models/Content.ts";
import RealtimeDist, { type ApiRealtimeProductInterface, type RealtimeDistInterface } from "./models/RealtimeDist.ts";
import GraphQL from "./graphql.service.ts";

class ShopifyCtrl {

    query = async (req: Request, res: Response) => {
      try {
        const { model, filter = {}, attr = {}, sort = {}, limit = 50 } = req.body;

        console.log("Model:", model);
        console.log("Filter:", filter);
        console.log("Projection:", attr);
        console.log("Sort:", sort);
        console.log("Limit:", limit);

        let result;

        if (model === "Shopify") {
          result = await Shopify.find(filter, attr).sort(sort).limit(Number(limit));
        } else if (model === "RealtimeDist") {
          result = await RealtimeDist.find(filter, attr).sort(sort).limit(Number(limit));
        } else {
          return res.status(400).json({
            success: false,
            message: "Invalid model name",
          });
        }

        return res.status(200).json({
          success: true,
          count: result.length,
          data: result,
        });
      } catch (error) {
        return res.status(500).json({
          success: false,
          message: "Query failed",
          error,
        });
      }
    }

    downloadProducts = async () => {
      try {
        let since_id = "999999999999";
        let more_products = true;

        console.log("🧹 Clearing Shopify table...");
        await Shopify.collection.drop(); // ✅ await to avoid race condition

        while (more_products) {
          const products = await GetShopifyProducts(since_id);

          if (products && products.length > 0) {

            since_id = products![products.length - 1]!.id.toString();

            console.log(`📦 Retrieved ${products.length} products (since_id=${since_id})`);

            const records = products.map((data: ApiShopifyProductInterface) => {
              return {
                    product_id: data.id.toString(),
                    title: data.title,
                    manufacturer: data.vendor,
                    status: data.status,
                    product_type: data.product_type,
                    tags: data.tags,
                    created_at: data.created_at,
                    published_at: data.published_at,
                    updated_at: data.updated_at,
                    inventory_item_id: data.variants[0]?.inventory_item_id.toString() ?? null,
                    variant_id: data.variants[0]?.id.toString() ?? null,
                    sku: data.variants[0]?.sku ?? null,
                    gtin: data.variants[0]?.barcode ?? null,
                    price: data.variants[0]?.price ?? null,
                    inventory: data.variants[0]?.inventory_quantity?.toString() ?? null,
                    inventory_management: data.variants[0]?.inventory_management ?? null,
                    images: JSON.stringify(data.images ?? [], null, 2),
                  };
            });

            await Shopify.insertMany(records);

          } else {
            more_products = false;
            console.log("✅ No more products found.");
          }
        }

        // res.send({ status: "Success" });
      } catch (err) {
        console.error("❌ Error in downloadProducts:", err);
        // res.status(500).send({ status: "Error", message: String(err) });
      }
    };

    downloadProductsGraphQL = async () => {
      console.log("🚀 Starting Shopify GraphQL product sync...");

      const existing = await Shopify.find(
          { /*category_last_update: { $ne: null }*/ }, // $ne = "not equal"
          { sku: 1, category_last_update: 1, price:1, _id: 0 } // projection: 1 = include, 0 = exclude
        ).lean(); // returns plain JS objects, like Sequelize `raw: true`

      console.log("🧹 Clearing Shopify table...");
      await Shopify.collection.drop();

      let cursor: string | null = null; 
      let hasNextPage = true;

      while (hasNextPage) {
        console.log("------------------------------------------------------");
        console.log(`📍 Cursor: ${cursor ?? "NULL (first page)"}`);

        // Call the API
        const response = await GraphQL.getProductsGraphQL(cursor) as GraphQLProductResponse;

        if (!response || !response.data) {
          console.log("❌ ERROR: Invalid Shopify GraphQL response:", response);
          break;
        }

        const nodes = response.data.products.nodes ?? [];
        const pageInfo = response.data.products.pageInfo;

        console.log(`📦 Products returned: ${nodes.length}`);

        if (nodes.length === 0) {
          console.log("⛔ No products found on this page. Ending sync.");
          break;
        }

        console.log("🛠 Mapping products...");

        let records: any = [];
        let logs: any = [];

        for(const data of nodes) {
          // console.log(`➡️ Mapping product ${index + 1}/${nodes.length}: ${data.id}`);

          const variant = data.variants?.nodes?.[0];

          const exist = existing.find( x => x.sku === variant?.sku );
          const existCLU = exist?.category_last_update;
          const existPrice = exist?.price;

          if(existPrice!=variant.price) {
            logs.push({
              from: 'price_failed_update',
              info: {
                sku: variant?.sku ?? null,
                savedPrice: existPrice ?? null,
                websitePrice: variant?.price ?? null,
              }
            });
          }

          logs.push({
            from: 'shopify_log_data',
            info: {
              sku: variant?.sku ?? null,
              price: variant?.price ?? null,
              compareAtPrice: variant?.compareAtPrice ?? null,
              inventory: variant?.inventoryQuantity?.toString() ?? null,
            }
          });

          records.push({
            product_id: data.id.split('/').pop() ?? null,
            manufacturer: data.vendor ?? null,
            created_at: data.createdAt ?? null,
            published_at: data.publishedAt ?? null,
            updated_at: data.updatedAt ?? null,
            status: data.status ?? null,
            title: data.title ?? null,

            category_id: data.category?.id ?? null,
            category_name: data.category?.name ?? null,
            category_fullName: data.category?.fullName ?? null,
            category_last_update: existCLU,

            variant_id: variant?.id.split('/').pop() ?? null,
            inventory_item_id: variant?.inventoryItem?.id.split('/').pop() ?? null,

            sku: variant?.sku ?? null,
            gtin: variant?.barcode ?? null,
            price: variant?.price ?? null,
            compareAtPrice: variant?.compareAtPrice ?? null,
            inventory: variant?.inventoryQuantity?.toString() ?? null,
            inventory_management: variant?.inventoryItem?.tracked ? "shopify" : null,

            images: JSON.stringify(data.media?.nodes ?? [], null, 2),
          });
        }

        // const records = nodes.map((data, index) => {
          
        // });

        console.log(`💾 Saving ${records.length} Shopify products...`);
        Shopify.insertMany(records);
        Logger.insertMany(logs);
        console.log(`✅ Saved ${records.length} products.`);

        // Pagination
        hasNextPage = pageInfo?.hasNextPage ?? false;
        cursor = pageInfo?.endCursor ?? null;

        console.log(`➡️ hasNextPage: ${hasNextPage}`);
        console.log(`➡️ endCursor: ${cursor}`);
      }

      console.log("🎉 Shopify GraphQL product sync complete!");
    };

    updateCategoryGraphQL = async () => {

      console.log("🔄 Running update category...");

      const products = await Shopify.find({
          category_name: { $nin: ["Uncategorized", null] },
          category_last_update: null
        })

      console.log(`ℹ️ Products found: ${products.length}`);

      const BATCH_SIZE = 30; 
      let counter = 0;

      for (const p of products) {

        console.log(`\n➡️ Processing SKU: ${p.sku}`);
        console.log(`📂 Category: ${p.category_fullName}`);

        const success = GraphQL.updateCategoryGraphQL(
          p.sku,
          p.category_id,
          p.product_id 
        );

        p.category_last_update = new Date().toISOString();
        p.save();

        counter++;

        // 📦 Pause after every batch
        if (counter >= BATCH_SIZE) {
          console.log(`⏸️ Pausing for 5 seconds to avoid Shopify rate limits...`);
          await new Promise(res => setTimeout(res, 5000));
          counter = 0;
        }
      }

      console.log("\n🎉 Category update task completed.");
    };

    updateVendorGraphQL = async () => {

      console.log("🔄 Running update vendor...");

      const products = await Shopify.find({
          manufacturer: /SAMSUNG ELEC/i
        })

      console.log(`ℹ️ Products found: ${products.length}`);

      const BATCH_SIZE = 30; 
      let counter = 0;

      for (const p of products) {

        console.log(`\n➡️ Processing SKU: ${p.sku}`);
        console.log(`📂 manufacturer: ${p.manufacturer}`);

        // console.log(p.manufacturer.toUpperCase());

        // if(p.manufacturer != p.manufacturer.toUpperCase()) {
        if(true) {
            // console.log('not uppercase');
            const success = GraphQL.updateVendorGraphQL(
              p.product_id,
              // p.manufacturer.toUpperCase()
              'SAMSUNG'
            );

            counter++;

            // 📦 Pause after every batch
            if (counter >= BATCH_SIZE) {
              console.log(`⏸️ Pausing for 5 seconds to avoid Shopify rate limits...`);
              await new Promise(res => setTimeout(res, 5000));
              counter = 0;
            }
        }

            
      }

      console.log("\n🎉 Category update task completed.");
    };

    archivedGraphQL = async () => {

      console.log("🔄 Running updateGoogleMetaGraphQL...");

      const products = await Shopify.find({sku: 'U444-016-H'});

      console.log(`ℹ️ Products found: ${products.length}`);

      const BATCH_SIZE = 30; 
      let counter = 0;

      for (const p of products) {

        console.log(`\n➡️ Processing SKU: ${p.sku}`);

        const success = GraphQL.updateGoogleMetaGraphQL(p.sku, p.product_id, p.variant_id);

        counter++;

        // 📦 Pause after every batch
        if (counter >= BATCH_SIZE) {
          console.log(`⏸️ Pausing for 5 seconds to avoid Shopify rate limits...`);
          await new Promise(res => setTimeout(res, 5000));
          counter = 0;
        }
      }

      console.log("\n🎉 Category update task completed.");
    };

    archivedZero = async () => {
      console.log("📦 Fetching Shopify products...");

      // Fetch products (add filters as needed)
      const products = await Shopify.find({ title: { $in: [/Year/,/Warrant/,/Lexmark 1Y/,/Lexmark 2Y/,/Lexmark 3Y/] }, status: "ACTIVE" });

      console.log(`📝 Total products fetched: ${products.length}`);

      const BATCH_SIZE = 30;
      let counter = 0;

      for (const p of products) {
        console.log(`🔹 Updating SKU: ${p.sku} (Product ID: ${p.product_id})`);
        try {
            p.status = 'ARCHIVED';
            p.save();

          GraphQL.updateStatusGraphQL(p.sku, p.product_id, "ARCHIVED");
          console.log(`✅ Updated ${p.sku} to ARCHIVED`);
        } catch (error: any) {
          console.error(`❌ Failed to update ${p.sku}:`, error.message);
        }

        counter++;

        // Pause after each batch to respect Shopify API rate limits
        if (counter >= BATCH_SIZE) {
          console.log("⏸️ Pausing for 5 seconds to avoid rate limits...");
          await new Promise((res) => setTimeout(res, 5000));
          counter = 0;
        }
      }

      console.log("🎉 All products processed.");
    };

    activateNotZero = async () => {
      console.log("📦 Fetching Shopify products...");

      // Fetch products (add filters as needed)
      const products = await Shopify.find({
        title: { $nin: [ /Warrant/,/Year/,/Lexmark 1Y/,/Lexmark 2Y/,/Lexmark 3Y/ ] },
        status: { $in: ['ARCHIVED','DRAFT'] } ,inventory: { $gt:0 } 
      });

      console.log(`📝 Total products fetched: ${products.length}`);

      const BATCH_SIZE = 30;
      let counter = 0;

      for (const p of products) {
        console.log(`🔹 Updating SKU: ${p.sku} (Product ID: ${p.product_id})`);
        try {
            p.status = 'ACTIVE';
            p.save();

          GraphQL.updateStatusGraphQL(p.sku, p.product_id, "ACTIVE");
          console.log(`✅ Updated ${p.sku} to ACTIVE`);
          Logger.create({
            from: 'shopify_activation',
            info: {
                sku: p.sku,
                status: 'INACTIVE to ACTIVE'
            }
          });
        } catch (error: any) {
          console.error(`❌ Failed to update ${p.sku}:`, error.message);
        }

        counter++;

        // Pause after each batch to respect Shopify API rate limits
        if (counter >= BATCH_SIZE) {
          console.log("⏸️ Pausing for 5 seconds to avoid rate limits...");
          await new Promise((res) => setTimeout(res, 5000));
          counter = 0;
        }
      }

      console.log("🎉 All products processed.");
    };

    updatePriceGraphQL = async () => {
      console.log("=== Starting updatePriceGraphQL ===");

      // Load distribution prices
      console.log("Fetching RealtimeDist prices...");
      const dist = await RealtimeDist
        .find(
          // { sku: { $in: ["40BC0135US","20N1HC0, 20N1HK0, 20N1HM0, 20N1HY0","20N1HK0-2PK"] }}, 
          {_id:0, sku:1, lowest_price:1, msrp:1}
        )
        .lean();
      console.log("RealtimeDist count:", dist.length);

      const amazonPrice = await getAmazonPrice();
      const standardMapPrice = await getStandardMapPrice();

      console.log(`SMP count: ${standardMapPrice.count}`);
      console.log(`AMZ count: ${amazonPrice.count}`);

      if(!standardMapPrice.success || !standardMapPrice.count || !amazonPrice.success || !amazonPrice.count) {
        console.log('missing standardMapPrice or amazonPrice data. exit;');
        Logger.create({
            from: 'error_map_price_no_data',
            info: 'function: updatePriceGraphQL'
        });
        return;
      }

      // Find 1 product needing update
      console.log("Fetching Shopify products...");
      const products = await Shopify.find({
        // sku: { $in: ["40BC0135US","20N1HC0, 20N1HK0, 20N1HM0, 20N1HY0","20N1HK0-2PK"] }
      }); 
      console.log("Products to update:", products.length);

      const BATCH_SIZE = 30; 
      let counter = 0;

      for (const p of products) {
        console.log("------------------------------------------------");
        console.log(`Processing SKU: ${p.sku} (Product ${p.product_id}, Variant ${p.variant_id})`);

        let price = '9999.00';
        let msrp = 0;

        const standardMap = standardMapPrice.data.find((x: any) => x.product_num === p.sku);
        const amazon = amazonPrice.data.find((x: any) => x.sku === p.sku);

        if (amazon && Number(amazon.price)>0) {
            console.log(`${p.sku} - Amazon Price: ${amazon.price}`);
            price = amazon.price;    
            Logger.create({
                from: 'shopify_update_price',
                info: {
                    sku: p.sku,
                    amazonPrice: amazon.price
                }  
            });
        } else {
            console.log(`${p.sku} - No price from amazon. checking dist...`);

            const found_dist_price = dist.find((x: any) => x.sku === p.sku);

            if (found_dist_price) {
            console.log(`Price found from RealtimeDist: ${found_dist_price.lowest_price}`);
            let percent = 1.2;
            if(Number(found_dist_price.lowest_price)<50) {
                percent = 1.4;
            }
            if(Number(found_dist_price.lowest_price)<25) {
                percent = 1.6;
            }

            const onlinePrice = Number(found_dist_price.lowest_price) * percent;
            msrp = Number(found_dist_price.msrp);
            
            let map = 0;

            if(standardMap){
                if(Number(standardMap.new_map_price) > 0) {
                    map = Number(standardMap.new_map_price)
                } else {
                    map = Number(standardMap.map_price)
                }
            }

            let finalPrice = Number(onlinePrice.toFixed(2));

            console.log(`percent: ${percent}, onlinePrice: ${onlinePrice}, finalPrice: ${finalPrice}`);

            if(onlinePrice<map) {
                if(msrp>0) {
                    finalPrice = msrp;
                } else {
                    finalPrice = map;
                }
            }
            Logger.create({
                from: 'shopify_update_price',
                info: {
                    sku: p.sku,
                    map,
                    msrp,
                    finalPrice
                }
            });
            price = finalPrice.toString();
          } else {
            console.log("No RealtimeDist price found → defaulting to 9999.00");
          }
        }

        if(Number(price)<0.1) price = '9999.00';

        if(price==='9999.00' && p.status==='ACTIVE') {
            console.log(`${price}...archived product!`);   
            await GraphQL.updateStatusGraphQL(p.sku,p.product_id,'ARCHIVED');
            continue;
        }

        if(Number(p.price)>0 && price==='9999.00') continue;

        const skip = ["B235/DNI","B225/DNI","C230/DNI"];

        if(skip.includes(p.sku)) continue;

        // if(p.sku==="C230/DNI") {
        //   price = 169.99;
        //   msrp = 259.99;
        // }
        // if(p.sku==="B225/DNI") {
        //   price = 159.99;
        //   msrp = 219.99;
        // }
        // if(p.sku==="B235/DNI") {
        //   price = 219.99;
        //   msrp = 279.99;
        // }

        if(Number(price).toFixed(2) === Number(p.price).toFixed(2)) continue;

        // if(p.status==='ARCHIVED') {
        //  console.log('...active product!');   
        //  await GraphQL.updateStatusGraphQL(p.sku,p.product_id,'ACTIVE');
        // }

        if(!msrp) msrp = p.compareAtPrice;

        if(Number(price) > Number(msrp)) msrp = 0;

        p.price = price;
        p.save();

        console.log('...updated!');    
        GraphQL.updatePriceGraphQL(p.product_id, p.variant_id, price, msrp);     

        counter++;

        // 📦 Pause after every batch
        if (counter >= BATCH_SIZE) {
          console.log(`⏸️ Pausing for 5 seconds to avoid Shopify rate limits...`);
          await new Promise(res => setTimeout(res, 5000));
          counter = 0;
        }

      }

      console.log("=== Finished updatePriceGraphQL ===");
    };

    updateInventoryGraphQL = async () => {
      const products = await Shopify.find({
        title: { $nin: [ /Warrant/,/Year/,/Lexmark 1Y/,/Lexmark 2Y/,/Lexmark 3Y/ ] }
      });

      const skuList = products.map(s => s.sku);

      // const stocking = await axios.get(`https://ebpconsole.ecommercebusinessprime.com/stocking`);
      const stocking = await axios.get(`https://console.ecommercebusinessprime.com/api/w2g/stocking`);
      // const almo = await axios.get(`https://ebpconsole.ecommercebusinessprime.com/almo`);

      console.log(`Stocking length - ${stocking.data.data.length}`);

      const inventory = await RealtimeDist.find(
          {
            sku: { $in: skuList }
            // total_inventory: { $gt: 20 }
          },
          { sku: 1, total_inventory: 1, priority: 1, _id: 0 }
        ).lean();

      let input: any[] = []; 

      let countSync = 0;
      let totalSync = 0;

      const totalProducts = products.length;

      console.log('Total Shopify Products: '+ totalProducts.toString());
      console.log('Total Realtime Products: '+ inventory.length.toString());

      for (const p of products) {

        console.log(p.sku);

        totalSync++;

        if (!p.sku || p.sku.trim() === "") {
            console.log("⚠️ Skipping product with empty SKU"); 
            continue;
        }

        let total_inventory = '0';
        let src = '';

        let w2g_sku = p.sku.replace(/[^a-zA-Z0-9]/g, "");

        //ALMO
        // const found_almo = almo.data.data.find(x => x.w2g_sku === w2g_sku);
        // if(found_almo && Number(found_almo.total_inventory)>0) {
        //   total_inventory = found_almo?.total_inventory;
        //   src = 'almo';
        // }

        //REALTIME DIST
        const found_inventory = inventory.find(x => x.sku === p.sku);
        
        //total_inventory < 20
        
        if(found_inventory && Number(found_inventory.total_inventory) >= 20) {
          total_inventory = found_inventory?.total_inventory;
          src = 'disti';
        }

        //STOCKING
        const found_stocking = stocking.data.data.find(x => x.w2g_sku === w2g_sku);
        if(found_stocking && Number(found_stocking.total_inventory)>0) {
          total_inventory = found_stocking?.total_inventory;
          src = 'stocking';
        }

        let qty = Number(total_inventory);

        if(Number(p.price)<1) qty = 0;

        if(qty===Number(p.inventory) && totalSync!=totalProducts) continue;

        if(p.inventory===qty.toString()) continue;

        qty = Math.floor(qty * 0.8);

        console.log(totalSync.toString()+'. '+p.sku+' '+p.inventory+' -> '+qty.toString());

        Logger.create({
            from: 'shopify_update_inventory',
            info: {
                sku: p.sku,
                qty,
                src
            }
        });

        p.inventory = qty.toString();
        p.save();

        input.push({
            inventoryItemId: `gid://shopify/InventoryItem/${p.inventory_item_id}`,
            locationId: `gid://shopify/Location/${process.env.SHOPIFY_LOCATION_ID}`,
            quantity: qty,
        });

        countSync++;

        if((totalSync===totalProducts && input.length>0) || countSync===250) {
            console.log(`🔄 Processing batch: ${totalSync}/${totalProducts} - input:${input.length.toString()}`);

            // Here you can call your actual inventory update function
            await GraphQL.updateInventoryGraphQL(input);

            countSync = 0;
            input = [];
        }
      }

      this.archivedZero();
    };

    trackInventory = async () => {
      try {
        const products = await Shopify.find({inventory_management: null});

        console.log(`🛍 Products needing tracking: ${products.length}`);

        for (const p of products) {
          if (!p.inventory_item_id) {
            console.log(`⚠️ Missing inventory_item_id for SKU ${p.sku}, skipping...`);
            continue;
          }

          const data = {
            inventory_item: {
              tracked: true
            }
          };

          try {
            const response = await axios.put(
              `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/2025-01/inventory_items/${p.inventory_item_id}.json`,
              data,
              {
                headers: {
                  "X-Shopify-Access-Token": process.env.SHOPIFY_ACCESS_TOKEN!,
                  "Content-Type": "application/json"
                }
              }
            );

            p.inventory_management = "shopify";
            await p.save(); // IMPORTANT: await the save

            console.log(`✅ Tracking enabled for SKU ${p.sku}`);
          } catch (err: any) {
            console.log(`❌ Failed to update SKU ${p.sku}`);
            console.log("Error:", err.response?.data?.errors || err.message);
          }

          // 🔹 Prevent Shopify API rate limit issues
          await new Promise((resolve) => setTimeout(resolve, 300));
        }

        console.log("🎉 Inventory tracking sync complete");
      } catch (err) {
        console.log("❌ Error fetching products:", err);
      } 
    };

    syncNewProducts = async () => {
      try {
        // 1️⃣ Fetch distributor products that have stock
        const realtime_products = await RealtimeDist.find({
          total_inventory: { $gt: 0 },
          content: null
        });

        // 2️⃣ Fetch already synced Shopify SKUs
        const shopify_products = await Shopify.find({}, { sku: 1, _id: 0 });
        const already_sync = shopify_products.map((p: any) => (p.sku || "") );

        // 3️⃣ Loop through distributor products
        for (const p of realtime_products) {
          const sku = (p.sku || "").replace("/", "_");

          // Skip already synced SKUs
          if (already_sync.includes(sku)) {
            console.log(`❌ ${sku} - AlreadySync`);
            p.content = "AlreadySync";
            await p.save();
            continue;
          }

          try {
            // 4️⃣ Fetch content from remote API
            const response = await axios.get(
              `https://ebpconsole.ecommercebusinessprime.com/content/${sku}/${p.upc}/${p.manufacturer}`
            );

            const content = response.data;
            if (!content || Object.keys(content).length === 0) {
              p.content = "no content";
              await p.save();
              console.log(`❌ ${sku} - no content`);
              continue; 
            }

            // 5️⃣ Sync product to Shopify
            const success = await ApiShopifyCreateProduct(p, content);

            if (success) {
              p.content = "Success";
              await p.save();
              console.log(`✅ ${sku} - synced successfully`);
            } else {
              p.content = "FailedToSync";
              await p.save();
              console.log(`❌ ${sku} : ${p.upc} : ${p.manufacturer} - sync failed`);
            }
          } catch (err: any) {
            console.error(`❌ Failed to fetch content for ${sku} : ${p.upc} : ${p.manufacturer}`, err.message);
            p.content = "FetchError";
            await p.save();
          }
        }

        console.log("✅ Sync process complete!");
      } catch (err) {
        console.error("❌ syncNewProducts failed:", err);
      }
    };
   
    matchTaxonomy = async () => {  

        console.log(`🔄 Running scan and match category...`); 

        const taxonomy = await ShopifyTaxonomy.find({
          fullName: { $not: /3D Printer/ } // regex matches anything containing "3D Printer"
        }, { name: 1, fullName: 1, txId: 1, _id: 0 })
        .lean();

        // 2. Shopify query (get all SKUs)
        const shopifySkus = await Shopify.find({}, { sku: 1, _id: 0 })
        .lean();

        const skuList = shopifySkus.map(s => s.sku);

        console.log(`ℹ️ Taxonomy count... ${taxonomy.length.toString()}`); 

        const products = await RealtimeDist.find({
          sku: { $in: skuList }
        });

        console.log(`ℹ️ Products count... ${products.length.toString()}`); 

        for (const p of products) {

            console.log(p.sku+' - '+p.category1+' > '+p.category2+' > '+p.category3);

            if(p.category3==="Accessories") {
                if(p.category1==="Computers and Portables") {
                    p.category3 = 'Computer Accessories';
                }
            }

            if(p.category2==="Battery charger") {
                p.category3 = 'Power Adapters & Chargers';
            }

            const categories = [p.category3, p.category2, p.category1];

          let loop = 4;

          for (const cat of categories) {
            loop--;
            if (!cat) continue; // skip empty strings

            // const found_category = taxonomy.find(x => x.name === cat);
            
            const found_category = taxonomy.find(x =>
                  x.name.toLowerCase().includes(cat.trim().toLowerCase())
                );;

            if (found_category) {
              console.log(`✅ matched category${loop}: ${cat} | ${found_category.fullName}`);
              await Shopify.update(
                      { 
                        category_name: found_category.name, 
                        category_fullName: found_category.fullName, 
                        category_id: found_category.txId 
                      },       
                      { 
                        where: { 
                            sku: p.sku 
                        } 
                      }
                    );

              break; // stop at first match
            } else {
                console.log(`❌ category${loop}: ${cat}`);
            }
          }

          console.log('');

        }
    };

    downloadProductTaxonomy = async (): Promise<void> => {

      const taxonomyCollection = await ShopifyTaxonomy.find({
        scanChildren: null
      });

      console.log('Total taxonomyCollection',taxonomyCollection.length);

      if(taxonomyCollection.length) {
          
          for(const t of taxonomyCollection) {

              t.scanChildren = 'Done';
              t.save();
              
              //Ensure productTaxonomyNodes returns a properly typed response
              const taxonomy = await GraphQL.productTaxonomyNodes(t.txId);

              const nodes = taxonomy.data.taxonomy.categories.nodes;

              const rows = nodes
                .filter((n: ShopifyNodeInterface) => Boolean(n.id)) // ensure id exists
                .map((n: ShopifyNodeInterface) => ({
                  txId: n.id,
                  parentId: n.parentId || null,
                  name: n.name || null,
                  fullName: n.fullName || null,
                  attributes: n.attributes || [],
                }));

              if (rows.length > 0) {
                await ShopifyTaxonomy.insertMany(rows);
                console.log(`Inserted ${rows.length} taxonomy nodes.`);
              }
          }
      }
    };

    scanContent = async () => {
        console.log('SCANNING CONTENT ....');
        const exist = await Content.find({},{_id:0, sku:1}).lean();
        const skuList = exist.map(s => s.sku);

        console.log(`total exist content - ${exist.length}`);

        const items = await Shopify.find(
            { 
                sku: { $nin: skuList }
                // sku: '24BK550Y-I'
            }, 
            {_id:0,sku:1,gtin:1,manufacturer:1}
        );

        console.log(`total shopify products for scanning - ${items.length}`);

        for(const item of items) {
            const url = `https://ebpconsole.ecommercebusinessprime.com/content/${item.sku}/${item.gtin}/${item.manufacturer}`;

            try {
                // 4️⃣ Fetch content from remote API
                
                const response = await axios.get(url);

                console.log(url);

                const content = response.data;
                if (!content || Object.keys(content).length === 0) {
                  console.log(`❌ ${sku} - no content`);
                  Content.create({
                    sku: item.sku,
                    upc: item.gtin,
                    manufacturer: item.manufacturer,
                    others: {
                        issue: `no content`
                    }
                  });
                  continue; 
                }

                const others = { ...content };
                delete others.sku;
                delete others.source;
                delete others.name;
                delete others.bullet_points;
                delete others.images;

                Content.create({
                    sku: item.sku,
                    upc: item.gtin,
                    manufacturer: item.manufacturer,
                    source: content.source,
                    name: content.name,
                    bullet_points: content.bullet_points,
                    images: { ...content.images },
                    others
                });
              } catch (err: any) {
                console.error(`❌ Failed to fetch content for ${item.sku} : ${item.upc} : ${item.manufacturer}`, err.message);
                Content.create({
                    sku: item.sku,
                    upc: item.gtin,
                    manufacturer: item.manufacturer,
                    others: {
                        issue: `Failed to fetch content for ${url}`
                    }
                });
              }
        }
    }

    downloadRealtimeDist = async () => {

      console.log("Loading product list. Please wait...");
      console.time("Total Runtime");

      await RealtimeDist.collection.drop();

      const startTime = Date.now();

      let nextPage = true;
      let processed = 0;
      const batchSize = 1000;
      const limit = 5000;
      let skip = 0;

      while(nextPage) {
        const productList = await getProductList(skip,limit);
        const products = productList.data;

        if(products.length < limit) nextPage = false;
        skip += products.length;

        console.log(`Total products fetched: ${products.length}`);
        let rows = [];

        for (const p of products) {

          let lowest_price = 9999;
          let inventory = 0;
          let msrp = 0;

          if (p.priority === 'synnex') {
            lowest_price = Number(p.synnex_price || 9999);
            inventory = Number(p.synnex_quantity || 0);
            msrp = Number(p.synnex_msrp || 0);
          }

          if (p.priority === 'dandh') {
            lowest_price = Number(p.dandh_price || 9999);
            inventory = Number(p.dandh_quantity || 0);
            msrp = Number(p.dandh_msrp || 0);
          }

          if (p.priority === 'ingram') {
            lowest_price = Number(p.ingram_price || 9999);
            inventory = Number(p.ingram_quantity || 0);
            msrp = Number(p.ingram_msrp || 0);
          }

          if (p.priority === 'suppliesNetwork') {
            lowest_price = Number(p.supplies_price || 9999);
            inventory = Number(p.supplies_count || 0);
            msrp = Number(p.supplies_msrp || 0);
          }

          rows.push({
            sku: p.sku,
            manufacturer: p.manufacturer_map || "",
            total_inventory: inventory,
            lowest_price: Number(lowest_price).toFixed(2),
            msrp: Number(msrp).toFixed(2),

            category1: p.category_class || "",
            category2: p.category_class_l2 || "",
            category3: p.category_class_l3 || "",

            priority: p.priority || ""
          });

          processed++;

          if (rows.length >= batchSize) {

            const batchStart = Date.now();

            await RealtimeDist.insertMany(rows); // bulk insert

            console.log(
              `Inserted ${processed}/${products.length} | batch runtime: ${Date.now() - batchStart} ms`
            );

            rows = [];
          }
        }

        // final batch
        if (rows.length > 0) {
          await RealtimeDist.insertMany(rows);
        }
      }

      const totalRuntime = Date.now() - startTime;

      console.log(`Finished ${processed} products`);
      console.log(`Total runtime: ${(totalRuntime / 1000).toFixed(2)} seconds`);
      await RealtimeDist.updateMany(
        { manufacturer: "BROTHER" },
        { $set: { total_inventory:"0"} }
      )
      console.timeEnd("Total Runtime");
    };

    clearLogger = async () => {
      const date = new Date();
      date.setDate(date.getDate() - 15);
      
      try {
        await Logger.deleteMany({
          createdAt: { $lt: date }
        });
        console.log("DONE! Clear Logger");
      } catch (err) {
        console.error("Failed to clear Logger", err);
      }
    }
}

async function getProductList(skip: number, limit: number) {
  try {
    const data = {
      filter: {},
      attr: {
        _id: 0,
        sku: 1,
        dandh_quantity: 1,
        dandh_price: 1,
        dandh_msrp: 1,

        ingram_quantity: 1,
        ingram_price: 1,
        ingram_msrp: 1,
        
        synnex_quantity: 1,
        synnex_price: 1,        
        synnex_msrp: 1,        

        supplies_quantity: 1,
        supplies_count: 1,
        supplies_price: 1,
        supplies_msrp: 1,

        category_class: 1,
        category_class_l2: 1,
        category_class_l3: 1,

        manufacturer_map: 1,
        priority: 1,
      },
      skip,
      sort: {},
      limit,
    };

    const url = "https://console.ecommercebusinessprime.com/api/v3/query";

    console.log(url);

    const response = await axios.post(
      url,
      data,
      { headers: { "Content-Type": "application/json" }, maxBodyLength: Infinity }
    );

    console.log(`Product List res: ${response.data.success}`);

    return response.data; // ✅ Important: return the data
  } catch (error) {
    console.error("Error fetching standard Product List:", error);
    return []; // fallback empty array
  }
}

async function getStandardMapPrice() {
  try {
    const data = {
      filter: {},
      attr: {
        _id: 0,
        product_num: 1,
        new_map_price: 1,
        map_price: 1,
      },
      sort: {},
      limit: 999999,
    };

    const url = "https://console.ecommercebusinessprime.com/api/smp/query";

    console.log(url);

    const response = await axios.post(
      url,
      data,
      { headers: { "Content-Type": "application/json" }, maxBodyLength: Infinity }
    );

    console.log(`SMP res: ${response.data.success}`);

    return response.data; // ✅ Important: return the data
  } catch (error) {
    console.error("Error fetching standard MAP price:", error);
    return []; // fallback empty array
  }
}

async function getAmazonPrice() {
  try {
    const data = {
      model: "AmazonItem",
      filter: {},
      attr: { _id: 0, sku: 1, price: 1 },
      sort: {},
      limit: 9999999,
    };

    const url = "https://console.ecommercebusinessprime.com/api/marketplace/query";

    console.log(url);

    const response = await axios.post(
      url,
      data,
      { headers: { "Content-Type": "application/json" } }
    );

    console.log(`AMZ res: ${response.data.success}`);

    return response.data; // ✅ make sure to return
  } catch (error) {
    console.error("Error fetching Amazon price:", error);
    return []; // fallback empty array
  }
}

async function ApiShopifyCreateProduct(product: any, content: any): Promise<boolean> { 
    let body_html = "";

    if (content.bullet_points) body_html += content.bullet_points;
    if (content.description) body_html += content.description;
    if (content.specification) body_html += content.specification;

    if (!body_html.trim()) return false;
    if (!Array.isArray(content.images) || content.images.length === 0) return false;

    const basePrice = Number(product.lowest_price);
    if (isNaN(basePrice)) return false;

    const dist_price = (basePrice * 0.2).toFixed(2);

    let name = content.name ?? "";

    if (name.length > 200) {
      name = name.slice(0, 200);
    }

    name += ` - ${product.sku}`;

    const data = {
        product: {
          title: name,
          body_html,
          vendor: product.manufacturer,
          published: false,
          images: content.images.map((img: any) => ({ src: img })),
          variants: [  
            {
              price: dist_price,
              sku: product.sku,
              barcode: product.upc,
            },
          ],
        },
    };

  // console.log(data);
  // return false;

  try {
    const response = await axios.post(
      `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/2025-01/products.json`,
      data,
      {
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": process.env.SHOPIFY_ACCESS_TOKEN!,
        },
      }
    );

    console.log("✅ Product created:", response.data.product.id);
    return true;
  } catch (error: any) {
    console.error("❌ Failed to create product:", error.response?.data || error.message);
    return false;
  }
}

function UpdateShopifyInventory(
  sku: string,
  inventory_item_id: string,
  qty: number
) {
  try {
    const data = {
      location_id: Number(process.env.SHOPIFY_LOCATION_ID), // fallback
      inventory_item_id,
      available: qty,
    };

    const url = `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/2025-01/inventory_levels/set.json`;

    const config = {
      method: "post",
      maxBodyLength: Infinity,
      url,
      headers: {
        "X-Shopify-Access-Token": process.env.SHOPIFY_ACCESS_TOKEN!,
        "Content-Type": "application/json",
      },
      data,
    };

    const response = axios.request(config);

    console.log("✅ "+sku+" - "+qty+" Updated successfully!");

  } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error("❌ Shopify API Error:", {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
        });
      } else {
        console.error("❌ Unexpected Error:", error);
      }
  }
}

// ✅ Get products from Shopify API
async function GetShopifyProducts(since_id: string): Promise<ApiShopifyProductInterface[] | null> {
  try {
    const url = `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/2025-01/products.json?limit=250&since_id=${since_id}`;

    console.log("🌐 Fetching:", url);

    const response = await axios.get(url, {
      maxBodyLength: Infinity,
      headers: {
        "X-Shopify-Access-Token": process.env.SHOPIFY_ACCESS_TOKEN!,
      },
    });

    return response.data.products;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error("❌ Axios error:", error.response?.data || error.message);
    } else {
      console.error("❌ Unexpected error:", error);
    }
    return null;
  }
}

//export class
export default new ShopifyCtrl()