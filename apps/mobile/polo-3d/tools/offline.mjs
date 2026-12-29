import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const output = 'dist-polo'
const packages = ['three', 'react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/manrope']
const notices = ['CarScan VIGIA\n' + await readFile('../../LICENSE', 'utf8')]
for (const name of packages) {
  notices.push(name + '\n' + await readFile('node_modules/' + name + '/LICENSE', 'utf8'))
}
const licenses = notices.join('\n\n')
const [bundle] = await build({
  configFile: false,
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    target: 'safari15', write: false, cssCodeSplit: false, minify: 'esbuild',
    lib: { entry: 'polo-3d/standalone.tsx', formats: ['iife'], name: 'VigiaPolo' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const script = bundle.output.find(p => p.type === 'chunk').code
const style = bundle.output.find(p => p.fileName.endsWith('.css')).source
const html = (await readFile('polo-3d/index.html', 'utf8'))
  .replace('</body>', () => '<template id="licencas">' + licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</template></body>')
  .replace('</head>', () => '<style>' + style + '</style></head>')
  .replace(/<script[^>]+><\/script>/, () => '<script>' + script.replaceAll('</script', '<\\/script') + '</script>')
await mkdir(output, { recursive: true })
await writeFile(output + '/LICENCAS.txt', licenses)
await writeFile(output + '/VIGIA-Polo-3D.html', html)
