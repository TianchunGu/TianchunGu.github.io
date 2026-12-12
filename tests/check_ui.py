"""本地页面回归检查。仅开发时使用 Playwright，不访问生产站点或系统剪贴板。"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright


PAGE = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
CLIPBOARD = """
Object.defineProperty(navigator, 'clipboard', {value: {
  async writeText(text) {
    if (window.denyCopy) throw new Error('Permission denied');
    window.copied = text;
  }
}});
document.execCommand = () => false;
"""


def switch(page, language):
    # 按屏幕坐标点击，避免测试工具先把吸顶栏滚回文档起点。
    button = page.locator(f'[data-language="{language}"]')
    rect = button.bounding_box()
    page.mouse.click(rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2)
    page.wait_for_function("lang => document.documentElement.lang.startsWith(lang)", arg=language)
    assert button.get_attribute("aria-pressed") == "true"


def check_layout(page, width):
    page.set_viewport_size({"width": width, "height": 1080 if width >= 1024 else 844})
    page.goto(PAGE)
    for language in ("en", "zh"):
        if language == "zh":
            switch(page, language)
        for theme in ("light", "dark"):
            if page.locator("html").get_attribute("data-theme") != theme:
                page.locator("#theme").click()
            assert page.locator("html").get_attribute("data-theme") == theme
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, language, theme)
            if width <= 680:
                targets = page.locator(".toolbar-pill button, .section-nav a, .profile-links a, .paper-links a, summary")
                assert targets.evaluate_all("els => els.every(el => el.offsetHeight >= 44 && el.offsetWidth >= 44)")


def check_reading(page, width):
    page.set_viewport_size({"width": width, "height": 844})
    page.goto(PAGE)
    for summary in page.locator(".paper-links summary").all():
        summary.click()
        assert page.locator("details[open]").count() == 1
        summary.evaluate("el => el.scrollIntoView({behavior: 'instant'})")
        for language in ("zh", "en"):
            before = summary.bounding_box()["y"]
            switch(page, language)
            assert summary.evaluate("el => el.parentElement.open")
            after = summary.bounding_box()["y"]
            assert abs(after - before) <= 1, (width, language, before, after)
            assert after >= page.locator(".toolbar-pill").evaluate("el => el.getBoundingClientRect().bottom")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


def check_copy(page):
    page.goto(PAGE)
    for language in ("en", "zh"):
        if language == "zh":
            switch(page, language)
        for control in page.locator(".email-copy, .panel-copy").all():
            source = control.get_attribute("data-copy-target")
            if source:
                control.locator("xpath=ancestor::details/summary").click()
            expected = page.locator("#" + source if source else ".email-address").text_content().strip()
            status = page.locator("details[open] .panel-status" if source else ".email-status")
            page.evaluate("window.denyCopy = false; window.copied = null")
            control.click()
            assert page.evaluate("window.copied") == expected
            assert status.text_content().startswith("已复制" if language == "zh" else "Copied")
            page.evaluate("window.denyCopy = true")
            control.click()
            assert page.evaluate("getSelection().toString().trim()") == expected
            assert "sr-only" not in status.get_attribute("class").split()
            assert ("手动复制" if language == "zh" else "Copy manually") in status.text_content()


with sync_playwright() as playwright:
    for engine in sys.argv[1:] or ["chromium"]:
        browser = getattr(playwright, engine).launch()
        page = browser.new_page(reduced_motion="reduce", color_scheme="light")
        page.set_default_timeout(4000)
        page.add_init_script(CLIPBOARD)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        for width in (320, 360, 375, 390, 430, 680, 681, 768, 960, 1024, 1440):
            check_layout(page, width)
        for width in (320, 390, 1440):
            check_reading(page, width)
        page.set_viewport_size({"width": 320, "height": 568})
        page.goto(PAGE)
        page.add_style_tag(content="html { font-size: 200%; }")
        page.wait_for_function("getComputedStyle(document.querySelector('.rating')).fontSize === '24px'")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        switch(page, "zh")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.emulate_media(reduced_motion="no-preference")
        check_reading(page, 320)
        check_copy(page)
        assert not errors, errors
        # 禁用 JavaScript 后仍可使用键盘展开引用和摘要。
        plain = browser.new_page(java_script_enabled=False)
        plain.goto(PAGE)
        for summary in plain.locator("#onefcm summary").all():
            summary.press("Enter")
            assert plain.locator("details[open] .paper-panel").is_visible()
            assert plain.locator("details[open] button").is_hidden()
            summary.press("Enter")
        browser.close()
        print(engine, "OK")
