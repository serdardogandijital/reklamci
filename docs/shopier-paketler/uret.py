from playwright.sync_api import sync_playwright
P=[("500","500","500"),("1100","1.000","1.100"),("2200","2.000","2.200")]
def html(fiyat,kredi,bonus):
    return f"""<html><body style="margin:0;width:1080px;height:1080px;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;background:#f5f6fb;display:flex;align-items:center;justify-content:center">
<div style="width:920px;height:920px;border-radius:56px;background:#fff;box-shadow:0 20px 60px rgba(40,40,90,.10);display:flex;flex-direction:column;justify-content:space-between;padding:80px;box-sizing:border-box">
 <div style="display:flex;align-items:center;gap:22px"><div style="width:84px;height:84px;border-radius:22px;background:#4f46e5;color:#fff;font-size:56px;font-weight:800;display:flex;align-items:center;justify-content:center">r</div>
 <span style="font-size:48px;font-weight:800;color:#1e1b4b">reklamci.ai</span></div>
 <div><div style="font-size:44px;color:#64748b;font-weight:600;margin-bottom:6px">Kredi paketi</div>
 <div style="font-size:190px;line-height:1;font-weight:900;color:#1e1b4b;letter-spacing:-4px">{kredi}</div>
 <div style="font-size:64px;font-weight:800;color:#4f46e5;margin-top:4px">kredi</div>
 {f'<div style="display:inline-block;margin-top:26px;background:#dcfce7;color:#166534;font-size:38px;font-weight:800;padding:12px 26px;border-radius:999px">+{bonus} hediye kredi</div>' if bonus else ''}</div>
 <div style="display:flex;justify-content:space-between;align-items:flex-end"><div style="font-size:32px;color:#475569;line-height:1.35;font-weight:500">Trendyol ilan ve görsel<br>Instagram karnesi<br>Meta reklam analizi</div>
 <div style="font-size:72px;font-weight:900;color:#1e1b4b;white-space:nowrap">{fiyat} TL</div></div>
</div></body></html>"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); pg=b.new_page(viewport={'width':1080,'height':1080})
    for k,f,kd in P:
        bonus={'500':'','1100':'100','2200':'200'}[k]
        pg.set_content(html(f,kd,bonus)); pg.screenshot(path=f'kredi-{k}.png')
    b.close()
