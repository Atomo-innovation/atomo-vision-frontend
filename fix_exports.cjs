const fs = require('fs');
const path = require('path');

const knipLogPath = path.resolve('C:/Users/sunrise/.gemini/antigravity-ide/brain/aa23defa-d185-44ee-acd2-9c3f9eb680b6/.system_generated/tasks/task-49.log');
const log = fs.readFileSync(knipLogPath, 'utf8');

const regex = /^([a-zA-Z0-9_]+)\s+(type|interface)\s+(src\/.*\.tsx?)/gm;
let match;
const filesToUpdate = {};

while ((match = regex.exec(log)) !== null) {
  const typeName = match[1];
  const kind = match[2];
  const relativePath = match[3].split(':')[0]; // remove line number part if exists
  
  if (!filesToUpdate[relativePath]) {
    filesToUpdate[relativePath] = [];
  }
  filesToUpdate[relativePath].push({ typeName, kind });
}

for (const [relativePath, types] of Object.entries(filesToUpdate)) {
  const fullPath = path.resolve(relativePath);
  if (!fs.existsSync(fullPath)) continue;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  let changed = false;
  
  for (const t of types) {
    const { typeName, kind } = t;
    // export type TypeName
    const typeRegex = new RegExp(`export\\s+type\\s+${typeName}\\b`, 'g');
    if (typeRegex.test(content)) {
      content = content.replace(typeRegex, `type ${typeName}`);
      changed = true;
    }
    
    // export interface TypeName
    const interfaceRegex = new RegExp(`export\\s+interface\\s+${typeName}\\b`, 'g');
    if (interfaceRegex.test(content)) {
      content = content.replace(interfaceRegex, `interface ${typeName}`);
      changed = true;
    }
  }
  
  if (changed) {
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log(`Updated ${relativePath}`);
  }
}
