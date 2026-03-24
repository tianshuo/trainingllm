/**
 * Migration script: converts flat courses/*.md to lesson directories
 *
 * Before: courses/1.md, courses/2.md, ...
 * After:  courses/lesson-1/meta.json + question-1.md, ...
 *
 * Usage: node backend/scripts/migrate.mjs
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const COURSES_DIR = path.resolve(__dirname, '../../courses')

console.log(`Migrating courses in: ${COURSES_DIR}`)

if (!fs.existsSync(COURSES_DIR)) {
  console.log('No courses directory found. Nothing to migrate.')
  process.exit(0)
}

const files = fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith('.md') && !f.startsWith('__tmp_'))
if (files.length === 0) {
  console.log('No .md files found in courses/. Nothing to migrate.')
  process.exit(0)
}

// Check if already migrated (lesson directories exist)
const dirs = fs.readdirSync(COURSES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith('lesson-'))
if (dirs.length > 0) {
  console.log('Lesson directories already exist. Skipping migration.')
  console.log('Existing lessons:', dirs.map((d) => d.name).join(', '))
  process.exit(0)
}

// Sort numerically
files.sort((a, b) => {
  const numA = parseInt(a.replace('.md', ''), 10)
  const numB = parseInt(b.replace('.md', ''), 10)
  return numA - numB
})

console.log(`Found ${files.length} course file(s): ${files.join(', ')}`)

for (let i = 0; i < files.length; i++) {
  const file = files[i]
  const num = i + 1
  const lessonId = `lesson-${num}`
  const lessonDir = path.join(COURSES_DIR, lessonId)

  // Create lesson directory
  fs.mkdirSync(lessonDir, { recursive: true })

  // Read content
  const content = fs.readFileSync(path.join(COURSES_DIR, file), 'utf-8')

  // Extract title from first heading or use filename
  const titleMatch = content.match(/^#\s+(.+)/m)
  const title = titleMatch ? titleMatch[1].trim() : `Lesson ${num}`

  // Write meta.json
  const meta = { title, order: num }
  fs.writeFileSync(path.join(lessonDir, 'meta.json'), JSON.stringify(meta, null, 2))

  // Write question file
  fs.writeFileSync(path.join(lessonDir, 'question-1.md'), content)

  // Copy FSM if it exists
  const fsmFile = file.replace('.md', '.fsm.json')
  const fsmPath = path.join(COURSES_DIR, fsmFile)
  if (fs.existsSync(fsmPath)) {
    fs.copyFileSync(fsmPath, path.join(lessonDir, 'question-1.fsm.json'))
    console.log(`  Copied FSM: ${fsmFile} → ${lessonId}/question-1.fsm.json`)
  }

  console.log(`  ${file} → ${lessonId}/question-1.md (title: "${title}")`)
}

// Remove old flat files (move to backup first)
const backupDir = path.join(COURSES_DIR, '__backup_flat')
fs.mkdirSync(backupDir, { recursive: true })
for (const file of files) {
  fs.renameSync(path.join(COURSES_DIR, file), path.join(backupDir, file))
  const fsmFile = file.replace('.md', '.fsm.json')
  const fsmPath = path.join(COURSES_DIR, fsmFile)
  if (fs.existsSync(fsmPath)) {
    fs.renameSync(fsmPath, path.join(backupDir, fsmFile))
  }
}

console.log(`\nMigration complete! Old files backed up to courses/__backup_flat/`)
console.log(`Created ${files.length} lesson(s).`)
