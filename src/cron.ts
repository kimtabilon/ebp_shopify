import { CronJob } from "cron";

import ShopifyCtrl from './shopify.controller.ts';

const runclearLogger = () => {
  return new CronJob(
    "1 1 * * *", //
    async function () {
      await ShopifyCtrl.clearLogger();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

const rundownloadRealtimeDist = () => {
  return new CronJob(
    "0 */2 * * *", //
    async function () {
      await ShopifyCtrl.downloadRealtimeDist();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

const rundownloadProductsGraphQL = () => {
  return new CronJob(
    "0 */2 * * *", //
    async function () {
      await ShopifyCtrl.downloadProductsGraphQL();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

const runupdatePriceGraphQL = () => {
  return new CronJob(
    "20 */2 * * *", //
    async function () {
      await ShopifyCtrl.updatePriceGraphQL();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

const runupdateInventoryGraphQL = () => {
  return new CronJob(
    "30 */2 * * *", //
    async function () {
      await ShopifyCtrl.updateInventoryGraphQL();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

const runactivateNotZero = () => {
  return new CronJob(
    "40 */2 * * *", //
    async function () {
      await ShopifyCtrl.activateNotZero();
    }, // onTick
    null, // onComplete
    true, // start
    "America/Los_Angeles" // timeZone
  );
}

export const RunCronJob = () => {
	const clearLogger = runclearLogger();
  clearLogger.start();

  const downloadRealtimeDist = rundownloadRealtimeDist();
  downloadRealtimeDist.start();

  const downloadProductsGraphQL = rundownloadProductsGraphQL();
  downloadProductsGraphQL.start();

  const updatePriceGraphQL = runupdatePriceGraphQL();
  updatePriceGraphQL.start();
  
  const updateInventoryGraphQL = runupdateInventoryGraphQL();
  updateInventoryGraphQL.start();
  
  const activateNotZero = runactivateNotZero();
  activateNotZero.start();
  
}