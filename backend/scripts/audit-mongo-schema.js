"use strict";

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const auditMongoSchema = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is required for a read-only MongoDB audit.");
  }

  await mongoose.connect(mongoUri);

  const modelsDirectory = path.join(__dirname, "..", "models");
  for (const fileName of fs.readdirSync(modelsDirectory)) {
    if (fileName.endsWith(".js")) require(path.join(modelsDirectory, fileName));
  }

  const report = [];
  for (const modelName of mongoose.modelNames().sort()) {
    const model = mongoose.model(modelName);
    const count = await model.countDocuments();
    report.push({
      model: modelName,
      collection: model.collection.collectionName,
      documents: count,
      fields: Object.keys(model.schema.paths).sort(),
      indexes: model.schema.indexes().map(([fields, options]) => ({ fields, options })),
    });
  }

  console.log(JSON.stringify({ database: mongoose.connection.name, models: report }, null, 2));
  await mongoose.disconnect();
};

auditMongoSchema().catch(async (error) => {
  console.error("MongoDB audit failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
