"use strict";

const { getPrismaClient } = require("../prismaClient");
const bcrypt = require("bcryptjs");

const getPath = (value, path) => {
  if (!path) return value;
  return String(path).split(".").reduce((current, key) => {
    if (current == null) return undefined;
    return current[key];
  }, value);
};

const setPath = (target, path, value) => {
  const keys = String(path).split(".");
  let current = target;
  for (let index = 0; index < keys.length - 1; index += 1) {
    if (!current[keys[index]] || typeof current[keys[index]] !== "object") current[keys[index]] = {};
    current = current[keys[index]];
  }
  current[keys[keys.length - 1]] = value;
};

const unsetPath = (target, path) => {
  const keys = String(path).split(".");
  let current = target;
  for (let index = 0; index < keys.length - 1; index += 1) {
    if (current == null) return;
    current = current[keys[index]];
  }
  if (current) delete current[keys[keys.length - 1]];
};

const clone = (value) => {
  if (value == null) return value;
  return JSON.parse(JSON.stringify(value, (_key, item) => item));
};

const matchesValue = (actual, expected) => {
  if (expected && typeof expected === "object" && !(expected instanceof Date)) {
    if (Object.prototype.hasOwnProperty.call(expected, "$in")) return expected.$in.some((item) => matchesValue(actual, item));
    if (Object.prototype.hasOwnProperty.call(expected, "$nin")) return !expected.$nin.some((item) => matchesValue(actual, item));
    if (Object.prototype.hasOwnProperty.call(expected, "$ne")) return String(actual) !== String(expected.$ne);
    const getComparableValue = (value) => {
      if (value instanceof Date) return value.getTime();
      const timestamp = typeof value === "string" ? Date.parse(value) : NaN;
      return Number.isFinite(timestamp) ? timestamp : Number(value);
    };
    if (Object.prototype.hasOwnProperty.call(expected, "$gt")) return getComparableValue(actual) > getComparableValue(expected.$gt);
    if (Object.prototype.hasOwnProperty.call(expected, "$gte")) return getComparableValue(actual) >= getComparableValue(expected.$gte);
    if (Object.prototype.hasOwnProperty.call(expected, "$lt")) return getComparableValue(actual) < getComparableValue(expected.$lt);
    if (Object.prototype.hasOwnProperty.call(expected, "$lte")) return getComparableValue(actual) <= getComparableValue(expected.$lte);
    if (Object.prototype.hasOwnProperty.call(expected, "$regex")) {
      const flags = expected.$options || "";
      return new RegExp(expected.$regex, flags).test(String(actual ?? ""));
    }
    if (Object.prototype.hasOwnProperty.call(expected, "$exists")) return (actual !== undefined) === expected.$exists;
  }
  return String(actual ?? "") === String(expected ?? "");
};

const matchesFilter = (document, filter) => {
  if (!filter || typeof filter !== "object") return true;
  for (const [key, expected] of Object.entries(filter)) {
    if (key === "$and") {
      if (!expected.every((part) => matchesFilter(document, part))) return false;
      continue;
    }
    if (key === "$or") {
      if (!expected.some((part) => matchesFilter(document, part))) return false;
      continue;
    }
    if (!matchesValue(getPath(document, key), expected)) return false;
  }
  return true;
};

const evaluateExpression = (expression, row) => {
  if (!expression || typeof expression !== "object") return false;
  if (expression.$ne) {
    const [path, expected] = expression.$ne;
    const actual = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
    return String(actual ?? "") !== String(expected ?? "");
  }
  if (expression.$gte) {
    const [path, expected] = expression.$gte;
    const actual = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
    return getComparableDateOrNumber(actual) >= getComparableDateOrNumber(expected);
  }
  if (expression.$in) {
    const [path, values = []] = expression.$in;
    const actual = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
    return values.some((value) => String(value) === String(actual));
  }
  return false;
};

const getComparableDateOrNumber = (value) => {
  if (value instanceof Date) return value.getTime();
  const timestamp = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? timestamp : Number(value);
};

