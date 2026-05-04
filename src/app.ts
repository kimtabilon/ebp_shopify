import express from 'express'
import dotenv from 'dotenv'

import { db } from './connection.ts'
import { RunCronJob } from './cron.ts'
import { ShopifyRouter } from './shopify.route.ts'

dotenv.config()

const app = express()

//middlewares
app.use(express.json())
app.use(express.urlencoded({extended: true}))

//routes
app.use('/api/shopify', ShopifyRouter) 

RunCronJob(); 

//db connection then server connection
db.then(() => {
    app.listen(process.env.PORT, () => console.log(`Server is listening on port ${process.env.PORT}`))
})