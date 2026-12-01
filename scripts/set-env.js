const fs = require('fs');
const path = require('path');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_KEY;
const dir = path.join(__dirname, '..', 'src', 'environments');

if (url && key) {
  const content = `export const environment = {
  supabaseUrl: ${JSON.stringify(url)},
  supabaseKey: ${JSON.stringify(key)},
};
`;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'environment.ts'), content);
  fs.writeFileSync(path.join(dir, 'environment.development.ts'), content);
  console.log('[set-env] entorno generado desde variables');
} else if (fs.existsSync(path.join(dir, 'environment.ts'))) {
  console.log('[set-env] usando el archivo de entorno local');
} else {
  console.error('[set-env] Faltan SUPABASE_URL y SUPABASE_KEY (o crea src/environments/environment.ts).');
  process.exit(1);
}