class SupabaseDocument {
  constructor(modelName, schema, document) {
    const plain = clone(document || {});
    if (schema?.paths) {
      Object.entries(schema.paths).forEach(([key, path]) => {
        if (plain[key] !== undefined) return;
        const defaultValue = typeof path.defaultValue === "function"
          ? path.defaultValue()
          : path.defaultValue;
        if (defaultValue !== undefined) plain[key] = clone(defaultValue);
      });
    }
    Object.assign(this, plain);
    this._modelName = modelName;
    this._schema = schema;
    this._isSupabaseDocument = true;
    Object.entries(schema.methods || {}).forEach(([key, method]) => {
      this[key] = method.bind(this);
    });
  }

  set(path, value) {
    setPath(this, path, clone(value));
    return this;
  }

  async save() {
    const prisma = getPrismaClient();
    if (!prisma) throw new Error("Supabase is not configured.");
    const mongoId = String(this._id || this.id || cryptoRandomId());
    this._id = mongoId;
    const plain = this.toObject();
    plain.password = await preparePassword(plain.password);
    const institutionId = plain.institutionId ? String(plain.institutionId) : null;
    await prisma.legacyDocument.upsert({
      where: { modelName_mongoId: { modelName: this._modelName, mongoId } },
      create: {
        modelName: this._modelName,
        collectionName: `${this._modelName}s`,
        mongoId,
        institutionId,
        document: plain,
      },
      update: {
        institutionId,
        document: plain,
      },
    });
    return this;
  }

  toObject() {
    const plain = {};
    Object.entries(this).forEach(([key, value]) => {
      if (key.startsWith("_modelName") || key.startsWith("_schema") || key.startsWith("_isSupabaseDocument")) return;
      if (typeof value === "function") return;
      plain[key] = clone(value);
    });
    return plain;
  }

  toJSON() {
    return this.toObject();
  }
}

const cryptoRandomId = () => {
  const { randomUUID } = require("crypto");
  return randomUUID();
};

const isPasswordHash = (value) =>
  typeof value === "string" && /^\$2[aby]\$\d{2}\$/.test(value);

const preparePassword = async (value) => {
  if (typeof value !== "string" || value.length === 0 || isPasswordHash(value)) return value;
  return bcrypt.hash(value, 10);
};

class SupabaseQuery {
  constructor(modelName, schema, promise) {
    this.modelName = modelName;
    this.schema = schema;
    this.promise = promise;
    this.selected = null;
    this.sortSpec = null;
    this.limitValue = null;
    this.skipValue = 0;
    this.distinctField = null;
  }

  select(fields) {
    this.selected = fields;
    return this;
  }

  sort(spec) {
    this.sortSpec = spec;
    return this;
  }

  limit(value) {
    this.limitValue = Number(value);
    return this;
  }

  skip(value) {
    this.skipValue = Number(value);
    return this;
  }

  lean() {
    this.isLean = true;
    return this;
  }

  distinct(field) {
    this.distinctField = field;
    return this;
  }

  populate() {
    return this;
  }

