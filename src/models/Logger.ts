
export interface LoggerAttributes {
  from?: string | null;
  info?: any | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface LoggerDocument extends LoggerAttributes, Document {}

import mongoose, { Schema } from "mongoose";

const LoggerSchema = new Schema<LoggerDocument>(
  {
    from: { type: String, default: null },
    info: { type: Schema.Types.Mixed, default: null }, // JSON field
  },
  {
    collection: "logs",
    timestamps: true, // automatically adds createdAt & updatedAt
  }
);

const Logger =
  mongoose.models.Logger || mongoose.model<LoggerDocument>("Logger", LoggerSchema);

export default Logger;
