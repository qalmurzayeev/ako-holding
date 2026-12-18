import { readFile, writeFile, readdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

// Preserve the publishable dist/ folder and also create a double-click preview.
const data = (file, mime) => 'data:' + mime + ';base64,' + readFileSync(file).toString('base64')
const files = await readdir('dist/products')
const images = { logo: data('dist/ako.svg','image/svg+xml') }
for (const file of files.filter(f => f.endsWith('.webp'))) {
  images[basename(file,'.webp')] = data('dist/products/' + file, 'image/webp')
}

const packages = ['react','react-dom','scheduler','lucide-react','@fontsource-variable/inter']
const notices = (await Promise.all(packages.map(async name =>
  name + '\n' + await readFile('node_modules/' + name + '/LICENSE', 'utf8')))).join('\n\n')
await writeFile('dist/THIRD-PARTY.txt', notices)

const html = await readFile('dist/index.html', 'utf8')
const jsTag = html.match(/<script [^>]*src="([^"]+\.js)"><\/script>/)
const cssTag = html.match(/<link [^>]*href="([^"]+\.css)">/)
if (!jsTag || !cssTag) throw new Error('Could not locate the Vite bundle.')
const code = await readFile('dist/' + jsTag[1],'utf8')
const css = (await readFile('dist/' + cssTag[1],'utf8')).replace(
  /url\(\.\/([\w.-]+\.woff2)\)/g, (_,file) => 'url(' + data('dist/assets/' + file,'font/woff2') + ')')
const result = html.replace('./ako.svg', images.logo)
  .replace(cssTag[0], () => '<style>' + css + '</style>')
  .replace(jsTag[0], () => '<script type="module">window.AKO_ASSETS=' + JSON.stringify(images) + ';\n' +
    code.replace(/<\/script/gi,'<\\/script') + '\n</script>')
  .replace('</html>', () => '<!--\n' + notices.replaceAll('--','—') + '\n-->\n</html>')
await writeFile('AKO-HOLDING.html',result)
console.log('Created AKO-HOLDING.html')
