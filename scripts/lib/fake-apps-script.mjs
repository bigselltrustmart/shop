/**
 * Runs the real Apps Script order-service files inside Node with small fakes
 * for Google services. Used by the order-service tests and by the local fake
 * server (scripts/fake-order-service.mjs). Nothing here talks to Google.
 */
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
export const ORDER_SERVICE_DIR = path.join(root, 'apps-script-source', 'order-service')
const FILES = ['Utils.gs', 'Sheets.gs', 'Pricing.gs', 'Orders.gs', 'Invoices.gs', 'Notifications.gs', 'Tracking.gs', 'Admin.gs', 'Main.gs']

const productsJson = fs.readFileSync(path.join(root, 'data', 'products.json'), 'utf8')
const settingsJson = fs.readFileSync(path.join(root, 'data', 'settings.json'), 'utf8')
const sha256 = (text) => crypto.createHash('sha256').update(String(text)).digest('hex')

export class FakeSheet {
  constructor(name) {
    this.name = name
    this.data = []
  }
  getName() {
    return this.name
  }
  getLastRow() {
    return this.data.length
  }
  getMaxRows() {
    return Math.max(this.data.length, 1000)
  }
  appendRow(row) {
    this.data.push(row.slice())
  }
  getDataRange() {
    return { getValues: () => this.data.map((row) => row.slice()) }
  }
  getRange(row, col, numRows = 1, numCols = 1) {
    const sheet = this
    return {
      getValues() {
        const out = []
        for (let r = 0; r < numRows; r++) {
          const source = sheet.data[row - 1 + r] || []
          out.push(source.slice(col - 1, col - 1 + numCols))
        }
        return out
      },
      setValues(values) {
        for (let r = 0; r < values.length; r++) {
          const target = row - 1 + r
          while (sheet.data.length <= target) sheet.data.push([])
          for (let c = 0; c < values[r].length; c++) sheet.data[target][col - 1 + c] = values[r][c]
        }
        return this
      },
      setValue(value) {
        return this.setValues([[value]])
      },
      setFontWeight() {
        return this
      },
      setBackground() {
        return this
      },
      setNumberFormat() {
        return this
      },
    }
  }
  setFrozenRows() {}
}

export function parseOutput(output) {
  const text = output && typeof output.getContent === 'function' ? output.getContent() : output
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export function createOrderService({
  failDrive = false,
  failMail = false,
  scriptUrl = 'https://script.test/exec',
  adminPassword = 'admin-pass-123',
} = {}) {
  const sheets = new Map()
  const state = { failDrive, failMail, mails: [], files: [], errors: [] }

  const spreadsheet = {
    getSheetByName: (name) => sheets.get(name) || null,
    insertSheet: (name) => {
      const sheet = new FakeSheet(name)
      sheets.set(name, sheet)
      return sheet
    },
    getSheets: () => [...sheets.values()],
  }

  const properties = new Map([
    ['SPREADSHEET_ID', 'fake-sheet'],
    ['CATALOG_PRODUCTS_URL', 'https://raw.test/data/products.json'],
    ['CATALOG_SETTINGS_URL', 'https://raw.test/data/settings.json'],
    ['ADMIN_EMAIL', 'owner@example.com'],
    ['STORE_NAME', 'BigSell TrustMart'],
    ['STORE_PHONE', '+880 1700 000000'],
    ['STORE_EMAIL', 'support@example.com'],
    ['ADMIN_PASSWORD_HASH', sha256(adminPassword)],
    ['ORDER_SEQ', '0'],
  ])
  const cache = new Map()

  const blobFor = (name) => ({
    name,
    setId(id) {
      this.id = id
      return this
    },
    getId() {
      return this.id || 'file-1'
    },
    setName(value) {
      this.name = value
      return this
    },
    getName() {
      return this.name
    },
  })

  const sandbox = {
    console: {
      log() {},
      error: (...args) => state.errors.push(args.map(String).join(' ')),
      warn() {},
    },
    SpreadsheetApp: {
      openById: () => spreadsheet,
      getActiveSpreadsheet: () => spreadsheet,
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => (properties.has(key) ? properties.get(key) : null),
        setProperty: (key, value) => properties.set(key, String(value)),
        deleteProperty: (key) => properties.delete(key),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (key) => (cache.has(key) ? cache.get(key) : null),
        put: (key, value) => cache.set(key, value),
        remove: (key) => cache.delete(key),
      }),
    },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }),
    },
    UrlFetchApp: {
      fetch: (url) => {
        const body = String(url).indexOf('settings') !== -1 ? settingsJson : String(url).indexOf('products') !== -1 ? productsJson : null
        if (body === null) throw new Error('Unknown catalogue URL: ' + url)
        return { getResponseCode: () => 200, getContentText: () => body }
      },
    },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      Charset: { UTF_8: 'UTF_8' },
      computeDigest: (algorithm, text) => [...crypto.createHash('sha256').update(String(text)).digest()],
      getUuid: () => crypto.randomUUID(),
      formatDate: (date, timeZone, format) => {
        if (format !== 'yyMMdd') throw new Error('Test formatter only knows yyMMdd')
        return new Date(date).toISOString().slice(2, 10).replace(/-/g, '')
      },
      newBlob: (content, type, name) => ({
        getAs: (mime) => blobFor(String(mime === 'application/pdf' ? name.replace(/\.html$/, '') : name)),
      }),
    },
    DriveApp: {
      createFolder: () => folder(),
      getFoldersByName: () => ({ hasNext: () => false, next: () => folder() }),
      getFolderById: () => folder(),
    },
    MailApp: {
      sendEmail: (message) => {
        if (state.failMail) throw new Error('Gmail quota exceeded (test)')
        state.mails.push(message)
      },
    },
    ScriptApp: {
      getService: () => ({ getUrl: () => scriptUrl }),
      getProjectTriggers: () => [],
      newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => null }) }) }),
      deleteTrigger() {},
    },
    HtmlService: {
      createHtmlOutput: (html) => {
        const output = { content: html, mime: 'text/html', setTitle() { return output }, getContent: () => output.content }
        return output
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (text) => {
        const output = { text, mime: 'application/json', setMimeType() { return output }, getContent: () => output.text }
        return output
      },
    },
  }

  function folder() {
    return {
      getId: () => 'fake-folder-1',
      createFile(blob) {
        if (state.failDrive) throw new Error('Drive is not available (test)')
        const file = blobFor(blob.name)
        file.id = 'file-' + (state.files.length + 1)
        state.files.push({ name: blob.name, id: file.id })
        return { getId: () => file.id }
      },
      getFilesByName: () => ({ hasNext: () => false, next: () => null }),
    }
  }

  const context = vm.createContext(sandbox)
  for (const file of FILES) {
    const code = fs.readFileSync(path.join(ORDER_SERVICE_DIR, file), 'utf8')
    vm.runInContext(code, context, { filename: file })
  }

  const call = (expression) => vm.runInContext(expression, context)
  const invoke = (name, ...args) => vm.runInContext(name, context)(...args)
  const postRaw = (text) => parseOutput(invoke('doPost', { postData: { contents: text } }))
  const post = (body) => postRaw(JSON.stringify(body))
  const get = (params) => parseOutput(invoke('doGet', { parameter: params }))
  const rows = (name) => sheets.get(name)?.data.slice(1) || []

  return { call, invoke, postRaw, post, get, rows, state, sheets }
}
