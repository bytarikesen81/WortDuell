"""Optional real-browser smoke check. Start the development server before running."""
from playwright.sync_api import sync_playwright, expect
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in (390, 1440):
        page = browser.new_page(viewport={"width":width,"height":900})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith("http://127.0.0.1:") else r.abort())
        page.add_init_script("window.webkitSpeechRecognition=window.SpeechRecognition=undefined")
        page.goto("http://127.0.0.1:"+os.getenv("PORT","8080")+"/")
        expect(page.locator("#lvs button")).to_have_count(15)
        for mode in ["solo","local"]:
            if mode=="solo":
                page.click("#bSolo")
            else:
                page.click("#bLocal")
                page.click("#fLocal button.btn")
            page.click('#lvs [data-k="A1"]')
            page.click("#bStart")
            page.wait_for_function("document.querySelector('#ans').inert === false && document.body.dataset.s === 'game' && document.querySelector('#ort').className === 'frage'",timeout=6000)
            page.click("#bPass",timeout=6000)
            expect(page.locator("#ort")).to_have_class("frage cov")
            expect(page.locator("#ort")).not_to_have_class("frage cov",timeout=5500)
            page.click("#bQuit")
            expect(page.locator("#home")).to_be_visible()
        assert not errors, errors
        print("PASS",width)
        page.close()
    browser.close()
