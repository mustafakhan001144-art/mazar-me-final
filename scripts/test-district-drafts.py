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
    mazarDistrictIntakeSync(payload){
      window.lastPayload=payload;
      window.requestCount=(window.requestCount||0)+1;
      if(window.failures>0){window.failures--;this.fail({message:'اتصال قطع شد'});return;}
      if(payload.Version!==version){this.ok({conflict:true,currentVersion:version});return;}
      this.ok({id:'test',version:String(Number(version)+1)});
    }
  }}};
}"""


def run(browser):
    context = browser.new_context()
    html = FORM.read_text(encoding="utf-8")
    context.route(URL, lambda route: route.fulfill(body=html, content_type="text/html"))

    def open_form(key, version="2", clock=False):
        page = context.new_page()
        page.set_default_timeout(6000)
        if clock:
            page.clock.install()
        page.add_init_script(f"({MOCK})({{key:{key!r},version:{version!r}}})")
        page.goto(URL)
        page.get_by_role("button", name="ثبت نسخۀ جواب").wait_for()
        return page

    page = open_form("account-a-district-05")
    page.locator('[name=Shops]').fill("1251")
    context.set_offline(True)
    page.get_by_role("button", name="ذخیره در این مرورگر").click()
    page.get_by_text("پیش‌نویس در این مرورگر ذخیره شد.", exact=True).wait_for()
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
    queued = open_form("account-with-queue")
    context.set_offline(True)
    queued.locator('[name=Shops]').fill("1260")
    queued.get_by_role("button", name="ثبت نسخۀ جواب").click()
    queued.get_by_text("جواب در صف ارسال ذخیره شد.").wait_for()
    assert queued.evaluate("window.lastPayload === undefined")
    queued.close()
    context.set_offline(False)
    isolated = open_form("isolated-account")
    assert isolated.locator("#outbox").is_hidden()
    assert isolated.evaluate("window.lastPayload === undefined")
    conflicted = open_form("account-with-queue", "3")
    conflicted.get_by_text("نسخۀ دفتر تغییر کرده است", exact=False).wait_for()
    conflicted.get_by_text("نمایش معلومات در انتظار").click()
    assert conflicted.get_by_text("1260", exact=True).is_visible()
    assert conflicted.locator('[name=Shops]').input_value() == "1250"
    assert conflicted.evaluate("window.requestCount") == 1
    conflicted.once("dialog", lambda dialog: dialog.accept())
    conflicted.get_by_role("button", name="حذف از صف").click()
    conflicted.locator("#outbox").wait_for(state="hidden")

    reconnected = open_form("reconnect-account")
    context.set_offline(True)
    reconnected.locator('[name=Shops]').fill("1261")
    reconnected.get_by_role("button", name="ثبت نسخۀ جواب").click()
    reconnected.get_by_text("جواب در صف ارسال ذخیره شد.").wait_for()
    context.set_offline(False)
    reconnected.get_by_text("جواب ثبت شد", exact=False).wait_for()
    assert reconnected.evaluate("window.requestCount") == 1
    assert reconnected.evaluate("window.lastPayload.Shops") == "1261"

    cadence = open_form("cadence-account", clock=True)
    cadence.evaluate("window.failures=2")
    cadence.locator('[name=Shops]').fill("1262")
    cadence.get_by_role("button", name="ثبت نسخۀ جواب").click()
    cadence.get_by_text("اتصال قطع شد").wait_for()
    assert cadence.evaluate("window.requestCount") == 1
    # Start the interval from a deterministic time after installing the fake clock.
    cadence.clock.run_for(31000)
    cadence.wait_for_function("window.requestCount === 2")
    cadence.clock.run_for(31000)
    assert cadence.evaluate("window.requestCount") == 2
    cadence.clock.run_for(61000)
    cadence.get_by_text("جواب ثبت شد", exact=False).wait_for()
    assert cadence.evaluate("window.requestCount") == 3
    context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        executable = os.environ.get("CHROMIUM_PATH")
        browser = playwright.chromium.launch(executable_path=executable, args=["--no-sandbox"])
        run(browser)
        browser.close()
    print("Persistent account-scoped drafts, offline queue, conflicts, reconnect and retry cadence passed.")