  async exec() {
    let result = await this.promise;
    if (Array.isArray(result)) {
      result = result.slice(this.skipValue);
      if (this.limitValue !== null) result = result.slice(0, this.limitValue);
      if (this.sortSpec) {
        const entries = Object.entries(this.sortSpec);
        result.sort((left, right) => {
          for (const [key, direction] of entries) {
            const a = getPath(left, key);
            const b = getPath(right, key);
            if (String(a) === String(b)) continue;
            const comparison = String(a ?? "") < String(b ?? "") ? -1 : 1;
            return comparison * (direction === -1 || direction === "desc" ? -1 : 1);
          }
          return 0;
        });
      }
    }
    if (this.selected && typeof this.selected === "string") {
      const excluded = new Set(this.selected.split(/\s+/).filter((field) => field.startsWith("-")).map((field) => field.slice(1)));
      const included = new Set(
        this.selected
          .split(/\s+/)
          .filter((field) => field && !field.startsWith("-"))
          .map((field) => field.replace(/^\+/, ""))
      );
      const selectedFields = this.selected.split(/\s+/).filter(Boolean);
      const positiveAdditionsOnly = selectedFields.length > 0 && selectedFields.every((field) => field.startsWith("+"));
      if (!positiveAdditionsOnly) {
        const project = (item) => {
          if (!item) return item;
          const plain = item._isSupabaseDocument ? item.toObject() : clone(item);
          for (const field of excluded) unsetPath(plain, field);
          if (included.size && !selectedFields.every((field) => field.startsWith("+") || field.startsWith("-"))) {
            const projected = {};
            included.forEach((field) => setPath(projected, field, getPath(plain, field)));
                if (plain._id !== undefined) setPath(projected, "_id", plain._id);
            return projected;
          }
          return plain;
        };
        result = Array.isArray(result) ? result.map(project) : project(result);
      }
    }
    if (this.isLean) {
      result = Array.isArray(result)
        ? result.map((item) => (item._isSupabaseDocument ? item.toObject() : clone(item)))
        : result && result._isSupabaseDocument ? result.toObject() : result;
    } else if (Array.isArray(result)) {
      result = result.map((item) => item instanceof SupabaseDocument ? item : new SupabaseDocument(this.modelName, this.schema, item));
    } else if (result && !(result instanceof SupabaseDocument)) {
      result = new SupabaseDocument(this.modelName, this.schema, result);
    }
    if (this.distinctField) {
      const values = (Array.isArray(result) ? result : [result]).map((item) =>
        getPath(item?._isSupabaseDocument ? item.toObject() : item, this.distinctField)
      ).filter((value, index, all) => value !== undefined && all.findIndex((other) => String(other) === String(value)) === index);
      return values;
    }
    return result;
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }

  catch(reject) {
    return this.exec().catch(reject);
  }
}

const getCollectionName = (modelName) => `${modelName}s`;

