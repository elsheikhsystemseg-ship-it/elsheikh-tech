const fs = require('fs');
const path = require('path');

const SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ8KcmaqiDk_u8vcjoZJjw5XveGIUA6xHp1T53M4B-pFXjmxSrxjfZNRWgAqLa-OGF-4dSablRMKDtl/pub?output=csv';
const SITE_URL = (process.env.SITE_URL || 'https://elsheikhstore.com').replace(/\/$/, '');
const OUTPUT_DIR = path.join(__dirname, '..', 'products');
const FALLBACK_IMAGE = `${SITE_URL}/images/logo.png`;

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveImageUrl(rawImages) {
  if (!rawImages) return FALLBACK_IMAGE;
  const firstImg = rawImages
    .split(/[,|\n]/)
    .map((s) => s.trim())
    .find(Boolean);
  if (!firstImg) return FALLBACK_IMAGE;
  if (/^https?:\/\//i.test(firstImg)) return firstImg;
  const cleanPath = firstImg.replace(/^\.?\//, '');
  return cleanPath.startsWith('images/')
    ? `${SITE_URL}/${cleanPath}`
    : `${SITE_URL}/images/${cleanPath}`;
}

function resolveManualUrl(rawManualUrl) {
  const val = String(rawManualUrl || '').trim();
  if (!val) return '';
  if (/^https:\/\//i.test(val)) return val;
  if (/^http:\/\//i.test(val)) return val.replace(/^http:\/\//i, 'https://');
  const cleanPath = val.replace(/^\.?\//, '');
  return cleanPath.startsWith('manuals/')
    ? `${SITE_URL}/${cleanPath}`
    : `${SITE_URL}/manuals/${cleanPath}`;
}

function buildProductHtml(product) {
  const pageUrl = `${SITE_URL}/products/${product.id}.html`;
  const manualUrl = resolveManualUrl(product.manual_url);
  const appRedirectUrl = manualUrl
    ? `${SITE_URL}/product.html?id=${encodeURIComponent(product.id)}&manual=${encodeURIComponent(manualUrl)}`
    : `${SITE_URL}/product.html?id=${encodeURIComponent(product.id)}`;
  const imageUrl = resolveImageUrl(product.images);
  const priceNum = String(product.price || '').replace(/[^\d.]/g, '') || '0';
  const metaDesc = product.short_spec || product.description || product.title;

  const schemaData = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: product.title,
    image: [imageUrl],
    description: metaDesc,
    sku: product.id,
    brand: {
      '@type': 'Brand',
      name: 'الشيخ للأنظمة الأمنية والحلول الذكية',
    },
    offers: {
      '@type': 'Offer',
      url: pageUrl,
      priceCurrency: 'EGP',
      price: priceNum,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  if (manualUrl) {
    schemaData.subjectOf = {
      '@type': 'DigitalDocument',
      name: `دليل المستخدم - ${product.title}`,
      url: manualUrl,
      encodingFormat: 'application/pdf',
    };
  }

  const manualButtonHtml = manualUrl
    ? `<a class="btn btn-manual" href="${escapeHtml(manualUrl)}" target="_blank" rel="noopener noreferrer" download>تحميل دليل المستخدم (PDF)</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(product.title)} | الشيخ للأنظمة الأمنية والحلول الذكية</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  <link rel="canonical" href="${escapeHtml(pageUrl)}" />

  <!-- وسوم المعاينة لواتساب وفيسبوك -->
  <meta property="og:type" content="product" />
  <meta property="og:site_name" content="الشيخ للأنظمة الأمنية والحلول الذكية" />
  <meta property="og:title" content="${escapeHtml(product.title)} - ${escapeHtml(priceNum)} ج.م" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:image" content="${escapeHtml(imageUrl)}" />
  <meta property="og:url" content="${escapeHtml(pageUrl)}" />

  <!-- بيانات جوجل المنظمة للمنتج -->
  <script type="application/ld+json">${JSON.stringify(schemaData)}</script>

  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 24px auto; padding: 0 16px; line-height: 1.7; color: #111; }
    img { max-width: 100%; height: auto; border-radius: 10px; }
    .price { font-size: 1.4rem; font-weight: 700; color: #0a7d32; margin: 12px 0; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
    .btn { display: inline-block; padding: 12px 22px; background: #111; color: #fff; text-decoration: none; border-radius: 8px; }
    .btn-manual { background: #f8fafc; color: #0f172a; border: 1px solid #cbd5e1; font-weight: 600; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(product.title)}</h1>
    <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(product.title)}" />
    <div class="price">السعر: ${escapeHtml(priceNum)} جنيه مصري</div>
    <p>${escapeHtml(product.description || product.short_spec)}</p>
    ${product.specs ? `<p><strong>المواصفات والضمان:</strong> ${escapeHtml(product.specs)}</p>` : ''}
    <div class="actions">
      <a class="btn" href="${escapeHtml(appRedirectUrl)}">عرض تفاصيل المنتج والطلب الآن</a>
      ${manualButtonHtml}
    </div>
  </main>
  <script>
    window.location.replace(${JSON.stringify(appRedirectUrl)});
  </script>
</body>
</html>
`;
}

async function main() {
  const response = await fetch(SHEET_CSV_URL);
  if (!response.ok) {
    throw new Error(`فشل جلب بيانات الشيت: ${response.status} ${response.statusText}`);
  }
  const csvText = await response.text();
  const rows = parseCSV(csvText);
  if (rows.length < 2) {
    throw new Error('ملف CSV فارغ أو لا يحتوي على صفوف منتجات.');
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const products = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !c || !c.trim())) continue;

    const item = {};
    headers.forEach((key, idx) => {
      item[key] = (row[idx] || '').trim();
    });

    if (!item.id || !item.title) continue;
    item.id = item.id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!item.id) continue;

    products.push(item);
  }

  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const product of products) {
    const filePath = path.join(OUTPUT_DIR, `${product.id}.html`);
    fs.writeFileSync(filePath, buildProductHtml(product), 'utf8');
  }

  const today = new Date().toISOString().split('T')[0];
  const urlEntries = [
    `  <url>\n    <loc>${SITE_URL}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...products.map(
      (p) =>
        `  <url>\n    <loc>${SITE_URL}/products/${p.id}.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    ),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries.join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.join(__dirname, '..', 'sitemap.xml'), sitemapXml, 'utf8');

  console.log(`تم توليد ${products.length} صفحة منتج وتحديث sitemap.xml بنجاح.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
