"""Local-only browser integration test for modular project, with inline modules.
The data URL for the ORIGINAL bundled OGG simulates loading from Capacitor assets.
"""
from pathlib import Path
import re, json, base64
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
ORDER=['src/config.js','src/utils/storage.js','src/systems/feedback.js',
 'src/systems/music-player.js','src/systems/mini-missions.js','src/systems/forge-shop.js',
 'src/game/pieces.js','src/game/board.js','src/game/game.js',
 'src/render/canvas-renderer.js','src/ui/screens.js',
 'src/platform/android.js','src/input/input-controller.js','src/main.js']

snippets=['const __modules={};']
keys={str((ROOT/rel).resolve()):rel for rel in ORDER}
for rel in ORDER:
    path=ROOT/rel; source=path.read_text()
    imports=re.findall(r'^import\s+\{([^}]+)\}\s+from\s+"([^"]+)";',source, flags=re.M)
    for names,dest in imports:
        imported=keys[str((path.parent/dest).resolve())]
        replacement=f'const {{{names}}}=__modules[{json.dumps(imported)}];'
        source=re.sub(r'^import\s+\{'+re.escape(names)+r'\}\s+from\s+"'+re.escape(dest)+r'";',
                lambda _:replacement,source,count=1,flags=re.M)
    exports=re.findall(r'^export\s+(?:const|function|class)\s+(\w+)',source,flags=re.M)
    source=re.sub(r'^export\s+(?=(?:const|function|class)\s+)', '',source,flags=re.M)
    if rel=='src/main.js':exports=['game','ui','renderer','input','actions','feedback','music']
    snippets.append(f'__modules[{json.dumps(rel)}]=(()=>{{\n{source}\nreturn {{{", ".join(exports)}}};\n}})();')
snippets.append('window.__shapeForgeTest=__modules["src/main.js"];')
html=(ROOT/'index.html').read_text().replace('<link rel="stylesheet" href="./styles/main.css">',
                   '<style>'+(ROOT/'styles/main.css').read_text()+'</style>')
html=html.replace('<script type="module" src="./src/main.js"></script>',
                '<script>'+'\n'.join(snippets)+'</script>')
original=(ROOT/'assets/audio/forge-loop.ogg').read_bytes()
html=html.replace('./assets/audio/forge-loop.ogg','data:audio/ogg;base64,'+base64.b64encode(original).decode())
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
    for width,height in [(320,568),(390,844),(768,1024)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<500,is_mobile=width<500)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(html,wait_until='domcontentloaded');page.wait_for_timeout(850)
        page.locator('#settingsButton').click()
        assert page.locator('#settings').evaluate('(e)=>e.classList.contains("active")')
        assert page.locator('#musicToggle').is_checked()
        assert page.locator('#soundToggle').is_checked()
        assert page.locator('#musicToggle').is_visible()
        page.screenshot(path=f'/mnt/data/shape-forge-v1.3-audio-settings-{width}x{height}.png')
        page.locator('#settingsBack').click()
        page.locator('#playButton').click()
        page.wait_for_timeout(250)
        assert page.evaluate('window.__shapeForgeTest.music.enabled')
        assert page.evaluate('window.__shapeForgeTest.music.wanted')
        assert not page.evaluate('document.getElementById("forgeMusic").paused'), 'OGG did not start'
        assert page.evaluate('document.getElementById("forgeMusic").currentTime')>0
        page.locator('#pauseButton').click()
        assert page.evaluate('document.getElementById("forgeMusic").paused')
        page.locator('#resumeButton').click()
        page.wait_for_timeout(150)
        assert page.evaluate('window.__shapeForgeTest.music.wanted')
        page.locator('#pauseButton').click()
        page.locator('#pauseHomeButton').click()
        page.locator('#settingsButton').click()
        page.locator('#musicToggle').uncheck()
        assert not page.evaluate('window.__shapeForgeTest.music.enabled')
        assert page.locator('#soundToggle').is_checked(), 'separate SFX toggle mutated'
        page.locator('#settingsBack').click()
        page.locator('#playButton').click()
        assert page.evaluate('document.getElementById("forgeMusic").paused')
        assert not errors,(width,height,errors)
        print('PASS music integration',width,height,flush=True)
        page.close()
    browser.close()