const createSupabaseModel = (modelName, schema) => {
  const findRows = async (filter) => {
    const prisma = getPrismaClient();
    if (!prisma) return [];
    const rows = await prisma.legacyDocument.findMany({
      where: { modelName },
      orderBy: { createdAt: "desc" },
    });
    return rows.filter((row) => matchesFilter(row.document, filter)).map((row) => row.document);
  };

  class SupabaseModel extends SupabaseDocument {
    constructor(document) {
      super(modelName, schema, document);
    }

    static async exists(filter = {}) {
      const rows = await findRows(filter);
      if (!rows.length) return null;
      return { _id: rows[0]._id };
    }

    static find(filter = {}) {
      return new SupabaseQuery(modelName, schema, findRows(filter));
    }

    static findOne(filter = {}) {
      return new SupabaseQuery(modelName, schema, findRows(filter).then((rows) => rows[0] || null));
    }

    static findById(id) {
      return new SupabaseQuery(modelName, schema, findRows({ _id: String(id) }).then((rows) => rows[0] || null));
    }

    static async countDocuments(filter = {}) {
      return (await findRows(filter)).length;
    }

    static async distinct(field, filter = {}) {
      const rows = await findRows(filter);
      const values = rows.map((row) => getPath(row, field)).filter((value, index, all) =>
        value !== undefined && all.findIndex((other) => String(other) === String(value)) === index
      );
      return values;
    }

    static async create(payload) {
      const document = new SupabaseDocument(modelName, schema, payload);
      await document.save();
      return document;
    }

    static async insertMany(payloads = []) {
      const documents = [];
      for (const payload of payloads) {
        const document = new SupabaseDocument(modelName, schema, payload);
        await document.save();
        documents.push(document);
      }
      return documents;
    }

    static async deleteMany(filter = {}) {
      const rows = await findRows(filter);
      const prisma = getPrismaClient();
      await prisma.legacyDocument.deleteMany({
        where: {
          modelName,
          mongoId: { in: rows.map((row) => String(row._id)).filter(Boolean) },
        },
      });
      return { deletedCount: rows.length };
    }

    static async deleteOne(filter = {}) {
      const rows = await findRows(filter);
      if (!rows.length) return { deletedCount: 0 };
      const prisma = getPrismaClient();
      await prisma.legacyDocument.deleteMany({
        where: {
          modelName,
          mongoId: rows[0]._id,
        },
      });
      return { deletedCount: 1 };
    }

    static async updateOne(filter = {}, update = {}) {
      const row = (await findRows(filter))[0];
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      await applyUpdate(modelName, row, update);
      return { matchedCount: 1, modifiedCount: 1 };
    }

    static async updateMany(filter = {}, update = {}) {
      const rows = await findRows(filter);
      for (const row of rows) await applyUpdate(modelName, row, update);
      return { matchedCount: rows.length, modifiedCount: rows.length };
    }

    static findOneAndUpdate(filter = {}, update = {}, options = {}) {
      const operation = (async () => {
        const row = (await findRows(filter))[0];
        if (!row) {
          if (options.upsert) {
            const created = { ...filter, ...update.$set };
            const document = new SupabaseDocument(modelName, schema, created);
            await document.save();
            return options.new ? document : null;
          }
          return null;
        }
        await applyUpdate(modelName, row, update);
        const mongoId = String(row._id || row.id);
        const updatedRows = await findRows({ _id: mongoId });
        const updated = updatedRows[0] || row;
        return options.new
          ? new SupabaseDocument(modelName, schema, updated)
          : new SupabaseDocument(modelName, schema, row);
      })();
      return new SupabaseQuery(modelName, schema, operation);
    }

    static async findByIdAndUpdate(id, update = {}, options = {}) {
      return SupabaseModel.findOneAndUpdate({ _id: String(id) }, update, options);
    }

    static async findByIdAndDelete(id) {
      const row = (await findRows({ _id: String(id) }))[0];
      if (!row) return null;
      await SupabaseModel.deleteMany({ _id: String(id) });
      return new SupabaseDocument(modelName, schema, row);
    }

    static async aggregate(pipeline = []) {
      let rows = await findRows({});
      for (const stage of pipeline) {
        if (stage.$match) rows = rows.filter((row) => matchesFilter(row, stage.$match));
        if (stage.$group) {
          const groups = new Map();
          for (const row of rows) {
            const rawId = stage.$group._id;
            const groupId = typeof rawId === "string" && rawId.startsWith("$")
              ? getPath(row, rawId.slice(1))
              : rawId && typeof rawId === "object"
                ? Object.fromEntries(Object.entries(rawId).map(([key, path]) =>
                  [key, typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path]
                ))
                : rawId;
            const key = JSON.stringify(groupId);
            if (!groups.has(key)) groups.set(key, { _id: groupId });
            const output = groups.get(key);
            for (const [field, expression] of Object.entries(stage.$group)) {
              if (field === "_id") continue;
              if (expression.$sum !== undefined) {
                let increment = 1;
                if (typeof expression.$sum === "object") {
                  const cond = expression.$sum.$cond;
                  if (cond) {
                    const [condition, whenTrue, whenFalse] = cond;
                    increment = evaluateExpression(condition, row) ? Number(whenTrue) : Number(whenFalse);
                  } else if (typeof expression.$sum === "string" && expression.$sum.startsWith("$")) {
                    increment = Number(getPath(row, expression.$sum.slice(1)) || 0);
                  }
                } else if (typeof expression.$sum === "number") {
                  increment = expression.$sum;
                } else if (typeof expression.$sum === "string" && expression.$sum.startsWith("$")) {
                  increment = Number(getPath(row, expression.$sum.slice(1)) || 0);
                }
                output[field] = (output[field] || 0) + increment;
              } else if (expression.$avg !== undefined) {
                const valueField = expression.$avg;
                const value = typeof valueField === "string" && valueField.startsWith("$")
                  ? Number(getPath(row, valueField.slice(1)) || 0)
                  : Number(valueField || 0);
                output[`__${field}_values`] = [...(output[`__${field}_values`] || []), value];
              } else if (expression.$addToSet !== undefined) {
                const path = expression.$addToSet;
                const value = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
                output[field] = output[field] || [];
                if (!output[field].some((item) => String(item) === String(value))) output[field].push(value);
              } else if (expression.$max !== undefined) {
                const path = expression.$max;
                const value = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
                if (output[field] === undefined || String(value) > String(output[field])) output[field] = value;
              } else if (expression.$first !== undefined) {
                const path = expression.$first;
                if (output[field] === undefined) {
                  output[field] = typeof path === "string" && path.startsWith("$") ? getPath(row, path.slice(1)) : path;
                }
              }
            }
          }
          rows = Array.from(groups.values()).map((group) => {
            for (const field of Object.keys(group).filter((key) => key.endsWith("_values"))) {
              const name = field.slice(2, -7);
              group[name] = (group[field].reduce((sum, value) => sum + value, 0) / group[field].length) || 0;
              delete group[field];
            }
            return group;
          });
        }
        if (stage.$project) {
          rows = rows.map((row) => {
            const projected = {};
            for (const [field, expression] of Object.entries(stage.$project)) {
              if (expression === 0) continue;
              if (expression === 1) {
                const value = getPath(row, field);
                if (value !== undefined) projected[field] = value;
              } else if (typeof expression === "string" && expression.startsWith("$")) {
                projected[field] = getPath(row, expression.slice(1));
              }
            }
            return projected;
          });
        }
        if (stage.$sort) {
          const entries = Object.entries(stage.$sort);
          rows.sort((left, right) => {
            for (const [field, direction] of entries) {
              const a = getPath(left, field);
              const b = getPath(right, field);
              if (String(a) === String(b)) continue;
              const comparison = String(a ?? "") < String(b ?? "") ? -1 : 1;
              return comparison * (direction === -1 ? -1 : 1);
            }
            return 0;
          });
        }
        if (stage.$limit) rows = rows.slice(0, stage.$limit);
      }
      return rows;
    }
  }

  return SupabaseModel;
};

