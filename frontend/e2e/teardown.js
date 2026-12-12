import { execFileSync } from 'node:child_process'

export default function teardown() {
  const database = process.env.BROWSER_TEST_DATABASE
  if (!/^ticket_kata_browser_[a-f\d]{32}$/.test(database || '')) return
  execFileSync(process.env.PYTHON_COMMAND || 'python', [
    '-c',
    'import sys; from pymongo import MongoClient; MongoClient(sys.argv[1], serverSelectionTimeoutMS=3000).drop_database(sys.argv[2])',
    process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017',
    database,
  ])
}
