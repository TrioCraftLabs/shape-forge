"""Offline Chromium smoke test for the exact source modules.

The test browser sandbox blocks all URL navigation, so this assembles the actual
ES-module source files into an in-memory classic-script document for testing only.
The shipped project remains fully modular.
Requires Playwright for Python and /usr/bin/chromium.
"""
from pathlib import Path
import json
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
MODULE_ORDER = [
    'src/config.js', 'src/utils/storage.js', 'src/systems/feedback.js',
    'src/systems/mini-missions.js',
    'src/game/pieces.js', 'src/game/board.js', 'src/game/game.js',
    'src/render/canvas-renderer.js', 'src/ui/screens.js',
    'src/input/input-controller.js', 'src/main.js'
]


def offline_page_source():
    keys = {str((ROOT / rel).resolve()): rel for rel in MODULE_ORDER}
    snippets = ['const __modules = {};']
    for rel in MODULE_ORDER:
        path = ROOT / rel
        source = path.read_text()
        imports = re.findall(r'^import\s+\{([^}]+)\}\s+from\s+"([^"]+)";', source, flags=re.M)
        for names, destination in imports:
            imported_path = str((path.parent / destination).resolve())
            replacement = f'const {{{names}}} = __modules[{json.dumps(keys[imported_path])}];'
            source = re.sub(r'^import\s+\{' + re.escape(names) + r'\}\s+from\s+"' + re.escape(destination) + r'";',
                            lambda _: replacement, source, count=1, flags=re.M)
        exports = re.findall(r'^export\s+(?:const|function|class)\s+(\w+)', source, flags=re.M)
        source = re.sub(r'^export\s+(?=(?:const|function|class)\s+)', '', source, flags=re.M)
        if rel == 'src/main.js':
            exports = ['game', 'ui', 'renderer', 'input', 'actions', 'feedback']
        snippets.append(f'__modules[{json.dumps(rel)}] = (() => {{\n{source}\nreturn {{ {", ".join(exports)} }};\n}})();')
    snippets.append('window.__shapeForgeTest = __modules["src/main.js"];')
    html = (ROOT / 'index.html').read_text()
    html = html.replace('<link rel="stylesheet" href="./styles/main.css">',
                        '<style>' + (ROOT / 'styles/main.css').read_text() + '</style>')
    html = html.replace('<script type="module" src="./src/main.js"></script>',
                        '<script>' + '\n'.join(snippets) + '</script>')
    return html


def calc_geometry(rect):
    w, h = rect['width'], rect['height']
    tray_h = min(132, max(88, h * .24))
    cell = max(8, int(min((w-34)/8, (h-tray_h-15-25)/8)))
    board_size = cell * 8
    board_x = round((w-board_size)/2)
    board_y = max(8, round((h-board_size-tray_h-15)*.47))
    tray_y = board_y+board_size+15
    slot_w = (w-32-20)/3
    return cell, board_x, board_y, tray_y, slot_w


