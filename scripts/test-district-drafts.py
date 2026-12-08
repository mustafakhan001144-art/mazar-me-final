"""Exercise the municipal intake form against synthetic Apps Script responses."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

FORM = Path(__file__).resolve().parents[1] / "DistrictIntake.html"
URL = "http://localhost/district"
MOCK = """({key, version}) => {
  window.google={script:{url:{getLocation(cb){cb({parameter:{districtIntake:'05'}})}},run:{
    withSuccessHandler(cb){this.ok=cb;return this;},
    withFailureHandler(cb){this.fail=cb;return this;},
    mazarDistrictIntakeOpen(){this.ok({district:'05',name:'ناحیه 5',draftKey:key,
      row:{Version:version,Source:'نمونۀ آزمایشی',Shops:'1250'}});},
    mazarDistrictIntakeSave(payload){window.lastPayload=payload;this.ok({id:'test',version:'4'});}
  }}};
}"""


def run(browser):
    context = browser.new_context()
    html = FORM.read_text(encoding="utf-8")
    context.route(URL, lambda route: route.fulfill(body=html, content_type="text/html"))

    def open_form(key, version="2"):
        page = context.new_page()
        page.add_init_script(f"({MOCK})({{key:{key!r},version:{version!r}}})")
        page.goto(URL)
        page.get_by_role("button", name="ثبت نسخۀ جواب").wait_for()
        return page

    page = open_form("account-a-district-05")
    page.locator('[name=Shops]').fill("1251")
    context.set_offline(True)
    page.get_by_role("button", name="ثبت نسخۀ جواب").click()
    page.get_by_text("پیش‌نویس ذخیره شد", exact=False).wait_for()
    assert page.evaluate("window.lastPayload === undefined")
    page.close()
    context.set_offline(False)

    other = open_form("account-b-district-05")
    assert other.locator('[name=Shops]').input_value() == "1250"
    other.close()

    stale = open_form("account-a-district-05", "3")
    stale.get_by_text("نسخۀ دفتر تغییر کرده است", exact=False).wait_for()
    assert stale.locator('[name=Shops]').input_value() == "1250"
    stale.close()

    restored = open_form("account-a-district-05")
    restored.get_by_text("پیش‌نویس بازیابی شد.", exact=True).wait_for()
    assert restored.locator('[name=Shops]').input_value() == "1251"
    assert restored.evaluate("window.lastPayload === undefined")
    restored.get_by_role("button", name="ثبت نسخۀ جواب").click()
    restored.get_by_text("جواب ثبت شد", exact=False).wait_for()
    assert restored.evaluate("window.lastPayload.Version") == "2"
    assert restored.evaluate("window.lastPayload.Shops") == "1251"
    restored.close()

    reopened = open_form("account-a-district-05", "4")
    assert reopened.locator('[name=Shops]').input_value() == "1250"
    assert not reopened.get_by_text("پیش‌نویس بازیابی شد.", exact=True).count()
    reopened.locator('[name=Shops]').fill("1252")
    reopened.get_by_role("button", name="ذخیره در این مرورگر").click()
    reopened.get_by_text("پیش‌نویس در این مرورگر ذخیره شد.", exact=True).wait_for()
    reopened.get_by_role("button", name="حذف پیش‌نویس").click()
    reopened.get_by_text("پیش‌نویس حذف شد.", exact=True).wait_for()
    assert reopened.locator('[name=Shops]').input_value() == "1250"

    reopened.locator('[name=Shops]').fill("1252")
    reopened.get_by_role("button", name="ذخیره در این مرورگر").click()
    reopened.get_by_text("پیش‌نویس در این مرورگر ذخیره شد.", exact=True).wait_for()
    parallel = open_form("account-a-district-05", "4")
    parallel.locator('[name=Shops]').fill("1253")
    parallel.get_by_role("button", name="ذخیره در این مرورگر").click()
    parallel.get_by_text("پیش‌نویس در این مرورگر ذخیره شد.", exact=True).wait_for()
    reopened.get_by_role("button", name="ثبت نسخۀ جواب").click()
    reopened.get_by_text("جواب ثبت شد", exact=False).wait_for()
    preserved = open_form("account-a-district-05", "4")
    assert preserved.locator('[name=Shops]').input_value() == "1253"
    context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        executable = os.environ.get("CHROMIUM_PATH")
        browser = playwright.chromium.launch(executable_path=executable, args=["--no-sandbox"])
        run(browser)
        browser.close()
    print("Persistent account-scoped drafts, stale version checks, explicit submit and cleanup passed.")