const applyUpdate = async (modelName, document, update) => {
  const plain = clone(document);
  const set = update.$set || (!update.$inc && !update.$push && !update.$pull && !update.$unset ? update : {});
  for (const [key, value] of Object.entries(set)) {
    setPath(plain, key, key === "password" ? await preparePassword(clone(value)) : clone(value));
  }

  if (update.$inc) {
    for (const [key, increment] of Object.entries(update.$inc)) {
      const current = Number(getPath(plain, key) || 0);
      setPath(plain, key, current + Number(increment));
    }
  }
  if (update.$push) {
    for (const [key, value] of Object.entries(update.$push)) {
      const current = getPath(plain, key);
      setPath(plain, key, Array.isArray(current) ? [...current, clone(value)] : [clone(value)]);
    }
  }
  if (update.$pull) {
    for (const [key, value] of Object.entries(update.$pull)) {
      const current = getPath(plain, key);
      setPath(plain, key, Array.isArray(current) ? current.filter((item) => !matchesValue(item, value)) : []);
    }
  }
  if (update.$unset) {
    Object.keys(update.$unset).forEach((key) => unsetPath(plain, key));
  }

  const prisma = getPrismaClient();
  const mongoId = String(plain._id || plain.id);
  await prisma.legacyDocument.upsert({
    where: { modelName_mongoId: { modelName, mongoId } },
    create: {
      modelName,
      collectionName: getCollectionName(modelName),
      mongoId,
      institutionId: plain.institutionId ? String(plain.institutionId) : null,
      document: plain,
    },
    update: {
      institutionId: plain.institutionId ? String(plain.institutionId) : null,
      document: plain,
    },
  });
};

module.exports = { createSupabaseModel };
