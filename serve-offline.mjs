import { exec } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT) || 6719

if (!fs.existsSync(path.join(root, 'index.html'))) {
    console.error('未找到 dist 构建产物，请先运行 pnpm build')
    process.exit(1)
}

const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
}

function openBrowser(url) {
    if (process.argv.includes('--no-open')) {
        return
    }
    const cmd = process.platform === 'win32'
        ? `start "" "${url}"`
        : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
    exec(cmd)
}

function sendFileStream(res, filePath, contentType) {
    const stream = fs.createReadStream(filePath)
    stream.on('error', () => {
        if (!res.headersSent) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        }
        res.end('Not Found')
    })
    res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
    })
    stream.pipe(res)
}

const server = http.createServer((req, res) => {
    try {
        let urlPath = decodeURIComponent((req.url || '/').split('?')[0])
        if (urlPath === '/') {
            res.writeHead(302, { Location: '/log-lottery/' })
            res.end()
            return
        }
        if (urlPath.startsWith('/log-lottery/')) {
            urlPath = urlPath.slice('/log-lottery'.length) || '/'
        }
        const filePath = path.normalize(path.join(root, urlPath))
        if (filePath.startsWith(root) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            sendFileStream(res, filePath, mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream')
            return
        }
        if (!urlPath.includes('.')) {
            sendFileStream(res, path.join(root, 'index.html'), 'text/html; charset=utf-8')
            return
        }
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
    }
    catch {
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
        }
        res.end('Internal Error')
    }
})

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`端口 ${PORT} 已有服务在运行，直接打开页面即可。`)
        openBrowser(`http://localhost:${PORT}/log-lottery/`)
        process.exit(0)
    }
    throw err
})

server.listen(PORT, '0.0.0.0', () => {
    const localUrl = `http://localhost:${PORT}/log-lottery/`
    console.log('==============================================')
    console.log('  年会抽奖本地离线服务已启动（完全断网可用）')
    console.log(`  本机访问：${localUrl}`)
    const nets = os.networkInterfaces()
    for (const list of Object.values(nets)) {
        for (const net of list || []) {
            if (net.family === 'IPv4' && !net.internal) {
                console.log(`  局域网访问：http://${net.address}:${PORT}/log-lottery/`)
            }
        }
    }
    console.log('  数据保存在当前浏览器 IndexedDB/localStorage 中')
    console.log('  请固定使用同一浏览器和同一端口访问')
    console.log('==============================================')
    openBrowser(localUrl)
})
