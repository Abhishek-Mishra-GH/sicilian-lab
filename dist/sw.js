const CACHE='chessroom-cf8ed8f65ade11'
const SHELL="<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<meta name=\"theme-color\" content=\"#121218\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; manifest-src 'self'; connect-src 'self'; object-src 'none'; form-action 'none'; base-uri 'none'\">\n<title>Chessroom · Analysis board</title>\n<meta name=\"description\" content=\"Explore positions, review games with Stockfish and practise the Sicilian Defence. Chess analysis runs in your browser.\">\n<link rel=\"icon\" href=\"./mark.svg\">\n<link rel=\"manifest\" href=\"./manifest.webmanifest\">\n<link rel=\"apple-touch-icon\" href=\"./icon-192.png\">\n<link rel=\"stylesheet\" href=\"./style.css\">\n</head>\n<body>\n<header class=\"top\"><div class=\"wrap top-inner\">\n  <a class=\"brand\" href=\"#analysis\" aria-label=\"Chessroom home\"><img src=\"./mark.svg\" alt=\"\" width=\"36\" height=\"36\">Chessroom</a>\n  <nav id=\"nav\" aria-label=\"Main\"></nav>\n  <div class=\"utility row\"><button id=\"offline\" class=\"quiet\" title=\"Offline access\"></button><span class=\"sep\"></span><button id=\"settings\" class=\"square\" title=\"Settings\" aria-label=\"Settings\"></button></div>\n</div></header>\n<main class=\"wrap\">\n  <section id=\"workspace\">\n    <div class=\"page-head\">\n      <h1 id=\"heading\">Analysis board</h1>\n      <div class=\"row head-actions\">\n        <button id=\"reset\" class=\"outline\"></button>\n        <button id=\"import\" class=\"primary\"></button>\n      </div>\n    </div>\n    <div class=\"workspace\">\n      <div class=\"board-side\">\n        <div class=\"board-frame\">\n          <div id=\"meter\" role=\"meter\" aria-label=\"White’s evaluation\" aria-valuemin=\"0\" aria-valuemax=\"100\"><div></div><b></b></div>\n          <div id=\"playfield\">\n            <div id=\"board\" class=\"board\" aria-label=\"Chessboard\"></div>\n            <svg id=\"arrows\" viewBox=\"0 0 800 800\" aria-hidden=\"true\"></svg>\n          </div>\n        </div>\n        <div id=\"toolbar\" class=\"row\"></div>\n        <div id=\"review-detail\"></div>\n      </div>\n      <aside class=\"sidebar\">\n        <section id=\"engine\" class=\"panel\"></section>\n        <section id=\"report\" class=\"panel\" hidden></section>\n        <section id=\"moves\" class=\"panel\"></section>\n        <section id=\"evaluation\" class=\"panel\"></section>\n      </aside>\n    </div>\n  </section>\n  <section id=\"training\" hidden>\n    <div class=\"page-head\"><h1 id=\"lesson-title\">Sicilian Defence</h1><button class=\"outline\" id=\"jump\"></button></div>\n    <div class=\"row course-top\"><div class=\"row\" id=\"lesson-modes\"></div><div class=\"row\" id=\"progress\"></div></div>\n    <div class=\"workspace\">\n      <div><div id=\"lesson-board\" class=\"board\"></div><div class=\"lesson-controls row\"></div></div>\n      <div class=\"panel lesson\"></div>\n    </div>\n    <section id=\"list\"></section>\n  </section>\n  <noscript>Enable JavaScript to use the chessboard and run the local engine.</noscript>\n  <footer><span id=\"status-note\"></span><button id=\"about\" class=\"quiet\">About &amp; licenses</button></footer>\n</main>\n<dialog id=\"dialog\" aria-labelledby=\"dialog-title\"></dialog>\n<div id=\"toast\" role=\"status\" aria-live=\"polite\" hidden></div>\n<script type=\"module\" src=\"./app.js\"></script>\n</body></html>\n"
const ASSETS={
  "app.js": "sha256-1kJxIL8q5PdYkNNCO6XCZgvo0UBSzoEDjpp9z9RwDlY=",
  "board.js": "sha256-M5NJv+p4Gpz36rLhw0mtNLK8B+LrSjeVaKaClpA9qnU=",
  "chess.js": "sha256-dsfDTw4umrB2Uhpdb+eGqczlN7sbbynTKpyZcLWyMtI=",
  "course.js": "sha256-nV37Fywy/CLQx1yciQhbeUt3OUDtWDni85laDCz9OBw=",
  "engine-worker.js": "sha256-mPebdOYdlVxESWiNaU2j7uGmjJ8/vhIBygIgyuuzaNo=",
  "engine.js": "sha256-Y1qtx2L7876rHhOU/7AuoWYrJgfwOoB8VXNTowCbywA=",
  "example.js": "sha256-lijPvsTVEIf0YITdErQN42F3ZIyFAauV3TrmKYbyIPY=",
  "font.txt": "sha256-Y4vNSdxl1E6bfEJxR6znkp3OfxtR6jbIQcAMH9UA3yE=",
  "game.js": "sha256-UDXGX5/8tJaLkJkzH/U5ZjUGlvCePvsp88WCH7kPDws=",
  "icon-192.png": "sha256-cS1tmuq6pQBTp5b/1q2wq+wpf3fDd3hf5GvcPMsHwLU=",
  "icon-512.png": "sha256-JMVaN6Nf2tyGcrhLcNfRtXoPCYeqhaTvDtTrcsP4wt8=",
  "index.html": "sha256-87CWLzQnep9PbN1F+lEq3mOreDRzirWpoQU/R8rAK/0=",
  "lessons.js": "sha256-z+Z8TX0lntdYwIn9Fif0zMZw7jOnIroM62LvdPtiw3s=",
  "license.txt": "sha256-Czo8K0Qyomuxj50G9buk3gFbzJgDBrfbKLBgJUleIYY=",
  "manifest.webmanifest": "sha256-xwt6dEgnupq3c0mqAH9ISlPIqtRVAHdPeXjYzx7ArLs=",
  "manrope-latin-500-normal.woff2": "sha256-zZjOGlVAmd9VDuPcGfKRm0BcMlfDeLl4f9j9mYKfKrU=",
  "manrope-latin-700-normal.woff2": "sha256-NzheKJV5L68j0FVO9CCyzQbdBDy0Vb9jRi4pK80urFQ=",
  "manrope-latin-800-normal.woff2": "sha256-tewn6/gRE+c7mQnnx/Z0DHBBnHPMApTf2MlccT1oTvY=",
  "mark.svg": "sha256-pnB6HI/TX2xN7ciKgkQaswYYqPp5WCTOEUlYIBFMDfs=",
  "offline.json": "sha256-70kl9kgL0G8ZtTbxi+crAklOxwC/vkC1WCYq6sWSu1Q=",
  "pieces.js": "sha256-rup5sKZjxzrUm5HZTC7GnYCE0OerRy0mMJgtTXqG9YY=",
  "stockfish-19-asm.js": "sha256-qLqbJKAOwY5LNEy5dk2kJoabAA2ZWlGntq4VoSs7rbU=",
  "stockfish-license.txt": "sha256-Czg9WmPaZE9ijZnDOXbqZIftiaqlnwsyV5kt6sEXHms=",
  "style.css": "sha256-YSleh88w8EO1O7uk7HSWgb6NZVnOi/+cZauM54TKsDU=",
  "ui.js": "sha256-Jdz2258p8wINYfvaAh8wpDWggPhf8uSpHj+cozfOBmg="
}
// Precache only fixed local application files. Never store account, API or game data.
const base=self.registration.scope
const url=name=>new URL(name,base).href
const files=new Map(Object.keys(ASSETS).map(name=>[url(name),name]))
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  try{
    const results=await Promise.allSettled(Object.entries(ASSETS).map(async ([path,integrity])=>{
      try{
        const request=new Request(url(path),{cache:'reload',mode:'same-origin',credentials:'same-origin',integrity})
        const response=path==='index.html'?new Response(SHELL,{headers:{'Content-Type':'text/html; charset=utf-8'}}):await fetch(request)
        if(!response.ok)throw Error('Not available')
        await cache.put(url(path),response)
      }catch(error){throw Error(path)}
    }))
    const errors=results.filter(r=>r.status==='rejected').map(r=>r.reason.message)
    if(errors.length){
      const pages=await self.clients.matchAll({includeUncontrolled:true,type:'window'})
      for(const page of pages)page.postMessage({cacheFailure:errors.join(', ')})
      throw Error('Incomplete cache')
    }
    await self.skipWaiting()
  }catch(error){await caches.delete(CACHE);throw error}
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('chessroom-')&&name!==CACHE)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('message',event=>{
  if(event.data!=='check'||!event.ports[0])return
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE)
    const keys=await cache.keys()
    if(keys.length===files.size&&keys.every(r=>files.has(r.url)))event.ports[0].postMessage('cached')
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET')return
  const target=new URL(req.url)
  if(target.origin!==self.location.origin)return
  if(req.mode==='navigate'&&(target.pathname===new URL(base).pathname||target.pathname===new URL('index.html',base).pathname)){
    event.respondWith(caches.open(CACHE).then(c=>c.match(url('index.html'),{ignoreVary:true})).then(hit=>hit||fetch(req)))
    return
  }
  if(!files.has(target.href))return
  event.respondWith(caches.open(CACHE).then(c=>c.match(target.href,{ignoreVary:true})).then(hit=>hit||fetch(req)))
})