html = offline_page_source()
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path='/usr/bin/chromium',
                                args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width, height in [(390,844),(320,568),(768,1024),(932,430)]:
        page = browser.new_page(viewport={'width':width,'height':height}, device_scale_factor=1,
                                has_touch=width<500, is_mobile=width<500)
        errors=[]
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_content(html, wait_until='domcontentloaded')
        page.wait_for_timeout(850)
        assert page.locator('#menu').evaluate('(element) => element.classList.contains("active")'), ('menu',width,height,errors)
        page.locator('#settingsButton').click()
        assert page.locator('#settings').evaluate('(element) => element.classList.contains("active")')
        page.locator('#soundToggle').uncheck()
        page.locator('#vibrationToggle').uncheck()
        page.locator('#settingsBack').click()
        page.locator('#playButton').click()
        page.locator('#missionsButton').click()
        assert page.locator('#missionsOverlay').evaluate('(el) => el.classList.contains("visible")')
        assert page.locator('.mission-item').count() == 3
        assert page.evaluate('window.__shapeForgeTest.game.status') == 'paused'
        page.keyboard.press('Escape')
        assert not page.locator('#missionsOverlay').evaluate('(el) => el.classList.contains("visible")')
        assert page.evaluate('window.__shapeForgeTest.game.status') == 'playing'
        page.locator('#missionsButton').click()
        page.locator('#closeMissionsButton').click()
        assert page.evaluate('window.__shapeForgeTest.game.status') == 'playing'
        page.wait_for_timeout(120)
        assert page.locator('#scoreLabel').inner_text() == '0'
        rect=page.locator('#gameCanvas').bounding_box()
        cell, board_x, board_y, tray_y, slot_w=calc_geometry(rect)
        assert cell >= 8, ('zero cell', width, height)
        # Force a two-cell shape to guarantee a valid first drag on all viewports.
        page.evaluate('''() => { const {game}=window.__shapeForgeTest;
            game.pieces[0]={points:[[0,0],[1,0]],w:2,h:1,color:1};
            game.pieces[1]={points:[[0,0]],w:1,h:1,color:3}; }''')
        sx=rect['x']+16+slot_w/2
        sy=rect['y']+tray_y+36
        tx=rect['x']+board_x+3*cell
        ty=rect['y']+board_y+2.5*cell
        page.mouse.move(sx,sy)
        page.mouse.down()
        page.mouse.move(tx,ty,steps=5)
        page.mouse.up()
        first=int(page.locator('#scoreLabel').inner_text())
        assert first == 20, (width,height,first,'drag failed',errors)
        page.keyboard.press('2')
        page.keyboard.press('ArrowRight')
        page.keyboard.press('Enter')
        second=int(page.locator('#scoreLabel').inner_text())
        assert second==30,(width,height,'keyboard failed',first,second)
        page.screenshot(path=f'/mnt/data/shape-forge-fever-game-{width}x{height}.png')
        if width == 390:
            # Integration test: charge Fever using five real placements through game rules.
            page.evaluate('''() => { const {game}=window.__shapeForgeTest;
                for(let y=0;y<5;y++) {
                  for(let x=0;x<7;x++) game.board.cells[y*8+x]=1;
                  const index=y%3;
                  game.pieces[index]={points:[[0,0]],w:1,h:1,color:2};
                  if(!game.place(index,7,y)) throw Error("line charge placement failed");
                }
            }''')
            assert 'FEVER ×2 ACTIVE' in page.locator('#feverLabel').inner_text()
            assert page.locator('#feverValue').inner_text() == '3 moves'
            assert page.locator('#missionCount').inner_text() == '2/3'
            before = int(page.locator('#scoreLabel').inner_text().replace(',', ''))
            page.evaluate('''() => { const {game}=window.__shapeForgeTest;
                game.pieces[0]={points:[[0,0]],w:1,h:1,color:5};
                if(!game.place(0,0,7)) throw Error("Fever placement failed");
            }''')
            after = int(page.locator('#scoreLabel').inner_text().replace(',', ''))
            assert after - before == 20
            assert page.locator('#feverValue').inner_text() == '2 moves'
            assert page.locator('#missionCount').inner_text() == '3/3'
            page.wait_for_timeout(120)
            page.screenshot(path='/mnt/data/shape-forge-fever-active.png')
            page.locator('#missionsButton').click()
            assert page.locator('.mission-done').count() == 3
            page.screenshot(path='/mnt/data/shape-forge-fever-completed-missions.png')
            page.locator('#closeMissionsButton').click()
        page.locator('#pauseButton').click()
        assert page.locator('#pauseOverlay').evaluate('(element) => element.classList.contains("visible")')
        page.locator('#resumeButton').click()
        assert not page.locator('#pauseOverlay').evaluate('(element) => element.classList.contains("visible")')
        page.locator('#pauseButton').click()
        page.locator('#pauseRestartButton').click()
        assert page.locator('#scoreLabel').inner_text() == '0'
        # Trigger genuine game-over rule through the live engine, not by manually showing a modal.
        page.evaluate('''() => { const {game}=window.__shapeForgeTest;
           game.board.cells.fill(1);
           for (let y=0;y<8;y++) game.board.cells[y*8+(y*3)%8]=0;
           game.board.cells[0]=0; game.board.cells[1]=0;
           game.board.cells[3]=0; game.board.cells[3*8]=0;
           game.pieces=[{points:[[0,0],[1,0]],w:2,h:1,color:1},
               {points:[[0,0],[0,1],[0,2]],w:1,h:3,color:2},null];
           game.available=2;
           game.place(0,0,0);
        }''')
        assert page.locator('#overOverlay').evaluate('(element) => element.classList.contains("visible")')
        page.locator('#retryButton').click()
        assert page.locator('#scoreLabel').inner_text() == '0'
        if width < 500:
            page.evaluate('''() => {window.__shapeForgeTest.game.pieces[0] =
                {points:[[0,0]],w:1,h:1,color:4};}''')
            # Actual touch tap-to-select, then touch tap-to-place (no mouse events).
            page.touchscreen.tap(sx, sy)
            page.touchscreen.tap(rect['x'] + board_x + cell*1.5,
                                 rect['y'] + board_y + cell*1.5)
            assert page.locator('#scoreLabel').inner_text() == '10', ('touch failed',width,height)
        page.locator('#pauseButton').click()
        page.locator('#pauseHomeButton').click()
        assert page.locator('#menuBest').inner_text() != '0'
        assert not errors,(width,height,errors)
        page.screenshot(path=f'/mnt/data/shape-forge-fever-menu-{width}x{height}.png')
        print('PASS',width,height,'drag/keyboard:',first,second,'cell:',cell,'board/tray:',board_y,tray_y,flush=True)
        page.close()
    browser.close()
