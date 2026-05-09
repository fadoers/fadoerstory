// ============================================================
// EPUB 打包服务 - 生成真正的 .epub 文件
// ============================================================

import JSZip from 'jszip'

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function generateChapterXhtml(title: string, content: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN">
<head><title>${esc(title)}</title><meta charset="utf-8"/></head>
<body>
<h2>${esc(title)}</h2>
${content.split('\n').map((line) => {
  const t = line.trim()
  if (!t) return '<p>&#160;</p>'
  if (t.startsWith('# ')) return `<h1>${esc(t.slice(2))}</h1>`
  if (t.startsWith('## ')) return `<h2>${esc(t.slice(3))}</h2>`
  return `<p>${esc(t)}</p>`
}).join('\n')}
</body>
</html>`
}

function generateOpf(title: string, author: string, chapterCount: number, coverId?: string): string {
  const items: string[] = []
  const spineItems: string[] = []

  items.push('    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>')
  items.push('    <item id="css" href="style.css" media-type="text/css"/>')
  if (coverId) {
    items.push(`    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`)
    items.push(`    <item id="cover-image" href="cover.jpg" media-type="image/jpeg"/>`)
  }

  for (let i = 1; i <= chapterCount; i++) {
    items.push(`    <item id="ch${i}" href="ch${i}.xhtml" media-type="application/xhtml+xml"/>`)
    spineItems.push(`    <itemref idref="ch${i}"/>`)
  }

  return `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">urn:uuid:${crypto.randomUUID?.() || Date.now().toString(36)}</dc:identifier>
    <dc:title>${esc(title)}</dc:title>
    <dc:creator>${esc(author)}</dc:creator>
    <dc:language>zh-CN</dc:language>
  </metadata>
  <manifest>
${items.join('\n')}
  </manifest>
  <spine>
${spineItems.join('\n')}
  </spine>
</package>`
}

function generateNcx(title: string, chapters: string[]): string {
  const navPoints = chapters.map((ch, i) =>
    `    <navPoint id="nav-${i + 1}" playOrder="${i + 1}">
      <navLabel><text>${esc(ch)}</text></navLabel>
      <content src="ch${i + 1}.xhtml"/>
    </navPoint>`
  ).join('\n')

  return `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head><meta name="dtb:uid" content="urn:uuid:${crypto.randomUUID?.() || Date.now().toString(36)}"/></head>
  <docTitle><text>${esc(title)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`
}

function generateContainer(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
}

function generateStyle(): string {
  return `body { font-family: serif; line-height: 1.8; margin: 2em; }
h1 { font-size: 1.5em; margin: 1em 0; }
h2 { font-size: 1.2em; margin: 1em 0; }
p { text-indent: 2em; margin: 0.5em 0; }`
}

// 生成完整 EPUB
export async function buildEpub(
  title: string,
  author: string,
  chapters: { title: string; content: string }[]
): Promise<Blob> {
  const zip = new JSZip()
  const validChapters = chapters.filter((c) => c.content.trim())

  // mimetype（必须不压缩，且是第一个文件）
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

  // META-INF
  const metaInf = zip.folder('META-INF')!
  metaInf.file('container.xml', generateContainer())

  // OEBPS
  const oebps = zip.folder('OEBPS')!
  oebps.file('content.opf', generateOpf(title, author, validChapters.length))
  oebps.file('toc.ncx', generateNcx(title, validChapters.map((c) => c.title)))
  oebps.file('style.css', generateStyle())

  for (let i = 0; i < validChapters.length; i++) {
    oebps.file(`ch${i + 1}.xhtml`, generateChapterXhtml(validChapters[i].title, validChapters[i].content))
  }

  return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' })
}

// 下载 EPUB
export async function downloadEpub(
  title: string,
  author: string,
  chapters: { title: string; content: string }[]
) {
  const blob = await buildEpub(title, author, chapters)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${title}.epub`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
