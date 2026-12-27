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
        expect(page.locator("#roomCategories button")).to_have_count(15)
        for mode in ["solo","local"]:
            if mode=="solo":
                page.click("#soloGameButton")
            else:
                page.click("#localGameButton")
                page.click("#localPlayersForm button.button")
            page.click('#roomCategories [data-category="A1"]')
            page.click("#startButton")
            page.wait_for_function("document.querySelector('#answerForm').inert === false && document.body.dataset.screen === 'gameScreen' && document.querySelector('#questionCard').className === 'question-card'",timeout=6000)
            page.click("#passButton",timeout=6000)
            expect(page.locator("#questionCard")).to_have_class("question-card answer-reveal")
            expect(page.locator("#questionCard")).not_to_have_class("question-card answer-reveal",timeout=5500)
            page.click("#quitButton")
            expect(page.locator("#homeScreen")).to_be_visible()
        assert not errors, errors
        print("PASS",width)
        page.close()
    browser.close()
