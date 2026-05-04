import {createGraphQLClient} from '@shopify/graphql-client';
import dotenv from "dotenv";
dotenv.config();

class GraphQL {

  productTaxonomyNodes = async (childrenOf: string) => {
    console.log(childrenOf);

    try {
      const client = GraphQLClient();

      const query = `
        query MyQuery {
          taxonomy {
            categories(first: 250, childrenOf: "${childrenOf}") {
              nodes {
                id
                fullName
                name
                parentId
                attributes(first: 20) {
                  nodes {
                    ... on TaxonomyChoiceListAttribute {
                      id
                      name
                      values(first: 20) {
                        nodes {
                          id
                          name
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `; 

      // ✅ Send the query
      const response = await client.request(query);
      // console.log("✅ Shopify Response:", response);

      return response;
      
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL Query failed:", err);
      }
      return [];
    }
  }

  getProductsGraphQL = async (cursor: string | null) => {
    try {
      
      const client = GraphQLClient();

      const after = cursor ? `after: "${cursor}"` : ``;

      const query = `
        query MyQuery2 {
          products(
            first: 250
            ${after}
          ) { 
            nodes {
              id
              vendor
              status
              category {
                name
                fullName
                id
              }
              title
              variants(first: 1) { 
                nodes {
                  sku
                  barcode
                  inventoryQuantity
                  price
                  compareAtPrice
                  inventoryItem {
                    tracked
                    id
                  }
                  id
                }
              }
              updatedAt
              createdAt
              publishedAt
              media(first: 1) {
                nodes {
                  preview {
                    image {
                      url(transform: {})
                    }
                  }
                }
              }
            }
            pageInfo {
              hasNextPage
              endCursor

            }
          }
        }
      `; 

      // ✅ Send the query
      const response = await client.request(query);
      return response;
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL Query failed:", err);
      }

      return [];
    }
  }

  updateCategoryGraphQL = async (sku: string, categoryId: string, productId: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation UpdateProductWithMetafields($product: ProductUpdateInput!) {
          productUpdate(product: $product) {
            userErrors {
              field
              message
            }
            product {
              id
              category {
                id
                fullName
              }
            }
          }
        }
      `;

      const variables = {
        product: {
          id: 'gid://shopify/Product/'+productId,
          category: categoryId,
        }
      };

      // ✅ Send the query
      await client.request(query, { variables });
      // console.log("✅ Shopify Response: success");
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updateVendorGraphQL = async (productId: string, vendor: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation UpdateProductWithMetafields($product: ProductUpdateInput!) {
          productUpdate(product: $product) {
            userErrors {
              field
              message
            }
            product {
              id
              vendor
            }
          }
        }
      `;

      const variables = {
        product: {
          id: 'gid://shopify/Product/'+productId,
          vendor,
        }
      };

      // ✅ Send the query
      await client.request(query, { variables });
      // console.log("✅ Shopify Response: success");
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updateImageGraphQL = async (productId: string, vendor: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation UpdateProductWithMetafields($product: ProductUpdateInput!) {
          productUpdateMedia(media: $media, productId: $productId) {
            userErrors {
              field
              message
            }
            product {
              id
              media {
                alt
              }
            }
          }
        }
      `;

      const variables = {
        product: {
          id: 'gid://shopify/Product/'+productId,
          "media": [
              {
                  "alt": "Some alt text",
                  "id": "gid://shopify/Video/723685877"
              },
              {
                  "alt": "Some more alt text",
                  "id": "gid://shopify/MediaImage/853695510"
              }
          ]
        }
      };

      // ✅ Send the query
      await client.request(query, { variables });
      // console.log("✅ Shopify Response: success");
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updateStatusGraphQL = async (sku: string, productId: string, status: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation UpdateProductWithMetafields($product: ProductUpdateInput!) {
          productUpdate(product: $product) {
            userErrors {
              field
              message
            }
            product {
              id
              status
            }
          }
        }
      `;

      const variables = {
        product: {
          id: 'gid://shopify/Product/'+productId,
          status: `${status}`
        }
      };

      // ✅ Send the query
      await client.request(query, { variables });
      // console.log("✅ Shopify Response: success");
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updateGoogleMetaGraphQL = async (sku: string, productId: string, variantId: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation bulkVariantMetafields($metafields: [MetafieldsSetInput!]!) {
          metafieldsSet(metafields: $metafields) {
            metafields {
              id
              key
              namespace
              value
              type
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      /*const variables = {
        productId: `gid://shopify/Product/${productId}`,
        variants: [
          {
            id: `gid://shopify/ProductVariant/${variantId}`,
            metafields: [
              {
                key: "mm-google-shopping.mpn",
                value: `${sku}`,
                type: "single_line_text_field"
              },
              {
                key: "mm-google-shopping.condition",
                value: `new`,
                type: "single_line_text_field"
              }
            ]
          }
        ]
      };*/

      /*const variables = {
        "metafields": [
          {
            ownerId: `gid://shopify/ProductVariant/${variantId}`,
            namespace: "mm-google-shopping.mpn",
            key: "mm-google-shopping.mpn",
            type: "single_line_text_field",
            value: `${sku}`
          },
          {
            ownerId: `gid://shopify/ProductVariant/${variantId}`,
            namespace: "mm-google-shopping.condition",
            key: "mm-google-shopping.condition",
            type: "single_line_text_field",
            value: "new"
          }
        ]
      };*/

      const variables = {
        "metafields": [
          {
            "ownerId": "gid://shopify/ProductVariant/42324664844386",
            "namespace": "custom",
            "key": "mm-google-shopping.mpn",
            "type": "single_line_text_field",
            "value": "U444-016-H"
          },
          {
            "ownerId": "gid://shopify/ProductVariant/42324664844386",
            "namespace": "custom",
            "key": "mm-google-shopping.condition",
            "type": "single_line_text_field",
            "value": "new"
          }
        ]
      };



      // ✅ Send the query
      const response = await client.request(query, { variables });
      console.log("✅ Shopify Response: success",JSON.stringify(response));
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updatePriceGraphQL = async (product_id: string, variant_id: string, price: string, msrp: string) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
          productVariantsBulkUpdate(productId: $productId, variants: $variants) {
            product {
              id
            }
            productVariants {
              id
              price
              compareAtPrice
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      const variables = {
        productId: `gid://shopify/Product/${product_id}`,
        variants: {
          id: `gid://shopify/ProductVariant/${variant_id}`,
          price: `${price}`,
          compareAtPrice: `${msrp}`
        }
      };

      // ✅ Send the query
      const response = await client.request(query, { variables });

    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  updateInventoryGraphQL = async (input: any[]) => {
    try {
      const client = GraphQLClient();

      const query = `
        mutation InventorySet($input: InventorySetQuantitiesInput!) {
          inventorySetQuantities(input: $input) {
            inventoryAdjustmentGroup {
              createdAt
              reason
              referenceDocumentUri
              changes {
                name
                delta
              }
            }
            userErrors {
              field
              message
            }
          }
        }
      `;

      const variables = {
        input: {
          name: "available",
          reason: "correction",
          referenceDocumentUri: "logistics://some.warehouse/take/2023-01-23T13:14:15Z",
          quantities: input,
          ignoreCompareQuantity: true
        }      
      };

      // ✅ Send the query
      const response = await client.request(query, { variables });
      console.log("✅ Shopify Response: success");
    } catch (err: any) {
      if (err.response?.errors) {
        console.error("❌ Shopify GraphQL errors:", JSON.stringify(err.response.errors, null, 2));
      } else {
        console.error("❌ GraphQL inventory update failed:", err);
      }
    }
  }

  
}

function GraphQLClient() {
  const client = createGraphQLClient({
        url: `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/2026-01/graphql.json`,
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': process.env.SHOPIFY_ACCESS_TOKEN,
        }
      });
  return client;
}

export default new GraphQL();