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
                assert page.locator(".section-nav a").evaluate_all(
                    "links => new Set(links.map(link => link.offsetTop)).size === 1"
                ), (width, language, theme)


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
            width = control.evaluate("el => el.offsetWidth")
            control.click()
            assert page.evaluate("window.copied") == expected
            assert status.text_content().startswith("已复制" if language == "zh" else "Copied")
            assert control.evaluate("el => el.offsetWidth") == width
            page.evaluate("window.denyCopy = true")
            control.click()
            assert page.evaluate("getSelection().toString().trim()") == expected
            assert "sr-only" not in status.get_attribute("class").split()
            assert ("手动复制" if language == "zh" else "Copy manually") in status.text_content()


def check_email_feedback(page):
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(PAGE)
    email = page.locator(".email-copy")
    email.hover()
    before = email.bounding_box()
    email.click()
    # 悬停时复制图标曾与成功对勾重叠，复查整组切换和自动复位。
    page.wait_for_function("""() => {
      const opacity = selector => getComputedStyle(document.querySelector(selector)).opacity;
      return opacity('.email-success') === '1' && opacity('.email-label') === '0';
    }""")
    assert email.evaluate("el => el.matches(':hover')")
    assert email.bounding_box() == before
    assert page.locator(".email-feedback").text_content() == "Copied"
    page.wait_for_function("""() => {
      const opacity = selector => getComputedStyle(document.querySelector(selector)).opacity;
      return opacity('.email-label') === '1' && opacity('.email-success') === '0';
    }""")
    assert email.bounding_box() == before


def check_motion(page):
    page.set_viewport_size({"width": 320, "height": 844})
    page.goto(PAGE)
    first, second = page.locator(".paper-summary summary").all()
    first.press("Space")
    # 支持面板动画时，确认内容确实经过中间高度，再等待完全展开。
    if page.evaluate("getComputedStyle(document.querySelector('.panel-clip')).display === 'block'"):
        page.wait_for_function("""() => {
          const clip = document.querySelector('details[open] .panel-clip');
          return clip.offsetHeight > 0 && clip.offsetHeight < clip.firstElementChild.offsetHeight;
        }""")
        page.wait_for_function("""() => {
          const clip = document.querySelector('details[open] .panel-clip');
          return clip.offsetHeight >= clip.firstElementChild.offsetHeight;
        }""")
    second.evaluate("el => el.scrollIntoView({behavior: 'instant'})")
    second.press("Enter")
    switch(page, "zh")
    page.wait_for_function("""() => [...document.querySelectorAll('#onefcm .panel-clip')]
        .every(el => !el.offsetHeight)""")
    assert second.bounding_box()["y"] >= page.locator(".toolbar-pill").evaluate("el => el.getBoundingClientRect().bottom")
    # 在同一帧内快速开合，最后一次选择应生效。
    page.evaluate("""() => {
      const [bib, summary] = document.querySelectorAll('#joint-pioc summary');
      for (const control of [bib, summary, summary, bib]) control.click();
    }""")
    assert page.locator("details[open]").count() == 1
    assert page.locator("#joint-pioc .paper-bibtex[open]").count() == 1


def check_theme_and_icons(page):
    page.set_viewport_size({"width": 320, "height": 844})
    page.goto(PAGE)
    page.wait_for_selector("html.theme-ready")
    icons = page.locator(".paper-links .icon")
    assert icons.count() == page.locator(".paper-links a, .paper-links summary").count()
    assert icons.evaluate_all("""els => els.every(el => el.getAttribute('aria-hidden') === 'true'
        && el.querySelector('use').getBBox().width > 0)""")
    theme = page.locator("#theme")
    initial = page.locator("html").get_attribute("data-theme")
    theme.press("Space")
    assert page.locator("html").get_attribute("data-theme") != initial
    # 在过渡中反向切换，图标和文字应同步，最后一次选择应立即保存。
    assert page.evaluate("""async () => {
      await new Promise(requestAnimationFrame);
      const color = selector => getComputedStyle(document.querySelector(selector)).color;
      return color('.paper-links a use') === color('.paper-links a span')
        && color('#theme') === color('.theme-label');
    }""")
    theme.press("Enter")
    assert page.locator("html").get_attribute("data-theme") == initial
    assert page.evaluate("localStorage.getItem('homepage-theme')") == initial


def check_research(page):
    page.set_viewport_size({"width": 320, "height": 844})
    page.goto(PAGE + "#research")
    page.wait_for_selector('.section-nav a[href="#research"][aria-current="true"]')
    heading = page.locator("section#research h2")
    assert heading.inner_text().strip() == "Research Interests"
    topics = page.locator(".research-list h3")
    assert topics.all_text_contents() == ["Parallel & Heterogeneous Computing", "Scalable Clustering Algorithms"]
    blocks = page.locator(".research-list li")
    assert blocks.evaluate_all("([a, b]) => b.offsetTop >= a.offsetTop + a.offsetHeight")
    before = heading.bounding_box()["y"]
    assert before >= page.locator(".toolbar-pill").evaluate("el => el.getBoundingClientRect().bottom")
    switch(page, "zh")
    assert heading.inner_text().strip() == "研究方向"
    assert abs(heading.bounding_box()["y"] - before) <= 1
    assert page.locator("#research .keywords").is_visible()
    assert topics.all_text_contents() == ["并行与异构计算", "可扩展聚类算法"]
    page.set_viewport_size({"width": 1440, "height": 1080})
    assert blocks.evaluate_all("([a, b]) => a.offsetTop === b.offsetTop && b.offsetLeft > a.offsetLeft")


def check_navigation(page):
    # 高窗口里多个锚点可能共用最后一个滚动位置。
    page.set_viewport_size({"width": 1440, "height": 1080})
    page.goto(PAGE)
    for source, target in (
        (".section-nav", "research"), (".section-nav", "publications"),
        (".section-nav", "news"), (".section-nav", "education"),
        (".news-list", "joint-pioc"), (".news-list", "onefcm"), (".section-nav", "about"),
    ):
        page.locator(f'{source} a[href="#{target}"]').press("Enter")
        section = "publications" if target in ("joint-pioc", "onefcm") else target
        page.wait_for_function("""id => {
          const nav = document.querySelector('.section-nav');
          const link = nav.querySelector('[aria-current="true"]');
          if (link?.hash !== '#' + id) return false;
          const shift = new DOMMatrix(getComputedStyle(nav, '::before').transform).m42;
          return Math.abs(shift - (link.offsetTop - nav.firstElementChild.offsetTop)) <= 1;
        }""", arg=section)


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
        check_research(page)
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
        check_email_feedback(page)
        check_motion(page)
        check_theme_and_icons(page)
        check_navigation(page)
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
