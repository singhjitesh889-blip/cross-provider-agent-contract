#!/usr/bin/env node
// validate.mjs — a small, dependency-free validator against
// schema/result-envelope.schema.json. Not a full JSON Schema implementation
// — enough of one to prove the contract is machine-checkable, not just a doc.

import { readFileSync } from 'node:fs'

const schema = JSON.parse(
  readFileSync(new URL('../schema/result-envelope.schema.json', import.meta.url), 'utf-8')
)

function validateObject(schema, data) {
  const errors = []

  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return [`root: expected object, got ${Array.isArray(data) ? 'array' : typeof data}`]
  }

  for (const req of schema.required || []) {
    if (!(req in data)) errors.push(`${req}: missing required field`)
  }

  for (const [key, value] of Object.entries(data)) {
    const propSchema = schema.properties?.[key]
    if (!propSchema) {
      if (schema.additionalProperties === false) {
        errors.push(`${key}: unexpected field, not in contract`)
      }
      continue
    }
    errors.push(...validateValue(propSchema, value, key))
  }

  return errors
}

function validateValue(schema, value, path) {
  const errors = []

  if (schema.type === 'string' && typeof value !== 'string') errors.push(`${path}: expected string, got ${typeof value}`)
  if (schema.type === 'number' && typeof value !== 'number') errors.push(`${path}: expected number, got ${typeof value}`)
  if (schema.type === 'array' && !Array.isArray(value)) errors.push(`${path}: expected array, got ${typeof value}`)
  if (schema.type === 'object' && (typeof value !== 'object' || value === null || Array.isArray(value))) {
    errors.push(`${path}: expected object, got ${typeof value}`)
  }

  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: '${value}' not in allowed values [${schema.enum.join(', ')}]`)
  }
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) {
    errors.push(`${path}: '${value}' does not match pattern ${schema.pattern}`)
  }
  if (typeof schema.minimum === 'number' && typeof value === 'number' && value < schema.minimum) {
    errors.push(`${path}: ${value} is below minimum ${schema.minimum}`)
  }
  if (typeof schema.maximum === 'number' && typeof value === 'number' && value > schema.maximum) {
    errors.push(`${path}: ${value} is above maximum ${schema.maximum}`)
  }
  if (schema.type === 'array' && schema.items?.type === 'string' && Array.isArray(value)) {
    value.forEach((item, i) => {
      if (typeof item !== 'string') errors.push(`${path}[${i}]: expected string, got ${typeof item}`)
    })
  }

  return errors
}

const filePath = process.argv[2]
if (!filePath) {
  console.error('Usage: node src/validate.mjs <path-to-envelope.json>')
  process.exit(2)
}

const data = JSON.parse(readFileSync(filePath, 'utf-8'))
const errors = validateObject(schema, data)

if (errors.length === 0) {
  console.log(`✓ VALID — ${filePath} conforms to the result envelope contract`)
  process.exit(0)
} else {
  console.log(`✗ INVALID — ${filePath}`)
  errors.forEach(e => console.log(`  - ${e}`))
  process.exit(1)
}
